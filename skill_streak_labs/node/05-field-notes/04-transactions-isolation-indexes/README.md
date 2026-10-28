# Transactions, Isolation and Indexes

Full notes: [NOTES.md](NOTES.md)

_Field Note · Fundamentals, Distributed Systems · ~12 min_

## What it covers
ACID as four separate guarantees, what a transaction actually holds, what each isolation level allows, and why an index turns a scan into a seek.

## Core ideas to own
- Atomicity: all or nothing on abort. Consistency: app invariants plus constraints. Isolation: concurrent txns don't see each other's partial state (to a degree). Durability: committed survives crash (WAL + fsync).
- Anomalies: dirty read, non-repeatable read, phantom, lost update, write skew.
- Postgres: READ COMMITTED default; REPEATABLE READ is snapshot isolation (prevents lost update by erroring, still allows write skew); SERIALIZABLE (SSI) prevents write skew, may abort with 40001.
- Read-modify-write in app code under READ COMMITTED loses updates; fix with atomic `UPDATE ... SET x = x + 1`, `SELECT ... FOR UPDATE`, or optimistic version column.
- Row locks are held until commit; long transactions block others and hold back vacuum.
- B-tree index: O(log n) lookups, range scans, ordered reads; every index costs writes and space.
- Composite index column order matters (leftmost prefix). PostgreSQL 18 skip scan can use `(a, b)` for `WHERE b = ?` only when `a` has few distinct values.

## Classic traps interviewers probe
- "ACID means no race conditions" — not at READ COMMITTED.
- Check-then-insert races (two inserts pass the "not exists" check); fix with unique constraint.
- Assuming SERIALIZABLE never fails; you must retry on serialization errors.
- Doing an HTTP call inside a transaction while holding locks.

## How to test your understanding here
1. Self-quiz:
   1. Which anomaly does REPEATABLE READ in Postgres still allow?
   2. Two txns read balance 100, both write 100-30. Name the anomaly and two fixes.
   3. What's write skew? Give the on-call doctors example.
   4. Why might an index on (a, b) not help `WHERE b = ?`?
   5. What does durability depend on physically?
   <details><summary>Answers</summary>

   1. Write skew.
   2. Lost update; `UPDATE ... SET balance = balance - 30`, `SELECT FOR UPDATE`, version check, or REPEATABLE READ (errors on conflict).
   3. Two txns each check "at least one other doctor on call" then each remove themselves; constraint across rows broken. Fix: SERIALIZABLE or lock the set.
   4. Leftmost prefix rule: b alone isn't a prefix, so the index is ordered by a first and the b values are scattered. Exception: PostgreSQL 18 skip scan can use it when a has only a handful of distinct values (one search per a value).
   5. WAL flushed (fsync) to stable storage before commit acknowledged.
   </details>
2. Hands-on: `docker run -e POSTGRES_PASSWORD=x -p 5433:5432 postgres:18`, open two `psql` sessions. (a) Both `BEGIN; SELECT balance` then `UPDATE ... SET balance = <read value - 30>; COMMIT` — expected: one deduction lost. (b) Repeat with `BEGIN ISOLATION LEVEL REPEATABLE READ` — expected: the second session's `UPDATE` (not its commit) fails with `could not serialize access due to concurrent update` once the first commits. (c) `EXPLAIN ANALYZE` a lookup on 1M rows before and after `CREATE INDEX` — Seq Scan becomes Index Scan.

## Links to practice items
- Concurrent Wallet, Stock Holds and Releases (build it)
- Refund Retries and the Drifting Ledger (bug hunt)
- Index Structures and Their Costs, Log Before You Write: WAL and Crash Safety
