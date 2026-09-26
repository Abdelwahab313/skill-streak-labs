---
lesson: postgres-L3-07-locking-contention
title: Locking & contention
skill: postgres
track: performance-indexing
level: L3
status: verified
version-pin: "PostgreSQL 16/17"
question-count: 12
updated: 2026-09-26
---

## postgres-L3-07-locking-contention-q01

```yaml
id: postgres-L3-07-locking-contention-q01
format: mcq
difficulty: 3
tags: [lock-modes, access-exclusive]
source: https://www.postgresql.org/docs/17/explicit-locking.html
last-verified: 2026-09-26
status: verified
```

### Stem

Which table-level lock mode is the only one that blocks a plain `SELECT` (no `FOR UPDATE/SHARE`)?

### Options

- A) `ROW EXCLUSIVE`
- B) `EXCLUSIVE`
- C) `SHARE`
- D) `ACCESS EXCLUSIVE`

### Answer

D

### Why

Plain reads take `ACCESS SHARE`, the weakest mode, and the docs state it plainly: only an `ACCESS EXCLUSIVE` lock blocks a `SELECT` (without `FOR UPDATE/SHARE`). `ACCESS EXCLUSIVE` is held by `DROP TABLE`, `TRUNCATE`, `VACUUM FULL`, non-concurrent `REFRESH MATERIALIZED VIEW`, and many `ALTER TABLE` forms — which is why those commands can freeze reads.

### Why not

- A) `ROW EXCLUSIVE` (taken by `INSERT`/`UPDATE`/`DELETE`/`MERGE`) coexists with `ACCESS SHARE` — writers don't block readers.
- B) `EXCLUSIVE` conflicts with everything except `ACCESS SHARE` — reads still pass; it's the near-miss distractor.
- C) `SHARE` (plain `CREATE INDEX`) blocks *writes*, not reads.

## postgres-L3-07-locking-contention-q02

```yaml
id: postgres-L3-07-locking-contention-q02
format: what-breaks
difficulty: 4
tags: [lock-queue, ddl, alter-table]
source: https://www.postgresql.org/docs/17/explicit-locking.html
last-verified: 2026-09-26
status: verified
```

### Stem

A migration runs `ALTER TABLE orders ADD COLUMN note text;` (a fast, catalog-only change) while one analytics query has been reading `orders` for 20 minutes. What happens to the rest of the workload?

### Scenario

```sql
-- session 1 (running for 20 min): SELECT ... FROM orders ...
-- session 2 (migration):          ALTER TABLE orders ADD COLUMN note text;
-- sessions 3..N (app traffic):    SELECT / UPDATE on orders
```

### Options

- A) The `ALTER` waits for `ACCESS EXCLUSIVE` behind the long query, and every later statement — even plain `SELECT`s — queues behind it: a full table outage until that query ends
- B) Only writes queue behind the `ALTER`; reads keep sharing the table with it while it waits
- C) Nothing — a catalog-only `ADD COLUMN` with no default requires no lock on the table's data, so the analytics query, reads, and writes all proceed while the catalog row is updated in place
- D) The `ALTER` cancels the long-running query automatically and proceeds

### Answer

A

### Why

`ALTER TABLE ... ADD COLUMN` needs `ACCESS EXCLUSIVE` even when it doesn't rewrite the table. Lock requests queue: the `ALTER` waits behind the analytics query's `ACCESS SHARE`, and because new `ACCESS SHARE` requests conflict with the *queued* `ACCESS EXCLUSIVE`, all subsequent statements pile up behind it. The mitigation is a short `lock_timeout` on the migration session plus retries, so the `ALTER` gives up instead of damming the queue.

### Why not

- B) Queue-jumping reads would starve lock upgrades forever; PostgreSQL deliberately makes conflicting requests wait in order.
- C) "Catalog-only" describes the amount of work, not the lock mode — the exclusive lock is still required, if only briefly.
- D) DDL never cancels competing queries; the DBA must do that (`pg_terminate_backend`) or bound the wait.

## postgres-L3-07-locking-contention-q03

```yaml
id: postgres-L3-07-locking-contention-q03
format: cloze-config
difficulty: 4
tags: [lock-timeout, safe-migrations]
source: https://www.postgresql.org/docs/17/runtime-config-client.html
last-verified: 2026-09-26
status: verified
```

### Stem

Fill in the parameter that makes a migration abort if it cannot acquire its lock within 2 seconds — the standard guard against DDL lock-queue pileups.

