# Atomic Commit Across Services: 2PC

_Field Note · Distributed Systems · ~25 min_

## Mental model

Two-phase commit (2PC) makes several independent resource managers (databases, queues) commit or abort *together*. A coordinator first asks every participant "can you commit?" (prepare); each participant makes its work durable and promises to obey the final decision. If all say yes, the coordinator records "commit" and tells everyone; any "no" or timeout means abort. The guarantee is atomicity. The cost is **blocking**: a participant that voted yes has given up its right to decide alone, so if the coordinator dies before announcing the decision, that participant holds its locks until the coordinator comes back.

```
coordinator                 participant A                 participant B
  │ PREPARE ───────────────> write redo/undo, lock rows   │
  │ PREPARE ─────────────────────────────────────────────> write, lock
  │ <───────────── YES (durable promise)                   │
  │ <────────────────────────────────────────────── YES    │
  │ log COMMIT decision (durable)   ← the commit point
  │ COMMIT ────────────────> apply, release locks          │
  │ COMMIT ──────────────────────────────────────────────> apply, release
  ╳ coordinator crashes after YESes, before the decision reaches B:
      B is "in doubt": cannot commit (maybe someone voted no), cannot abort (maybe commit was logged)
      → holds locks until the coordinator recovers
```

## Mechanics

**Phase 1: prepare (voting).** The coordinator sends PREPARE. Each participant checks constraints, writes all changes plus a "prepared" record to its durable log (so it survives a crash), keeps its locks, and replies YES. Or it replies NO and aborts locally. After YES, the participant may not unilaterally abort or commit.

**Phase 2: commit/abort (decision).** If every vote is YES, the coordinator durably logs COMMIT. That log write is the atomic commit point. Then it sends COMMIT to all; participants apply, release locks, and ack. Any NO or prepare timeout → log ABORT and send ABORT. The coordinator retries phase-2 messages until every participant acks; participants must handle duplicate COMMIT messages (idempotent).

**Recovery.**
- A participant crashing *before* voting: the coordinator times out and aborts.
- A participant crashing *after* voting YES: on restart it finds the prepared record, still holds (re-acquires) the locks, and asks the coordinator for the outcome.
- The coordinator crashing *before* logging a decision: on recovery it aborts (presumed abort).
- The coordinator crashing *after* logging the decision: on recovery it re-sends it.
- The coordinator crashing *during the window* while participants wait: participants are blocked, in doubt. They can't safely ask each other unless one of them knows the outcome (cooperative termination helps only if someone has received the decision or voted NO).

**Cost.** At least 2 round trips plus forced log writes (fsync) at each participant and at the coordinator before commit. Locks are held across both phases, including network latency, so throughput on contended rows drops. Availability is the *product* of all participants' availability: any one being down blocks commits.

**Real implementations.**
- XA (X/Open DTP): the standard interface between a transaction manager and resource managers (JTA in Java, MySQL/Postgres XA).
- Postgres: `PREPARE TRANSACTION 'gid'`, `COMMIT PREPARED 'gid'`, `ROLLBACK PREPARED 'gid'`, visible in `pg_prepared_xacts`. Disabled by default: `max_prepared_transactions` defaults to 0 and can only be set at server start (verified in the PostgreSQL docs, 2026-10-27). Prepared transactions survive restarts and keep their locks; an orphaned one blocks VACUUM and holds row locks indefinitely.
- Inside distributed databases (Spanner, CockroachDB, YugabyteDB), 2PC runs *across replicated groups*. Each participant and the coordinator are themselves Raft/Paxos groups, so "the coordinator crashed" means a leader failover, not a lost decision. That removes most of the blocking problem in practice.

**Three-phase commit (3PC)** adds a pre-commit phase to avoid blocking, but it assumes bounded network delay; under real partitions it can violate safety. It isn't used in practice. Consensus-replicated coordinators are the actual fix.

**When to use sagas instead.** Across services you own separately (orders, payments, inventory), 2PC couples their availability and lock lifetimes and needs every service's datastore to support XA. Sagas use a sequence of local transactions with compensating actions, eventually consistent, no global locks, and a reliable event flow (outbox). See `24-sagas-and-outbox`.

## Trade-offs

| Approach | Atomicity | Isolation across participants | Availability | Latency | Coupling |
|---|---|---|---|---|---|
| 2PC (XA) | Strong, atomic | Yes, locks held until commit | Lowest (all must be up; blocking) | 2+ RTT + fsyncs | Tight (same TM, XA support) |
| 2PC over consensus groups (Spanner) | Strong | Yes | High (no single-node blocking) | Higher (consensus per phase) | Inside one database product |
| Saga (orchestrated or choreographed) | Eventual, via compensation | None (intermediate states visible) | High | Low per step | Loose |
| Outbox + idempotent consumers | Effectively-once events | None | High | Async | Loose |

## Failure modes in production

