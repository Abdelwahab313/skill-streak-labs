# Cross-Service Payment Flows: Sagas and Outbox
_Field Note · Payments, Microservices · ~40 min_

## Mental model

When a business operation spans services that each own their own database, no single ACID transaction can cover it. A **saga** replaces the global transaction with a sequence of local transactions, each committed on its own and each paired with a semantic undo (a compensation). The saga moves forward step by step. If a step fails before the point of no return (the pivot), it runs compensations backwards. After the pivot it retries forward until it succeeds.

Two plumbing problems make sagas fail in practice:
- Losing the message that triggers the next step, solved by the **transactional outbox**.
- Acting on the same message twice, solved by **idempotent consumers**.

**CDC** is one way to run the outbox relay: it tails the database's log instead of polling a table.

```
  Order svc                      Payment svc                    Shipping svc
  T1: order=PENDING  ------>     T2: authorize card  ------>    T3: create shipment   (pivot: T2 capture)
      + outbox row               + outbox row                   + outbox row
       |                              |
       |  on failure of T2:           |  on failure of T3 before capture:
  C1: order=CANCELLED  <------   C2: void authorization

  inside one service:
  BEGIN; INSERT INTO orders(...); INSERT INTO outbox(id, topic, payload); COMMIT;
           |
           +--> relay (poller or Debezium reading WAL) --> Kafka topic --> consumer
                                                             consumer: INSERT INTO processed(event_id)
                                                                       ON CONFLICT DO NOTHING -> skip dup
```

## Mechanics

1. **Why not 2PC.**
   - PSPs, email providers and most brokers don't take part in XA.
   - 2PC holds locks across services while waiting on the coordinator, and blocks if the coordinator dies after "prepare".
   - It couples the availability of every participant.
   - Sagas trade isolation for availability.
2. **Designing steps.**
   - Each step is a local ACID transaction plus an outgoing event or command.
   - Each compensatable step has a compensation: void an authorization, release reserved stock, cancel the order.
   - Compensations are semantic, not rollbacks. A refund is a new ledger entry, not a delete.
3. **The pivot.** The step after which compensation is impossible or very expensive, e.g. capturing funds or handing a parcel to the carrier. Order the steps so cheap, reversible ones come first: reserve stock, authorize the card, then capture as the pivot, then ship. After the pivot, steps must be retriable until they succeed (idempotent, with backoff, alerting if stuck).
4. **Orchestration.**
   - A saga orchestrator (a service or a workflow engine such as Temporal) persists saga state: `saga_id, step, status, attempts, deadline`.
   - It sends commands and handles replies, timeouts and compensations.
   - If it crashes, it resumes from persisted state.
   - Pros: one place to read the flow, explicit timeouts, easy to add steps.
   - Cons: a central component, and a risk of turning into a god service.
5. **Choreography.** Each service reacts to others' events (`OrderCreated` → payment authorizes → `PaymentAuthorized` → shipping...). There's no coordinator and coupling is loose. But the flow is implicit, spread over N codebases, and hard to trace or change. It works for 2–3 steps.
6. **Isolation anomalies and countermeasures.**
   - Other transactions can see intermediate states ("order pending but card already charged") and act on them.
   - *Semantic locks*: status fields like `PENDING_PAYMENT` that other operations respect.
   - *Commutative updates*: increment/decrement rather than set.
   - *Re-reading values* before the final step.
   - *Pessimistic ordering*: put the risky step last.
7. **Dual-write problem.** `db.Commit(); kafka.Publish(evt)` can crash between the two calls, and the event is lost forever. Publishing before commit is worse: an event is sent for a transaction that rolled back.
8. **Transactional outbox.**
   - Insert the event into an `outbox` table in the same transaction as the business change.
   - A relay reads the unsent rows, publishes them, then marks them sent.
   - Polling relay: `SELECT ... FROM outbox WHERE sent_at IS NULL ORDER BY id LIMIT 100 FOR UPDATE SKIP LOCKED` lets several relay instances share the work, at the cost of ordering: two relays publish interleaved batches, so events for one aggregate can reach Kafka out of order. `bigserial` order isn't commit order either: a transaction that took id 41 can commit after id 42 was already relayed, and a relay that tracks "last id sent" skips 41 forever. When per-aggregate order matters, run one relay per key partition (e.g. `hashtext(key) % N`), have consumers reject stale versions, or use CDC, which reads in commit order.
   - A crash between publish and mark means the row is re-published, so delivery is **at least once**.
   - Delete or partition old rows so the table doesn't grow forever.