### Config

```sql
SET ____ = '2s';
ALTER TABLE orders ADD COLUMN note text;
```

### Answer

lock_timeout

### Why

`lock_timeout` aborts any statement that waits longer than the specified time *for a lock* (unlike `statement_timeout`, which measures total statement runtime). With a short `lock_timeout` plus retry loop, a blocked `ALTER` fails fast and releases the queue instead of blocking all traffic behind its pending `ACCESS EXCLUSIVE` request.

## postgres-L3-07-locking-contention-q04

```yaml
id: postgres-L3-07-locking-contention-q04
format: mcq
difficulty: 3
tags: [deadlocks, deadlock-detection]
source: https://www.postgresql.org/docs/17/explicit-locking.html
last-verified: 2026-09-26
status: verified
```

### Stem

Two transactions are each waiting on a row lock the other holds. How does PostgreSQL handle this?

### Options

- A) The server restarts the lock manager, releasing all locks
- B) It automatically detects the deadlock and resolves it by aborting one of the transactions, letting the other complete
- C) Both transactions simply wait until one of them hits `statement_timeout`, which breaks the tie by aborting that statement
- D) Both transactions are rolled back to their last savepoint

### Answer

B

### Why

PostgreSQL runs deadlock detection on waiters (checked after they've waited `deadlock_timeout`, default 1s) and resolves a cycle by aborting one participant with `ERROR: deadlock detected` (SQLSTATE 40P01); the survivor proceeds. Applications should treat that error as retryable — and the best defense is acquiring locks on multiple objects in a consistent order everywhere.

### Why not

- A) Exactly which transaction dies is chosen by the detector; the lock manager never resets wholesale.
- C) Without detection, a deadlock would hang indefinitely if timeouts are unset (`statement_timeout` defaults to 0/disabled); detection is unconditional.
- D) Only the chosen victim is aborted, and it is aborted entirely, not to a savepoint.

## postgres-L3-07-locking-contention-q05

```yaml
id: postgres-L3-07-locking-contention-q05
format: predict-output
difficulty: 4
tags: [deadlocks, lock-ordering]
source: https://www.postgresql.org/docs/17/explicit-locking.html
last-verified: 2026-09-26
status: verified
```

### Stem

Both sessions run concurrently, interleaved as numbered. What is the outcome?

### Code

```sql
-- Session A                              -- Session B
BEGIN;                                    BEGIN;
UPDATE acct SET bal=bal-10 WHERE id=1;   -- (1)
                                          UPDATE acct SET bal=bal-10 WHERE id=2;  -- (2)
UPDATE acct SET bal=bal+10 WHERE id=2;   -- (3) blocks
                                          UPDATE acct SET bal=bal+10 WHERE id=1;  -- (4)
```

### Options

- A) Within about a second, one session fails with `ERROR: deadlock detected`; the other's updates then complete
- B) Both sessions block forever until an admin intervenes
- C) Statement (4) succeeds immediately because B already holds a lock on the table
- D) Both sessions commit — row locks allow mutual waiting

### Answer

A

### Why

Step (3) waits for B's row lock on id=2; step (4) then waits for A's row lock on id=1 — a cycle. After a waiter has waited `deadlock_timeout` (default 1s), the deadlock detector runs, finds the cycle, and aborts one transaction so the other can finish. Consistent ordering (both sessions touching id=1 before id=2) would have made this a plain wait instead.

### Why not

- B) Indefinite hangs are what the detector exists to prevent.
- C) B holds a *row* lock on id=2 only; it must still wait for A's lock on id=1.
- D) Mutual waiting is precisely the condition that cannot be allowed to persist.

## postgres-L3-07-locking-contention-q06

```yaml
id: postgres-L3-07-locking-contention-q06
format: mcq
difficulty: 4
tags: [row-locks, select-for-update]
source: https://www.postgresql.org/docs/17/explicit-locking.html
last-verified: 2026-09-26
status: verified
```

### Stem

Transaction A holds `SELECT ... FOR UPDATE` on a row. Which concurrent operation on that row proceeds without waiting?

### Options

- A) An `UPDATE` of the row
- B) Another `SELECT ... FOR UPDATE` of the row
- C) A plain `SELECT` reading the row
- D) A `DELETE` of the row

### Answer

C

### Why

`FOR UPDATE` takes the strongest row-level lock: it blocks `UPDATE`, `DELETE`, and all `SELECT ... FOR UPDATE/NO KEY UPDATE/SHARE/KEY SHARE` on the row. But row-level locks never affect plain snapshot reads — MVCC lets a plain `SELECT` see the current committed version without acquiring any row lock.

