---
lesson: system-design-L4-05-delivery-semantics
title: Exactly-once & delivery semantics
skill: system-design
track: async-messaging
level: L4
status: verified
version-pin: none
question-count: 12
updated: 2026-09-26
---

## system-design-L4-05-delivery-semantics-q01

```yaml
id: system-design-L4-05-delivery-semantics-q01
format: mcq
difficulty: 4
tags: [delivery-semantics, definitions]
source: https://kafka.apache.org/43/design/design/
last-verified: 2026-09-26
status: verified
```

### Stem

What single implementation decision separates at-most-once from
at-least-once delivery on the consumer side of a log-based system?

### Options

- A) Whether messages carry sequence numbers
- B) Whether the broker replicates messages to multiple nodes — with
  replication a message survives a broker crash and is redelivered, while
  an unreplicated broker silently drops in-flight messages
- C) Whether the consumer commits its position before or after
  processing — commit-first risks losing messages on crash
  (at-most-once); process-first risks reprocessing them
  (at-least-once)
- D) Whether the consumer polls or is pushed to

### Answer

C

### Why

Kafka's semantics documentation reduces the choice to exactly this
ordering: save offset then process, and a crash between the two loses
the in-flight batch; process then save offset, and the same crash
replays it. Every messaging system has an equivalent knob (ack before
vs after handling). The impossibility of doing both atomically —
position update and side effect live in different systems — is where
all the exactly-once machinery in this lesson begins.

### Why not

- A) Sequence numbers enable dedup but don't decide the loss/duplicate
  trade by themselves.
- B) Replication governs durability of stored messages, not delivery
  semantics to consumers.
- D) Push vs poll changes flow control, not crash semantics.

## system-design-L4-05-delivery-semantics-q02

```yaml
id: system-design-L4-05-delivery-semantics-q02
format: mcq
difficulty: 5
tags: [two-generals, impossibility]
source: https://arxiv.org/abs/2001.04235
last-verified: 2026-09-26
status: verified
```

### Stem

Why is exactly-once *delivery* (as opposed to exactly-once
*processing effect*) impossible between two parties over an unreliable
network?

### Options

- A) Clock skew prevents agreeing on delivery timestamps
- B) Acknowledgments are messages too: the sender can never
  distinguish "message lost" from "ack lost", so it must either
  resend (risking duplicates) or not (risking loss) — no finite
  protocol closes the uncertainty, as the Two Generals problem
  formalizes
- C) It is possible, but only with TCP
- D) Networks are too slow for the required handshakes

### Answer

B

### Why

The Two Generals argument ("impossible to guarantee agreement between
two processes across an unreliable message-passing channel if even a
single message can be lost"): any protocol's final message might be
lost, and its sender cannot know whether it arrived, so certainty
about mutual state is unreachable over a lossy channel. Applied to
messaging: after a timeout the producer faces the same
resend-or-not dilemma at every retry depth. Practical systems
therefore stop chasing delivery-exactly-once and build
*effect*-exactly-once: at-least-once delivery composed with
deduplication or idempotent application — which is precisely what
Kafka's idempotent producer and transactional consumer machinery
implement.

### Why not

- A) The impossibility holds with perfect clocks; time is not the
  issue.
- C) TCP gives reliable ordering *within* a connection while it
  lives; crashes and reconnects reintroduce the ambiguity at the
  application layer.
- D) The barrier is information-theoretic, not performance.

## system-design-L4-05-delivery-semantics-q03

```yaml
id: system-design-L4-05-delivery-semantics-q03
format: mcq
difficulty: 4
tags: [idempotent-producer, kafka, dedup]
source: https://kafka.apache.org/43/design/design/
last-verified: 2026-09-26
status: verified
```

### Stem

Kafka's idempotent producer (`enable.idempotence`, default `true` in the
Kafka 4.3 producer configs) prevents duplicates from producer retries. How?

### Options

