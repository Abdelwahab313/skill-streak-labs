---
lesson: backend-engineering-L3-03-backfills-large-tables
title: Backfilling large tables
skill: backend-engineering
track: data-changes
level: L3
status: verified
version-pin: "PostgreSQL 17.11 (code items); concepts unpinned"
question-count: 12
updated: 2026-09-28
---

## backend-engineering-L3-03-backfills-large-tables-q01

```yaml
id: backend-engineering-L3-03-backfills-large-tables-q01
format: mcq
difficulty: 3
tags: [batched-update, single-transaction, replica-lag]
source: https://www.postgresql.org/docs/17/routine-vacuuming.html
last-verified: 2026-09-28
status: verified
also: [postgres-BR-03-zero-downtime-migrations]
```

### Stem

A new `orders.region` column must be filled from `address` for 500M existing
rows while the app keeps writing; the last such job was one UPDATE that ran
3 hours and was killed at 99%. Which backfill do you write?

Constraints: a streaming replica serves reads with a 10 s lag SLO; 2,000
writes/s on `orders`; `id` is the primary key; must finish within a week;
PostgreSQL 17.

### Options

- A) One `UPDATE orders SET region = compute_region(address)` in a screen session, with `synchronous_commit = off` so the replica cannot slow it down
- B) A loop of 5,000-row UPDATEs keyed by primary-key range, each in its own transaction, pausing while replica lag is above the SLO
- C) A loop of `UPDATE ... WHERE id IN (SELECT id FROM orders WHERE region IS NULL LIMIT 5000)` inside one transaction, so a crash rolls back cleanly
- D) `CREATE TABLE orders_new AS SELECT ..., compute_region(address) AS region FROM orders`, then rename the two tables in one transaction

### Answer

B

### Why

An UPDATE never edits a row in place: it writes a new version, and the old
one becomes dead only for VACUUM to reclaim ("The standard form of VACUUM
removes dead row versions", routine vacuuming). In one transaction all 500M
new versions and their WAL are produced before the outcome is known, so the
kill at 99% left every version dead and every byte shipped (reproduced on 2M
rows: 517 MB of WAL, 2M dead tuples after ROLLBACK). Committed batches make
progress durable, keep row locks short (q07) and give the loop a place to
wait for the replica. At the measured 17 ms per 5,000 rows, 100,000 batches
is about 28 minutes of statement time plus pauses.

### Tradeoffs

- A) breaks at the kill or crash at hour 3 — a single transaction rolls back every row version and leaves them all dead; `synchronous_commit` only changes when commit returns, the WAL for 500M versions still streams to the replica.
- B) fits — accept: a checkpoint of the last id, a loop that runs for hours with pauses, and a window in which old rows are NULL. Every committed batch stays committed.
- C) wins when the rows to fill are scattered and cannot be enumerated by key — here `id` is the primary key, and the single transaction reintroduces the all-or-nothing rollback.
- D) wins when the table can be frozen for the copy (a migration window, or an append-only table) — here 2,000 writes/s land in the old table during the copy and are lost at the rename.

## backend-engineering-L3-03-backfills-large-tables-q02

```yaml
id: backend-engineering-L3-03-backfills-large-tables-q02
format: predict-output
difficulty: 4
trap: true
tags: [rollback, dead-tuples, wal]
source: https://www.postgresql.org/docs/17/routine-vacuuming.html
last-verified: 2026-09-28
status: verified
also: [postgres-L3-03-mvcc-bloat]
```

### Stem

A teammate's single-statement backfill of `bf` (2M rows) is rolled back just
before commit, as below; they say a rollback "undoes the work". What do the
two queries after it print?

Constraints: PostgreSQL 17; `bf` was freshly vacuumed; no autovacuum ran
during the statement; counters were reset before it.

### Code

