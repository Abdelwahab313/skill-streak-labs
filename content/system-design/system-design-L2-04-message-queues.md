---
lesson: system-design-L2-04-message-queues
title: Message queues
skill: system-design
track: async-messaging
level: L2
status: verified
version-pin: none
question-count: 12
updated: 2026-09-26
---

## system-design-L2-04-message-queues-q01

```yaml
id: system-design-L2-04-message-queues-q01
format: mcq
difficulty: 2
tags: [decoupling, async, queues]
source: https://aws.amazon.com/builders-library/avoiding-insurmountable-queue-backlogs/
last-verified: 2026-09-26
status: verified
```

### Stem

An order service calls an email service synchronously, and email-provider
slowness is now failing checkouts. What does putting a queue between them
change?

### Options

- A) Checkout latency and availability stop depending on the email
  service — the order service enqueues and moves on, and email is sent
  when the consumer gets to it
- B) The email service can no longer fail
- C) The two services now share a database, simplifying transactions
- D) Emails are delivered faster, because the queue's buffering accelerates
  the downstream email service by letting it batch messages instead of
  handling one call at a time

### Answer

A

### Why

A queue converts a temporal coupling into a durable handoff: the
producer's success depends only on the enqueue, and downstream slowness
becomes queue depth instead of checkout errors. The cost is asynchrony —
the caller no longer knows the email happened, only that it was
requested — which is the trade every queue introduction makes.

### Why not

- B) The email service fails as before — failures are now retried from
  the queue rather than surfacing in checkout.
- C) Queues remove shared-fate coupling; they certainly don't add a
  shared database.
- D) Queues add a hop; they smooth load, they don't speed up the
  consumer.

## system-design-L2-04-message-queues-q02

```yaml
id: system-design-L2-04-message-queues-q02
format: mcq
difficulty: 2
tags: [visibility-timeout, sqs, at-least-once]
source: https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/sqs-visibility-timeout.html
last-verified: 2026-09-26
status: verified
```

### Stem

In SQS, what happens to a message after a consumer receives it but
before the consumer deletes it?

### Options

- A) It is copied to every other consumer for redundancy
- B) It stays in the queue but is hidden from other consumers for the
  visibility timeout; if not deleted in time, it becomes receivable again
- C) It is locked exclusively to that consumer for as long as the consumer
  process lives, and only a consumer crash releases the lock for
  redelivery
- D) It is removed from the queue permanently at receive time

### Answer

B

### Why

SQS separates *receive* from *delete*: receiving starts a visibility
timeout during which the message is invisible to others, and only an
explicit delete removes it. A consumer that crashes (or just runs past
the timeout) causes redelivery — which is how the queue guarantees
at-least-once processing, and why consumers must be idempotent.

### Why not

- A) Standard queues aim to deliver each message to one consumer at a
  time, not broadcast; fan-out is a topic/subscription pattern.
- C) The lock is a timeout, not a lease-until-death; that's the whole
  crash-recovery mechanism.
- D) Delete-on-receive would silently lose messages whenever a consumer
  crashed mid-work — the failure mode queues exist to prevent.

## system-design-L2-04-message-queues-q03

```yaml
id: system-design-L2-04-message-queues-q03
format: what-breaks
difficulty: 3
tags: [visibility-timeout, duplicate-processing]
source: https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/sqs-visibility-timeout.html
last-verified: 2026-09-26
status: verified
```

### Stem

A consumer's message handler normally takes 5 seconds, but a slow
downstream call occasionally stretches it to 90 seconds. The queue's
visibility timeout is 30 seconds. What breaks?

### Scenario

Messages trigger a payment-confirmation email. Processing time is
usually 5 s, p99.9 is 90 s. Visibility timeout: 30 s. Several consumer
instances poll the same queue.

### Options

- A) The slow messages are deleted automatically at the 30-second mark
- B) Slow messages reappear in the queue while still being processed, a
  second consumer picks them up, and customers get duplicate emails
- C) The queue blocks all other messages behind the slow one
- D) The first consumer is forcibly killed by the queue service

### Answer

B

### Why