### Why not

- A) `UPDATE` needs a conflicting row lock (`FOR UPDATE`/`FOR NO KEY UPDATE` strength) and waits.
- B) Two exclusive row locks on the same row cannot coexist; the second waits.
- D) `DELETE` requires the `FOR UPDATE`-strength lock — blocked.

## postgres-L3-07-locking-contention-q07

```yaml
id: postgres-L3-07-locking-contention-q07
format: fill-blank
difficulty: 3
tags: [pg-locks, monitoring]
source: https://www.postgresql.org/docs/17/view-pg-locks.html
last-verified: 2026-09-26
status: verified
```

### Stem

Complete the system view that lists every lock held or awaited in the cluster, including a `granted` flag showing who is stuck waiting.

### Code

```sql
SELECT locktype, relation::regclass, mode, granted, pid
FROM ____
WHERE NOT granted;
```

### Answer

pg_locks

### Why

`pg_locks` exposes the lock manager's state — one row per lock held or requested, with `granted = false` marking waiters. Joined to `pg_stat_activity` on `pid`, it answers "who is waiting on what, and who holds it", the first move in any contention investigation.

## postgres-L3-07-locking-contention-q08

```yaml
id: postgres-L3-07-locking-contention-q08
format: command-recall
difficulty: 4
tags: [pg-blocking-pids, blocked-queries]
source: https://www.postgresql.org/docs/17/functions-info.html
last-verified: 2026-09-26
status: verified
```

### Stem

Backend PID 4242 is stuck waiting on a lock. Write the query that returns the PID(s) of the session(s) directly blocking it.

### Answer

`SELECT pg_blocking_pids(4242);`

(accepted: used inside a larger query over `pg_stat_activity`, e.g. `SELECT pid, pg_blocking_pids(pid) FROM pg_stat_activity WHERE wait_event_type = 'Lock';`)

### Why

`pg_blocking_pids(pid)` computes exactly which processes hold or are queued ahead for the lock that the given process awaits — far more reliable than hand-joining `pg_locks` rows, since it understands lock queue ordering and conflict semantics. Feed the result to `pg_terminate_backend()` if the blocker must die.

## postgres-L3-07-locking-contention-q09

```yaml
id: postgres-L3-07-locking-contention-q09
format: mcq
difficulty: 4
tags: [create-index, concurrently, lock-modes]
source: https://www.postgresql.org/docs/17/explicit-locking.html
last-verified: 2026-09-26
status: verified
```

### Stem

What is the locking difference between `CREATE INDEX` and `CREATE INDEX CONCURRENTLY` on a busy table?

### Options

- A) Both block writes; `CONCURRENTLY` merely lowers the build's I/O priority
- B) Plain `CREATE INDEX` takes a `SHARE` lock that blocks all writes; `CONCURRENTLY` takes `SHARE UPDATE EXCLUSIVE`, letting reads and writes continue
- C) Plain `CREATE INDEX` blocks reads and writes; `CONCURRENTLY` blocks only reads
- D) There is no locking difference between the two; `CONCURRENTLY` simply builds the index with parallel workers, so the same lock is just held for a shorter time

### Answer

B

### Why

`CREATE INDEX` acquires `SHARE`, which conflicts with `ROW EXCLUSIVE` — every `INSERT`/`UPDATE`/`DELETE` waits until the build finishes. The `CONCURRENTLY` variant acquires `SHARE UPDATE EXCLUSIVE` and performs multiple scans/waits instead, so DML continues; the tradeoffs are a slower build (two table scans), waits for existing transactions that could use the index to finish, and an `INVALID` leftover index if the build fails.

### Why not

- A) I/O throttling is not part of either command; the difference is lock mode.
- C) Neither form blocks plain reads — `SHARE` coexists with `ACCESS SHARE`.
- D) Parallel builds exist for both forms; `CONCURRENTLY` is about concurrency *with DML*, not build parallelism.

## postgres-L3-07-locking-contention-q10

```yaml
id: postgres-L3-07-locking-contention-q10
format: debug-snippet
difficulty: 4
tags: [idle-in-transaction, row-locks]
source: https://www.postgresql.org/docs/17/runtime-config-client.html
last-verified: 2026-09-26
status: verified
```

### Stem

App `UPDATE`s intermittently hang for minutes. You capture the state below. What is the root cause, and the durable fix?

