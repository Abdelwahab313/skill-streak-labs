# Atomic Commit Across Services: 2PC

Full notes: [NOTES.md](NOTES.md)

_Field Note · Distributed Systems · ~25 min_

## What it covers
Atomic commit across distributed participants: the protocol, its failure modes, the blocking problem interviewers probe, and when 2PC fits versus a saga.

## Core ideas to own
- Phase 1 (prepare): coordinator asks each participant to prepare; participant durably writes its changes + a "prepared" record and votes yes/no. A yes is a promise it can commit later.
- Phase 2 (commit/abort): coordinator durably logs the decision, then tells everyone. All yes → commit; any no/timeout → abort.
- Blocking: a participant that voted yes and lost the coordinator can't decide alone; it holds locks until the coordinator recovers.
- Coordinator must log the decision before sending it, so recovery can resend.
- Latency: two round trips plus fsyncs; throughput bound by the slowest participant; locks held across network calls.
- Postgres supports it via `PREPARE TRANSACTION` / `COMMIT PREPARED`; orphaned prepared txns block vacuum.
- 3PC reduces blocking under crash failures, not partitions. Consensus (Paxos/Raft) for the coordinator removes the single point of failure.
- Saga: sequence of local txns with compensations; no global locks, but intermediate states are visible.

## Classic traps interviewers probe
- "Just use 2PC across microservices" — services, brokers and PSPs rarely support XA.
- Not knowing what a prepared participant does when the coordinator dies.
- Thinking abort is always possible after a yes vote.

## How to test your understanding here
1. Self-quiz:
   1. What does a "yes" vote promise?
   2. Why does 2PC block?
   3. What must the coordinator persist and when?
   4. When is a saga better?
   5. What's the operational risk of `PREPARE TRANSACTION` in Postgres?
   <details><summary>Answers</summary>

   1. It has durably prepared and will commit if told, even after a crash.
   2. Prepared participants can't unilaterally commit or abort without the decision.
   3. The commit/abort decision, before sending phase-2 messages.
   4. Across services you don't control, long-running flows, when availability matters more than isolation.
   5. Orphaned prepared txns hold locks and block vacuum / xid wraparound.
   </details>
2. Hands-on: two docker Postgres instances with `max_prepared_transactions=10`. In psql: BEGIN on both, write, `PREPARE TRANSACTION 't1'` on both, then don't commit. From a third session try to update the same row: expected blocked. Query `pg_prepared_xacts`, then `COMMIT PREPARED 't1'` and see the lock release. Restart one container while prepared: the txn is still there after restart (durable).

## Links to practice items
- Cross-Service Payment Flows: Sagas and Outbox
- Record refunds as reversing ledger entries (code review)