When processing outlives the visibility timeout, the message becomes
visible again *while the original consumer is still working on it* —
redelivery isn't an error path, it's the designed behavior. Fixes: size
the timeout to worst-case processing, extend it via heartbeat
(ChangeMessageVisibility) during long work, and make handlers idempotent
because at-least-once delivery makes duplicates inevitable anyway.

### Why not

- A) Timeout expiry re-exposes the message; deletion is only ever done by
  a consumer.
- C) Other messages flow normally — per-message visibility is the point.
- D) Queues have no control over consumer processes; the overlap is
  silent, which is what makes it dangerous.

## system-design-L2-04-message-queues-q04

```yaml
id: system-design-L2-04-message-queues-q04
format: mcq
difficulty: 3
tags: [dead-letter-queue, poison-messages]
source: https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/sqs-dead-letter-queues.html
last-verified: 2026-09-26
status: verified
```

### Stem

What problem does a dead-letter queue solve?

### Options

- A) Messages from crashed producers are recovered from client memory
- B) Consumers that die are automatically restarted
- C) A message that repeatedly fails processing is moved aside after N
  receive attempts, so it stops burning consumer cycles and can be
  inspected, while healthy messages keep flowing
- D) Deleted messages can be restored within a configurable retention
  window, giving operators an undo mechanism for consumers that
  acknowledged and deleted work they had not actually finished

### Answer

C

### Why

A poison message — one that fails deterministically (bad payload, bug in
the handler) — would otherwise cycle forever: receive, fail, timeout,
redeliver. A DLQ policy (maxReceiveCount in SQS's redrive policy) caps
the attempts and diverts the message to a side queue for humans and
alerting. It converts an infinite retry loop into a bounded, observable
failure.

### Why not

- A) Nothing recovers what a producer never successfully sent.
- B) Consumer lifecycle belongs to the orchestrator/supervisor, not the
  queue.
- D) DLQs receive failing messages, not deleted ones; deletion is final.

## system-design-L2-04-message-queues-q05

```yaml
id: system-design-L2-04-message-queues-q05
format: mcq
difficulty: 3
tags: [queue-model, log-model, kafka]
source: https://kafka.apache.org/43/getting-started/introduction/
last-verified: 2026-09-26
status: verified
```

### Stem

What is the key difference between a log-based broker (Kafka) and a
classic message queue (SQS/RabbitMQ) in what happens to a message after
it is consumed?

### Options

- A) Logs delete messages faster to reclaim space
- B) In a log, the message stays in place and consumers just advance
  their own offsets — so it can be re-read and multiple consumer groups
  each get the full stream; in a queue, acknowledged messages are deleted
- C) There is no practical difference — "log" is Kafka marketing vocabulary
  for a queue, and both systems remove a message from storage once every
  registered consumer has acknowledged reading it, differing only in API
  surface
- D) Queues keep messages forever; logs delete on read

### Answer

B

### Why

Kafka retains records for a configured retention period regardless of
consumption; consuming is just moving a per-group offset through an
immutable, ordered log. That enables replay (rewind the offset), multiple
independent consumer groups, and stream processing — capabilities a
delete-on-ack queue structurally cannot offer. The trade: consumers must
manage offsets and ordering is only per-partition.

### Why not

- A) Retention in Kafka is time/size-based policy, unrelated to reads.
- C) The storage model difference drives real capability differences —
  replay and fan-out to many groups.
- D) Exactly inverted on both sides.

## system-design-L2-04-message-queues-q06

```yaml
id: system-design-L2-04-message-queues-q06
format: what-breaks
difficulty: 3
tags: [ordering, standard-queues, fifo]
source: https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/sqs-fifo-queues.html
last-verified: 2026-09-26
status: verified
```

### Stem

A team publishes "account balance updated" events through an SQS
standard queue and applies them in arrival order at the consumer. What
breaks?

### Scenario

Events for the same account can be produced milliseconds apart
(deposit, then withdrawal). SQS standard queues offer best-effort
ordering and at-least-once delivery. Multiple consumers process in
parallel.

### Options

- A) Events for the same account can arrive out of order or duplicated,
  so balances computed by apply-in-arrival-order drift from the truth
- B) The queue rejects events that share an account id
- C) Consumers deadlock waiting for sequence numbers
- D) Ordering is preserved fine, but throughput drops to one message at a
  time because the queue must serialize delivery to keep arrival order