- A) Each producer gets an id and stamps records with per-partition
  sequence numbers; the broker accepts each sequence exactly once, so
  a retried batch that already landed is acknowledged without being
  appended again
- B) The producer waits long enough that retries are never needed
- C) The broker hashes record contents and drops any byte-identical
  message that arrives within the producer's retry window, so a resent
  batch whose payload matches one already appended is discarded before
  it reaches the log
- D) Retried records go to a special dedup topic that consumers merge

### Answer

A

### Why

The producer-id + sequence-number scheme makes the broker's append
idempotent per (producer, partition): a retry after a lost ack
carries an already-seen sequence and is deduplicated at the log,
closing the ambiguous-ack window that made producer retries unsafe.
Scope matters at L4: it covers retries within one producer session to
one partition — cross-session and cross-partition atomicity require
the separate transactions mechanism, and consumer-side duplicates are
untouched by it.

### Why not

- B) No finite wait resolves an ambiguous ack — that is the Two
  Generals impossibility.
- C) Content hashing would wrongly drop legitimately identical
  records (two real $10 deposits).
- D) No such topic exists; dedup happens at the partition log itself.

## system-design-L4-05-delivery-semantics-q04

```yaml
id: system-design-L4-05-delivery-semantics-q04
format: mcq
difficulty: 5
tags: [kafka-transactions, read-process-write]
source: https://kafka.apache.org/43/design/design/
last-verified: 2026-09-26
status: verified
```

### Stem

Kafka transactions provide exactly-once semantics for which workload
shape, and by what mechanism?

### Options

- A) Read-process-write pipelines within Kafka: the consumed offsets
  and produced output records commit atomically in one transaction,
  and downstream consumers in `read_committed` mode see either all of
  a transaction's records or none
- B) Delivery to end-user devices over unreliable mobile networks
- C) Any consumer whose side effects go to an external database — the
  transaction coordinator enlists the database connection alongside the
  offset commit, so the rows written and the offsets advanced always
  commit or abort together as one unit
- D) All workloads, replacing the need for idempotent consumers
  everywhere

### Answer

A

### Why

The transactional API makes "advance my input position" and "emit my
outputs" — both of which are writes to Kafka logs — atomic: the
offset-and-effect pair that cannot be atomic when the two live in
different systems. Inside Kafka's boundary they *do* live in one
system, so stream processing (Kafka Streams pipelines) gets true
exactly-once processing. Outside that boundary — a consumer writing
to Postgres or calling a payment API — Kafka transactions cannot
help; those effects need the outbox/idempotency patterns, because the
external system doesn't participate in Kafka's commit.

### Why not

- B) Device delivery re-enters Two Generals territory; no broker
  feature crosses it.
- C) External stores are outside the transaction; that boundary is
  the whole caveat.
- D) The scope is Kafka-to-Kafka; effects elsewhere still require
  consumer-side idempotency.

## system-design-L4-05-delivery-semantics-q05

```yaml
id: system-design-L4-05-delivery-semantics-q05
format: what-breaks
difficulty: 4
tags: [offset-commit, rebalance, duplicates]
source: https://kafka.apache.org/43/design/design/
last-verified: 2026-09-26
status: verified
```

### Stem

A Kafka consumer processes a batch, writes results to a database,
then commits offsets — but a group rebalance strikes between the
database write and the offset commit. What breaks?

### Scenario

The partition is reassigned to another consumer, which resumes from
the last *committed* offset. The database writes are plain inserts
with generated primary keys.

### Options

- A) The new consumer skips ahead past the unprocessed messages
- B) The rebalance waits until all in-flight offsets are committed — the
  group coordinator pauses reassignment until every member has flushed
  its pending commits, so the new owner resumes exactly where processing
  stopped
- C) The database rolls back the first consumer's writes
  automatically
- D) The new consumer reprocesses the uncommitted batch and inserts
  duplicate rows — at-least-once delivery did its job, but the
  non-idempotent database write turned redelivery into data
  corruption

### Answer

