---
lesson: system-design-L3-06-idempotency-retries
title: Idempotency & retries
skill: system-design
track: async-messaging
level: L3
status: verified
version-pin: "none (Stripe engineering blog; AWS Builders' Library; Kafka design docs — verified 2026-09-18)"
question-count: 12
updated: 2026-09-26
---

## system-design-L3-06-idempotency-retries-q01

```yaml
id: system-design-L3-06-idempotency-retries-q01
format: mcq
difficulty: 3
tags: [idempotency-keys, payments]
source: https://stripe.com/blog/idempotency
last-verified: 2026-09-26
status: verified
```

### Stem

A mobile client calls `POST /charges` and the connection drops after the
server processed the charge but before the response arrived. The client
retries. How does an idempotency key make this retry safe?

### Options

- A) The server hashes the full request body and rejects any
  byte-identical request that arrives within a dedup window, treating
  identical payloads as automatic retries of one operation
- B) The retry is routed to the same server instance, which remembers the
  in-flight request
- C) The key encrypts the request so the payment network deduplicates it
- D) The client sends the same client-generated unique key on both
  attempts; the server, seeing the key already completed, replays the
  stored response instead of charging again

### Answer

D

### Why

The failure mode is "executed but unacknowledged" — only the client knows
it's retrying, and only a client-chosen stable identifier ties the two
attempts together. The server records the result keyed by the
idempotency key and returns the cached response of the first successful
execution on subsequent attempts (Stripe: Idempotency-Key header).

### Why not

- A) Body-hashing misfires both ways: legitimate identical requests
  (two $5 top-ups) get merged, and any changed field defeats the dedup.
- B) Instance affinity dies with the instance; the state must live in a
  shared store to survive exactly the failures retries exist for.
- C) Idempotency is server bookkeeping, not cryptography.

## system-design-L3-06-idempotency-retries-q02

```yaml
id: system-design-L3-06-idempotency-retries-q02
format: mcq
difficulty: 3
tags: [http-semantics, idempotency]
source: https://stripe.com/blog/idempotency
last-verified: 2026-09-26
status: verified
```

### Stem

Per HTTP semantics, which method pairing correctly separates "safe to
blindly retry" from "needs an idempotency mechanism"?

### Options

- A) GET and POST are idempotent; PUT is not
- B) DELETE is unsafe to retry because the second call returns 404
- C) POST is idempotent when the body is unchanged
- D) PUT and DELETE are idempotent by definition; POST is not, which is
  why POST endpoints with side effects need explicit idempotency keys

### Answer

D

### Why

PUT replaces a resource with the given representation and DELETE removes
it — applying either twice converges to the same state; POST "create/
process" semantics create a new effect per call, so retrying POST needs a
key that lets the server recognize the duplicate (Stripe, citing HTTP
method semantics).

### Why not

- A) POST is the canonical non-idempotent method — this reverses the
  rule.
- B) A 404 on second DELETE is a different *response*, but the resource
  *state* is identical — idempotency is about state, not status codes.
- C) Identical bodies still create two orders/charges; the server can't
  tell a retry from a repeat purchase without a key.

## system-design-L3-06-idempotency-retries-q03

```yaml
id: system-design-L3-06-idempotency-retries-q03
format: what-breaks
difficulty: 3
tags: [timeout-ambiguity, duplicate-writes]
source: https://stripe.com/blog/idempotency
last-verified: 2026-09-26
status: verified
```

### Stem

An internal billing client treats any timeout as "the operation did not
happen" and re-submits the invoice-creation call, which has no
idempotency handling.

### Scenario

During a period of elevated server latency (requests succeed slowly),
what shows up in the data?

### Options

- A) Missing invoices, because the server detects the dropped connection
  and rolls back any work the timed-out request had already managed to
  commit
- B) Duplicate invoices: a timeout is an *unknown* outcome, and under
  slowness most timed-out requests actually completed after the client
  gave up
- C) Corrupted invoices merging fields from both attempts
- D) Delayed but otherwise correct invoices

### Answer

B

### Why

A client timeout severs the response path, not the server's execution —
during latency (not error) episodes, the first attempt usually finishes.
Interpreting "no answer" as "no effect" is the classic distributed-
systems fallacy; the safe interpretations are "retry with the same
idempotency key" or "query before retrying" (Stripe: retries exist
because the client "couldn't get the result").

### Why not