### Answer

A

### Why

Standard queues explicitly trade ordering for throughput: best-effort
ordering plus at-least-once delivery means reordering and duplicates are
normal, and parallel consumers reorder further. If per-key order
matters, use a FIFO queue with the account as the message group id
(ordering within a group), a partitioned log keyed by account — or make
events order-independent (e.g. carry the absolute balance or use
versioned upserts).

### Why not

- B) Queues don't inspect payload semantics like account ids.
- C) Nothing in the design introduces sequence-number coordination —
  that absence is the bug.
- D) There is no ordering-vs-throughput auto-negotiation; you get the
  queue type's semantics.

## system-design-L2-04-message-queues-q07

```yaml
id: system-design-L2-04-message-queues-q07
format: what-breaks
difficulty: 3
tags: [backlog, consumer-lag, capacity]
source: https://aws.amazon.com/builders-library/avoiding-insurmountable-queue-backlogs/
last-verified: 2026-09-26
status: verified
```

### Stem

Producers write 1,000 msg/s; consumers process 800 msg/s. "The queue
will absorb it," says the team. What breaks, and when?

### Scenario

The imbalance is steady, not a spike. Queue storage is effectively
unbounded. Messages trigger user-visible actions (notifications) that
lose value within minutes.

### Options

- A) The queue applies backpressure automatically — once depth crosses an
  internal threshold it throttles producer writes down to the consumers'
  800 msg/s, so the backlog never grows and end-to-end latency stays flat
- B) Old messages are silently reprioritized behind new ones
- C) Nothing breaks — queues exist precisely for this case
- D) The backlog grows by 200 msg/s forever — end-to-end latency climbs
  unboundedly, so the system is soon "up" but delivering notifications
  hours late, and draining requires capacity *above* the input rate

### Answer

D

### Why

Queues absorb *spikes*; a sustained rate mismatch is a capacity deficit
that a buffer only hides. Latency through the queue is backlog divided
by drain rate, and the backlog grows linearly, so every message waits
longer than the one before. Worse, recovery needs consumers to outpace
producers — the AWS Builders' Library warns that asynchronous services
"build up backlogs during outages, leading to long recovery times", with
multi-hour burn-down after the cause is fixed.

### Why not

- A) Most queues (SQS included) don't push back on producers; if you
  want backpressure, you must build it.
- B) FIFO-ish delivery keeps old messages ahead; new messages queue
  behind the stale mountain — arguably worse.
- C) Queues exist for transient bursts and decoupling — not for a
  permanent 25% capacity shortfall.

## system-design-L2-04-message-queues-q08

```yaml
id: system-design-L2-04-message-queues-q08
format: what-breaks
difficulty: 2
tags: [idempotency, at-least-once, duplicates]
source: https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/standard-queues.html
last-verified: 2026-09-26
status: verified
```

### Stem

A billing consumer charges the customer's card for each "order placed"
message it receives from an at-least-once queue. What breaks?

### Scenario

The handler is: receive message → charge card → delete message. The
queue occasionally delivers a message twice (redelivery after a timeout,
or broker-side duplication in a standard queue).

### Options

- A) Duplicate messages crash the consumer, preventing any charge
- B) The queue detects the duplicate charge and rolls it back
- C) The card network rejects the second charge automatically
- D) Some customers get charged twice — at-least-once delivery plus a
  non-idempotent handler equals duplicated side effects

### Answer

D

### Why

"At-least-once" is a contract: duplicates *will* arrive, rarely but
surely, and any side effect that isn't idempotent gets duplicated with
them. The standard fix is an idempotency key (e.g. order id) checked
against a store of processed keys — or passed to a payment API that
deduplicates on it — making the pair (at-least-once delivery +
idempotent handler) behave like effectively-once processing.

### Why not

- A) A duplicate is a perfectly normal-looking message; nothing crashes.
- B) Queues know nothing about consumer side effects.
- C) Card networks happily process two identical charges; payment APIs
  dedupe only when given an idempotency key.

## system-design-L2-04-message-queues-q09

```yaml
id: system-design-L2-04-message-queues-q09
format: mcq
difficulty: 3
tags: [fan-out, pub-sub, topics]
source: https://docs.aws.amazon.com/sns/latest/dg/sns-sqs-as-subscriber.html
last-verified: 2026-09-26
status: verified
```