D

### Why

Process-then-commit is the correct loss-avoiding order, and its known
cost is replay after rebalances and crashes — the design *requires*
the effect side to absorb duplicates. Generated-key inserts absorb
nothing: each replay mints new rows. Fixes make the write idempotent:
natural keys derived from the message (topic-partition-offset or a
business id) with upsert/ON CONFLICT semantics, or transactional
outbox-style dedup tables. The rule: delivery semantics are chosen at
the consumer loop, but *enforced* at the effect.

### Why not

- A) Resuming from the committed offset means re-reading, not
  skipping — skipping would be at-most-once.
- B) Rebalances don't await in-flight work beyond the configured
  callbacks; the window is real.
- C) Kafka and the database share no transaction; nothing rolls back.

## system-design-L4-05-delivery-semantics-q06

```yaml
id: system-design-L4-05-delivery-semantics-q06
format: what-breaks
difficulty: 4
tags: [dedup-window, sqs-fifo, limits]
source: https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/FIFO-queues-exactly-once-processing.html
last-verified: 2026-09-26
status: verified
```

### Stem

A team relies on SQS FIFO's content-based deduplication as their sole
protection against duplicate order submissions. A network issue
causes a client to resubmit an order 6 minutes after the original.
What breaks?

### Scenario

SQS FIFO deduplicates messages sharing a deduplication id within a
5-minute deduplication interval (documented, checked 2026-09-19).
Both submissions carry identical content, hence identical
content-derived dedup ids.

### Options

- A) Nothing — content-based dedup is permanent for identical
  payloads
- B) FIFO ordering prevents the duplicate from being consumed — within a
  message group the queue delivers each payload once, in sequence, and a
  later message with identical content is recognized as a repeat of an
  earlier position and held back from consumers
- C) The queue rejects the second message with an error the client
  sees
- D) The 6-minute resubmission falls outside the 5-minute
  deduplication window and is delivered as a new message — broker
  dedup is a bounded-window optimization, not an end-to-end
  guarantee, so the consumer still needs business-level idempotency

### Answer

D

### Why

Every broker dedup mechanism has a horizon — SQS FIFO's is five
minutes, Kafka's idempotent producer is scoped to a producer session
— because remembering every id forever is unbounded state. Duplicates
arriving outside the horizon (client retries after long outages,
replayed batches, restored backups) sail through. End-to-end
protection therefore lives at the terminal effect: an idempotency key
in the orders table. Broker dedup reduces duplicate *frequency*;
only effect-level idempotency changes duplicate *consequences*.

### Why not

- A) The documentation bounds the interval explicitly; "permanent" is
  the misreading that causes this incident.
- B) Ordering sequences distinct messages; it has no opinion on
  whether two messages represent one intent.
- C) Deduplicated messages are silently accepted-and-dropped within
  the window; outside it, accepted-and-delivered — no error either
  way.

## system-design-L4-05-delivery-semantics-q07

```yaml
id: system-design-L4-05-delivery-semantics-q07
format: what-breaks
difficulty: 4
tags: [idempotent-effects, natural-idempotency]
source: https://docs.stripe.com/api/idempotent_requests
last-verified: 2026-09-26
status: verified
```

### Stem

A shipment-events consumer performs four side effects per message,
with no dedup bookkeeping anywhere. A rebalance causes every message
to be delivered twice. Which effect survives unscathed?

### Scenario

Per "shipped" event the consumer: sets `order.status = 'shipped'`
(keyed by order id), appends a row to a shipments audit log,
increments the customer's loyalty points by 50, and sends a
shipment-notification email. Each message now arrives exactly twice.

### Options

- A) Appending one row per event to the shipments audit log
- B) Setting `order.status = 'shipped'` keyed by order id
- C) Incrementing the customer's loyalty points by 50
- D) Sending a shipment-notification email

### Answer

B

### Why