```sql
SELECT pg_current_wal_lsn() AS lsn0 \gset
BEGIN;
UPDATE bf SET region = compute_region(address);   -- UPDATE 2000000, 5,206 ms
ROLLBACK;
SELECT pg_size_pretty(pg_wal_lsn_diff(pg_current_wal_lsn(), :'lsn0')) AS wal_written;
SELECT n_tup_upd, n_dead_tup FROM pg_stat_user_tables WHERE relname = 'bf';
```

### Options

- A) `wal_written` a few kB, `n_tup_upd` 0 and `n_dead_tup` 0: the rollback discards the uncommitted row versions and their WAL
- B) `wal_written` about 500 MB, `n_tup_upd` 0 and `n_dead_tup` 0: WAL was written, but the rollback reclaims the row versions
- C) `wal_written` about 500 MB, `n_tup_upd` 2000000 and `n_dead_tup` 2000000: the new versions stay on disk as dead tuples until VACUUM
- D) `wal_written` about 500 MB, `n_tup_upd` 2000000 and `n_dead_tup` 0: the old versions stay live and the new ones vanish at rollback

### Answer

C

### Why

The UPDATE wrote 2M new row versions and the WAL that makes them durable
before the transaction decided anything; ROLLBACK only records the
transaction as aborted. The aborted versions are now dead tuples that
"must then be reclaimed for reuse by new rows" by VACUUM (routine
vacuuming), and the 517 MB of WAL has already been streamed to every
replica. A rollback undoes visibility, not I/O, which is why a batched loop
with commits is the only backfill whose failure costs one batch.

### Why not

- A) WAL is written before commit, not after; durability needs it in place whichever way the transaction ends.
- B) ROLLBACK does not touch the heap; the aborted versions wait for VACUUM like any other dead tuple.
- D) The aborted versions are the dead ones; nothing is removed at rollback.

### Verified-output

```
BEGIN
UPDATE 2000000
Time: 5206.307 ms (00:05.206)
ROLLBACK
 wal_written_then_rolled_back 
------------------------------
 517 MB
(1 row)

 n_tup_upd | n_dead_tup |  heap  
-----------+------------+--------
   2000000 |    2000000 | 214 MB
(1 row)
```
docker postgres:17 (PostgreSQL 17.11), `bf` with 2,000,000 rows, 107 MB before the statement

## backend-engineering-L3-03-backfills-large-tables-q03

```yaml
id: backend-engineering-L3-03-backfills-large-tables-q03
format: cloze-config
difficulty: 3
tags: [skip-locked, row-locks, batch-selection]
source: https://www.postgresql.org/docs/17/sql-select.html
last-verified: 2026-09-28
status: verified
```

### Stem

Your backfill claims each batch with the query below, and both it and the
checkout API now stall: the batch waits behind checkout's row locks and
checkout waits behind the batch. Fill the clause that makes the batch take
only rows nobody holds.

Constraints: checkout updates `bf` rows inside 100 ms transactions; rows the
batch leaves out are picked up by a later pass; PostgreSQL 17.

### Config

```sql
SELECT id FROM bf
 WHERE region IS NULL
 ORDER BY id
 LIMIT 5000
 FOR UPDATE ____;
```

### Answer

`SKIP LOCKED`

### Why

"With SKIP LOCKED, any selected rows that cannot be immediately locked are
skipped", which the docs offer "to avoid lock contention with multiple
consumers accessing a queue-like table" (SELECT docs). The batch then never
queues behind a checkout transaction, and checkout never queues behind a
batch that is waiting on it. Reproduced: with 5,000 rows locked by another
session, the plain `FOR UPDATE` was cancelled by a 2 s lock_timeout, the
`SKIP LOCKED` form returned the next unlocked ids in 14 ms. NOWAIT would
error instead of skipping, which stops the loop rather than the contention.

### Verified-output

```
SET
ERROR:  canceling statement due to lock timeout
CONTEXT:  while locking tuple (19596,44) in relation "bf"
Time: 2004.470 ms (00:02.004)
  id  
------
 5001
 5002
 5003
(3 rows)

Time: 13.700 ms
```
docker postgres:17 (PostgreSQL 17.11); another session held `SELECT id FROM bf WHERE id <= 5000 FOR UPDATE` open; first query without the clause under `lock_timeout = '2s'`, then with `SKIP LOCKED`