### Stem

Three teams (search indexing, analytics, email) each need every "product
updated" event, processed at their own pace with their own retries.
Which topology fits?

### Options

- A) One shared queue that all three teams' consumers read from together,
  with each team skipping over messages the other two teams have already
  handled
- B) Each team polls the producer's database for changes
- C) Publish once to a topic; each team subscribes its own queue
  (fan-out), giving each an independent backlog, retry policy, and DLQ
- D) The producer calls each team's API in sequence

### Answer

C

### Why

Topic-to-queues fan-out (SNS→SQS, or one Kafka topic with three consumer
groups) delivers a copy of each event per subscriber while keeping
consumption isolated: one team's outage becomes that team's backlog, not
anyone else's problem. A shared queue is *competing* consumption — each
message goes to whichever team's consumer grabs it, which is the
opposite of "everyone gets everything".

### Why not

- A) Competing consumers split the stream; each team would see roughly a
  third of the events.
- B) Database polling couples teams to the producer's schema and burns
  load; change events exist to avoid it.
- D) Synchronous calls re-couple the producer to three downstream
  availabilities and retry policies — the original problem, tripled.

## system-design-L2-04-message-queues-q10

```yaml
id: system-design-L2-04-message-queues-q10
format: fill-blank
difficulty: 2
tags: [little's-law, queue-latency]
source: https://aws.amazon.com/builders-library/avoiding-insurmountable-queue-backlogs/
last-verified: 2026-09-26
status: verified
```

### Stem

Complete the back-of-envelope rule for how long a newly enqueued message
will wait, given a backlog and a steady consumer drain rate.

### Code

```
wait time ≈ backlog size / ____
```

### Answer

`drain rate` (accepted: `consumer throughput`, `processing rate`,
`consumption rate`)

### Why

A message entering a 240,000-deep backlog drained at 800 msg/s waits
about 300 seconds — the queue-depth-over-throughput estimate (Little's
law in its simplest form). This is the arithmetic behind backlog alarms:
queue *depth* alone is meaningless until divided by drain rate to become
*time*, which is what users experience.

## system-design-L2-04-message-queues-q11

```yaml
id: system-design-L2-04-message-queues-q11
format: order-steps
difficulty: 2
tags: [consume-loop, ack, delete]
source: https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/sqs-visibility-timeout.html
last-verified: 2026-09-26
status: verified
```

### Stem

Order the steps of one safe processing cycle for a consumer of an
at-least-once queue (SQS-style).

### Steps

- A) Receive a message (it becomes invisible to other consumers)
- B) Process the message's work to completion, idempotently
- C) Delete the message from the queue
- D) Poll the queue for available messages

### Answer

D, A, B, C

### Why

Delete-after-processing is the invariant: the message must outlive the
work so a crash between receive and completion leads to redelivery, not
loss. The tempting inversion — delete on receive, then process — turns
every consumer crash into silent message loss. On failure the consumer
simply skips the delete: the visibility timeout expires and the message is
redelivered, so not deleting *is* the retry mechanism.

## system-design-L2-04-message-queues-q12

```yaml
id: system-design-L2-04-message-queues-q12
format: order-steps
difficulty: 3
tags: [dlq, redrive, incident-recovery]
source: https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/sqs-configure-dead-letter-queue-redrive.html
last-verified: 2026-09-26
status: verified
```

### Stem

A consumer bug sent 40,000 messages to the dead-letter queue overnight.
The bug is identified. Order the recovery.

### Steps

- A) Deploy the fixed consumer code
- B) Inspect a sample of DLQ messages to confirm they failed due to the
  bug (not bad payloads)
- C) Redrive the DLQ messages back to the source queue
- D) Monitor that redriven messages now process successfully and the DLQ
  stays empty

### Answer

B, A, C, D

### Why

Diagnose before deploying (the sample tells you it's one bug, not a mix
of poison payloads), fix before redriving (redriving into the broken
consumer just round-trips 40,000 messages back to the DLQ against your
redrive policy), and verify after. DLQ redrive (a built-in SQS
operation) makes step C cheap — the discipline is in the ordering around
it.
