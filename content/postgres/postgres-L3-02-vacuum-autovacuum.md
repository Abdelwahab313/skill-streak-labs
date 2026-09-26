---
lesson: postgres-L3-02-vacuum-autovacuum
title: VACUUM & autovacuum
skill: postgres
track: administration
level: L3
status: verified
version-pin: "PostgreSQL 16/17"
question-count: 12
updated: 2026-09-26
---

## postgres-L3-02-vacuum-autovacuum-q01

```yaml
id: postgres-L3-02-vacuum-autovacuum-q01
format: mcq
difficulty: 3
tags: [vacuum, dead-tuples, disk-space]
source: https://www.postgresql.org/docs/17/routine-vacuuming.html
last-verified: 2026-09-26
status: verified
```

### Stem

After a plain `VACUUM` (not `FULL`) removes millions of dead row versions from a table, what happens to the disk space they occupied?

### Options

- A) It stays allocated and unusable until the next `VACUUM FULL`
- B) It is moved to a separate free-space tablespace shared by all tables
- C) It is marked available for reuse by future rows in that table, but generally not returned to the operating system
- D) It is immediately returned to the operating system, shrinking the table file

### Answer

C

### Why

Standard `VACUUM` removes dead row versions and marks the space available for future reuse; it does not return space to the OS, except in the special case where trailing pages at the end of the table become entirely empty and an exclusive lock can be obtained briefly to truncate them.

### Why not

- A) The space is immediately reusable by new inserts/updates in the same table — no `VACUUM FULL` needed for reuse.
- B) The free space map is per-relation metadata; there is no shared free-space tablespace.
- D) That is `VACUUM FULL` behavior (full table rewrite); expecting the file to shrink after plain `VACUUM` is the most common vacuum misconception.

## postgres-L3-02-vacuum-autovacuum-q02

```yaml
id: postgres-L3-02-vacuum-autovacuum-q02
format: what-breaks
difficulty: 4
tags: [vacuum-full, locking, access-exclusive]
source: https://www.postgresql.org/docs/17/routine-vacuuming.html
last-verified: 2026-09-26
status: verified
```

### Stem

A 500 GB table is 60% bloat, and an engineer runs the command below during business hours to "clean it up". What breaks?

### Scenario

```sql
VACUUM FULL orders;
```

### Options

- A) Writes block but reads continue, since the old file remains readable
- B) The command fails immediately because `VACUUM FULL` cannot run on tables over 100 GB
- C) Nothing — `VACUUM FULL` runs concurrently alongside normal traffic just like plain `VACUUM`, it is simply slower because it rewrites the table as it goes
- D) All reads and writes on `orders` block for the entire rewrite, and the server needs enough free disk for a complete second copy of the table

### Answer

D

### Why

`VACUUM FULL` writes a complete new version of the table file with no dead space and requires an `ACCESS EXCLUSIVE` lock for the duration, so it cannot run in parallel with any other use of the table — including `SELECT`s. Until the rewrite finishes, both old and new copies exist on disk. For online compaction people use `pg_repack` instead.

### Why not

- A) `ACCESS EXCLUSIVE` conflicts with `ACCESS SHARE`, the lock plain `SELECT` takes — reads block too.
- B) There is no size cap; the danger is operational, not a hard limit.
- C) Concurrent operation is precisely what distinguishes plain `VACUUM`; `FULL` shares the name, not the locking behavior.

## postgres-L3-02-vacuum-autovacuum-q03

```yaml
id: postgres-L3-02-vacuum-autovacuum-q03
format: mcq
difficulty: 4
tags: [autovacuum, trigger-threshold]
source: https://www.postgresql.org/docs/17/runtime-config-autovacuum.html
last-verified: 2026-09-26
status: verified
```

### Stem

With default settings (`autovacuum_vacuum_threshold = 50`, `autovacuum_vacuum_scale_factor = 0.2`), roughly how many dead tuples must accumulate before autovacuum vacuums a table whose `reltuples` is 1,000,000?

### Options

- A) 1,050
- B) 100,050
- C) 200,050
- D) 50

### Answer

C

### Why

The trigger is `threshold + scale_factor × reltuples` = 50 + 0.2 × 1,000,000 = 200,050 dead tuples. On big tables the 20% scale factor dominates and lets huge amounts of bloat accumulate between runs — which is why large tables commonly get a per-table `autovacuum_vacuum_scale_factor` of 0.01 or lower.