## backend-engineering-L3-03-backfills-large-tables-q04

```yaml
id: backend-engineering-L3-03-backfills-large-tables-q04
format: what-breaks
difficulty: 3
tags: [trigger, bypass-writers, backfill-gap]
source: https://www.postgresql.org/docs/17/sql-createtrigger.html
last-verified: 2026-09-28
status: verified
```

### Stem

Your batched backfill of `orders.region` finished with zero NULL rows, and
the next morning 40,000 rows are NULL again. Which change do you make before
the rerun?

Constraints: a nightly import writes to `orders` with COPY from another
system; the app has written `region` on every write since last week; region
derives from `address`; PostgreSQL 17.

### Scenario

Rows inserted by the import after the backfill's pass over their id range
carry no `region`; the import bypasses the app code.

### Options

- A) Install a `BEFORE INSERT OR UPDATE` row trigger that fills `region` from `address`, then rerun the backfill behind it
- B) Rerun the backfill every morning after the import until a rerun finds zero NULL rows two days in a row
- C) Change the import into a stage-then-INSERT that goes through the app's write path, so it computes `region` like every other write
- D) Set `DEFAULT 'unknown'` on `region` so the import's rows get a value, and let a weekly job replace the placeholder

### Answer

A

### Why

A backfill covers only the rows that exist when its batch passes; any writer
that bypasses the code writing the column reopens the gap every night. A
row-level BEFORE trigger runs inside the same INSERT or UPDATE and can
modify the row before it is stored (CREATE TRIGGER docs, "FOR EACH ROW"),
and COPY "will invoke any triggers" on the destination table, so no path can
create a row without the value. The trigger stays until the import is fixed
and the NOT NULL constraint is on.

### Tradeoffs

- A) fits — accept: a trigger on every write to `orders` until the import is changed, and one more thing to drop at the end. No writer can bypass it.
- B) wins when the bypassing writers run rarely and a final pass can be done in a write freeze — here the import runs every night, so the rerun never converges.
- C) wins when the importing team can ship the change before the NOT NULL step is due — here the import belongs to another system, and every night until then adds NULL rows.
- D) breaks at the NOT NULL step — 'unknown' satisfies the constraint while carrying no information, and the weekly job must now re-derive every row it finds instead of only the missing ones.

## backend-engineering-L3-03-backfills-large-tables-q05

```yaml
id: backend-engineering-L3-03-backfills-large-tables-q05
format: order-steps
difficulty: 4
tags: [resumable-backfill, checkpoint, throttling]
source: https://www.postgresql.org/docs/17/monitoring-stats.html
last-verified: 2026-09-28
status: verified
```

### Stem

Write the loop body of a resumable backfill: one batch of 5,000 rows per
iteration, safe to restart after a crash, holding no snapshot while it waits.
Order one iteration, starting where it claims its range and ending with the
wait before the next iteration begins.

Constraints: a `backfill_progress` row stores `last_id`; several workers may
run the loop; replica lag must stay under 10 s.

### Steps

- A) `BEGIN`, then read and lock the progress row: `SELECT last_id FROM backfill_progress WHERE job = 'region' FOR UPDATE`
- B) `UPDATE orders SET region = ... WHERE id > last_id AND id <= last_id + 5000`
- C) `UPDATE backfill_progress SET last_id = last_id + 5000 WHERE job = 'region'`
- D) `COMMIT`
- E) Read `replay_lag` from `pg_stat_replication` and sleep while it exceeds 10 s

### Answer

A, B, C, D, E

### Why

