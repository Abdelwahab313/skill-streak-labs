---
lesson: system-design-BR-03-chat-tradeoffs
title: "Chat system: tradeoffs"
skill: system-design
track: case-studies
level: BR
status: verified
version-pin: none
question-count: 10
updated: 2026-09-26
---

## system-design-BR-03-chat-tradeoffs-q01

```yaml
id: system-design-BR-03-chat-tradeoffs-q01
format: mcq
difficulty: 4
tags: [websocket, long-polling, transport]
source: https://www.rfc-editor.org/rfc/rfc6455.html
last-verified: 2026-09-26
status: verified
```

### Stem

Constraints: 5M concurrent users, sub-second message delivery,
mobile clients on flaky networks, and a fleet you operate yourself.
You chose WebSockets (RFC 6455) over HTTP long-polling. Which
argument best defends the choice?

### Options

- A) WebSockets are stateless, making the fleet easier to scale
- B) WebSockets work through every proxy and middlebox, unlike
  long-polling — the upgrade handshake is recognized by corporate
  proxies and carrier NATs everywhere, while long-polling's held-open
  requests are routinely cut by intermediaries' idle timeouts, dropping
  messages on flaky mobile networks
- C) Long-polling cannot deliver messages from server to client at
  all
- D) A persistent full-duplex connection delivers server-pushed
  messages with no per-message request overhead and no polling gap,
  at the cost of the fleet holding 5M stateful connections — which
  you accept because delivery latency is the product

### Answer

D

### Why

Long-polling approximates push by holding a request open and
re-issuing it after every message — each delivery pays a request
cycle, reconnect races create delivery gaps, and per-message
overhead multiplies at 5M users. RFC 6455's socket gives true
bidirectional push. The defense must own the cost: connection state
pins users to servers, making deploys, failover, and load balancing
harder — reconnect storms and catch-up sync are that bill arriving. Flip the constraint (10k users, serverless-only shop) and
long-polling or SSE becomes respectable.

### Why not

- A) The persistent connection is the definition of state; calling
  it stateless forfeits the question.
- B) Inverted — long-polling's plain-HTTP shape traverses hostile
  middleboxes *better*; WebSocket upgrades are what old proxies
  break.
- C) Long-polling exists precisely to deliver server-to-client
  messages over HTTP; it's inefficient, not incapable.

### Probe

Your mobile users background the app and the OS kills the socket.
What replaces WebSocket delivery for them, and where does that
fork in your send path?

## system-design-BR-03-chat-tradeoffs-q02

```yaml
id: system-design-BR-03-chat-tradeoffs-q02
format: what-breaks
difficulty: 5
tags: [connection-state, deploys, reconnect-storm]
source: https://aws.amazon.com/builders-library/timeouts-retries-and-backoff-with-jitter/
last-verified: 2026-09-26
status: verified
```

### Stem

Your WebSocket fleet (5M connections across 200 servers) deploys
new code by rolling restart, 20 servers at a time. What breaks?

### Scenario

Each restarted server drops ~25k connections. Clients reconnect
immediately on disconnect. The load balancer spreads reconnects
across remaining servers. Deploys happen daily.

### Options

- A) Nothing — dropped connections just reconnect, which is cheap: a
  WebSocket reconnect is a single lightweight upgrade request, the load
  balancer spreads the returning clients evenly across the 180 servers
  still running, and session state is rebuilt lazily as users send
  their next messages, so even a daily rolling restart stays invisible
  to users and to the shared backends alike
- B) The deploy fails because connections cannot be closed
  programmatically
- C) Every restart wave triggers a 500k-connection reconnect storm —
  TLS handshakes, auth checks, session resume and missed-message
  sync all spike together, hammering the servers *not* being
  deployed and the auth/history backends behind them; daily deploys
  make it a daily self-inflicted incident without jittered backoff,
  connection draining, and reconnect rate-limiting
- D) Only the users on restarted servers notice anything

### Answer

C

### Why

