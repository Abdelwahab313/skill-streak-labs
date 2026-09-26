---
lesson: postgres-L4-01-query-planner-deep
title: Query planner deep dive
skill: postgres
track: performance-indexing
level: L4
status: verified
version-pin: "PostgreSQL 16/17"
question-count: 12
updated: 2026-09-26
---

## postgres-L4-01-query-planner-deep-q01

```yaml
id: postgres-L4-01-query-planner-deep-q01
format: mcq
difficulty: 4
tags: [random-page-cost, cost-model]
source: https://www.postgresql.org/docs/17/runtime-config-query.html
last-verified: 2026-09-26
status: verified
```

### Stem

A database moves from spinning disks to local NVMe, and the planner keeps choosing sequential scans where index scans win by 10×. Which cost parameter is the primary lever, and in which direction?

### Options

- A) Lower `cpu_tuple_cost` so per-row processing dominates the estimate
- B) Raise `seq_page_cost` above 1.0 so sequential scans look expensive
- C) Raise `effective_cache_size` to the host's full RAM — it directly discounts the random-I/O cost that the planner charges to index scans, making them win
- D) Lower `random_page_cost` from its default 4.0 toward `seq_page_cost` (1.0), since random reads on NVMe cost little more than sequential

### Answer

D

### Why

`random_page_cost` (default 4.0, against `seq_page_cost` 1.0) is the planner's price for a non-sequential page fetch, and the docs are direct: "Reducing this value relative to seq_page_cost will cause the system to prefer index scans." The 4.0 default already assumes most random reads hit cache; on storage where uncached random reads are also cheap, lowering it lets index scans price in correctly. Only the *relative* values of the cost constants matter.

### Why not

- A) CPU cost constants model per-tuple work, not the sequential-vs-random I/O ratio that is mispriced here.
- B) Raising `seq_page_cost` rescales the whole model (all costs are relative to it); the conventional anchor is keeping it at 1.0 and moving the others.
- C) `effective_cache_size` influences index-scan costing via expected cache hits, but it is a size assumption, not the seek-cost ratio — it cannot express "random I/O is cheap now".

## postgres-L4-01-query-planner-deep-q02

```yaml
id: postgres-L4-01-query-planner-deep-q02
format: fill-blank
difficulty: 4
tags: [statistics-target, analyze]
source: https://www.postgresql.org/docs/17/planner-stats.html
last-verified: 2026-09-26
status: verified
```

### Stem

A skewed 500M-row column gets bad row estimates because its most-common-values list is too short (the cluster-wide `default_statistics_target` is 100). Complete the command so the next ANALYZE collects finer statistics for this one column.

### Code

```sql
ALTER TABLE events ALTER COLUMN status SET ____ 1000;
```

### Answer

`STATISTICS` (accepted: `statistics`)

### Why

`ALTER TABLE ... ALTER COLUMN ... SET STATISTICS` overrides `default_statistics_target` per column, enlarging the MCV list and histogram gathered by ANALYZE (up to 10000). Targeting one column avoids paying larger-ANALYZE and planning costs across the whole cluster.

## postgres-L4-01-query-planner-deep-q03

```yaml
id: postgres-L4-01-query-planner-deep-q03
format: mcq
difficulty: 4
tags: [pg-stats, correlation]
source: https://www.postgresql.org/docs/17/planner-stats.html
last-verified: 2026-09-26
status: verified
```

### Stem

`pg_stats.correlation` for `orders.created_at` is 0.98. How does the planner use that number when costing an index scan on `created_at`?

### Options

- A) High correlation means index order matches physical row order, so the heap accesses look nearly sequential — the index scan's estimated random-I/O penalty drops
- B) It is informational only; costing ignores it
- C) It scales the estimated number of matching rows up or down
- D) It measures how strongly the column correlates with other columns in the table, feeding the join selectivity estimates the planner uses when choosing join order and strategy

### Answer

A

### Why

`correlation` is the statistical correlation between a column's logical ordering and the physical row order. When it is near ±1, an index range scan touches heap pages in near-sequential order, so the planner prices the heap fetches closer to sequential reads; near 0, each index hit is a random page fetch, making the same index scan far more expensive.