The progress row is read under FOR UPDATE inside the batch's own transaction
so two workers cannot take the same range (A). The batch (B) and the
progress write (C) commit together (D): a crash before COMMIT leaves both
undone and the range is simply redone, never skipped. The pause (E) comes
after COMMIT, because a sleep inside the transaction keeps its transaction id
alive, and VACUUM on every table then stops at that id (q06). `replay_lag`
is the "time elapsed between flushing recent WAL locally and receiving
notification that this standby server has written, flushed and applied it"
(pg_stat_replication docs), which is the lag the replica's readers see.

## backend-engineering-L3-03-backfills-large-tables-q06

```yaml
id: backend-engineering-L3-03-backfills-large-tables-q06
format: debug-snippet
difficulty: 4
tags: [long-transaction, vacuum-cutoff, bloat]
source: https://www.postgresql.org/docs/17/routine-vacuuming.html
last-verified: 2026-09-28
status: verified
also: [postgres-L3-02-vacuum-autovacuum]
```

### Stem

Since the region backfill started, `carts` bloats and VACUUM reports dead
tuples it cannot remove; the backfill's loop is below. What is the defect?

Constraints: autovacuum is on with default settings; the backfill is the only
long-running session; PostgreSQL 17.

### Code

```python
conn.autocommit = False
cur.execute("BEGIN")
for last in range(0, 500_000_000, 5000):
    cur.execute("UPDATE orders SET region = compute_region(address) "
                "WHERE id > %s AND id <= %s", (last, last + 5000))
    time.sleep(0.5)        # throttle so the replica keeps up
conn.commit()
```

```
INFO:  finished vacuuming "postgres.public.carts": index scans: 0
tuples: 0 removed, 200000 remain, 100000 are dead but not yet removable
removable cutoff: 790, which was 2 XIDs old when operation ended
```

### Options

- A) The 0.5 s sleep is too short for autovacuum to get a turn on `carts`; raise it to 5 s or lower `autovacuum_vacuum_cost_delay`
- B) Batches of 5,000 rows are too small; 500,000-row batches would finish the job before `carts` accumulates dead tuples
- C) `carts` needs its own `autovacuum_vacuum_scale_factor`; the default lets 100,000 dead tuples pile up before a run starts
- D) Every batch and every sleep run inside one transaction, and VACUUM cannot remove tuples newer than an open transaction; commit each batch and sleep outside

### Answer

D

### Why

VACUUM can only remove a dead version once it "is no longer of interest to
any transaction" (routine vacuuming); its removable cutoff is the oldest
transaction still open, which VACUUM VERBOSE prints. The backfill's single
transaction has held a transaction id since its first batch, so every row
version deleted after it, on any table, is "dead but not yet removable"
(reproduced: `carts` kept 100,000 dead tuples while the backfill slept inside
its transaction). Committing per batch moves the cutoff forward every 17 ms
of work, and the sleep then holds nothing.

### Why not

- A) Autovacuum did run; it found the tuples and could not remove them, which no schedule or cost setting changes.
- B) Larger batches lengthen the row-lock waits for the app (q07), and the one transaction still spans the whole job.
- C) A scale-factor change makes VACUUM run sooner and fail sooner; the cutoff, not the trigger, is the problem.

### Verified-output

```
UPDATE 100000
INFO:  vacuuming "postgres.public.carts"
INFO:  finished vacuuming "postgres.public.carts": index scans: 0
pages: 0 removed, 885 remain, 885 scanned (100.00% of total)
tuples: 0 removed, 200000 remain, 100000 are dead but not yet removable
removable cutoff: 790, which was 2 XIDs old when operation ended
 pid | state  | xmin_age |        query        
-----+--------+----------+---------------------
 226 | active |        2 | SELECT pg_sleep(8);
```
docker postgres:17 (PostgreSQL 17.11); the backfill session ran `BEGIN; UPDATE bf ... WHERE id <= 5000; SELECT pg_sleep(8);` while another session updated every `carts` row and ran `VACUUM (VERBOSE) carts`

## backend-engineering-L3-03-backfills-large-tables-q07