Stateful fleets turn deploys into partial outages by construction:
a connection's lifetime is capped by deploy frequency. Reconnection
is the expensive path (handshake + auth + catch-up sync — often
10–100x a steady-state message), and synchronized drops synchronize
that cost. Mitigations are standard but must be *designed in*:
drain connections gracefully ahead of restart, jittered client
backoff (the AWS Builders' Library prescription), reconnect
admission control, and sizing the catch-up path for deploy waves
rather than organic churn.

### Why not

- A) Per-connection reconnect is cheap; 500k *correlated* reconnects
  are the storm — correlation is the failure.
- B) Graceful close is trivial; unmanaged close *cost* is the issue.
- D) The reconnect load lands on the surviving servers and shared
  backends — blast radius is fleet-wide.

### Probe

The same storm happens when a whole availability zone drops. What's
different about that case, and which mitigation stops helping?

## system-design-BR-03-chat-tradeoffs-q03

```yaml
id: system-design-BR-03-chat-tradeoffs-q03
format: what-breaks
difficulty: 5
tags: [ordering, per-conversation, sequence]
source: https://kafka.apache.org/43/design/design/
last-verified: 2026-09-26
status: verified
```

### Stem

Two members of a group chat send messages at nearly the same
instant through different chat servers. Recipients see them in
different orders. Product demands: everyone sees every conversation
in the same order. What breaks with client timestamps, and what do
you defend?

### Scenario

Current design: each message carries the sender's device timestamp;
clients sort by it. Device clocks skew by seconds. Messages route
through whichever server holds the sender's connection.

### Options

- A) Vector clocks per message let clients compute one total order —
  each client merges the vectors it receives and sorts by them, so every
  member of the group independently arrives at the same sequence for
  concurrent messages, with no central sequencer, no clock sync, and no
  server coordination anywhere on the send path at all
- B) Client clocks can't order concurrent events (skew exceeds
  message spacing, and identical timestamps tie) — the defensible
  design serializes each conversation through one authority (a
  per-conversation sequencer/partition assigning monotonic sequence
  numbers), making order a property assigned once, not inferred per
  reader
- C) Recipients should each keep their own order — consistency
  is impossible
- D) Server NTP sync makes client timestamps reliable enough

### Answer

B

### Why

"Same order for everyone" is a total-order requirement per
conversation, and total order needs a single serialization point —
the same insight as Kafka's per-partition ordering. Keying
conversations to a sequencer (partition, actor, or DB sequence)
scales because conversations are numerous and individually
low-traffic: the coordination is per-conversation, not global. The
honest costs: the sequencer is a per-conversation availability
dependency, and cross-conversation order remains undefined (fine —
nobody observes it). Client timestamps remain useful as *display*
metadata, never as order.

### Why not

- A) Vector clocks expose concurrency ("these two are unordered") —
  they explicitly *decline* to pick the total order the product
  demands; a tiebreak rule on top is just a worse sequencer.
- C) Concedes the requirement without attempting the cheap known
  solution; divergent orders make replies read as non-sequiturs.
- D) NTP only bounds server skew (milliseconds to tens of milliseconds);
  same-second chat messages still interleave arbitrarily, and device
  clocks are not under your control at all.

### Probe

The sequencer for a 10,000-member announcement channel becomes a
hot key during a live event. Reconcile this with your L4 hot-key
toolkit — which mitigation applies and which is forbidden by the
ordering requirement?

## system-design-BR-03-chat-tradeoffs-q04

```yaml
id: system-design-BR-03-chat-tradeoffs-q04
format: what-breaks
difficulty: 4
tags: [delivery-receipts, offline, sync]
source: https://kafka.apache.org/43/design/design/
last-verified: 2026-09-26
status: verified
```

### Stem

Messages are pushed to connected recipients and marked "delivered"
when the server writes them to the recipient's push queue. Users
report messages lost forever when their phone dies mid-session.
What breaks, and what does the fix look like?

### Scenario

The push queue is in-memory per connection. "Delivered" status is
set at enqueue time. There is no per-user durable inbox; message
history lives only in a cold archive store.

### Options

- A) Phones should not die mid-session; this is a client bug
- B) Marking messages "delivered" only after the recipient reads
  them fixes the loss — moving the status change from enqueue time to
  the read receipt means an unread message is never counted as
  delivered, so a phone dying mid-session simply leaves it pending
  until the user comes back online
