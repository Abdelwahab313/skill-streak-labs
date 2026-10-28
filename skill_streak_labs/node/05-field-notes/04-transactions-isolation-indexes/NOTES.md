# Transactions, Isolation and Indexes

_Field Note · Fundamentals, Distributed Systems · ~12 min_

## Mental model

ACID is four separate guarantees, each delivered by a different mechanism. Atomicity: all of a transaction's writes or none (undo/MVCC). Consistency: constraints hold before and after (the application plus declared constraints). Isolation: concurrent transactions don't see each other's in-progress work, to a *degree you choose*. Durability: once commit returns, a crash doesn't lose it (WAL + fsync). Most production bugs live in the "I" because the default isolation level allows anomalies people assume are impossible. Separately, an index turns "read every row" into "walk a tree to the row".

```
  Txn A                     Txn B                    Postgres (READ COMMITTED default)
  BEGIN                     BEGIN
  SELECT bal -> 100         SELECT bal -> 100        both see snapshot per statement
  UPDATE bal = 100-30                                A takes row lock
                            UPDATE bal = 100-30      B waits for A's row lock
  COMMIT                                             A commits bal=70
                            (unblocks) sets 70       B writes the value it computed: lost update
                            COMMIT                   final 70, expected 40
```

## Mechanics

**Atomicity and durability via the WAL.** Every change is first appended to the write-ahead log. On commit, Postgres flushes the WAL up to the commit record (with `synchronous_commit=on`, the default), then returns. Data pages are written later by the checkpointer. After a crash, redo replays the WAL from the last checkpoint. That is why commit latency ≈ one fsync (≈0.1-few ms on SSD, much more on network disks) and why group commit batches many transactions into one fsync.

**MVCC.** Postgres keeps multiple versions of a row (tuples with `xmin`/`xmax`). A reader gets a *snapshot*: the set of transactions that were committed when the snapshot was taken. Readers never block writers and writers never block readers; writers do block other writers on the same row. Old versions are cleaned by VACUUM; long-running transactions prevent cleanup and cause bloat.

**Isolation levels (SQL standard names, Postgres behaviour).**
- *Read committed* (Postgres default, verified in the PostgreSQL docs for `default_transaction_isolation`, 2026-10-27): each *statement* sees a fresh snapshot. Prevents dirty reads. Allows non-repeatable reads, phantoms, and lost updates under read-modify-write in the application.
- *Repeatable read*: one snapshot for the whole transaction (snapshot isolation). In Postgres, a concurrent update to a row you then try to update raises `could not serialize access due to concurrent update`, so you retry. Still allows *write skew* (two transactions each read an overlapping set and write disjoint rows, e.g. two doctors both go off call).
- *Serializable* (SSI in Postgres): detects dangerous read/write dependency cycles and aborts one transaction. Correct, but you must retry on SQLSTATE `40001`.
- *Read uncommitted* in Postgres behaves as read committed.
- *Other engines differ.* MySQL InnoDB defaults to *repeatable read*, and its locking reads (`SELECT ... FOR UPDATE`, `UPDATE`, `DELETE`) take next-key and gap locks on the index ranges they scan, so they block concurrent inserts into those gaps (fewer phantoms, more lock waits and deadlocks). A plain `SELECT` in InnoDB reads the transaction snapshot, while an `UPDATE` in the same transaction acts on the latest committed row. Never assume an isolation name means the same thing across databases.

**Fixing lost updates without raising isolation.** Use an atomic statement (`UPDATE accounts SET bal = bal - 30 WHERE id=1 AND bal >= 30`), or lock explicitly (`SELECT ... FOR UPDATE`), or use optimistic concurrency (`UPDATE ... WHERE id=1 AND version=7` and check the affected row count).

**Work queues: `FOR UPDATE SKIP LOCKED`.** `SELECT ... FROM jobs WHERE status='ready' ORDER BY id LIMIT 10 FOR UPDATE SKIP LOCKED` lets many workers claim different rows without waiting on each other; rows locked by another worker are skipped, not waited on. It gives up strict ordering across workers, which is fine for jobs and wrong for anything that must be processed in sequence.

