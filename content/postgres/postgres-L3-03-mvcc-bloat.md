---
lesson: postgres-L3-03-mvcc-bloat
title: MVCC & bloat
skill: postgres
track: architecture-config
level: L3
status: verified
version-pin: "PostgreSQL 16/17"
question-count: 12
updated: 2026-09-26
---

## postgres-L3-03-mvcc-bloat-q01

```yaml
id: postgres-L3-03-mvcc-bloat-q01
format: mcq
difficulty: 3
tags: [mvcc, concurrency, snapshots]
source: https://www.postgresql.org/docs/17/mvcc-intro.html
last-verified: 2026-09-26
status: verified
```

### Stem

Under PostgreSQL's MVCC model, what blocking relationship exists between a plain `SELECT` and a concurrent `UPDATE` on the same rows?

### Options

- A) The `UPDATE` waits until the `SELECT` finishes scanning the affected pages, then applies its changes
- B) Whichever started later waits for the earlier one
- C) Neither blocks the other — reading never blocks writing and writing never blocks reading
- D) The `SELECT` waits until the `UPDATE` commits

### Answer

C

### Why

Each statement sees a snapshot of the data as of some earlier moment, so locks acquired for querying do not conflict with locks acquired for writing: reading never blocks writing and writing never blocks reading. The reader simply sees the pre-update row version.

### Why not

- A) Writers conflict with other *writers* on the same row, not with snapshot readers.
- B) Queue-like ordering applies to conflicting lock requests; a snapshot read requests no conflicting lock.
- D) That is reader-blocking behavior from lock-based systems (or `SELECT ... FOR UPDATE`, which *does* take row locks) — plain reads never wait on writers.

## postgres-L3-03-mvcc-bloat-q02

```yaml
id: postgres-L3-03-mvcc-bloat-q02
format: mcq
difficulty: 3
tags: [mvcc, row-versions, dead-tuples]
source: https://www.postgresql.org/docs/17/routine-vacuuming.html
last-verified: 2026-09-26
status: verified
```

### Stem

Physically, what does an `UPDATE` of one row do in PostgreSQL's heap?

### Options

- A) Writes a new row version and leaves the old version in place as a dead tuple for VACUUM to reclaim later
- B) Modifies the row's bytes in place, journaling the old value to an undo segment so concurrent readers can reconstruct it
- C) Deletes the old row immediately and inserts the new one in the freed slot
- D) Writes the new version only to WAL until a checkpoint merges it into the heap

### Answer

A

### Why

An `UPDATE` (like a `DELETE`) does not immediately remove the old version: it inserts a new row version and marks the old one expired (its `xmax` is set). The old version must remain until no snapshot can see it; only then can VACUUM reclaim the space. This copy-on-write design is why update-heavy tables bloat without adequate vacuuming.

### Why not

- B) The undo-segment model is Oracle/MySQL-InnoDB; carrying it over is the most common cross-database misconception about Postgres.
- C) Immediate removal would break concurrent snapshots still entitled to the old version.
- D) WAL records the change for crash recovery, but the new heap version is written to (shared-buffered) heap pages at update time, not deferred to checkpoints.

## postgres-L3-03-mvcc-bloat-q03

```yaml
id: postgres-L3-03-mvcc-bloat-q03
format: mcq
difficulty: 4
tags: [xmin-xmax, system-columns, visibility]
source: https://www.postgresql.org/docs/17/ddl-system-columns.html
last-verified: 2026-09-26
status: verified
```

### Stem

You select the hidden `xmax` system column and see a *visible* row version with a nonzero `xmax`. What does that usually indicate?

### Options

- A) The row is scheduled for removal at the next checkpoint, which flushes deleted row versions out of the heap
- B) A transaction tried to delete (or update) the row and either hasn't committed yet or was rolled back
- C) The row was inserted by a subtransaction
- D) The row is corrupted and should be reindexed

### Answer

B

### Why

`xmax` is the transaction ID of the deleting transaction, or zero for an undeleted row version. The docs note it can be nonzero in a visible row version — usually meaning the deleting transaction hasn't committed, or the deletion was rolled back. (`UPDATE` sets `xmax` on the old version too, since an update is a delete-plus-insert.)

### Why not