An absolute-state write ("set to X") converges under any number of
applications — replay produces the same final state. Deltas
(increment), appends, and external actions (email) each accumulate
per duplicate and need an explicit dedup layer (processed-message
table, idempotency key at the provider). Designing messages to carry
*target state* rather than *change* is the cheapest exactly-once
strategy available, because it makes the arithmetic of duplicates
disappear rather than managing it.

### Why not

- A) Each replayed append is another row; audit logs need a unique
  message-id constraint to dedup.
- C) +50 twice is +100 — increments are the canonical
  duplicate-sensitive effect.
- D) The recipient's inbox is an append-only log you don't control;
  dedup must happen before sending.

## system-design-L4-05-delivery-semantics-q08

```yaml
id: system-design-L4-05-delivery-semantics-q08
format: what-breaks
difficulty: 5
tags: [dedup-store, atomicity, check-then-act]
source: https://kafka.apache.org/43/design/design/
last-verified: 2026-09-26
status: verified
```

### Stem

To deduplicate, a consumer checks a Redis set for the message id,
skips if present, otherwise processes (writes to Postgres) and then
adds the id to Redis. What breaks?

### Scenario

The check, the database write, and the Redis set-add are three
separate operations. The consumer can crash between any two. Redis
and Postgres share no transaction.

### Options

- A) Redis expires the ids, which is the only flaw
- B) A crash after the Postgres write but before the Redis add leaves
  the message processed-but-unrecorded — the redelivery passes the
  check and processes again; check-then-act dedup is only sound when
  the dedup record and the effect commit atomically (same database,
  one transaction, e.g. a processed_ids table in Postgres)
- C) Nothing — the check window is too small to matter
- D) The fix is to add the Redis id before processing instead

### Answer

B

### Why

Splitting the dedup marker from the effect recreates the original
dual-write problem one level down: the marker and the effect can
diverge in either direction. Marker-after-effect duplicates on crash
(shown); marker-before-effect *loses* messages (crash after marking,
before processing — redelivery is skipped as "done"). The sound
construction puts both in one atomic commit: insert into
processed_ids and apply the effect in the same Postgres transaction,
so the marker exists if and only if the effect does. Cross-system
dedup stores can only approximate this.

### Why not

- A) TTL expiry is a second, additional horizon problem (the same
  bounded-window issue as broker dedup), not the core atomicity flaw.
- C) At redelivery rates times fleet size, "small windows" are daily
  events.
- D) That swaps duplicate-on-crash for loss-on-crash — strictly worse
  for most workloads.

## system-design-L4-05-delivery-semantics-q09

```yaml
id: system-design-L4-05-delivery-semantics-q09
format: mcq
difficulty: 4
tags: [at-most-once, use-cases, semantics-choice]
source: https://kafka.apache.org/43/design/design/
last-verified: 2026-09-26
status: verified
```

### Stem

For which workload is at-most-once delivery (accept loss, never
duplicate) the *correct* choice rather than a compromise?

### Options

- A) Payment instructions between banking systems
- B) Password-reset emails
- C) High-frequency metrics/telemetry samples where a lost data point
  is invisible in aggregate but processing cost per message matters
- D) Inventory decrements in an order pipeline, where applying a decrement
  twice would corrupt stock counts, so occasionally dropping one is the
  safer failure

### Answer

C

### Why

Delivery semantics are a per-workload cost/consequence decision, not
a virtue ladder with exactly-once at the top. Frequent, redundant,
aggregate-consumed data (metrics, presence pings, live cursors)
tolerates gaps by construction — the next sample arrives in seconds —
while dedup bookkeeping for millions of messages/second is real cost
for zero benefit. The interview-grade skill is matching semantics to
consequence: loss-tolerant/duplicate-cheap → at-most-once;
loss-intolerant → at-least-once plus idempotency; both-intolerant
*within one system's boundary* → transactional machinery.

### Why not

- A) Lost payment instructions are unreconciled money — the
  loss-intolerant extreme.
- B) A lost reset email is a locked-out user and a support ticket;
  retry-with-dedup fits better.
