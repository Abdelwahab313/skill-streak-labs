---
lesson: system-design-L3-04-event-driven
title: Event-driven architecture
skill: system-design
track: async-messaging
level: L3
status: verified
version-pin: "none (Kafka 4.1 design docs; SQS & Debezium docs, verified 2026-09-18)"
question-count: 12
updated: 2026-09-26
---

## system-design-L3-04-event-driven-q01

```yaml
id: system-design-L3-04-event-driven-q01
format: mcq
difficulty: 3
tags: [log-vs-queue, replay]
source: https://kafka.apache.org/41/design/design/
last-verified: 2026-09-26
status: verified
```

### Stem

A new fraud-detection service must reprocess the last 7 days of order
events that an existing service already consumed. The events flow through
either Kafka or SQS. Which infrastructure property decides whether this
is possible?

### Options

- A) Kafka is a retained log where consumers track their own offsets, so
  a new consumer group replays history; SQS deletes messages once a
  consumer processes them
- B) Both support replay if the producer resends the events
- C) Kafka stores messages in memory, so a week of history is available
  only if the brokers were never restarted
- D) SQS supports replay through its visibility timeout; Kafka does not

### Answer

A

### Why

Kafka decouples consumption from retention: messages persist for the
configured retention regardless of who read them, and each consumer group
holds an independent position in the log — a new group starts wherever it
likes. Queue semantics (SQS) couple delivery to deletion, so consumed
history is gone (Kafka design: consumer position; SQS developer guide).

### Why not

- B) Producer resend is building replay yourself — the question is what
  the infrastructure provides.
- C) Kafka persists to disk and replicates; retention isn't
  memory-bound.
- D) Visibility timeout only hides an in-flight message briefly; it is
  not history retention.

## system-design-L3-04-event-driven-q02

```yaml
id: system-design-L3-04-event-driven-q02
format: mcq
difficulty: 3
tags: [ordering, partitioning]
source: https://kafka.apache.org/41/design/design/
last-verified: 2026-09-26
status: verified
```

### Stem

An order-lifecycle topic has 24 partitions. Events for one order must be
processed in the sequence they occurred (created → paid → shipped). How
do you get that guarantee from Kafka?

### Options

- A) Set the topic to a single replica so there is exactly one
  authoritative copy of the log, which removes any chance of replicas
  serving events in different orders
- B) Enable global ordering mode on the topic
- C) Produce with the order ID as the message key: Kafka guarantees order
  only within a partition, and a fixed key pins all of an order's events
  to one partition
- D) Have consumers sort events by timestamp before processing

### Answer

C

### Why

Kafka provides a total order per partition, not per topic; keyed messages
are hashed to a partition, so all events sharing a key are appended and
consumed in order. Cross-partition order is deliberately unspecified —
that's the price of parallelism.

### Why not

- A) Replica count is a durability knob; ordering is unaffected.
- B) No such mode exists; a 1-partition topic is the only "global order",
  at the cost of no parallelism.
- D) Timestamps from different producers aren't reliably comparable, and
  sorting a stream requires unbounded buffering.

## system-design-L3-04-event-driven-q03

```yaml
id: system-design-L3-04-event-driven-q03
format: what-breaks
difficulty: 3
tags: [consumer-groups, scaling]
source: https://kafka.apache.org/41/design/design/
last-verified: 2026-09-26
status: verified
```

### Stem

A consumer group of 8 instances lags badly on an 8-partition topic. The
on-call engineer doubles the group to 16 instances.

### Scenario

What happens to the lag?

### Options

- A) Lag worsens permanently because rebalances never settle with more
  consumers than partitions
- B) The group splits into two groups of 8 that each process everything
- C) Lag halves as the 16 instances share partitions evenly
- D) Nothing improves: a partition is consumed by at most one group
  member, so 8 new instances sit idle — partition count caps consumer
  parallelism

### Answer

D

### Why