### Why not

- A) Treats the scale factor as an absolute tuple count instead of a fraction of the table.
- B) Uses 0.1 — that is `autovacuum_analyze_scale_factor`, the ANALYZE trigger, a persistent mix-up between the two formulas.
- D) The base threshold alone; forgets the scale factor term that makes big tables vacuum rarely.

## postgres-L3-02-vacuum-autovacuum-q04

```yaml
id: postgres-L3-02-vacuum-autovacuum-q04
format: cloze-config
difficulty: 4
tags: [autovacuum, storage-parameters, per-table-tuning]
source: https://www.postgresql.org/docs/17/runtime-config-autovacuum.html
last-verified: 2026-09-26
status: verified
```

### Stem

Fill in the per-table storage parameter that makes autovacuum trigger after ~1% of this large table's rows are dead, instead of the global 20% default.

### Config

```sql
ALTER TABLE events SET (____ = 0.01);
```

### Answer

autovacuum_vacuum_scale_factor

### Why

Most autovacuum GUCs can be overridden per table via storage parameters; lowering `autovacuum_vacuum_scale_factor` on large, hot tables is the standard fix for "autovacuum runs too rarely on my biggest table" because with the default 0.2, a billion-row table waits for ~200 M dead tuples.

## postgres-L3-02-vacuum-autovacuum-q05

```yaml
id: postgres-L3-02-vacuum-autovacuum-q05
format: mcq
difficulty: 4
tags: [autovacuum, wraparound, anti-wraparound-vacuum]
source: https://www.postgresql.org/docs/17/runtime-config-autovacuum.html
last-verified: 2026-09-26
status: verified
```

### Stem

A team sets `autovacuum = off` in postgresql.conf because "vacuum causes I/O spikes". Which autovacuum activity still happens anyway?

### Options

- A) Anti-wraparound vacuums: the launcher still starts workers on tables whose XID age exceeds `autovacuum_freeze_max_age`
- B) Vacuums continue on their normal schedule, only at reduced speed governed by the cost-based throttling of `vacuum_cost_delay`
- C) Only `ANALYZE` runs continue, since they are cheap
- D) None — `autovacuum = off` disables the launcher completely

### Answer

A

### Why

Even when autovacuum is disabled, the system launches autovacuum processes when needed to prevent transaction ID wraparound — freezing is not optional, because past ~2 billion unfrozen transactions the cluster would suffer data loss. Turning autovacuum off just means bloat accumulates until a forced, aggressive vacuum arrives at the worst time.

### Why not

- B) Cost-based delay throttles vacuum I/O but does not decide *whether* vacuums run.
- C) Automatic `ANALYZE` is part of autovacuum and is disabled with it; only the anti-wraparound path survives.
- D) The "off means off" assumption — the wraparound safety valve deliberately overrides the setting.

## postgres-L3-02-vacuum-autovacuum-q06

```yaml
id: postgres-L3-02-vacuum-autovacuum-q06
format: mcq
difficulty: 4
tags: [wraparound, xid-exhaustion]
source: https://www.postgresql.org/docs/17/routine-vacuuming.html
last-verified: 2026-09-26
status: verified
```

### Stem

A cluster ignores weeks of `WARNING: database "app" must be vacuumed within N transactions` messages. What does PostgreSQL 16/17 do when fewer than about three million transactions remain before wraparound?

### Options

- A) It refuses to assign new XIDs: transactions that modify data fail, only read-only transactions can start, until a database-wide VACUUM runs
- B) It silently wraps the counter and old rows become invisible
- C) It immediately shuts down the postmaster and requires a single-user-mode VACUUM of the whole cluster before it will accept ordinary connections again
- D) It automatically deletes the oldest frozen rows to free XIDs

### Answer

A

### Why

At fewer than three million XIDs left, the system stops assigning new transaction IDs to avoid wraparound data loss: in-progress transactions continue, read-only transactions can still start, but operations that modify records fail with an error telling you to run a database-wide `VACUUM`. `VACUUM` itself can still run normally to recover.

### Why not

- B) Preventing exactly this silent catastrophe is the whole point of the shutdown-to-read-only behavior.
- C) Stopping the postmaster for a single-user-mode VACUUM was advice from earlier releases; the 16/17 docs call it neither necessary nor desirable — the server stays up for read-only work and a normal VACUUM is the documented fix.
- D) Freezing marks rows as "forever in the past"; nothing is ever deleted to reclaim XIDs.

