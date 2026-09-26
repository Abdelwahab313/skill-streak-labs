---
lesson: system-design-L4-01-distributed-transactions
title: Distributed transactions
skill: system-design
track: data-storage
level: L4
status: verified
version-pin: none
question-count: 12
updated: 2026-09-26
---

## system-design-L4-01-distributed-transactions-q01

```yaml
id: system-design-L4-01-distributed-transactions-q01
format: mcq
difficulty: 4
tags: [two-phase-commit, protocol]
source: https://www.microsoft.com/en-us/research/wp-content/uploads/2016/02/tr-2003-96.pdf
last-verified: 2026-09-26
status: verified
```

### Stem

In two-phase commit, what exactly does a participant promise when it
votes "yes" in the prepare phase?

### Options

- A) That it holds no locks for the transaction
- B) That it can commit the transaction no matter what happens next —
  it has durably staged the changes and forfeits the right to abort
  unilaterally, even across its own crash and recovery
- C) That it has already committed the transaction locally
- D) That it will probably commit, unless it crashes before the decision
  arrives — in which case recovery treats the transaction as aborted and
  the coordinator is expected to tolerate the changed vote

### Answer

B

### Why

The "yes" vote is 2PC's point of no return for a participant: it must
persist the prepared state (redo/undo information) before voting so
that, even after a crash, recovery finds the transaction prepared and
awaits the coordinator's decision. This irrevocable promise is what
makes atomic commit possible — and what creates 2PC's blocking problem,
since a prepared participant can do nothing but wait.

### Why not

- A) Prepared participants *hold* their locks until the outcome
  arrives; that is exactly why blocking hurts.
- C) Commit happens only in phase two, after the coordinator's
  decision.
- D) "Probably" would break atomicity — a crashed yes-voter must still
  honor the vote on recovery.

## system-design-L4-01-distributed-transactions-q02

```yaml
id: system-design-L4-01-distributed-transactions-q02
format: what-breaks
difficulty: 5
tags: [two-phase-commit, coordinator-failure, blocking]
source: https://www.microsoft.com/en-us/research/wp-content/uploads/2016/02/tr-2003-96.pdf
last-verified: 2026-09-26
status: verified
```

### Stem

A 2PC coordinator collects "yes" votes from all participants and then
crashes before sending any decision. What breaks at the participants?

### Scenario

Participants are databases holding row locks for the prepared
transaction. The coordinator's decision log is on its local disk. The
coordinator stays down for 20 minutes.

### Options

- A) Participants time out and abort safely after 30 seconds
- B) Participants detect the missing decision, elect a replacement
  coordinator among themselves, exchange their votes, and commit — since
  every vote was yes, the outcome is unambiguous and the protocol
  completes without the original coordinator
- C) Only reads are blocked; writes proceed on the prepared rows
- D) Every participant is stuck in-doubt — unable to commit (the
  decision might have been abort) or abort (it might have been commit),
  holding locks that block other transactions for the entire
  coordinator outage

### Answer

D

### Why

This is the classic 2PC blocking window: after voting yes, a
participant has surrendered unilateral abort, and the commit/abort
decision lives only in the crashed coordinator's log. Prepared
transactions therefore hold their locks — and everything queued behind
them — until the coordinator recovers. Gray and Lamport's "Consensus on
Transaction Commit" states it directly: "the failure of the TM can cause
the protocol to block until the TM is repaired". Their fix: make the decision itself
fault-tolerant by running it through consensus (Paxos Commit), which is
what modern systems (e.g. Spanner, running 2PC over Paxos-replicated
participant groups) do.

### Why not

- A) Timeout-abort after a yes vote violates the promise — the
  coordinator may have logged commit and informed others.
- B) Participants alone cannot decide: with plain 2PC they cannot
  distinguish "coordinator decided commit" from "decided abort" if any
  participant is also unreachable.
- C) Prepared row locks block conflicting writes above all.