Within a consumer group, Kafka assigns each partition to exactly one
consumer to preserve per-partition ordering, so parallelism is bounded by
partition count. Fixing this lag means more partitions (a re-keying
consideration), faster per-event processing, or draining work to a
thread pool behind each consumer.

### Why not

- A) The rebalance settles fine; extra members are simply standby.
- B) Group membership is explicit via `group.id`; scaling instances never
  forks a group.
- C) Assumes partition-sharing within a group, which would break ordering
  and doesn't exist.

## system-design-L3-04-event-driven-q04

```yaml
id: system-design-L3-04-event-driven-q04
format: what-breaks
difficulty: 3
tags: [at-least-once, duplicates, idempotency]
source: https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/standard-queues.html
last-verified: 2026-09-26
status: verified
```

### Stem

A notifications worker consumes an SQS standard queue and sends one
email per message. The team assumed one delivery per message.

### Scenario

Under normal operation (no bugs, no crashes), what do users eventually
experience, and why?

### Options

- A) Missing emails, since standard queues drop messages under load
- B) A growing backlog, because duplicates consume queue capacity
- C) Occasional duplicate emails: standard queues are at-least-once, and
  their distributed storage can deliver more than one copy of a message
- D) Emails arriving in strict send order, occasionally delayed — the
  queue serializes delivery so a slow message holds back the ones behind
  it

### Answer

C

### Why

SQS standard queues store each message redundantly across availability
zones and guarantee at-least-once delivery — the docs state more than one
copy might be delivered and messages may arrive out of order. Consumers
must be idempotent (dedup on a message/business ID) or accept visible
duplicates; this is a property of the queue, not a failure.

### Why not

- A) At-least-once is a floor, not a ceiling — loss is what it rules out.
- B) Duplicate delivery is occasional and doesn't accumulate as backlog.
- D) Standard queues are best-effort ordering; strict order is the FIFO
  queue's contract.

## system-design-L3-04-event-driven-q05

```yaml
id: system-design-L3-04-event-driven-q05
format: cloze-config
difficulty: 3
tags: [kafka-acks, durability]
source: https://kafka.apache.org/41/design/design/
last-verified: 2026-09-26
status: verified
```

### Stem

Fill in the producer setting so a payment event is acknowledged only
after every in-sync replica has the write, surviving the loss of the
partition leader.

### Config

```properties
# payment-producer.properties
enable.idempotence=true
acks=____
```

### Answer

`all` (accepted: `-1`)

### Why

`acks=all` makes the leader wait for the full set of in-sync replicas
before acknowledging, so an acked message survives leader failure as long
as one ISR member lives; `acks=0/1` trade that durability for latency
(Kafka design: replication and the ISR commit rule).

## system-design-L3-04-event-driven-q06

```yaml
id: system-design-L3-04-event-driven-q06
format: mcq
difficulty: 3
tags: [offset-commit, at-least-once]
source: https://kafka.apache.org/41/design/design/
last-verified: 2026-09-26
status: verified
```

### Stem

A Kafka consumer must never lose an event, but reprocessing after a crash
is acceptable. When should it commit its offset relative to processing?

### Options

- A) Commit before processing starts, to record intent
- B) Commit on a fixed timer regardless of processing state
- C) Commit both before and after processing, so the stored position is
  always fresh no matter where a crash happens to land in the cycle
- D) Commit after processing completes: a crash between processing and
  commit causes reprocessing, which is the accepted at-least-once cost

### Answer

D

### Why

Offset-commit ordering *is* the delivery semantic: commit-then-process
yields at-most-once (a crash mid-processing skips the event forever),
process-then-commit yields at-least-once (a crash re-delivers). The
requirement "never lose" selects the latter (Kafka design: message
delivery semantics).

### Why not

- A) That is precisely the at-most-once pattern — the crash window loses
  events.
- B) Timer commits can land before processing finishes, silently becoming
  at-most-once under load.