- A) Checkpoints flush dirty pages to disk; tuple removal is VACUUM's job and is driven by visibility, not checkpoints.
- C) The *inserting* transaction is recorded in `xmin`; subtransactions don't put their ID in `xmax` of rows they merely inserted.
- D) `xmax` is normal MVCC bookkeeping, not a corruption signal; nothing here involves indexes.

## postgres-L3-03-mvcc-bloat-q04

```yaml
id: postgres-L3-03-mvcc-bloat-q04
format: debug-snippet
difficulty: 4
tags: [ctid, row-identity]
source: https://www.postgresql.org/docs/17/ddl-system-columns.html
last-verified: 2026-09-26
status: verified
```

### Stem

A batch job saves `ctid` values now and deletes by them hours later. Sometimes it deletes the wrong logical rows. Why?

### Code

```sql
-- phase 1 (morning)
SELECT ctid FROM staging WHERE needs_purge;
-- phase 2 (evening)
DELETE FROM staging WHERE ctid = ANY (:saved_ctids);
```

### Options

- A) `ctid` is a physical location that changes when a row is updated or moved by `VACUUM FULL`, and freed slots get reused by new rows — it is not a durable row identifier
- B) `DELETE ... WHERE ctid = ANY(...)` is not supported and silently matches arbitrary rows
- C) `ctid` values are only valid inside the transaction that read them, because they are encrypted against that transaction's snapshot and cannot be resolved by any later transaction
- D) `ctid` identifies the table, not the row, so all rows match

### Answer

A

### Why

`ctid` is the row version's physical location (page, item). Any update rewrites the row elsewhere and `VACUUM FULL` moves rows; meanwhile vacuumed slots are reused by unrelated new rows. The docs are explicit: "ctid should not be used as a row identifier. A primary key should be used to identify logical rows." `ctid` is fine *within* a single query/short transaction (e.g., dedup tricks).

### Why not

- B) The syntax is valid and matches exactly the given locations — that's the problem, the locations now hold other rows.
- C) There is no encryption or snapshot binding; the value simply goes stale.
- D) The table's OID is `tableoid`; `ctid` is per-row-version.

## postgres-L3-03-mvcc-bloat-q05

```yaml
id: postgres-L3-03-mvcc-bloat-q05
format: cloze-config
difficulty: 4
tags: [fillfactor, hot-updates, storage-parameters]
source: https://www.postgresql.org/docs/17/sql-createtable.html
last-verified: 2026-09-26
status: verified
```

### Stem

Fill in the storage parameter that reserves ~30% free space in each heap page at insert time, so updated row versions can stay on the same page (a prerequisite for HOT updates).

### Config

```sql
ALTER TABLE counters SET (____ = 70);
```

### Answer

fillfactor

### Why

`fillfactor` (default 100 for tables) is the percentage of each page filled by inserts; the remainder is kept free for updated copies of the page's own rows. A HOT update requires the new version to fit on the same page, so update-heavy tables often set fillfactor 70–90 to trade disk footprint for less index churn and bloat.

## postgres-L3-03-mvcc-bloat-q06

```yaml
id: postgres-L3-03-mvcc-bloat-q06
format: mcq
difficulty: 4
tags: [hot-updates, index-bloat]
source: https://www.postgresql.org/docs/17/storage-hot.html
last-verified: 2026-09-26
status: verified
```

### Stem

An `UPDATE` qualifies as HOT (heap-only tuple), avoiding new index entries. Which condition must hold?

### Options

- A) The table has no primary key
- B) The updated column is of a fixed-width type such as `integer`
- C) The update is executed inside a transaction running at isolation level `SERIALIZABLE`, which permits in-page row replacement
- D) No column referenced by a non-summarizing index (B-tree, GIN…) changes, and the new version fits on the old row's heap page

### Answer

D

### Why

HOT stores the new version on the same page, chained from the old one, without creating index entries — possible only when no column referenced by the table's indexes changes — summarizing indexes (BRIN, the only core one) are exempt since PostgreSQL 16 — and the page has room. HOT updates dramatically cut index bloat and vacuum work, which is why indexing a frequently updated column has a hidden cost: it disables HOT for that column's updates.

### Why not

- A) A primary-key index is fine as long as the key columns aren't the ones changing.
- B) Column width affects fit but is neither necessary nor sufficient; the indexed-columns rule is the defining condition.
- C) Isolation level governs visibility, not storage placement.