## system-design-L4-01-distributed-transactions-q03

```yaml
id: system-design-L4-01-distributed-transactions-q03
format: mcq
difficulty: 4
tags: [saga, compensation, long-running]
source: https://microservices.io/patterns/data/saga.html
last-verified: 2026-09-26
status: verified
```

### Stem

A trip-booking flow spans three services: flight, hotel, payment. A
saga replaces the distributed transaction. What is the saga's core
mechanic when the payment step fails?

### Options

- A) The flight and hotel reservations are held uncommitted in their
  local databases until payment confirms, so a payment failure simply
  releases the pending rows without any visible side effects
- B) The saga retries payment forever until it succeeds
- C) Previously completed steps are undone by explicit compensating
  transactions — cancel the hotel, cancel the flight — because there is
  no rollback; each local transaction already committed
- D) All three services roll back automatically via their transaction
  logs

### Answer

C

### Why

A saga is a sequence of *committed* local transactions; atomicity is
traded for availability, and "undo" becomes application-level
compensation logic that semantically reverses completed work. The
defining consequences: compensations must be written for every step
(and can themselves fail), and intermediate states are visible to other
readers — a hotel room is genuinely booked, then genuinely cancelled.
The pattern fits long-lived flows where holding locks across services is
unacceptable.

### Why not

- A) Holding steps uncommitted across services is 2PC's prepared state
  by another name — with the same blocking.
- B) Some failures (card declined) are permanent; forward-only retry is
  one saga style but cannot handle business rejections.
- D) Cross-service automatic rollback is the distributed transaction
  the saga was chosen to avoid.

## system-design-L4-01-distributed-transactions-q04

```yaml
id: system-design-L4-01-distributed-transactions-q04
format: what-breaks
difficulty: 5
tags: [saga, isolation, dirty-reads]
source: https://microservices.io/patterns/data/saga.html
last-verified: 2026-09-26
status: verified
```

### Stem

An e-commerce saga reserves inventory, charges payment, then creates
the shipment. A promotional email service reads "reserved inventory"
counts mid-saga. What breaks that an ACID transaction would have
prevented?

### Scenario

The saga's inventory step commits before payment runs. Payment fails
~5% of the time, triggering compensation that releases the
reservation. The email service sends "only 2 left!" alerts based on
live inventory reads.

### Options

- A) Compensation cannot release inventory once an email mentioned it
- B) Nothing — compensation makes sagas equivalent to ACID transactions
- C) The inventory service deadlocks with the payment service
- D) Isolation is gone — other services observe intermediate saga
  states that may later be compensated away, so the email service acts
  on reservations that get rolled back; sagas need countermeasures
  (semantic locks, commutative designs, or reading only saga-final
  states)

### Answer

D

### Why

Sagas lack the I in ACID: every local commit is immediately visible, so
concurrent readers see states that are, from the business flow's
perspective, uncommitted. The literature calls the mitigations
countermeasures — semantic locks (mark rows "pending", teach readers to
treat them accordingly), reordering steps so the riskiest runs first,
or making downstream consumers tolerate reversal. Choosing a saga is
choosing to engineer these anomalies explicitly instead of getting
isolation for free.

### Why not

- A) Compensation runs fine; the harm is the action taken on the
  now-false read.
- B) Compensation restores *state*, not the observations other systems
  already acted on — the email went out.
- C) Sagas hold no cross-service locks, which is why they don't
  deadlock — and why they don't isolate.

## system-design-L4-01-distributed-transactions-q05

```yaml
id: system-design-L4-01-distributed-transactions-q05
format: what-breaks
difficulty: 4
tags: [dual-write, outbox, atomicity]
source: https://microservices.io/patterns/data/transactional-outbox.html
last-verified: 2026-09-26
status: verified
```

### Stem

A service commits an order to its database and then publishes an
"order created" event to Kafka — two separate operations, no shared
transaction. What breaks, and what pattern fixes it?