- C) The earlier commit already concedes loss; the later one can't undo
  it.

## system-design-L3-04-event-driven-q07

```yaml
id: system-design-L3-04-event-driven-q07
format: mcq
difficulty: 4
tags: [dual-write, outbox-pattern]
source: https://debezium.io/documentation/reference/stable/transformations/outbox-event-router.html
last-verified: 2026-09-26
status: verified
```

### Stem

A service saves an order to Postgres and then publishes an OrderCreated
event to Kafka as two separate operations. The transactional outbox
pattern is proposed instead. Which failure does the outbox eliminate?

### Options

- A) A crash between the database commit and the publish, which leaves
  the order saved but the event never sent — downstream services
  permanently diverge
- B) Postgres and Kafka disagreeing on event timestamps
- C) Duplicate events when the producer retries a publish — the outbox
  table records each send so the relay can suppress the second copy
  before it reaches Kafka
- D) Slow consumers backing up the Kafka topic

### Answer

A

### Why

The dual write spans two systems with no shared transaction, so the crash
window between them drops events silently. Writing the event into an
outbox table inside the *same* database transaction as the business row
makes them atomic; a CDC relay (e.g., Debezium's outbox event router)
then publishes from the table, at-least-once (Debezium outbox docs).

### Why not

- B) Timestamp skew is cosmetic; the eliminated failure is the lost
  event.
- C) Outbox relays are themselves at-least-once — duplicates remain and
  need consumer idempotency.
- D) Consumer throughput is untouched by how events are produced.

## system-design-L3-04-event-driven-q08

```yaml
id: system-design-L3-04-event-driven-q08
format: order-steps
difficulty: 4
tags: [outbox-pattern, cdc]
source: https://debezium.io/documentation/reference/stable/transformations/outbox-event-router.html
last-verified: 2026-09-26
status: verified
```

### Stem

Order the flow of one order event through a transactional-outbox
pipeline.

### Steps

- A) Begin a database transaction in the order service
- B) Insert the order row and insert the event into the outbox table
- C) Commit the transaction (both rows or neither)
- D) The CDC connector reads the outbox insert from the database log
- E) The connector routes the event to the right Kafka topic, where
  consumers process it idempotently

### Answer

A, B, C, D, E

### Why

Atomicity comes from steps A–C: the business change and its event share
one commit, closing the dual-write crash window. Delivery from D onward
is asynchronous and at-least-once, which is why the final consumer-side
idempotency in E is part of the pattern, not an optional extra (Debezium
outbox event router).

## system-design-L3-04-event-driven-q09

```yaml
id: system-design-L3-04-event-driven-q09
format: what-breaks
difficulty: 4
tags: [backpressure, consumer-lag, retention]
source: https://kafka.apache.org/41/design/design/
last-verified: 2026-09-26
status: verified
```

### Stem

An enrichment consumer processes 2,000 events/s. A marketing campaign
lifts the producer rate to 5,000 events/s for two days. The topic keeps
a 24-hour time-based retention. Nobody monitors consumer lag.

### Scenario

What is the end state?

### Options

- A) The consumer crashes with an out-of-memory error, because the two-day
  backlog accumulates in its fetch buffers faster than it can drain them
- B) Silent data loss: lag grows until unconsumed messages age past the
  24-hour retention and are deleted before the consumer reaches them
- C) Kafka throttles the producer down to 2,000 events/s automatically
- D) The broker disk fills and the cluster halts

### Answer

B

### Why

Retention is time/size-based and independent of consumption: the broker
deletes aged segments whether or not anyone read them. When lag growth
outpaces retention, the consumer's next fetch lands past deleted offsets
— events are gone with no error at write time. Lag monitoring plus either
capacity or retention headroom is the defense.

### Why not

- A) Backlog lives on broker disk, not consumer memory — polling pulls
  bounded batches.