### Why not

- B) It directly feeds index-scan cost estimation — that is its purpose.
- C) Row-count estimation comes from MCVs, histograms and `n_distinct`, not from correlation.
- D) Cross-column correlation is what `CREATE STATISTICS` extended statistics address; `pg_stats.correlation` is strictly column-vs-physical-order.

## postgres-L4-01-query-planner-deep-q04

```yaml
id: postgres-L4-01-query-planner-deep-q04
format: cloze-config
difficulty: 4
tags: [extended-statistics, functional-dependencies]
source: https://www.postgresql.org/docs/17/sql-createstatistics.html
last-verified: 2026-09-26
status: verified
```

### Stem

`WHERE city = 'Malmö' AND zip = '21120'` is under-estimated ~100× because zip functionally determines city and the planner multiplies the two selectivities as if independent. Complete the statement that teaches it the dependency.

### Config

```sql
CREATE STATISTICS addr_city_zip (____)
  ON city, zip FROM addresses;
```

### Answer

`dependencies` (accepted: `dependencies, ndistinct`)

### Why

`CREATE STATISTICS ... (dependencies)` collects functional-dependency statistics between the columns, letting the planner recognize that `zip` implies `city` instead of multiplying their individual selectivities. The stats take effect after the next ANALYZE. (`ndistinct` helps GROUP BY cardinality; `mcv` builds multi-column most-common-value lists.)

## postgres-L4-01-query-planner-deep-q05

```yaml
id: postgres-L4-01-query-planner-deep-q05
format: mcq
difficulty: 4
tags: [selectivity, independence-assumption]
source: https://www.postgresql.org/docs/17/planner-stats.html
last-verified: 2026-09-26
status: verified
```

### Stem

Without extended statistics, a query with two correlated equality predicates on the same table gets a row estimate far below reality. What is the planner doing to produce that number?

### Options

- A) Multiplying the two per-column selectivities, assuming the predicates are statistically independent
- B) Ignoring the second predicate entirely
- C) Taking the minimum of the two selectivities
- D) Sampling live rows at plan time and extrapolating

### Answer

A

### Why

Per-column statistics can only describe columns in isolation, so the planner combines multiple predicates by multiplying selectivities under an independence assumption. When the columns are correlated (one implies the other), the product is far smaller than the true fraction — the classic cause of nested-loop-on-a-million-rows disasters.

### Why not

- B) Both predicates are always applied to the estimate — the error is combination, not omission.
- C) Taking the minimum is what the dependency statistics roughly enable; it is not the default behavior.
- D) PostgreSQL never samples data at plan time; all estimates come from stored statistics.

## postgres-L4-01-query-planner-deep-q06

```yaml
id: postgres-L4-01-query-planner-deep-q06
format: what-breaks
difficulty: 5
tags: [geqo, join-search]
source: https://www.postgresql.org/docs/17/runtime-config-query.html
last-verified: 2026-09-26
status: verified
```

### Stem

A reporting query joining 11 tables plans well. Two more tables are added to its FROM list, and the join order among the original 11 turns markedly worse; `SET geqo_seed = 0.5` then changes the plan again. What is happening?

### Scenario

13 FROM items, default planner settings (`geqo = on`, `geqo_threshold = 12`, `geqo_seed = 0`).

### Options

- A) The larger join spills its hash tables to disk, and each spill forces the executor to re-plan the remaining joins on the fly, which reshuffles the join order
- B) At ≥12 FROM items the genetic query optimizer replaces exhaustive search; it samples join orders from a seeded random generator, so it can settle on an inferior order
- C) The plan is cached per connection, and some connections hold a stale plan
- D) Adding the two tables made autovacuum re-analyze the originals, flipping the plan

### Answer

B

### Why

With at least `geqo_threshold` (default 12) FROM items, PostgreSQL abandons exhaustive join-order search for GEQO, a genetic algorithm that trades plan quality for planning time. Each run restarts its random generator from `geqo_seed`, so the same query and statistics give the same plan — which is why changing the seed changes the plan. Fixes include raising `geqo_threshold` or constraining the search with explicit JOIN syntax plus a low `join_collapse_limit`.