```yaml
id: backend-engineering-L3-03-backfills-large-tables-q07
format: mcq
difficulty: 4
tags: [batch-size, row-locks, lock-wait]
source: https://www.postgresql.org/docs/17/explicit-locking.html
last-verified: 2026-09-28
status: verified
```

### Stem

Your backfill loop is ready and a teammate suggests 500,000-row batches "so
it finishes tonight". Which batch size do you run?

Constraints: checkout updates `orders` rows with a 200 ms p99 budget; replica
lag already peaks at 6 s during the day against a 10 s SLO; PostgreSQL 17.

### Options

- A) 500,000-row batches, about 1.3 s each: 1,000 transactions for 500M rows, done in under an hour of statement time
- B) 5,000-row batches, about 17 ms each: 100,000 transactions, with a pause on replica lag between them
- C) 50-row batches, about 1 ms each: 10 million transactions, so no row lock is ever held for more than a millisecond
- D) 5,000-row batches on 20 workers over disjoint id ranges, so the whole job finishes in a twentieth of the time

### Answer

B

### Why

Row-level locks "block only writers and lockers to the same row" and "are
released at transaction end" (explicit locking, row-level locks), so an
UPDATE holds every row it touched until its transaction commits. A
checkout write to any row inside a running batch therefore waits for the
whole batch: 976 ms behind a 500,000-row batch, 4.7 ms behind a 5,000-row
one (reproduced). The batch also bounds the WAL burst the replica must apply
between pauses.

### Tradeoffs

- A) breaks at a checkout write to a row inside the running batch — it waits about a second for the batch's commit, five times the p99 budget.
- B) fits — accept: 100,000 commits and a job that runs for hours rather than minutes. A checkout write waits at most one 17 ms batch.
- C) wins when each row's update is expensive (a per-row function call of tens of milliseconds) — here rows are cheap, and 10 million transactions spend most of their time in per-transaction overhead and commit records.
- D) wins when replica replay has headroom — here 20 workers multiply the WAL rate the replica's single replay process must keep up with, and lag already peaks at 6 s of a 10 s SLO.

### Verified-output

```
-- batch of 500000 rows
backfill: UPDATE 500000
backfill: Time: 1257.134 ms (00:01.257)
app row 4242: UPDATE 1
app row 4242: Time: 975.892 ms
-- batch of 5000 rows
backfill: UPDATE 5000
backfill: Time: 16.772 ms
app row 4242: UPDATE 1
app row 4242: Time: 4.667 ms
```
docker postgres:17 (PostgreSQL 17.11), `bf` with 2,000,000 rows; the app UPDATE of row 4242 was started 0.3 s after each backfill batch

## backend-engineering-L3-03-backfills-large-tables-q08

```yaml
id: backend-engineering-L3-03-backfills-large-tables-q08
format: mcq
difficulty: 3
tags: [staging-table, per-row-api-call, update-from]
source: https://www.postgresql.org/docs/17/sql-copy.html
last-verified: 2026-09-28
status: verified
```

### Stem

`orders.tax_rate` must be backfilled for 200M rows with a value only the tax
service knows, and its `GET /rate?address=` takes 10 ms. Which approach do
you take?

Constraints: the tax team can export a full snapshot as CSV within a day;
the rate for an address does not change; the backfill must finish this
week; PostgreSQL 17.

### Options

- A) The batch loop calls `GET /rate` for each row and updates it; at 10 ms a call it is simple and needs nothing from the tax team
- B) The batch loop calls `GET /rate` from 20 workers in parallel, each on its own id range, at a rate cap agreed with the tax team
- C) Load the CSV snapshot into a staging table with COPY, then run batched `UPDATE orders ... FROM staging` joins keyed by id range
- D) Add a `BEFORE UPDATE` trigger that fetches the rate over HTTP when a row is touched, and let normal traffic backfill over time

### Answer

C

### Why