- **Symptom:** rows locked for hours; VACUUM not progressing. **Cause:** an orphaned prepared transaction left after a coordinator crash. **Fix:** monitor `pg_prepared_xacts` age; have the transaction manager recover; manual `ROLLBACK PREPARED` only after confirming the global decision.
- **Symptom:** checkout fails whenever the inventory DB has maintenance. **Cause:** a cross-service 2PC; overall availability is the product of all participants. **Fix:** a saga with compensation; or keep the transactional boundary inside one service.
- **Symptom:** throughput collapses on hot items. **Cause:** locks held across two network round trips and fsyncs. **Fix:** shorten contention (reservation rows), or avoid distributed transactions on hot paths.
- **Symptom:** after a network partition, one DB committed and another rolled back. **Cause:** a home-grown "2PC" in application code without a durable coordinator log (or heuristic decisions taken by an operator). **Fix:** a real transaction manager with a durable decision log, or switch to a saga with explicit compensation.
- **Symptom:** `ERROR: prepared transactions are disabled`. **Cause:** `max_prepared_transactions = 0` (default). **Fix:** set it (≥ `max_connections` if every session may prepare) and restart.

## Worked interview answer

*Prompt: "How does 2PC work, and would you use it between our order and payment services?"*

"2PC has a coordinator and participants. In phase one the coordinator sends prepare; each participant writes its changes and a prepared record durably, keeps its locks, and votes yes or no. Voting yes is a promise: from then on it can't decide on its own. If all vote yes, the coordinator durably logs commit, which is the actual commit point, and then tells everyone to commit. Any no or timeout leads to abort.

The flaw interviewers look for is blocking. If the coordinator crashes after the participants voted yes but before they learn the decision, they're in doubt. They can't commit, because someone might have voted no, and they can't abort, because commit might already be logged. So they hold locks until the coordinator recovers. Availability also becomes the product of all participants', and locks are held across two round trips plus fsyncs.

Databases like Spanner make 2PC practical by making the coordinator and each participant a Paxos or Raft group, so a crash is a leader failover rather than a lost decision.

Between our own order and payment services, I wouldn't use 2PC: it ties their availability together, needs XA support in both datastores, and holds locks across services. I'd use a saga instead: the order service creates an order as pending, emits an event via a transactional outbox, payment charges with an idempotency key, and on failure we run compensations like cancelling the order or releasing inventory. We give up isolation, since intermediate states are visible, so the UI and the state machine have to model 'pending'."

## Hands-on lab

```bash
for p in 5450 5451; do
  docker run -d --name tpc$p -e POSTGRES_PASSWORD=x -p $p:5432 postgres:18 -c max_prepared_transactions=10
done
export PGPASSWORD=x
for p in 5450 5451; do psql -h localhost -p $p -U postgres -c "CREATE TABLE acct(id int primary key, bal int); INSERT INTO acct VALUES (1,100);"; done
```

Session on each DB (two terminals):

```sql
BEGIN;
UPDATE acct SET bal = bal - 10 WHERE id = 1;   -- on 5450;  use + 10 on 5451
PREPARE TRANSACTION 't1';                       -- the session is now free; the txn persists
```

Third session on 5450:

```sql
SELECT bal FROM acct WHERE id = 1 FOR UPDATE NOWAIT;
-- ERROR: could not obtain lock on row in relation "acct": the prepared txn holds the row lock
SELECT bal FROM acct WHERE id = 1;   -- returns 100: plain reads aren't blocked, and the prepared change isn't visible yet
```

Fourth session on 5450:

```sql
SELECT gid, prepared, owner FROM pg_prepared_xacts;  -- shows t1
```

Restart while prepared: `docker restart tpc5450`, reconnect, and query `pg_prepared_xacts` again. Expected: `t1` is still there (durable), and the `FOR UPDATE NOWAIT` query still fails, so the lock survived the restart. Then run `COMMIT PREPARED 't1';` on both databases. The `FOR UPDATE NOWAIT` query now succeeds, and the balances are 90 on 5450 and 110 on 5451.

Experiment the in-doubt case: prepare on both, then `COMMIT PREPARED` only on 5450 and "crash" the coordinator (just stop). 5451 stays prepared with its lock held until you decide.

## Node.js angle

- node-postgres just sends SQL, so `PREPARE TRANSACTION 'gid'` / `COMMIT PREPARED 'gid'` work on a checked-out client, but Postgres ships with `max_prepared_transactions = 0` (see Mechanics) and a crashed coordinator leaves in-doubt transactions holding locks until someone resolves them.
- Never hold a `pg` client (and its row locks) open across a remote HTTP call; a slow downstream turns into pool exhaustion for unrelated requests.
- In Node microservices the practical answer is a saga with an outbox table and a poller/CDC; durable-execution engines (Temporal's TypeScript SDK, `@temporalio/workflow`) make the saga's state machine explicit.
- A process that crashes between steps must be able to resume: persist the step state before each side effect, keyed by an id that downstream calls use as their idempotency key.

## Further reading

- Jim Gray & Andreas Reuter, *Transaction Processing: Concepts and Techniques* (2PC, presumed abort).
- Kleppmann, *DDIA*, chapter 9, "Atomic Commit and Two-Phase Commit (2PC)".
- PostgreSQL docs, "PREPARE TRANSACTION": https://www.postgresql.org/docs/current/sql-prepare-transaction.html
- Corbett et al., "Spanner: Google's Globally-Distributed Database" (OSDI 2012), 2PC over Paxos groups.
- Garcia-Molina & Salem, "Sagas" (SIGMOD 1987).