- C) Enqueue-to-a-dying-connection is not delivery — the ack
  boundary is wrong; the fix is a durable per-user inbox with
  client-acknowledged cursors: messages persist until the *client*
  confirms receipt (advancing its cursor), and reconnecting clients
  sync everything past their cursor
- D) The fix is resending every message three times

### Answer

C

### Why

This is the delivery-semantics lesson wearing a chat costume:
"wrote to a volatile queue" is at-most-once, and the fix is the
at-least-once composition — durable log per recipient, consumer
(the device) advances an acknowledged offset, redelivery on
reconnect, client-side dedup by message id for the
ack-lost-after-receipt case. Every serious messenger converges on
this shape because devices are the least reliable consumers in any
architecture: they vanish mid-write as a lifestyle.

### Why not

- A) Client death is an input condition for mobile chat, not an
  excusable edge.
- B) Read receipts change *when the label appears*; the message
  still lived only in a volatile queue — relabeling doesn't make it
  durable.
- D) Blind repetition neither guarantees receipt (all three can miss
  the dead session) nor bounds duplicates.

### Probe

The same user now has three devices. What does "the cursor" become,
and what new consistency question appears between their devices?

## system-design-BR-03-chat-tradeoffs-q05

```yaml
id: system-design-BR-03-chat-tradeoffs-q05
format: what-breaks
difficulty: 5
tags: [presence, fanout, write-amplification]
source: https://www.infoq.com/presentations/Twitter-Timeline-Scalability/
last-verified: 2026-09-26
status: verified
```

### Stem

Presence ("online" dots) is implemented as: every connect,
disconnect, and 30-second heartbeat publishes a status event fanned
out to all of the user's contacts in real time. At 5M concurrent
users averaging 200 contacts, what breaks?

### Scenario

Mobile networks flap connections every few minutes. Each
flap = offline event + online event, each fanned to ~200 contacts.
Presence updates share the WebSocket delivery infrastructure with
messages.

### Options

- A) Presence traffic dwarfs message traffic — flapping mobile users
  generate fan-out storms of near-zero-value updates that congest
  the same pipes carrying actual messages; the defense is aggressive
  degradation: debounce flaps, batch updates, deliver presence only
  for contacts currently on-screen (subscribe/unsubscribe), and
  accept minutes of staleness for everyone else
- B) Heartbeats should be removed entirely so presence never updates
- C) Presence is negligible because status events are tiny
- D) Presence must be strongly consistent, so the fan-out is
  mandatory

### Answer

A

### Why

Presence is the classic hidden-elephant workload: events per second
scale with (connection churn + heartbeat rate) × contacts, which at
these numbers is an order of magnitude beyond messaging itself —
for a feature whose value tolerates enormous staleness. The
bar-raiser move is recognizing that presence's *requirements* are
soft (a dot lagging 60 seconds harms nobody) and spending exactly
nothing more than they demand: viewport-scoped subscriptions,
debounced transitions, and batched delivery. Precision where it's
cheap, degradation where it's expensive.

### Why not

- B) Removing liveness signals entirely kills the feature; the
  answer is degrading its freshness, not its existence.
- C) Event *size* is irrelevant; event *count* × fan-out is the
  load, and it shares infrastructure with messages.
- D) No user can distinguish 30-second-stale presence from perfect
  presence; paying consistency costs for it inverts the value
  hierarchy.

### Probe

Which single measurement would you graph to prove to a skeptical PM
that presence, not messaging, needs the redesign?

## system-design-BR-03-chat-tradeoffs-q06

```yaml
id: system-design-BR-03-chat-tradeoffs-q06
format: mcq
difficulty: 4
tags: [message-storage, cassandra, write-heavy]
source: https://discord.com/blog/how-discord-stores-billions-of-messages
last-verified: 2026-09-26
status: verified
```

### Stem

Discord documented (2017) moving message history from MongoDB to
Cassandra, partitioned by (channel_id, time bucket). Which property
of chat history made an LSM-based wide-column store with that key
the defensible choice?

### Options

- A) Chat history is append-heavy, read by contiguous recency ranges
  within a channel, and grows without bound — matching LSM
  write-optimized storage and partition-local ordered reads, while
  the time bucket in the key caps partition size for busy channels