- A) Servers don't roll back completed work because the socket closed.
- C) Two inserts don't merge; they coexist — which is the problem.
- D) "Delayed but correct" is what idempotency would have bought.

## system-design-L3-06-idempotency-retries-q04

```yaml
id: system-design-L3-06-idempotency-retries-q04
format: fill-blank
difficulty: 3
tags: [backoff, jitter]
source: https://aws.amazon.com/builders-library/timeouts-retries-and-backoff-with-jitter/
last-verified: 2026-09-26
status: verified
```

### Stem

Name the technique in the last comment — the randomization AWS
recommends adding to exponential backoff so clients don't retry in
synchronized waves.

### Code

```python
def retry_delay(attempt, base=0.1, cap=20):
    exp = min(cap, base * 2 ** attempt)   # exponential backoff, capped
    return random.uniform(0, exp)          # spread the wave: full ____
```

### Answer

`jitter`

### Why

Exponential backoff alone keeps failed clients on identical schedules, so
they return in synchronized bursts that re-overload a recovering service;
randomizing each delay across the whole backoff window decorrelates the retries and flattens the load spike (AWS Builders'
Library: Timeouts, retries, and backoff with jitter).

## system-design-L3-06-idempotency-retries-q05

```yaml
id: system-design-L3-06-idempotency-retries-q05
format: what-breaks
difficulty: 3
tags: [retry-storm, synchronized-retries]
source: https://aws.amazon.com/builders-library/timeouts-retries-and-backoff-with-jitter/
last-verified: 2026-09-26
status: verified
```

### Stem

A dependency blips for 5 seconds. Ten thousand clients all use
exponential backoff — 1 s, 2 s, 4 s, 8 s — with no randomization.

### Scenario

The dependency comes back healthy at t=5 s. What does its traffic graph
look like afterward?

### Options

- A) A single spike at t=5 s, then normal traffic
- B) Synchronized spikes at the shared backoff deadlines (t=8 s, 16 s…),
  each a compressed replay of the full client population — waves that
  can knock the service back over
- C) A smooth ramp back to normal as clients trickle in, because the
  exponential spacing naturally spreads the ten thousand pending retries
  across the minute that follows the recovery
- D) Constant doubled load until every client succeeds once

### Answer

B

### Why

Identical deterministic schedules turn a shared failure instant into
shared retry instants: the whole cohort arrives within milliseconds of
each backoff boundary, so peak load is unchanged by the backoff — only
postponed. Jitter exists to smear those spikes into an even arrival rate
(AWS Builders' Library).

### Why not

- A) Clients aren't watching the service; they wake on their own timers,
  which all fire together later.
- C) The smooth ramp is the *jittered* outcome, absent here.
- D) Backoff spaces retries out over time; load between waves is low —
  the problem is the peaks, not the average.

## system-design-L3-06-idempotency-retries-q06

```yaml
id: system-design-L3-06-idempotency-retries-q06
format: mcq
difficulty: 4
tags: [retry-amplification, layered-retries]
source: https://aws.amazon.com/builders-library/timeouts-retries-and-backoff-with-jitter/
last-verified: 2026-09-26
status: verified
```

### Stem

A request path is browser → API gateway → order service → database
client, and each of the three calling layers independently retries up to
3 times on failure. During a database brownout, how many database
attempts can one user click generate?

### Options

- A) Up to 27: retries multiply across layers (3 × 3 × 3), so per-layer
  "just 3 retries" compounds into an amplification attack on the lowest
  layer
- B) Up to 9: retries at different layers alternate rather than multiply,
  since each layer pauses its own attempts while any lower layer is
  still retrying
- C) Up to 6: retries sum across layers
- D) Exactly 3: only the layer nearest the failure retries

### Answer

A

### Why

Each upper-layer retry replays the *entire* subtree beneath it, so
attempt counts multiply layer by layer — the deepest dependency takes the
product, at exactly the moment it's least able to serve. The standard
prescription: retry at a single layer (usually closest to the failure or
at the top), and cap total work with retry budgets/token buckets (AWS
Builders' Library).

### Why not

- B) Layers don't coordinate alternation; every gateway retry re-runs
  the service's full retry loop.
- C) Summing assumes each layer retries the backend directly; the
  topology is nested, hence multiplicative.
- D) Nothing suppresses upper layers' retries automatically — that
  discipline is a design decision, not a default.

## system-design-L3-06-idempotency-retries-q07