### Scenario

The publish happens after the database commit returns. The process can
crash between the two. Downstream services (billing, fulfillment) are
driven entirely by the events.

### Options

- A) Crashes between commit and publish silently drop events — orders
  exist that billing never hears about; the transactional outbox fixes
  it by writing the event into an outbox table inside the same database
  transaction, with a relay publishing from that table afterward
- B) Publishing before the commit instead would be strictly safe
- C) Kafka's acks=all setting already guarantees the event is published
- D) Duplicate events are the problem, fixed by exactly-once producer
  config

### Answer

A

### Why

The dual-write problem: no atomicity spans a database and a broker, so
one of the two writes can happen without the other. The outbox pattern
restores atomicity by collapsing both into *one* local transaction —
order row and event row commit or abort together — and moving the
broker publish to an asynchronous relay (poller or CDC/log-tailing)
that reads the outbox. The relay delivers at-least-once, so consumers
still need idempotency, but lost events become impossible.

### Why not

- B) Publish-then-commit inverts the failure: events for orders that
  never committed — ghost orders downstream.
- C) acks=all protects an event the producer *sent*; the crash happens
  before sending.
- D) The scenario loses events; duplicates are the (manageable) cost of
  the fix, not the original disease.

## system-design-L4-01-distributed-transactions-q06

```yaml
id: system-design-L4-01-distributed-transactions-q06
format: mcq
difficulty: 4
tags: [idempotency, retries, at-least-once]
source: https://docs.stripe.com/api/idempotent_requests
last-verified: 2026-09-26
status: verified
```

### Stem

Every distributed-transaction alternative (sagas, outbox, event-driven
flows) ends up demanding idempotent step handlers. Why is this
structural rather than incidental?

### Options

- A) It is a convention inherited from REST API design
- B) All of them replace atomic commit with retries over unreliable
  delivery — and a retry after an ambiguous failure re-executes steps
  that may have already run, so "apply twice = apply once" is the only
  way to make retry safe
- C) Idempotency makes handlers faster, which these patterns need
- D) Message brokers require idempotent consumers by protocol — a
  consumer that cannot prove idempotent handling of redelivery is
  rejected at subscription time, so these patterns simply inherit the
  requirement from the transport layer

### Answer

B

### Why

Remove 2PC and what remains is: perform step, observe
timeout-or-failure, try again — where the failure may have struck
before, during, or *after* the step's effect. The executor cannot know
which, so safety must live in the step itself: dedup by operation id,
version-checked updates, or naturally idempotent operations
("set status = paid" vs "increment balance"). This is the same
uncertainty Stripe's idempotency keys solve at the API boundary,
recursing into every internal hop of a saga or outbox relay.

### Why not

- A) The API convention and the saga requirement are both consequences
  of the same retry-under-ambiguity problem.
- C) Idempotency often costs a dedup lookup — it's about safety, not
  speed.
- D) Brokers deliver at-least-once; they *motivate* idempotency but
  cannot require it.

## system-design-L4-01-distributed-transactions-q07

```yaml
id: system-design-L4-01-distributed-transactions-q07
format: mcq
difficulty: 5
tags: [spanner, 2pc-over-paxos, consensus]
source: https://static.googleusercontent.com/media/research.google.com/en//archive/spanner-osdi2012.pdf
last-verified: 2026-09-26
status: verified
```

### Stem

Google Spanner runs two-phase commit *over Paxos groups* (per the 2012
OSDI paper). What does layering 2PC on consensus-replicated
participants fix about classic 2PC?

### Options

- A) The availability problem: each participant and the coordinator are
  Paxos state machines that survive individual node failures, so a
  single machine crash no longer leaves transactions in-doubt — 2PC's
  atomicity is kept while removing its single points of failure
