# Cross-Service Payment Flows: Sagas and Outbox

Full notes: [NOTES.md](NOTES.md)

_Field Note · Payments, Microservices · ~40 min_

## What it covers
When one local transaction can't cover a multi-service payment flow, a saga coordinates committed steps with reliable events, compensation and forward recovery.

## Core ideas to own
- Saga: sequence of local transactions T1..Tn, each with a compensation C1..Cn (refund, release hold). No global isolation; intermediate states are visible.
- Orchestration (central coordinator, explicit state machine, easier to reason about) vs choreography (services react to events, looser coupling, harder to trace).
- Pivot transaction: after it, the saga must go forward (retry until success) rather than compensate.
- Compensations must be idempotent and commutative-safe; they may run more than once or out of order.
- Transactional outbox: write the business row and an `outbox` row in one DB transaction; a relay publishes outbox rows. Removes the dual-write problem.
- Relay delivers at-least-once; consumers dedupe by event id.
- CDC (Debezium reading the Postgres WAL via logical replication) can be the relay; preserves commit order per table/partition.
- Several polling relays with `SKIP LOCKED` scale throughput but break per-aggregate ordering, and `bigserial` id order is not commit order.
- Saga state persisted so a crashed orchestrator resumes; timeouts trigger compensation.
- Semantic locks / pending states (e.g. `PENDING_CAPTURE`) handle the lack of isolation.

## Classic traps interviewers probe
- Publishing an event after commit without outbox.
- Compensation that isn't idempotent (double refund).
- Assuming events arrive in order across partitions.
- Compensating after the pivot (e.g. trying to "un-ship" a parcel).
- Outbox table growing forever / replication slot lag filling disk with CDC.

## How to test your understanding here
1. Self-quiz:
   1. Why not 2PC for an order → payment → shipping flow?
   2. What does the outbox fix and what does it not fix?
   3. Orchestration vs choreography: when each?
   4. What's a pivot transaction?
   5. What's the operational risk of a Postgres replication slot used by CDC?
   <details><summary>Answers</summary>

   1. Services/PSPs don't support XA; blocking; availability coupled across services.
   2. Fixes lost events on crash between commit and publish; doesn't fix duplicates (consumer must dedupe).
   3. Orchestration for complex flows with many steps and visibility needs; choreography for simple, loosely coupled reactions.
   4. The go/no-go step after which the saga only moves forward.
   5. If the consumer stalls, the slot retains WAL and fills the disk.
   </details>
2. Hands-on: Go + docker Postgres. `orders` + `outbox` tables written in one txn; a relay goroutine polling `SELECT ... FOR UPDATE SKIP LOCKED` and publishing to docker Redpanda. Kill the relay with `kill -9` between publish and marking sent: expect a duplicate event, which the consumer's `processed_events` table ignores. Stretch: replace the poller with Debezium (`quay.io/debezium/connect:3.5`) and stop the connector to watch `pg_replication_slots` retained WAL grow.

## Links to practice items
- Emit order.created when checkout completes, Record refunds as reversing ledger entries (code review)
- Charge Once, Answer Twice (build it, stage 4 is transactional outbox)
- Atomic Commit Across Services: 2PC, Message Queues and Delivery Guarantees