```yaml
id: system-design-L3-06-idempotency-retries-q07
format: what-breaks
difficulty: 4
tags: [retry-budget, metastable-failure]
source: https://aws.amazon.com/builders-library/timeouts-retries-and-backoff-with-jitter/
last-verified: 2026-09-26
status: verified
```

### Stem

A service normally runs at 70% capacity. Its clients retry every failure
up to 2 extra times with no retry budget. A deploy briefly cuts capacity
by a third.

### Scenario

The deploy is rolled back and full capacity restored, yet the service
stays saturated and error rates stay high. Why?

### Options

- A) Clients cached the error responses and keep re-requesting them
- B) Connection pools on the clients were exhausted during the brownout
  and never recover on their own — every pool in the fleet must be
  flushed by restarting the client processes before traffic can
  normalize, which the rollback did not do
- C) Retry load is self-sustaining: failures generate retries, which keep
  the service over capacity, which generates more failures — the system
  is stuck in a metastable state that first-attempt load alone wouldn't
  cause
- D) The rollback reintroduced the original bug

### Answer

C

### Why

At 3 attempts per failed request, offered load approaches 3× during
distress; 70% × 3 > 100%, so even at full capacity the retry-inflated
demand exceeds service rate and failure begets failure with no external
trigger left. Retry budgets/token buckets (stop retrying when the recent
failure rate is high) and load shedding break the loop (AWS Builders'
Library: uncontrolled retries amplify overload).

### Why not

- A) Clients re-request because attempts fail now, not because of cached
  errors.
- B) Pool exhaustion is a possible *symptom*; the sustaining mechanism is
  the retry feedback loop.
- D) The premise says capacity is restored; the sustained overload is
  arithmetic, not a bug.

## system-design-L3-06-idempotency-retries-q08

```yaml
id: system-design-L3-06-idempotency-retries-q08
format: order-steps
difficulty: 3
tags: [idempotency-keys, server-design]
source: https://www.ietf.org/archive/id/draft-ietf-httpapi-idempotency-key-header-07.txt
last-verified: 2026-09-28
status: verified
```

### Stem

Order the server-side handling of a mutating API request protected by an
idempotency key, when two retries of the same request can arrive at once.

### Steps

- A) Read the Idempotency-Key header from the request
- B) Atomically claim the key: insert it as in-progress under a unique
  constraint
- C) On a conflict, return the stored response, or 409 while the first
  request is still in progress
- D) On a successful claim, execute the operation and store its response
  on the claimed row
- E) Return the response; later retries with this key now take the
  conflict path

### Answer

A, B, C, D, E

### Why

The claim must precede execution and be a single atomic write. A separate
"look up, then execute" lets two concurrent retries both miss the lookup and
both execute. With a unique-constraint insert, exactly one request wins the
claim, and the other conflicts. The draft has a retry that arrives "while
the original request is still being processed" answered with "HTTP 409".
Stripe prunes keys once they are "at least 24 hours old", which bounds the
store.

## system-design-L3-06-idempotency-retries-q09

```yaml
id: system-design-L3-06-idempotency-retries-q09
format: mcq
difficulty: 4
tags: [kafka-idempotent-producer, dedup]
source: https://kafka.apache.org/41/design/design/
last-verified: 2026-09-26
status: verified
```

### Stem

With `enable.idempotence=true`, a Kafka producer's send is acknowledged
but the ack is lost, so the producer resends the batch. Why does the
partition not end up with duplicates?

### Options

- A) The producer reads the partition tail before resending to check
- B) The broker holds resends in a buffer until the original expires
- C) The consumer library deduplicates by message checksum on read
- D) The broker tracks each producer ID's sequence numbers per partition
  and discards a resent batch whose sequence it has already appended

### Answer

D

### Why

Idempotence is enforced broker-side: each producer session gets a PID,
every batch carries a per-partition sequence number, and the broker
accepts a batch only in sequence — a retry of an already-appended batch
is acknowledged again but not re-appended (Kafka design: exactly-once
via idempotent producer). Dedup at the source beats dedup by every
downstream reader.

### Why not

- A) Read-before-resend is racy (another batch may land between read and
  send) and defeats pipelining.
- B) Buffering resends would still double-append after expiry; ordering
  logic, not delay, provides the guarantee.
- C) Consumer-side checksum dedup doesn't exist as a built-in and would
  cost every consumer forever.

## system-design-L3-06-idempotency-retries-q10