- B) The migration removed the need for any indexing
- C) Cassandra compresses text better than document stores
- D) Chat messages need multi-row ACID transactions, Cassandra's
  specialty — a send must atomically update the channel's history,
  unread counters, and mention rows together, and Cassandra's
  transactional batches make that cheap even at Discord's write
  volume

### Answer

A

### Why

The workload analysis drives everything: writes are appends (LSM
trees ingest sequentially, cheaply), reads are "recent slice of one
channel" (exactly a partition-key + clustering-order range scan),
and linear growth demands horizontal partitioning with no
single-node ceiling. Discord's writeup also demonstrates the
follow-on lesson: importing history produced partitions "over 100MB in
size", so they bucketed messages by time (about 10 days per bucket) into
the key `((channel_id, bucket), message_id)` — key design *is* capacity
design in wide-column stores.

### Why not

- B) The primary key's structure is precisely an index commitment —
  queries outside it (search!) need separate infrastructure.
- C) Compression is comparable across modern stores; it decided
  nothing.
- D) Cassandra offers no multi-partition ACID; chat history doesn't
  need it — that absence is why the trade works.

### Probe

Now add full-text search over history. Why doesn't your
(channel, bucket) key help at all, and what does the search
architecture look like?

## system-design-BR-03-chat-tradeoffs-q07

```yaml
id: system-design-BR-03-chat-tradeoffs-q07
format: what-breaks
difficulty: 4
tags: [group-chat, fanout-cost, large-channels]
source: https://discord.com/blog/how-discord-stores-billions-of-messages
last-verified: 2026-09-26
status: verified
```

### Stem

Your chat supports groups up to 100,000 members. Message send is
implemented identically for all conversation sizes: write once,
then push to every online member's connection. During a popular
server's event, sends to that group take 8 seconds and the delivery
fleet saturates. What breaks and what do you defend?

### Scenario

~40,000 of the group's members are online. Each send triggers
40,000 individual pushes through the connection layer. The group
averages 20 messages/second during events.

### Options

- A) Each message should be written 40,000 times for durability
  first
- B) The fix is faster serialization of the push payload
- C) Groups over 1,000 members should simply be forbidden
- D) Per-message per-recipient push makes cost = messages ×
  online members (800k pushes/s here); the defense is
  subscription-based delivery for large groups — connections
  subscribe to the channel, servers holding subscribers receive one
  copy per server and distribute locally, and inactive viewers
  degrade to fetch-on-open — capping fan-out at the server count,
  not the member count

### Answer

D

### Why

Small-group push (a DM's 2–10 recipients) and large-channel
broadcast are different problems that identical code conflates. The
broadcast shape — one copy per *server* holding subscribers, local
distribution from there, pull-on-focus for the long tail of
lurkers — changes the multiplier from members (40k) to servers
(hundreds), the same head/tail split as the feed lesson's celebrity
threshold. Chat systems at Discord scale route small and huge
conversations through visibly different delivery paths for exactly
this reason.

### Why not

- A) Storage-side duplication adds write cost without touching the
  delivery multiplier — it's the feed anti-pattern imported.
- B) Serialization micro-optimizations shave constants off a
  multiplier problem.
- C) Large communities are the product's growth engine; the
  requirement stands.

### Probe

With server-level distribution, a message now takes two hops. What
did you just give up from the per-conversation ordering guarantee,
and how do you restore it?

## system-design-BR-03-chat-tradeoffs-q08

```yaml
id: system-design-BR-03-chat-tradeoffs-q08
format: order-steps
difficulty: 4
tags: [send-path, message-lifecycle]
source: https://kafka.apache.org/43/design/design/
last-verified: 2026-09-26
status: verified
```

### Stem

Order the defensible send path for a message in a
durable-inbox chat architecture, from sender's tap to recipient's
screen.

### Steps

- A) The sender's client assigns a client-generated id and sends the
  message over its connection
- B) The conversation's sequencer assigns the next sequence number
  and the message is durably written (message store + each
  recipient's inbox)
- C) The server acknowledges the send to the sender (single check)
- D) Online recipients receive the push; offline recipients get it
  via notification and later inbox sync
- E) Recipient clients ack receipt, advancing their inbox cursors
  (second check)