- B) It makes cross-shard transactions unnecessary
- C) It removes the prepare phase, halving commit latency
- D) It eliminates locking entirely — Paxos ordering of operations within
  each group replaces two-phase locking, so cross-shard read-write
  transactions run fully concurrently and never wait on one another,
  which is where the paper says Spanner's throughput advantage comes
  from

### Answer

A

### Why

Classic 2PC's fragility is that protocol state (votes, the decision)
lives on single machines. Spanner replicates every participant — and
the coordinator role itself — as a Paxos group, so the crash of any
node is absorbed by its group's replicas and the commit protocol keeps
moving. The paper is explicit: "Running two-phase commit over Paxos
mitigates the availability problems" — Paxos makes each participant's
promise fault-tolerant, 2PC still provides cross-group atomicity. The cost is latency (consensus round trips
inside each 2PC phase), which Spanner pays deliberately.

### Why not

- B) 2PC-over-Paxos is precisely the machinery *for* cross-shard
  (cross-group) transactions.
- C) Both phases remain; each phase now *contains* consensus rounds —
  more messages, not fewer.
- D) Spanner uses two-phase locking for read-write transactions; locks
  remain central.

## system-design-L4-01-distributed-transactions-q08

```yaml
id: system-design-L4-01-distributed-transactions-q08
format: what-breaks
difficulty: 4
tags: [compensation-failure, saga, dead-letter]
source: https://microservices.io/patterns/data/saga.html
last-verified: 2026-09-26
status: verified
```

### Stem

A saga's compensation step — refunding a charge after fulfillment
failed — itself fails repeatedly because the payment provider is down.
What breaks, and what must the design include?

### Scenario

The saga orchestrator retries the refund with backoff. The provider
outage lasts 6 hours. Meanwhile the customer has been charged for an
order that will never ship.

### Options

- A) The orchestrator rolls the failing compensation back and re-runs
  fulfillment instead — since the customer has already paid, completing
  the forward path is the cleaner exit, and the shipment is simply
  attempted again once the provider outage ends
- B) The saga is stuck half-undone in a customer-visible way;
  compensations must therefore be durable retryable tasks with
  escalation to manual resolution — "eventually compensated" is a
  business-latency promise, not an automatic guarantee
- C) The saga aborts, restoring the customer's charge automatically
- D) Nothing breaks — compensations cannot fail by definition

### Answer

B

### Why

Compensation is just another distributed operation with all the same
failure modes; the saga pattern's guarantee is only that the
orchestrator will *keep trying* (its state must be durable so retries
survive orchestrator restarts). Designs need: persistent saga state,
idempotent compensations (the 6-hour retry storm must not produce five
refunds), alerting when compensation exceeds a time budget, and a
human-operable path — because at the tail, "automatic" reconciliation
becomes a support ticket with money attached.

### Why not

- A) Re-running the failed forward path doesn't undo the charge and
  compounds the inconsistency.
- C) "The saga aborts" *is* the compensation that is currently failing
  — there is no deeper rollback layer.
- D) The definition constrains intent, not the payment provider's
  uptime.

## system-design-L4-01-distributed-transactions-q09

```yaml
id: system-design-L4-01-distributed-transactions-q09
format: mcq
difficulty: 4
tags: [scope-reduction, aggregate-design]
source: https://microservices.io/patterns/data/saga.html
last-verified: 2026-09-26
status: verified
```

### Stem

A design review finds that 95% of a system's distributed transactions
span the Order and OrderLine services — split two years ago "for
scalability". What is the senior-engineer move?

### Options

- A) Cache order lines in the Order service to avoid the writes
- B) Adopt 2PC between the two services' databases
- C) Merge the data back under one service boundary so those
  transactions become local ACID transactions — the cheapest
  distributed transaction is the one you redesign away
- D) Introduce a saga orchestrator between the two services, with
  compensations for each write, so the cross-service updates gain a
  coordinated failure path without touching the service boundary

### Answer

C

### Why