200 million calls at 10 ms are 23.1 days end to end, and 20 workers still put
1.2 days of steady load on another team's service for data that does not
change. A staging table turns the problem into a local join: COPY FROM
"copies data from a file to a table" and loaded 100,000 rows in 0.19 s
(reproduced below), and `UPDATE ... FROM` fills each batch with an index
join instead of a network round trip per row.

### Tradeoffs

- A) breaks at the deadline — 200 million calls at 10 ms are 23 days end to end, for a job due this week.
- B) wins when no snapshot can be produced and the service has capacity to spare — here a snapshot exists, and 20 workers still put 1.2 days of sustained load on another team's API.
- C) fits — accept: a staging table the size of the export, a day of the tax team's time, and a re-export for rows created after the snapshot. Every batch is a local join.
- D) wins when only rows that will be touched again ever need the value — here every row needs it this week, and a trigger that calls HTTP puts a 10 ms network wait into every app write.

### Verified-output

```
COPY FROM csv (100,000 rows): 0.186 total
100000
```
docker postgres:17 (PostgreSQL 17.11), `COPY ev FROM '/tmp/ins.csv' WITH (FORMAT csv)` into a 4-column table, timed from the host, then `SELECT count(*)`

## backend-engineering-L3-03-backfills-large-tables-q09

```yaml
id: backend-engineering-L3-03-backfills-large-tables-q09
format: predict-output
difficulty: 4
trap: true
tags: [no-op-update, idempotent-rerun, is-distinct-from]
source: https://www.postgresql.org/docs/17/mvcc-intro.html
last-verified: 2026-09-28
status: verified
```

### Stem

After a backfill pass filled `region` for ids up to 1,000,000, a teammate
reruns the same statement "as a second pass, to be safe". What do the
counters and the WAL delta show after pass 2?

Constraints: PostgreSQL 17; every row in range already holds the value the
expression computes; counters were reset before pass 1.

### Code

```sql
-- pass 1
UPDATE bf SET region = compute_region(address) WHERE id <= 1000000;
-- n_tup_upd 1000000 | n_dead_tup 1000000 | WAL since start 280 MB

-- pass 2, the identical statement
UPDATE bf SET region = compute_region(address) WHERE id <= 1000000;
SELECT n_tup_upd, n_dead_tup FROM pg_stat_user_tables WHERE relname = 'bf';
-- plus the WAL written since pass 1
```

### Options

- A) `n_tup_upd` 2000000, `n_dead_tup` about 2000000, WAL about 250 MB: every row is written again although nothing changed
- B) `n_tup_upd` 1000000, `n_dead_tup` 1000000, WAL a few kB: the executor compares old and new values and skips unchanged rows
- C) `n_tup_upd` 2000000, `n_dead_tup` 1000000, WAL a few kB: the counter increments but no row version is written for an identical value
- D) `n_tup_upd` 1000000, `n_dead_tup` 2000000, WAL about 250 MB: the old versions are marked dead a second time but no new versions are made

### Answer

A

### Why

Under MVCC every UPDATE makes a new row version for each row the WHERE
matches; the executor does not compare old and new values, so an idempotent
statement is not a free statement. Pass 2 wrote another million versions,
253 MB of WAL, and left two million dead tuples for VACUUM. The rerun is
made cheap by its predicate: adding `AND region IS DISTINCT FROM
compute_region(address)` matched zero rows and wrote 687 kB.

### Why not

- B) No such comparison exists in the executor; equality is the application's to add to the WHERE clause.
- C) `n_tup_upd` counts row versions written, so it cannot move without them.
- D) A dead tuple is a superseded version; nothing supersedes a row without a new version.

### Verified-output

```
  pass  | n_tup_upd | n_dead_tup |  wal   
 pass 1 |   1000000 |    1000000 | 280 MB
  pass  | n_tup_upd | n_dead_tup |  wal   
 pass 2 |   2000000 |    1999771 | 253 MB
           pass            | n_tup_upd | n_dead_tup |  wal   
 pass 3 (IS DISTINCT FROM) |   2000000 |    1999771 | 687 kB
```
docker postgres:17 (PostgreSQL 17.11), `bf` with 2,000,000 rows; WAL measured with `pg_wal_lsn_diff` around each pass; pass 3 added `AND region IS DISTINCT FROM compute_region(address)` and updated 0 rows