### Answer

A, B, C, D, E

### Why

The invariants live in the ordering: durable-and-sequenced *before*
sender ack (C after B) means "sent" never lies — a crash after the
ack cannot lose the message; the client-generated id (A) makes send
retries idempotent when the ack is lost; and the two-phase
check/receipt UX maps directly onto the two ack boundaries (server
durable, device received). Push (D) is mere optimization — the
durable inbox is the correctness backbone that catches everyone push
misses.

### Probe

Where in this path does end-to-end encryption change what the
server can store, and which server-side feature gets harder?

## system-design-BR-03-chat-tradeoffs-q09

```yaml
id: system-design-BR-03-chat-tradeoffs-q09
format: order-steps
difficulty: 4
tags: [reconnect, sync, catch-up]
source: https://aws.amazon.com/builders-library/timeouts-retries-and-backoff-with-jitter/
last-verified: 2026-09-26
status: verified
```

### Stem

A mobile client reconnects after 40 minutes offline. Order the
catch-up sequence that restores a correct session without
hammering the backend.

### Steps

- A) Reconnect with jittered backoff and re-authenticate the session
- B) Re-subscribe to the user's active conversations and presence
  scopes
- C) Send the client's per-conversation cursors from local storage
- D) The server returns messages after those cursors (paginated,
  most-recent conversations first)
- E) The client renders, acks the new high-water marks, and resumes
  real-time delivery

### Answer

A, B, C, D, E

### Why

Subscribing before syncing (B before C/D) closes the gap where a
message arriving *during* catch-up is neither in the sync response
nor pushed — the classic reconnect race; with subscription active,
concurrent messages are pushed and deduplicated against the sync
stream by message id. Cursor-driven delta sync (C/D) keeps
reconnect cost proportional to what was missed, and prioritizing
recent conversations bounds time-to-usable. The whole sequence is
what a deploy wave multiplies by 500k — which is why each
step must be cheap and rate-limitable.

### Probe

The user was offline for 8 months and has 200k undelivered
messages across 300 conversations. Which step do you change, and
what do you silently stop promising?

## system-design-BR-03-chat-tradeoffs-q10

```yaml
id: system-design-BR-03-chat-tradeoffs-q10
format: mcq
difficulty: 5
tags: [e2ee, tradeoffs, feature-cost]
source: https://signal.org/docs/specifications/doubleratchet/
last-verified: 2026-09-26
status: verified
```

### Stem

Leadership wants end-to-end encryption (Signal-protocol style,
where servers never hold plaintext or long-term keys). Which
statement correctly prices what your architecture gives up?

### Options

- A) E2EE removes the need for the durable inbox since messages
  live on devices
- B) Server-side features that read content die or move client-side:
  server search indexing, content moderation scanning, and
  server-rendered previews stop working; multi-device and
  new-device history become key-distribution problems; the durable
  inbox still works — it just stores ciphertext
- C) E2EE is incompatible with message ordering and delivery
  receipts
- D) E2EE only requires enabling TLS, which is already deployed — the
  WebSocket connections already run over TLS 1.3, so every message is
  encrypted end to end between client and chat servers, and search,
  moderation, and previews keep working exactly as they do today with
  no architectural change

### Answer

B

### Why

E2EE (the Double Ratchet's per-message keys, per Signal's spec)
draws a precise line: everything *metadata-shaped* survives
(routing, sequencing, receipts, ciphertext inboxes), everything
*content-shaped* on the server dies. The senior answer enumerates
the casualties concretely — search becomes an on-device index,
moderation shifts to reports plus metadata signals, new-device
onboarding needs device-to-device key/history transfer — and prices
them against the trust gained. Saying "encryption: yes" without
this bill is the junior tell.

### Why not

- A) Devices are the *least* durable store in the system; the
  encrypted server inbox remains the delivery backbone.
- C) Ordering and receipts operate on envelopes, not contents —
  they survive untouched.
- D) TLS protects hops; the server still decrypts. E2EE's entire
  definition is that it doesn't.

### Probe

Regulators in one market demand lawful-intercept capability. Walk
the actual options — what can you technically offer without
breaking E2EE for everyone, and what can't you?