**Indexes.** The default B-tree is a balanced tree with a high fan-out (hundreds of keys per 8 KB page), so 1M rows is about 3 levels deep. A lookup reads about 3-4 pages instead of scanning every page. Costs: every insert/update writes each index too (write amplification), and indexes consume RAM in the buffer cache. Composite index `(a, b)` serves `WHERE a=?` and `WHERE a=? AND b=?`; for `WHERE b=?` alone it is normally useless (leftmost-prefix rule). Since PostgreSQL 18, a B-tree *skip scan* can still use it when `a` has only a few distinct values: the planner runs one `a=N AND b=?` search per value of `a`. With many distinct `a` values it still prefers a sequential scan, so lead with the column you filter on. A covering index (`INCLUDE`) allows index-only scans. Low-selectivity columns (booleans) rarely benefit; the planner may still choose a sequential scan.

**Reading a plan.** `EXPLAIN ANALYZE` shows the chosen plan with real timings. Look for `Seq Scan` on big tables, row-estimate vs actual mismatches (stale statistics, so run `ANALYZE`), and `Rows Removed by Filter`.

## Trade-offs

| Isolation level | Anomalies prevented | Anomalies allowed | Cost |
|---|---|---|---|
| Read committed | Dirty read | Non-repeatable read, phantom, lost update (app RMW), write skew | Lowest; no serialization retries |
| Repeatable read (SI) | + non-repeatable read, phantom (in PG), lost update on same row | Write skew | Retry on 40001 |
| Serializable (SSI) | All | None | More aborts, must retry, some tracking overhead |

| Lost-update fix | Concurrency | Complexity | Notes |
|---|---|---|---|
| Atomic `UPDATE ... SET x = x - n` | High | Lowest | Only if logic fits in SQL |
| `SELECT ... FOR UPDATE` | Serialises per row | Low | Watch lock ordering (deadlocks) |
| Optimistic version column | High when few conflicts | Medium | Retry loop in the app |
| Serializable isolation | Medium | Medium | Generic; retry everything |

## Failure modes in production

- **Symptom:** wallet balances drift under concurrency. **Cause:** read in the app, compute, write back at read committed (lost update). **Fix:** atomic update with a guard, or `FOR UPDATE`, plus a test that runs 100 concurrent debits.
- **Symptom:** on-call roster ends with nobody on call. **Cause:** write skew under repeatable read. **Fix:** serializable, or materialise the conflict (lock a shared "roster" row).
- **Symptom:** a query that took 5 ms now takes 5 s after a data load. **Cause:** stale statistics, so the planner chose a nested loop on a wrong row estimate. **Fix:** `ANALYZE`; check autovacuum; consider extended statistics.
- **Symptom:** table and index size balloon; queries slow down. **Cause:** a long-running transaction (or an idle-in-transaction connection) blocks VACUUM. **Fix:** `idle_in_transaction_session_timeout`; monitor `pg_stat_activity` for old `xact_start`.
- **Symptom:** deadlock errors under load. **Cause:** two code paths lock the same rows in opposite orders. **Fix:** lock in a consistent order (e.g. by id), keep transactions short, retry on `40P01`.
- **Symptom:** inserts slow after adding 6 indexes. **Cause:** write amplification. **Fix:** drop unused indexes (`pg_stat_user_indexes.idx_scan = 0`).

## Worked interview answer

*Prompt: "Two requests withdraw money from the same account at the same time. What can go wrong and how do you prevent it?"*

"At Postgres's default, read committed, the classic bug is a lost update. Both transactions read balance 100, both compute 70 in the app, both write 70. One withdrawal disappears, and with an overdraft check it can also let both through when only one should pass.

Read committed doesn't prevent this, because each statement just sees the latest committed data; the second UPDATE waits on the row lock and then overwrites.

My first choice is to make it one atomic statement: `UPDATE accounts SET balance = balance - 30 WHERE id = $1 AND balance >= 30`, then check the affected row count. Zero rows means insufficient funds. Postgres re-evaluates the WHERE after acquiring the lock, so this is safe at read committed.

If the logic is too complex for one statement, I'd `SELECT ... FOR UPDATE` the account row inside the transaction, which serialises withdrawals on that account. Or I'd use a version column with optimistic retries if contention is low.