## backend-engineering-L3-03-backfills-large-tables-q10

```yaml
id: backend-engineering-L3-03-backfills-large-tables-q10
format: mcq
difficulty: 3
tags: [migration-vs-job, resumability, deploy-pipeline]
source: https://www.postgresql.org/docs/17/sql-createindex.html
last-verified: 2026-09-28
status: verified
```

### Stem

The 500M-row region backfill is written as a batched loop, and a teammate
wants to ship it as migration 0052 so "it runs automatically with the
deploy". Where do you run it?

Constraints: the migration runner wraps each migration in one transaction and
the deploy job has a 30-minute timeout; the loop needs about 6 hours with
pauses; one on-call engineer.

### Options

- A) As migration 0052 in the deploy, with the runner's transaction wrapper switched off and the deploy timeout raised to 8 hours for this release
- B) As a manual psql session in tmux on a bastion host, run by the on-call engineer, who watches replica lag by hand between batches
- C) As migration 0052 in the deploy, but with the batch raised to 2 million rows so the loop fits inside the 30-minute timeout
- D) As a background job in the app's job system, resuming from a progress row, started by a flag after the deploy that added the column

### Answer

D

### Why

A migration ties a 6-hour job to a deploy: every later release waits behind
it, and a runner restart or job timeout kills it mid-way, so it has to be
resumable and independent of the deploy anyway. The runner's transaction
wrapper is the same constraint that stops `CREATE INDEX CONCURRENTLY`
running as a migration: it "cannot run inside a transaction block" (CREATE
INDEX docs), and a batched loop that commits per batch cannot either. A job
system gives retries, a progress row and metrics without a person watching
a terminal through the night.

### Tradeoffs

- A) wins when the runner supports non-transactional migrations and no other release is needed until the job ends — here a 6-hour migration blocks every release behind it and dies with the runner.
- B) wins when the job is a one-off that finishes inside a shift — here 6 hours of pauses means either an unattended tmux session or an engineer watching lag by hand overnight.
- C) breaks at a checkout write inside a 2-million-row batch — it waits for the batch's commit, seconds instead of milliseconds (q07).
- D) fits — accept: a job type, a progress row and a flag to write, and a deploy that no longer "contains" the data change. The loop resumes from its last committed batch after any restart.

## backend-engineering-L3-03-backfills-large-tables-q11

```yaml
id: backend-engineering-L3-03-backfills-large-tables-q11
format: what-breaks
difficulty: 4
tags: [index-bloat, reindex-concurrently, non-hot-update]
source: https://www.postgresql.org/docs/17/sql-reindex.html
last-verified: 2026-09-28
status: verified
also: [postgres-L3-03-mvcc-bloat]
```

### Stem

The region backfill finished and autovacuum caught up, but disk is still
60 GB higher than before it started, and the space is in the `orders`
indexes, not the heap. What do you run?

Constraints: `orders` has an index on `region` and two on other columns; no
maintenance window; disk at 85%; the table will barely grow this year;
PostgreSQL 17.

### Scenario

```
before backfill:           heap 428 MB | region_idx 13 MB | address_idx  60 MB
after backfill + VACUUM:   heap 428 MB | region_idx 37 MB | address_idx 120 MB
n_tup_upd 6000000 | n_tup_hot_upd 1203
```

### Options

- A) `REINDEX INDEX CONCURRENTLY` on each bloated index, one at a time, under lock_timeout
- B) `VACUUM FULL orders`, which rewrites the table and rebuilds every index compactly in one command
- C) `pg_repack` on `orders`, which rebuilds table and indexes online and returns the space to the OS
- D) Nothing: plain VACUUM has marked the index pages reusable, and the coming months of inserts will fill them

### Answer

A

### Why