## postgres-L3-02-vacuum-autovacuum-q07

```yaml
id: postgres-L3-02-vacuum-autovacuum-q07
format: command-recall
difficulty: 3
tags: [vacuum, analyze, maintenance]
source: https://www.postgresql.org/docs/17/sql-vacuum.html
last-verified: 2026-09-26
status: verified
```

### Stem

After a large batch delete on `orders`, write the single command that reclaims dead tuples *and* refreshes planner statistics for that table.

### Answer

`VACUUM ANALYZE orders;`

(accepted: `VACUUM (ANALYZE) orders;`, `VACUUM (ANALYZE, VERBOSE) orders;`, lowercase)

### Why

`VACUUM ANALYZE` performs a vacuum and then an analyze in one pass per table: dead row versions are made reusable and `pg_statistic` is updated so the planner sees the new data distribution. After bulk changes you want both — space reuse and fresh estimates.

## postgres-L3-02-vacuum-autovacuum-q08

```yaml
id: postgres-L3-02-vacuum-autovacuum-q08
format: debug-snippet
difficulty: 4
tags: [autovacuum, cost-limit, workers]
source: https://www.postgresql.org/docs/17/runtime-config-autovacuum.html
last-verified: 2026-09-26
status: verified
```

### Stem

Autovacuum can't keep up with bloat, so a DBA applies the change below. Each individual table's vacuum runs no faster than before. Why?

### Code

```ini
# postgresql.conf   (before: autovacuum_max_workers = 3)
autovacuum_max_workers = 10
```

### Options

- A) Workers above 3 are reserved for anti-wraparound vacuums and stay idle otherwise
- B) The total cost limit (`autovacuum_vacuum_cost_limit`/`vacuum_cost_limit`) is balanced across active workers, so more workers share the same I/O budget
- C) `autovacuum_max_workers` only takes effect after `VACUUM FULL` has run once on each table, because workers can only attach to freshly rewritten table files
- D) The setting is ignored unless `autovacuum_naptime` is also lowered

### Answer

B

### Why

The cost-based throttle budget is shared: the effective cost limit is distributed among running autovacuum workers, so raising worker count increases parallelism across tables but not the total vacuum I/O throughput — each worker just gets a smaller slice. To actually vacuum faster, raise `vacuum_cost_limit` (or lower `autovacuum_vacuum_cost_delay`). Note `autovacuum_max_workers` requires a server restart in 16/17.

### Why not

- A) There is no reserved-worker pool; anti-wraparound vacuums are run by the same autovacuum workers.
- C) `VACUUM FULL` is unrelated to worker scheduling — plausible-sounding ritual, no mechanism.
- D) `autovacuum_naptime` controls how often the launcher wakes (default 1min); it does not gate worker count.

## postgres-L3-02-vacuum-autovacuum-q09

```yaml
id: postgres-L3-02-vacuum-autovacuum-q09
format: cloze-config
difficulty: 4
tags: [wraparound, freeze-max-age]
source: https://www.postgresql.org/docs/17/runtime-config-autovacuum.html
last-verified: 2026-09-26
status: verified
```

### Stem

Fill in the parameter whose default of 200 million forces an autovacuum on any table whose oldest unfrozen XID exceeds that age — even on tables autovacuum would otherwise skip.

### Config

```ini
____ = 200000000
```

### Answer

autovacuum_freeze_max_age

### Why

`autovacuum_freeze_max_age` (default 200,000,000 transactions) caps how old a table's `relfrozenxid` may get before an anti-wraparound autovacuum is forced. It can be lowered per table via a storage parameter but only reduced, never raised, that way — the ceiling protects the cluster from XID wraparound.

## postgres-L3-02-vacuum-autovacuum-q10

```yaml
id: postgres-L3-02-vacuum-autovacuum-q10
format: mcq
difficulty: 3
tags: [visibility-map, index-only-scans]
source: https://www.postgresql.org/docs/17/routine-vacuuming.html
last-verified: 2026-09-26
status: verified
```

### Stem

Besides letting future vacuums skip clean pages, what query-performance benefit does the visibility map that VACUUM maintains provide?

### Options