## postgres-L3-03-mvcc-bloat-q07

```yaml
id: postgres-L3-03-mvcc-bloat-q07
format: what-breaks
difficulty: 4
tags: [bloat, hot-updates, index-churn]
source: https://www.postgresql.org/docs/17/storage-hot.html
last-verified: 2026-09-26
status: verified
```

### Stem

A `rate_limits` table takes ~1,000 `UPDATE counter = counter + 1` per second. A developer adds an index on `counter` "to speed up reporting". What breaks over the following days?

### Scenario

```sql
CREATE INDEX ON rate_limits (counter);
```

### Options

- A) Updates start failing with unique-constraint violations on the new index
- B) Every update now modifies an indexed column, so HOT no longer applies: each one writes new index entries, and bloat plus vacuum load climb sharply
- C) Nothing changes for writes; indexes only affect read paths
- D) The index silently stops being maintained once counters change faster than vacuum can keep up, so reporting queries read stale counter values from it

### Answer

B

### Why

Before the index, these updates were HOT candidates (counter was not indexed): new versions lived on the same page with no index maintenance. Indexing the mutating column forces every update to insert entries into *all* the table's indexes and creates non-HOT dead tuples, multiplying write amplification and bloat at 1,000 updates/sec. Indexing high-churn columns is a classic self-inflicted bloat wound.

### Why not

- A) A plain (non-UNIQUE) index enforces nothing; no violations occur.
- C) The "indexes are free for writers" belief — every index adds work to every non-HOT update and insert.
- D) Indexes are always maintained synchronously; Postgres never skips them under load.

## postgres-L3-03-mvcc-bloat-q08

```yaml
id: postgres-L3-03-mvcc-bloat-q08
format: command-recall
difficulty: 3
tags: [pgstattuple, bloat-measurement]
source: https://www.postgresql.org/docs/17/pgstattuple.html
last-verified: 2026-09-26
status: verified
```

### Stem

The `pgstattuple` extension is installed. Write the query that reports a table's exact tuple-level statistics — live/dead tuple counts, dead tuple percentage and free space — for table `orders`.

### Answer

`SELECT * FROM pgstattuple('orders');`

(accepted: schema-qualified `pgstattuple('public.orders')`, regclass cast)

### Why

`pgstattuple(regclass)` scans the relation and returns physical truth: `tuple_count`, `dead_tuple_count`, `dead_tuple_percent`, `free_space`, etc. Unlike catalog-estimate bloat queries it is exact — at the price of a full-table scan, so it is a diagnostic tool, not a monitoring loop. (`pgstattuple_approx` uses the visibility map for a cheaper estimate.)

## postgres-L3-03-mvcc-bloat-q09

```yaml
id: postgres-L3-03-mvcc-bloat-q09
format: predict-output
difficulty: 3
tags: [mvcc, visibility, read-committed]
source: https://www.postgresql.org/docs/17/mvcc-intro.html
last-verified: 2026-09-26
status: verified
```

### Stem

Session A runs the block below but has not committed. Session B (default `READ COMMITTED`) then runs the `SELECT`. What count does Session B get, given the row existed beforehand?

### Code

```sql
-- Session A
BEGIN;
DELETE FROM accounts WHERE id = 1;   -- 1 row deleted, not committed

-- Session B
SELECT count(*) FROM accounts WHERE id = 1;
```

### Options

- A) An error: `could not serialize access due to concurrent delete`
- B) 0 — the delete takes effect immediately for all sessions
- C) The `SELECT` blocks until A commits or rolls back
- D) 1 — B's snapshot still sees the row because A's delete is uncommitted

### Answer

D

### Why

Under MVCC, B's statement sees a snapshot in which A's uncommitted delete does not exist — the old row version (with nonzero `xmax` from A) is still visible. Only after A commits will *new* snapshots omit the row. Writing never blocks reading.

### Why not

- A) Serialization errors arise for `REPEATABLE READ`/`SERIALIZABLE` *write* conflicts, not for a read.
- B) Uncommitted changes are never visible to other transactions at any isolation level.
- C) Blocking would happen if B tried to `UPDATE`/`DELETE`/`SELECT ... FOR UPDATE` the same row — plain reads take no conflicting lock.