```yaml
id: system-design-L3-06-idempotency-retries-q10
format: what-breaks
difficulty: 4
tags: [idempotency-keys, key-scoping]
source: https://docs.stripe.com/api/idempotent_requests
last-verified: 2026-09-26
status: verified
```

### Stem

A checkout client generates its idempotency key as `user_id + cart_id`
(no random component) and sends it on every payment attempt.

### Scenario

A customer's payment fails on a declined card. They switch to a valid
card and pay again for the same cart. What can go wrong?

### Options

- A) The attempt with a different body carries the *same* key, so the
  server treats it as a retry of the first attempt and replays the decline
  (or rejects the changed parameters) instead of charging the new card
- B) The key collides with another user's key
- C) The second attempt succeeds but is recorded under the first card,
  because the idempotency store keeps the original request body and only
  ever overwrites the stored response field
- D) The server charges both cards to be safe

### Answer

A

### Why

An idempotency key identifies *one logical operation attempt*, not a
business entity: deriving it purely from stable identifiers makes
semantically different requests (new card, new amount) look like
retries. Correct scoping: a fresh random key per new logical operation,
reused only for retries of exactly that operation — which is why Stripe
suggests "V4 UUIDs, or another random string" as keys. Stripe's own layer
"compares incoming parameters to those of the original request and errors
if they're not the same": the new card is refused either way.

### Why not

- B) The key embeds user_id; cross-user collision isn't the flaw here.
- C) The server doesn't execute the second attempt at all; there's
  nothing to misrecord.
- D) A reused key returns the stored response (or an error); it never
  executes twice — the bug is under-execution, not double-charging.

## system-design-L3-06-idempotency-retries-q11

```yaml
id: system-design-L3-06-idempotency-retries-q11
format: mcq
difficulty: 3
tags: [timeouts, latency-percentiles]
source: https://aws.amazon.com/builders-library/timeouts-retries-and-backoff-with-jitter/
last-verified: 2026-09-26
status: verified
```

### Stem

A team must set a client timeout for a downstream call whose latency is
p50 = 20 ms, p99 = 150 ms, p99.9 = 400 ms. Which choice reflects sound
timeout practice?

### Options

- A) 30 seconds, to be certain that no legitimate request is ever cut off
  — an occasional slow call is always cheaper than a single false timeout
  on a healthy request
- B) No timeout — retries handle failures anyway
- C) At the percentile matching an acceptable false-timeout rate (p99.9,
  ~400 ms): rare slow calls finish while hung calls free resources
- D) Exactly the p50, so the average request is protected

### Answer

C

### Why

A timeout below real latency percentiles converts healthy slow requests
into failures and retries (adding load); one far above ties up
connections and threads on genuinely hung calls. Anchoring to measured
tail latency with margin balances false timeouts against resource
occupancy. Amazon's practice: "choose an acceptable rate of false timeouts
(such as 0.1%)", then use "the corresponding latency percentile on the
downstream service (p99.9 in this example)", adding padding when p99.9 sits
close to p50 (AWS Builders' Library).

### Why not

- A) Multi-second hangs multiplied by concurrency exhaust pools long
  before 30 s elapses.
- B) Without a timeout, a hung dependency accumulates in-flight requests
  until the caller itself falls over.
- D) A p50 timeout fails half of all requests by construction.

## system-design-L3-06-idempotency-retries-q12

```yaml
id: system-design-L3-06-idempotency-retries-q12
format: order-steps
difficulty: 3
tags: [retry-design, client-resilience]
source: https://aws.amazon.com/builders-library/timeouts-retries-and-backoff-with-jitter/
last-verified: 2026-09-26
status: verified
```

### Stem

Order the decision sequence of a well-behaved client handling a failed
call to a downstream service.

### Steps

- A) The call fails or exceeds its timeout
- B) Classify the failure: retryable (timeout, throttle, 5xx) or not
  (validation error, auth failure)
- C) Check the retry budget/attempt cap before scheduling another try
- D) Wait for an exponentially increasing, jittered, capped delay
- E) Re-issue the request with the same idempotency key, or surface the
  error if budget is exhausted

### Answer

A, B, C, D, E

### Why

Classification comes first — retrying a 400 wastes budget and can't
succeed; the budget check precedes the wait so a storm is capped by
policy, not luck; jittered backoff decorrelates the cohort; and reusing
the idempotency key is what makes the re-issue safe against the
"executed but unacknowledged" case (AWS Builders' Library; Stripe).