### Why not

- A) Execution-time spilling never alters the chosen plan; the plan is fixed before execution starts, and `geqo_seed` could not affect it.
- C) A plain (unprepared) query is planned fresh each time; there is no cross-run plan cache here.
- D) Changing a query's FROM list does not touch table statistics, and a statistics change would not explain the seed-dependent plan.

## postgres-L4-01-query-planner-deep-q07

```yaml
id: postgres-L4-01-query-planner-deep-q07
format: predict-output
difficulty: 4
tags: [random-page-cost, defaults]
source: https://www.postgresql.org/docs/17/runtime-config-query.html
last-verified: 2026-09-26
status: verified
```

### Stem

On a stock PostgreSQL 17 install, what value does this print?

### Code

```sql
SHOW random_page_cost;
```

### Options

- A) `1.1`
- B) `1`
- C) `100`
- D) `4`

### Answer

D

### Why

`random_page_cost` defaults to 4.0 (psql displays the setting as `4`) — four times `seq_page_cost`'s 1.0. The docs explain the value as lower than raw storage would suggest because most random reads are assumed to hit cache. The frequently recommended SSD tuning of ~1.1 is advice, not the shipped default.

### Why not

- A) `1.1` is the popular SSD *tuning* value, often misremembered as the default.
- B) `1` is the default of `seq_page_cost`, the cost-model anchor.
- C) `100` confuses it with `default_statistics_target`'s default.

## postgres-L4-01-query-planner-deep-q08

```yaml
id: postgres-L4-01-query-planner-deep-q08
format: mcq
difficulty: 4
tags: [join-methods, hash-join, merge-join]
source: https://www.postgresql.org/docs/17/planner-optimizer.html
last-verified: 2026-09-26
status: verified
```

### Stem

An equality join between two large tables, neither sorted, neither side small enough to make repeated index probes attractive. Which join strategy does the planner favor, and why?

### Options

- A) Nested loop — it has the lowest startup cost, which dominates for large inputs
- B) Merge join — it never requires sorting, so it is cheapest for unsorted inputs
- C) Hash join — build a hash table on the smaller input once, then probe it while scanning the larger input
- D) Nested loop with materialization — the planner always prefers it when no index exists

### Answer

C

### Why

Hash join scans the (preferably smaller) relation once to build a hash table keyed on the join attribute, then probes it per row of the other relation — no ordering or index required, and each input is read once. Merge join would first have to sort both inputs; a nested loop would rescan the inner relation per outer row.

### Why not

- A) Low startup cost is exactly why nested loop wins for *small* outer inputs; over two large inputs its total cost explodes.
- B) Merge join requires both inputs ordered on the join key — sorted output from an index or an explicit sort step.
- D) Materialization saves rescan cost but still leaves an O(N×M) probe pattern; the planner has no such unconditional preference.

## postgres-L4-01-query-planner-deep-q09

```yaml
id: postgres-L4-01-query-planner-deep-q09
format: fill-blank
difficulty: 4
tags: [plan-cache-mode, prepared-statements]
source: https://www.postgresql.org/docs/17/runtime-config-query.html
last-verified: 2026-09-26
status: verified
```

### Stem

A prepared statement over a heavily skewed column must be re-planned with the actual parameter values on every execution — the generic plan is never acceptable. Complete the setting.

### Code

```sql
SET plan_cache_mode = ____;
```

### Answer

`force_custom_plan` (accepted: `'force_custom_plan'`)

### Why

`plan_cache_mode` accepts `auto` (default), `force_custom_plan`, and `force_generic_plan`. Forcing custom plans makes every execution plan with the concrete parameter values, which is the escape hatch when the generic plan's uniform-distribution assumption is wrong for skewed data.

## postgres-L4-01-query-planner-deep-q10

```yaml
id: postgres-L4-01-query-planner-deep-q10
format: debug-snippet
difficulty: 5
tags: [generic-plan, prepared-statements]
source: https://www.postgresql.org/docs/17/sql-prepare.html
last-verified: 2026-09-26
status: verified
```

### Stem