## postgres-L3-03-mvcc-bloat-q10

```yaml
id: postgres-L3-03-mvcc-bloat-q10
format: mcq
difficulty: 4
tags: [index-bloat, reindex]
source: https://www.postgresql.org/docs/17/sql-reindex.html
last-verified: 2026-09-26
status: verified
```

### Stem

A B-tree index has grown to 3× its rebuilt size after months of churn, though autovacuum is healthy. What is the standard way to reclaim that index space without blocking writes?

### Options

- A) `VACUUM tablename` — plain vacuum compacts and shrinks indexes as it goes
- B) `ALTER INDEX idx_name SET (fillfactor = 100)` — the index shrinks at the next checkpoint
- C) `REINDEX INDEX CONCURRENTLY idx_name` — build a fresh replacement index alongside, then swap
- D) `DROP INDEX` then `CREATE INDEX` (non-concurrently) during traffic

### Answer

C

### Why

Plain `VACUUM` deletes dead index entries and can recycle empty pages for reuse *within* the index, but B-trees never return pages to the OS or un-split themselves, so accumulated bloat persists. `REINDEX ... CONCURRENTLY` (v12+) rebuilds without taking a write-blocking lock for the duration — the online remedy for index bloat.

### Why not

- A) The core misconception this question targets: vacuum keeps indexes usable, it does not compact them back to minimal size.
- B) Changing `fillfactor` affects future page splits only; nothing rewrites existing pages, and checkpoints don't restructure indexes.
- D) Works, but the non-concurrent build takes a SHARE lock that blocks writes for its duration (and queries lose the index meanwhile) — precisely what "without blocking writes" excludes.

## postgres-L3-03-mvcc-bloat-q11

```yaml
id: postgres-L3-03-mvcc-bloat-q11
format: order-steps
difficulty: 4
tags: [bloat, remediation, pg-repack]
source: https://www.postgresql.org/docs/17/routine-vacuuming.html
last-verified: 2026-09-26
status: verified
```

### Stem

A production table is confirmed ~70% bloat and still growing. Order the remediation so the bloat doesn't simply return.

### Steps

- A) Compact online: `pg_repack` the table (or `VACUUM FULL` in a maintenance window) and `REINDEX CONCURRENTLY` its indexes
- B) Find and fix why dead tuples accumulated: long-running/idle-in-transaction sessions, stale replication slots, or autovacuum starved on this table
- C) Confirm the diagnosis with exact numbers: `pgstattuple` for the table, `n_dead_tup`/`last_autovacuum` from `pg_stat_user_tables`
- D) Tune per-table autovacuum (lower `autovacuum_vacuum_scale_factor`, cost settings) so steady-state vacuum keeps up, then monitor dead-tuple trend

### Answer

C, B, A, D

### Why

Measure first (C), then remove the cause (B) — compacting while a held-back xmin or starved autovacuum persists means the bloat regrows immediately. Only then is the expensive rewrite (A) worth doing, and the follow-up tuning plus monitoring (D) is what keeps the table at steady state. Teams that jump straight to `pg_repack` repeat the exercise monthly.

## postgres-L3-03-mvcc-bloat-q12

```yaml
id: postgres-L3-03-mvcc-bloat-q12
format: fill-blank
difficulty: 3
tags: [monitoring, dead-tuples, statistics-views]
source: https://www.postgresql.org/docs/17/monitoring-stats.html
last-verified: 2026-09-26
status: verified
```

### Stem

Complete the statistics view that exposes per-table dead-tuple counts and last (auto)vacuum times for user (non-system) tables.

### Code

```sql
SELECT relname, n_live_tup, n_dead_tup, last_autovacuum
FROM ____
ORDER BY n_dead_tup DESC;
```

### Answer

pg_stat_user_tables

(accepted: `pg_stat_all_tables`)

### Why

The cumulative statistics system tracks per-table activity; `pg_stat_user_tables` (a filtered `pg_stat_all_tables`) carries `n_live_tup`, `n_dead_tup`, `last_vacuum`, `last_autovacuum`, `vacuum_count` etc. `n_dead_tup` is an estimate kept by the cumulative statistics system (in shared memory since PostgreSQL 15) — good for trending and alerting, with `pgstattuple` as the exact follow-up.