- C) Kafka has quota throttling only if explicitly configured; producers
  aren't slowed by lagging consumers.
- D) Time-based retention caps disk before it fills; that's what makes
  the loss silent.

## system-design-L3-04-event-driven-q10

```yaml
id: system-design-L3-04-event-driven-q10
format: fill-blank
difficulty: 4
tags: [isr, replication]
source: https://kafka.apache.org/41/design/design/
last-verified: 2026-09-26
status: verified
```

### Stem

Complete Kafka's commit rule (the term is Kafka's name for the replicas
that are caught up to the leader).

### Code

```
A message is considered committed when all ____ replicas
for that partition have applied it to their log.
```

### Answer

`in-sync` (accepted: `ISR`, `in-sync (ISR)`)

### Why

Kafka dynamically maintains the ISR — the set of replicas caught up with
the leader — and only ISR members are eligible for leader election;
committing against the ISR rather than all replicas keeps a slow or dead
replica from blocking writes while preserving the no-loss guarantee for
acknowledged messages (Kafka design: replicated logs).

## system-design-L3-04-event-driven-q11

```yaml
id: system-design-L3-04-event-driven-q11
format: what-breaks
difficulty: 4
tags: [poison-message, dead-letter-queue]
source: https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/sqs-dead-letter-queues.html
last-verified: 2026-09-26
status: verified
```

### Stem

A worker consumes an SQS queue with no redrive policy. A malformed
message makes the worker throw before deleting it, every time.

### Scenario

What does this one message do to the pipeline?

### Options

- A) SQS discards it after three failed receives by default
- B) It cycles forever: each visibility timeout returns it to the queue,
  burning worker capacity and polluting logs indefinitely — a poison
  message with no exit
- C) It is quarantined automatically to a dead-letter queue that SQS
  provisions on demand — the service tracks receive counts internally and
  moves any message aside after a handful of failed attempts
- D) It blocks all messages behind it until it is processed

### Answer

B

### Why

Without a redrive policy there is no `maxReceiveCount`, so the failed
message reappears after every visibility timeout until its retention
expires — days of futile retries. A DLQ with a redrive policy moves it
aside after N receives so it can be inspected and replayed deliberately
(SQS DLQ docs).

### Why not

- A) There is no default discard-after-N; that behavior requires the
  redrive policy you'd configure.
- C) DLQs exist only when configured — the scenario removed exactly that.
- D) Standard queues have no head-of-line blocking; other messages flow
  around it (a FIFO group would block).

## system-design-L3-04-event-driven-q12

```yaml
id: system-design-L3-04-event-driven-q12
format: mcq
difficulty: 4
tags: [unclean-leader-election, availability-vs-durability]
source: https://kafka.apache.org/41/design/design/
last-verified: 2026-09-26
status: verified
```

### Stem

Every in-sync replica of a Kafka partition is down; an out-of-sync
follower is still alive. Enabling unclean leader election makes that
follower the leader. What are you trading?

### Options

- A) Nothing — the follower replays the leader's log from disk first
- B) Latency for throughput: the stale leader batches writes until it
  catches up
- C) Availability for durability: the partition serves traffic again,
  but acknowledged messages the stale follower never replicated are
  lost permanently
- D) Consistency for partition tolerance: clients briefly see two leaders
  accepting writes for the partition until the ISR reforms and one of
  them steps down

### Answer

C

### Why

Electing a replica from outside the ISR promotes a log missing committed
entries; producers' acknowledged writes past that point vanish, and the
log truncates other replicas to match. Kafka exposes this as an explicit
choice: stay unavailable waiting for an ISR member, or accept loss —
the classic durability/availability dial (Kafka design: unclean leader
election).

### Why not

- A) The stale follower cannot replay data it never received — the ISR
  members holding it are down.
- B) Catch-up batching isn't a mechanism here; the missing data has no
  surviving source.
- D) Kafka's controller ensures a single leader; split-brain isn't the
  cost.