`status` is `'done'` in 99.9% of 2M rows. The same prepared query is fast five times, then permanently slower from the sixth execution onward. Diagnose it.

### Code

```sql
PREPARE by_status(text) AS
  SELECT count(pad) FROM events WHERE status = $1;

EXECUTE by_status('done');  -- runs 1–5: ~150 ms (parallel seq scan)
EXECUTE by_status('done');  -- runs 6+:  ~350–1200 ms (parallel index scan)
```

### Options

- A) After five executions PostgreSQL demotes the prepared statement to a slower "safe mode": suspecting parameter sniffing, it stops trusting the earlier plans and avoids index scans whose selectivity varied across the first five runs
- B) Under `plan_cache_mode = auto`, the first five executions use custom plans; then a generic plan costed for an average parameter wins the cost comparison — it cannot know `'done'` matches nearly every row
- C) The statement's plan expired from the cache and was rebuilt against stale statistics
- D) Index bloat crossed a threshold on the sixth run, making the index unusable

### Answer

B

### Why

The documented rule: the first five executions run with custom plans and their average estimated cost is recorded; a generic plan is then created and used thereafter if its cost "is not so much higher than the average custom-plan cost as to make repeated replanning seem preferable". Generic-plan selectivity must assume an average parameter, so on skewed data it can pick an index scan even when the actual value matches almost every row (reproduced on 16.15 and 17.11: `pg_prepared_statements` shows 5 custom plans, then generic). `plan_cache_mode = force_custom_plan`, or sending the query unprepared, fixes it.

### Why not

- A) No such mode exists — the flip is a cost comparison, not a safety fallback.
- C) Prepared-statement plans are not evicted after N runs; invalidation happens on DDL or statistics changes, not a countdown.
- D) Bloat degrades gradually and affects unprepared queries too; a hard flip at exactly execution six is the plan-choice signature.

## postgres-L4-01-query-planner-deep-q11

```yaml
id: postgres-L4-01-query-planner-deep-q11
format: command-recall
difficulty: 4
tags: [analyze, statistics]
source: https://www.postgresql.org/docs/17/planner-stats.html
last-verified: 2026-09-26
status: verified
```

### Stem

Right after a bulk load into `staging_orders` (autovacuum has not visited it yet), plans against the table are terrible. Which single SQL command refreshes the planner's statistics for just that table?

### Answer

`ANALYZE staging_orders;` (accepted: `ANALYZE staging_orders`, `VACUUM ANALYZE staging_orders;`)

### Why

`ANALYZE` samples the table and stores per-column statistics (MCVs, histograms, `n_distinct`, correlation) in `pg_statistic`, which every selectivity estimate reads. A freshly loaded table has empty or stale statistics until ANALYZE (manual or autoanalyze) runs — the classic cause of post-ETL plan disasters.

## postgres-L4-01-query-planner-deep-q12

```yaml
id: postgres-L4-01-query-planner-deep-q12
format: mcq
difficulty: 4
tags: [effective-cache-size]
source: https://www.postgresql.org/docs/17/runtime-config-query.html
last-verified: 2026-09-26
status: verified
```

### Stem

`effective_cache_size` is raised from 4GB to 48GB on a 64GB host. What actually changes in the running server?

### Options

- A) The kernel page cache is resized to 48GB
- B) Each backend may now use up to 48GB of working memory for its sorts and hash tables, so concurrent sessions can consume the new allowance before spilling to disk
- C) Only planner arithmetic: index scans are costed as more likely to hit cache, so plans shift toward index use — no memory is allocated or reserved
- D) PostgreSQL grows its shared buffer pool to 48GB

### Answer

C

### Why

`effective_cache_size` is purely the planner's assumption about how much disk cache (shared buffers plus OS page cache) a single query can benefit from; a higher value makes index scans look cheaper. It reserves nothing — the actual buffer pool is `shared_buffers`, and the OS manages its own cache.

### Why not

- A) PostgreSQL cannot resize the kernel's cache; the setting only *estimates* it.
- B) Per-operation work memory is `work_mem` — a different knob with real allocation behavior.
- D) `shared_buffers` sizes the buffer pool and needs a restart; `effective_cache_size` is independent of it.