9. **CDC relay.**
   - Debezium's Postgres connector reads logical replication output (`pgoutput`) from a replication slot.
   - It emits row changes in commit order. Its outbox event router turns outbox inserts into topic messages keyed by aggregate id, so all events for one order go to one Kafka partition and stay ordered.
   - Pros: no polling load; ordering follows commits.
   - Cons: replication slot operations. A stalled connector makes the slot retain WAL; Postgres's `max_slot_wal_keep_size` defaults to -1, unlimited (verified: postgresql.org runtime-config-replication, 2026-10-27). Schema changes and failover of slots also need care.
10. **Idempotent consumers.**
    - Every event carries a unique `event_id`.
    - The consumer records `event_id` in a `processed_events` table in the same transaction as its side effect, and skips duplicates via a unique constraint.
    - For external side effects (calling a PSP), pass a deterministic idempotency key derived from the saga id and step.
11. **Ordering.** Kafka orders only within a partition. Key by aggregate id. Consumers must tolerate events for different aggregates arriving in any order, and should check versions for the same aggregate.

## Trade-offs

| Choice | Option A | Option B | Pick A when | Pick B when |
|---|---|---|---|---|
| Coordination | Orchestration | Choreography | ≥ 3 steps, timeouts, compensation logic, audit needs | 2–3 simple reactions, teams want autonomy |
| Relay | Polling outbox | CDC (Debezium) | Simple ops, low volume, no Kafka Connect | High volume, strict commit ordering, platform already runs Connect |
| Delivery | At-least-once + dedupe | Exactly-once (Kafka txns) | Side effects outside Kafka (DB, PSP) | Kafka-to-Kafka stream processing |
| Consistency | Saga (eventual) | 2PC / XA | Cross-service, external providers | Same DB or XA-capable resources, short transactions |
| Failure after pivot | Retry forward | Compensate | Step is irreversible (capture, shipment) | Step is cheap to undo (reservation, auth hold) |

## Failure modes in production

- **Downstream never hears about some orders** → publish after commit without outbox; process crashed between the two → transactional outbox.
- **Customer refunded twice** → compensation consumer not idempotent; event redelivered after a rebalance → dedupe table + PSP idempotency key derived from `saga_id:refund`.
- **Database disk full at 3 a.m.** → Debezium connector failed; replication slot kept all WAL → alert on slot lag bytes, set `max_slot_wal_keep_size`, runbook to drop/recreate the slot and resnapshot.
- **Order shipped but payment voided** → compensation ran after the pivot because of a timeout race → explicit saga state machine; pivot transition is atomic; post-pivot failures only retry forward.
- **Saga stuck in `PENDING` forever** → reply lost and no deadline → per-step deadlines in the orchestrator; timeout triggers retry or compensation; dashboard of stuck sagas by age.
- **Events processed out of order (`OrderCancelled` before `OrderCreated`)** → events keyed by random id across partitions → key by aggregate id; version check in consumer.

## Worked interview answer

*"Design checkout across Order, Payment and Inventory services so customers are never charged for items they don't get."*

"Each service owns its own database, so I'd use an orchestrated saga with a persisted state machine.

Steps, ordered so the irreversible one comes as late as possible:
1. Order service creates the order as `PENDING`.
2. Inventory reserves stock with an expiry.
3. Payment authorizes the card. That's a hold, so it can still be voided.
4. Payment captures. That's the pivot.
5. Order is marked `CONFIRMED` and fulfilment starts.

If step 2 or 3 fails, the orchestrator runs compensations in reverse: void the authorization, release the reservation, cancel the order. After capture we only move forward. If confirming fails, we retry until it succeeds rather than refunding.

Every step writes its state change and its outgoing message in the same local transaction through an outbox table. A relay publishes the outbox rows to Kafka, keyed by order id so each order's events stay ordered.

Delivery is at least once, so every handler is idempotent: a processed-events table in the same transaction, and calls to the PSP carry an idempotency key derived from the saga id and step. A retry can then never double-charge.

The orchestrator persists saga state and per-step deadlines, so a crash resumes where it left off. We alert on sagas stuck longer than a threshold.

If we used CDC for the relay, I'd monitor replication slot lag, because a dead connector fills the primary's disk."

## Hands-on lab

Stack-specific lab and notes: `ANGLE.md` in this folder.

## Further reading

- Garcia-Molina & Salem, "Sagas" (SIGMOD 1987)
- Chris Richardson, microservices.io: Saga and Transactional Outbox patterns
- Debezium docs, Outbox Event Router: https://debezium.io/documentation/reference/stable/transformations/outbox-event-router.html
- PostgreSQL docs, Logical Replication / replication slots: https://www.postgresql.org/docs/current/logical-replication.html
- Temporal docs, saga pattern with workflows: https://docs.temporal.io/