Because `region` is indexed, none of the backfill's updates were HOT
(`n_tup_hot_upd` 1203 of 6M), so every one inserted a new entry into every
index; VACUUM removes the dead entries but "will not return the space to
the operating system". REINDEX exists for an index that "has become
'bloated'", and with CONCURRENTLY it rebuilds "without taking any locks
that prevent concurrent inserts, updates, or deletes" (REINDEX docs).
Reproduced: `address_idx` went from 120 MB back to 60 MB in 4.9 s with
writes allowed throughout.

### Tradeoffs

- A) fits — accept: about twice each index's size in transient disk while its replacement builds, and an INVALID leftover to drop if a build fails. Writes continue throughout.
- B) breaks at the ACCESS EXCLUSIVE lock — VACUUM FULL holds it for the whole rewrite of table and indexes, an outage of the table with no window to put it in.
- C) wins when the heap is bloated as well — here the heap is back to size, and pg_repack needs about the whole table's size free on a disk at 85%.
- D) wins when inserts will refill the freed pages within a horizon you can wait for — here the table barely grows, so the 60 GB stays allocated all year.

### Verified-output

```
  heap  | region_idx | address_idx |       at        
--------+------------+-------------+-----------------
 428 MB | 13 MB      | 60 MB       | before backfill
 428 MB | 37 MB      | 120 MB      | after backfill + VACUUM
REINDEX
Time: 4878.615 ms (00:04.879)
 428 MB | 37 MB      | 60 MB       | after REINDEX CONCURRENTLY
 n_tup_upd | n_tup_hot_upd 
-----------+---------------
   6000000 |          1203
```
docker postgres:17 (PostgreSQL 17.11), `bf` with 2,000,000 rows and btree indexes on `region` and `address`; backfill in 5,000-row batches, `VACUUM (ANALYZE)`, then `REINDEX INDEX CONCURRENTLY bf_address_idx`

## backend-engineering-L3-03-backfills-large-tables-q12

```yaml
id: backend-engineering-L3-03-backfills-large-tables-q12
format: mcq
difficulty: 3
tags: [throttling-signal, replay-lag, replica-staleness]
source: https://www.postgresql.org/docs/17/monitoring-stats.html
last-verified: 2026-09-28
status: verified
also: [postgres-L3-08-streaming-replication]
```

### Stem

Your backfill loop needs a pause rule; the first draft sleeps a fixed 100 ms
between batches. Which signal do you throttle on?

Constraints: one streaming replica serves customer reads with a 10 s
staleness SLO; the primary has CPU headroom; PostgreSQL 17.

### Options

- A) Keep the fixed 100 ms sleep, tuned once by watching the dashboards during the first hour of the run
- B) Read `replay_lag` from `pg_stat_replication` on the primary before each batch and sleep while it is above 5 s
- C) Read `n_dead_tup` for `orders` from `pg_stat_user_tables` and sleep while it is above autovacuum's threshold
- D) Read the primary's CPU load from the host agent and sleep while the 1-minute load is above the core count

### Answer

B

### Why

The replica applies WAL in one process while the primary generates it from
every backend, so replay can fall behind while the primary looks idle.
`pg_stat_replication.replay_lag` is the "time elapsed between flushing
recent WAL locally and receiving notification that this standby server has
written, flushed and applied it" (monitoring stats), which is exactly the
staleness the replica's readers experience. Throttle on the signal that the
SLO is written in.

### Tradeoffs

- A) breaks at the first traffic peak — a delay tuned at 09:00 is wrong at 14:00 when app WAL competes for replay, and lag drifts past the SLO with nothing to stop it.
- B) fits — accept: the loop depends on the replica being connected (a missing row must be read as "stop", not "no lag"), and it slows to the replica's pace.
- C) wins when bloat on the primary is the binding constraint and there is no replica — here dead tuples say nothing about what the replica has applied.
- D) wins when the primary's CPU is what saturates — here the primary has headroom while the replica's single replay process is the bottleneck.