- D) Lost decrements silently oversell inventory.

## system-design-L4-05-delivery-semantics-q10

```yaml
id: system-design-L4-05-delivery-semantics-q10
format: fill-blank
difficulty: 4
tags: [effective-exactly-once, composition]
source: https://kafka.apache.org/43/design/design/
last-verified: 2026-09-26
status: verified
```

### Stem

Complete the standard composition that yields exactly-once *effects*
across system boundaries where exactly-once *delivery* is impossible.

### Code

```
at-least-once delivery + ____ consumers = effectively-once processing
```

### Answer

`idempotent` (accepted: `deduplicating`, `idempotent/deduplicating`)

### Why

This equation is the industry's answer to the Two Generals
impossibility: guarantee the message arrives (retry until acked,
accepting duplicates), then make duplicate application harmless
(absolute-state writes, unique-key upserts, processed-id tables
committed atomically with effects). Each half is achievable alone;
their composition delivers what neither can promise separately. Every
pattern in this lesson — outbox relays, Kafka's producer dedup,
Stripe's idempotency keys — is an instantiation of one side of it.

## system-design-L4-05-delivery-semantics-q11

```yaml
id: system-design-L4-05-delivery-semantics-q11
format: order-steps
difficulty: 4
tags: [idempotent-consumer, transaction-order]
source: https://microservices.io/patterns/data/transactional-outbox.html
last-verified: 2026-09-26
status: verified
```

### Stem

Order the operations of a correctly implemented idempotent consumer
whose effects go to a relational database.

### Steps

- A) Receive the message and extract its unique message/business id
- B) Begin a database transaction
- C) Insert the id into the processed-messages table (unique
  constraint); if the insert conflicts, roll back and acknowledge —
  it is a duplicate
- D) Apply the business effect (update rows) in the same transaction,
  then commit
- E) Acknowledge the message to the broker

### Answer

A, B, C, D, E

### Why

The load-bearing choices: dedup check and effect inside *one*
transaction (the unique-constraint insert is simultaneously check and
claim, immune to check-then-act races and crashes — the split-marker
flaw of a separate dedup store, solved), and broker acknowledgment strictly *after* commit — an ack
before commit that precedes a crash loses the message
(at-most-once by accident). A crash after commit but before ack
causes redelivery, which the constraint then swallows: every failure
path lands on "processed exactly once, acknowledged eventually".

## system-design-L4-05-delivery-semantics-q12

```yaml
id: system-design-L4-05-delivery-semantics-q12
format: order-steps
difficulty: 5
tags: [end-to-end, pipeline-audit, semantics-review]
source: https://kafka.apache.org/43/design/design/
last-verified: 2026-09-26
status: verified
```

### Stem

You must audit a pipeline (API → outbox → broker → consumer →
database → email provider) for end-to-end duplicate safety. Order the
audit.

### Steps

- A) Enumerate every hop and classify each link's delivery guarantee
  (at-most/at-least-once) and dedup horizon
- B) Identify every terminal side effect (database rows, emails) and
  whether it is naturally idempotent, dedup-protected, or exposed
- C) Trace each ambiguous-failure window (crash between X and Y) and
  determine which effect duplicates or disappears
- D) Fix the exposed effects at their strongest available layer
  (atomic dedup-with-effect, provider idempotency keys)
- E) Inject failures (kill consumers mid-batch, force redeliveries)
  and verify effects stay single

### Answer

A, B, C, D, E

### Why

The audit moves from map (links and their guarantees) to
consequences (effects and their exposure) to mechanism (the specific
crash windows — where the real bugs live) to remediation to *proof*.
Step E is what separates believed-idempotent from
tested-idempotent: redelivery is easy to simulate and chaos-testing
the consumer loop is the cheapest way to find the window everyone
reasoned past. End-to-end thinking is the point — any single
unprotected terminal effect (usually the email) undoes every
guarantee upstream of it.