If the invariant spans multiple rows, like 'total across accounts stays non-negative', row locks on one row aren't enough. Then it's write skew, and I'd either lock a parent row or use serializable isolation with a retry loop on 40001.

Whatever I pick, I'd prove it with a test that fires 100 concurrent withdrawals and asserts the final balance."

## Hands-on lab

```bash
docker run -d --name pg101 -e POSTGRES_PASSWORD=x -p 5433:5432 postgres:18
export PGPASSWORD=x; p() { psql -h localhost -p 5433 -U postgres "$@"; }   # a function works in bash and zsh
p -c "CREATE TABLE acct(id int primary key, bal int); INSERT INTO acct VALUES (1,100);"
```

(a) Lost update. Session 1 and session 2 (two terminals, each running `psql -h localhost -p 5433 -U postgres`):

```sql
-- S1                                   -- S2
BEGIN; SELECT bal FROM acct WHERE id=1; -- 100
                                        BEGIN; SELECT bal FROM acct WHERE id=1; -- 100
UPDATE acct SET bal=70 WHERE id=1;
                                        UPDATE acct SET bal=70 WHERE id=1;  -- blocks
COMMIT;
                                        -- unblocks
                                        COMMIT;
SELECT bal FROM acct;  -- 70, expected 40
```

(b) Same with `BEGIN ISOLATION LEVEL REPEATABLE READ;` in both. Expected on S2's UPDATE after S1 commits: `ERROR: could not serialize access due to concurrent update`.

(c) Index:

```sql
CREATE TABLE t AS SELECT g id, md5(g::text) v FROM generate_series(1,1000000) g;
ANALYZE t;
EXPLAIN ANALYZE SELECT * FROM t WHERE v = md5('777');   -- Seq Scan (parallel), tens of ms
CREATE INDEX ON t(v);
EXPLAIN ANALYZE SELECT * FROM t WHERE v = md5('777');   -- Index Scan, well under 1 ms
```

(d) Leftmost prefix and skip scan (PostgreSQL 18+):

```sql
CREATE TABLE s AS SELECT g % 4 AS a, g AS b FROM generate_series(1,1000000) g;
CREATE INDEX ON s(a, b); ANALYZE s;
EXPLAIN ANALYZE SELECT * FROM s WHERE b = 777;   -- Index Only Scan using s_a_b_idx, Index Searches: 5, ~0.04 ms
UPDATE s SET a = b; VACUUM ANALYZE s;           -- now a has 1M distinct values
EXPLAIN ANALYZE SELECT * FROM s WHERE b = 777;   -- Parallel Seq Scan, ~9 ms
```

Measured on PostgreSQL 18.0 (2026-10-28). On 17 the first query is already a parallel sequential scan: the index is useless for `b` alone.

## Node.js angle

- A transaction in node-postgres must run on one checked-out client: `const c = await pool.connect()`, then `BEGIN`…`COMMIT` on `c`, then `c.release()`. Calling `pool.query('BEGIN')` and `pool.query('UPDATE ...')` can land on different connections, so there is no transaction at all; the node-postgres transactions guide says the same.
- Forgetting `release()` (or releasing twice) leaks pool slots; with `connectionTimeoutMillis` defaulting to 0 (no timeout — verified, node-postgres docs, 2026-10-27), later requests wait forever instead of failing.
- Serializable isolation needs a retry loop on SQLSTATE `40001` (and `40P01` deadlock): wrap the transaction function and retry with jitter.
- Money and 64-bit ids: `pg` returns `int8`/`numeric` as strings by default (its type parser only converts types that fit a JS number), which is correct — converting them to JS `number` loses precision above 2^53 and floats corrupt cents.

## Further reading

- PostgreSQL docs, chapter 13 "Concurrency Control" (transaction isolation): https://www.postgresql.org/docs/current/transaction-iso.html
- Kleppmann, *DDIA*, chapter 7 "Transactions" (weak isolation, write skew).
- Berenson et al., "A Critique of ANSI SQL Isolation Levels" (1995).
- Cahill, Röhm, Fekete, "Serializable Isolation for Snapshot Databases" (SIGMOD 2008).
- Ports & Grittner, "Serializable Snapshot Isolation in PostgreSQL" (VLDB 2012).