### Code

```
-- pg_stat_activity
 pid  |        state        |  xact_age  | query
------+---------------------+------------+--------------------------------
 8801 | idle in transaction | 00:41:17   | UPDATE carts SET ... WHERE id=7
 9310 | active              | 00:03:02   | UPDATE carts SET ... WHERE id=7
```

### Options

- A) Row 7 is corrupted; `REINDEX` the carts table
- B) The table needs `fillfactor = 100` so both updates fit on one page
- C) Autovacuum is holding a lock on row 7 while it prunes that page; lower `autovacuum_vacuum_cost_delay` so its passes complete quickly enough to stop blocking the application's updates for minutes at a time
- D) Session 8801 opened a transaction, wrote row 7, and never committed — its row lock blocks 9310 indefinitely; fix the app's transaction handling and set `idle_in_transaction_session_timeout` as a backstop

### Answer

D

### Why

`idle in transaction` for 41 minutes means an open transaction holding all its locks (and pinning the xmin horizon) while doing nothing — typically an app path that returns without commit/rollback or an ORM/connection-pool bug. Killing 8801 unblocks 9310 now; the durable fix is correct transaction lifecycles plus `idle_in_transaction_session_timeout`, which forcibly terminates such sessions.

### Why not

- A) Lock waits are orderly queueing, not corruption; nothing here implicates indexes.
- B) Page layout doesn't arbitrate row-lock conflicts; two writers to one row always serialize.
- C) Plain autovacuum takes `SHARE UPDATE EXCLUSIVE`, which never conflicts with row-level DML locks.

## postgres-L3-07-locking-contention-q11

```yaml
id: postgres-L3-07-locking-contention-q11
format: mcq
difficulty: 4
tags: [advisory-locks, application-locking]
source: https://www.postgresql.org/docs/17/explicit-locking.html
last-verified: 2026-09-26
status: verified
```

### Stem

Ten worker processes must ensure only one runs a nightly job at a time, without adding a "locks" table. Which PostgreSQL mechanism fits?

### Options

- A) `SELECT ... FOR KEY SHARE` on any convenient row
- B) Setting `max_connections = 1` during the job window
- C) Advisory locks — e.g. `pg_try_advisory_lock(42)`: application-defined meaning, fast, no table bloat, auto-released at session end
- D) `LOCK TABLE jobs IN ACCESS EXCLUSIVE MODE` held for the whole job's duration, so any second worker simply blocks until the first one finishes

### Answer

C

### Why

Advisory locks exist for exactly this: locks with application-defined meaning that the server doesn't interpret. Compared with a flag row in a table they are faster, avoid bloat, and are cleaned up automatically at session end (session-level) or transaction end (`pg_advisory_xact_lock`). `pg_try_advisory_lock` returns false immediately for the nine losers instead of queueing them.

### Why not

- A) `FOR KEY SHARE` is the *weakest* row lock; multiple workers could hold it simultaneously, so it serializes nothing.
- B) A cluster-wide connection limit takes down every other application to serialize one job.
- D) Holding `ACCESS EXCLUSIVE` on a real table blocks all its readers/writers — massive collateral damage for a mutex.

## postgres-L3-07-locking-contention-q12

```yaml
id: postgres-L3-07-locking-contention-q12
format: order-steps
difficulty: 4
tags: [contention-investigation, monitoring]
source: https://www.postgresql.org/docs/17/view-pg-locks.html
last-verified: 2026-09-26
status: verified
```

### Stem

Users report queries "hanging". Order the lock-contention investigation.

### Steps

- A) Decide: terminate the blocker (`pg_terminate_backend`) or wait — then fix the root cause (app transaction bug, missing `lock_timeout` on DDL, batch job timing)
- B) Confirm it is lock waiting: `pg_stat_activity` rows with `wait_event_type = 'Lock'`
- C) Inspect what the blockers are doing: their `state`, `xact_start`, and current query in `pg_stat_activity`
- D) Identify who blocks whom: `pg_blocking_pids(pid)` for each waiting backend

### Answer

B, D, C, A

### Why

First establish that the hang is a lock wait, not I/O or CPU (`wait_event_type` says which). Then map the blocking graph, then understand the blocker's state — an `idle in transaction` blocker is an app bug, an `active` one may just need to finish. Only then act, because killing a backend mid-write costs a rollback and may recur immediately if the root cause stands. Enabling `log_lock_waits` afterward gives permanent visibility into waits exceeding `deadlock_timeout`.