Distributed-transaction machinery is a tax paid per boundary crossed;
when one boundary causes nearly all crossings, the boundary is wrong.
Data that must change together belongs together — the aggregate/entity
grouping rule that microservice decomposition guidance states up
front. Sagas, outboxes and 2PC are for crossings that *must* exist
(different owners, different scaling, genuine autonomy), not for
repairing an over-split schema.

### Why not

- A) Caching addresses reads; the pain here is transactional writes.
- B) 2PC adds blocking and coordinator risk to a problem that has a
  local-transaction solution.
- D) An orchestrator institutionalizes the accidental complexity
  instead of deleting it.

## system-design-L4-01-distributed-transactions-q10

```yaml
id: system-design-L4-01-distributed-transactions-q10
format: fill-blank
difficulty: 4
tags: [outbox, cdc, relay]
source: https://microservices.io/patterns/data/transactional-outbox.html
last-verified: 2026-09-26
status: verified
```

### Stem

Complete the delivery guarantee that a transactional-outbox relay
provides to downstream consumers.

### Code

```
The relay may crash after publishing but before marking the outbox row
as sent, so consumers receive each event ____ and must deduplicate.
```

### Answer

`at least once` (accepted: `at-least-once`, `one or more times`)

### Why

The relay faces its own dual-write (publish to broker, mark row sent)
and resolves it by re-publishing anything not marked — trading lost
events for duplicated ones, the correct direction. Consumers
deduplicate by event id. This is the general shape of reliable
messaging: exactly-once *delivery* is unattainable across independent
failures; at-least-once delivery plus idempotent consumption yields
exactly-once *effect*.

## system-design-L4-01-distributed-transactions-q11

```yaml
id: system-design-L4-01-distributed-transactions-q11
format: order-steps
difficulty: 4
tags: [two-phase-commit, protocol-steps]
source: https://www.microsoft.com/en-us/research/wp-content/uploads/2016/02/tr-2003-96.pdf
last-verified: 2026-09-26
status: verified
```

### Stem

Order the messages and durable writes of a successful two-phase commit
across a coordinator and two participants.

### Steps

- A) The coordinator sends "prepare" to all participants
- B) Each participant durably logs its prepared state and replies "yes"
- C) The coordinator durably logs the commit decision
- D) The coordinator sends "commit" to all participants
- E) Participants commit locally, release locks, and acknowledge

### Answer

A, B, C, D, E

### Why

The two durable-write points define the protocol's crash semantics:
participants log *before* voting (so a recovered participant honors
its promise), and the coordinator's logged decision (C) is the
transaction's atomic commit point — before C a crash means abort, after
C the outcome is commit regardless of who crashes. Every 2PC failure
scenario is analyzed by asking "which side of C, and whose log
survived?".

## system-design-L4-01-distributed-transactions-q12

```yaml
id: system-design-L4-01-distributed-transactions-q12
format: order-steps
difficulty: 4
tags: [saga, orchestration, compensation-order]
source: https://microservices.io/patterns/data/saga.html
last-verified: 2026-09-26
status: verified
```

### Stem

An orchestrated saga runs: reserve inventory → charge payment → book
shipment. Shipment booking fails permanently. Order the orchestrator's
actions from the failure onward.

### Steps

- A) Record the shipment step's permanent failure in durable saga state
- B) Trigger the compensation for payment (refund the charge)
- C) Trigger the compensation for inventory (release the reservation)
- D) Mark the saga as compensated/failed and emit the terminal event

### Answer

A, B, C, D

### Why

Compensations run in reverse order of the forward steps — undo payment
before inventory, mirroring last-in-first-out — because later steps may
depend on earlier ones' state. Persisting the failure *first* makes the
compensation sequence crash-recoverable: an orchestrator restart reads
the saga log and resumes compensating from where it stopped, rather
than losing track between refund and release. The terminal event lets
observers (and metrics) distinguish "failed and cleaned up" from
"stuck".