- A) It lets sequential scans read pages in parallel
- B) It allows the planner to skip statistics collection on unchanged pages
- C) It caches the most frequently read rows in shared memory
- D) It enables index-only scans to skip heap fetches for pages known to be all-visible

### Answer

D

### Why

The visibility map records which pages contain only tuples visible to all transactions. An index-only scan checks it first: if a page is all-visible, the heap fetch is skipped entirely — and since the map is vastly smaller than the heap, it stays cached. This is why a poorly vacuumed table makes "index-only" scans silently degrade into heap-fetching ones.

### Why not

- A) Parallel scans are driven by worker planning, not the visibility map.
- B) `ANALYZE` sampling is independent of visibility; the map never feeds the statistics system.
- C) Caching hot rows is `shared_buffers`' job; the map stores per-page visibility bits, not data.

## postgres-L3-02-vacuum-autovacuum-q11

```yaml
id: postgres-L3-02-vacuum-autovacuum-q11
format: debug-snippet
difficulty: 4
tags: [dead-tuples, long-transactions, xmin-horizon]
source: https://www.postgresql.org/docs/17/routine-vacuuming.html
last-verified: 2026-09-26
status: verified
```

### Stem

Autovacuum runs on `queue_jobs` every few minutes, yet `n_dead_tup` keeps climbing and the vacuum log shows the line below. What is the root cause to hunt for?

### Code

```
LOG:  automatic vacuum of table "app.public.queue_jobs": index scans: 0
      pages: 0 removed, 71220 remain, 71220 scanned (100.00% of total)
      tuples: 0 removed, 8123456 remain, 7900012 are dead but not yet removable
```

### Options

- A) `autovacuum_vacuum_scale_factor` is set too high for a table this size, so each vacuum run quits partway through before it has processed the accumulated dead tuples, leaving the remainder behind
- B) Something is holding back the oldest visible XID — a long-running transaction, an idle-in-transaction session, an abandoned replication slot, or a stale prepared transaction
- C) The free space map is full, so vacuum has nowhere to record the space
- D) The table's dead tuples are pinned by an index and need `REINDEX` first

### Answer

B

### Why

"Dead but not yet removable" means the tuples are still potentially visible to some transaction: VACUUM can only remove versions older than the oldest transaction horizon (xmin). Long-running or idle-in-transaction backends (`pg_stat_activity`), replication slots (`pg_replication_slots`), and orphaned prepared transactions (`pg_prepared_xacts`) are the standard culprits — vacuum will spin forever until the holder is gone.

### Why not

- A) The scale factor decides *when* vacuum starts, not what it may remove once running.
- C) An undersized FSM would waste reusable space, not produce "not yet removable" counts.
- D) Indexes reference dead tuples but never pin them against removal; reindexing changes nothing here.

## postgres-L3-02-vacuum-autovacuum-q12

```yaml
id: postgres-L3-02-vacuum-autovacuum-q12
format: order-steps
difficulty: 4
tags: [wraparound, incident-response]
source: https://www.postgresql.org/docs/17/routine-vacuuming.html
last-verified: 2026-09-26
status: verified
```

### Stem

Logs show `WARNING: database "app" must be vacuumed within 12000000 transactions`. Order the response.

### Steps

- A) Clear what holds back the xmin horizon: resolve old prepared transactions, end long-running transactions, drop stale replication slots
- B) Find which databases are oldest: `SELECT datname, age(datfrozenxid) FROM pg_database ORDER BY 2 DESC`
- C) Verify `age(datfrozenxid)` is falling, then fix the autovacuum configuration so it does not recur
- D) Within that database, list the tables driving the age: `SELECT relname, age(relfrozenxid) FROM pg_class WHERE relkind = 'r' ORDER BY 2 DESC`
- E) Run a manual `VACUUM` as superuser on those tables, oldest `relfrozenxid` first

### Answer

B, D, A, E, C (accepted: A, B, D, E, C and B, A, D, E, C — blockers may be cleared before or during diagnosis, but always before the VACUUM)

### Why

Wraparound pressure is diagnosed top-down: database-level `datfrozenxid` tells you where to look, table-level `relfrozenxid` tells you what to vacuum. Blockers go before the VACUUM because a vacuum cannot freeze past a held-back xmin, so running it first wastes the scan. The docs' recovery steps use plain `VACUUM`, not `VACUUM FREEZE` (which does more than the minimum work), and end by fixing autovacuum so the age does not climb again.
