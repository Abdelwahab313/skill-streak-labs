---
lesson: postgres-L3-01-explain-analyze
title: EXPLAIN ANALYZE
skill: postgres
track: performance-indexing
level: L3
status: verified
version-pin: "PostgreSQL 16/17"
question-count: 12
updated: 2026-09-26
---

## postgres-L3-01-explain-analyze-q01

```yaml
id: postgres-L3-01-explain-analyze-q01
format: mcq
difficulty: 3
tags: [explain-analyze, query-execution]
source: https://www.postgresql.org/docs/17/using-explain.html
last-verified: 2026-09-26
status: verified
```

### Stem

How does `EXPLAIN ANALYZE` obtain the "actual time" and "actual rows" numbers it displays for each plan node?

### Options

- A) It replays the most recent execution of the same query from `pg_stat_statements`
- B) It actually executes the query and accumulates true row counts and run time per node
- C) It runs the query against a small sample of each table's pages
- D) It samples the planner's statistics in `pg_statistic` and extrapolates

### Answer

B

### Why

With the `ANALYZE` option, `EXPLAIN` actually executes the query and displays the true row counts and true run time accumulated within each plan node, alongside the estimates a plain `EXPLAIN` shows. That is why it can take as long as the query itself.

### Why not

- A) `pg_stat_statements` aggregates per-statement timing; it has no per-plan-node data and `EXPLAIN ANALYZE` never reads it.
- C) Sampling pages is what `ANALYZE` (the statistics command) does — a name collision that trips up many engineers.
- D) `pg_statistic` feeds the *estimates* (the `cost=... rows=...` part), not the actuals — this confuses the two halves of the output line.

## postgres-L3-01-explain-analyze-q02

```yaml
id: postgres-L3-01-explain-analyze-q02
format: mcq
difficulty: 4
tags: [explain-analyze, loops, plan-reading]
source: https://www.postgresql.org/docs/17/using-explain.html
last-verified: 2026-09-26
status: verified
```

### Stem

An inner index scan in a nested loop reports `(actual time=0.003..0.003 rows=1 loops=10)`. How much time was spent in this node in total, and how many rows did it return in total?

### Options

- A) 0.030 ms and 10 rows — actual time and rows are per-loop averages, multiplied by `loops`
- B) 0.003 ms and 1 row — the numbers are already totals
- C) 0.030 ms and 1 row — time is per-loop but rows are total
- D) 0.003 ms and 10 rows — the time field is already a total, while rows are per-loop and must be multiplied by `loops`

### Answer

A

### Why

When a node executes more than once, `loops` reports the number of executions and the actual time and rows shown are averages per execution — you multiply by `loops` to get totals. The docs' own example computes 0.003 × 10 = 0.030 ms for exactly this case.

### Why not

- B) Reading actuals as totals is the most common plan-reading error; it makes hot inner-loop nodes look ~`loops`× cheaper than they are.
- C) Same misconception as D, mirrored.
- D) Time and rows follow the same per-loop-average rule; there is no asymmetry.

## postgres-L3-01-explain-analyze-q03

```yaml
id: postgres-L3-01-explain-analyze-q03
format: what-breaks
difficulty: 4
tags: [explain-analyze, side-effects, transactions]
source: https://www.postgresql.org/docs/17/using-explain.html
last-verified: 2026-09-26
status: verified
```

### Stem

A colleague wants to see why a cleanup query is slow, so on the production primary they run the statement below, outside any explicit transaction. What is the consequence?

### Scenario

```sql
EXPLAIN ANALYZE DELETE FROM sessions WHERE last_seen < now() - interval '90 days';
```

### Options

- A) Nothing changes — `EXPLAIN` always works on a copy of the plan without touching data
- B) The matching rows are actually deleted and the delete commits — `EXPLAIN ANALYZE` runs the query with all side effects
- C) The rows are deleted but automatically rolled back once the `EXPLAIN` output is printed, since EXPLAIN wraps its execution in a throwaway transaction
- D) The statement fails, because `EXPLAIN ANALYZE` is only allowed on `SELECT`

### Answer

B

### Why

`EXPLAIN ANALYZE` actually runs the query, so any side effects happen as usual — only the query's result output is discarded in favor of the plan. To analyze a data-modifying query safely, wrap it: `BEGIN; EXPLAIN ANALYZE ...; ROLLBACK;`.

### Why not

- A) True only for plain `EXPLAIN` (no `ANALYZE`), which plans without executing — the classic conflation of the two forms.
- C) There is no implicit rollback; outside a transaction block the statement commits like any other.
- D) `EXPLAIN ANALYZE` works on `INSERT`/`UPDATE`/`DELETE`/`MERGE`; the docs even show an `UPDATE` example.

## postgres-L3-01-explain-analyze-q04

```yaml
id: postgres-L3-01-explain-analyze-q04
format: cloze-config
difficulty: 3
tags: [explain-options, buffers, io-analysis]
source: https://www.postgresql.org/docs/17/sql-explain.html
last-verified: 2026-09-26
status: verified
```

### Stem

Complete the option that makes `EXPLAIN` report per-node buffer usage (`shared hit=... read=...`), so you can see which plan nodes are I/O-intensive. (In PostgreSQL 16/17 this option is off by default.)

### Config

```sql
EXPLAIN (ANALYZE, ____) SELECT * FROM orders WHERE customer_id = 42;
```

### Answer

BUFFERS

(accepted: `buffers`, `BUFFERS true`)

### Why

The `BUFFERS` option adds shared/local/temp block hit, read, dirtied and written counts to each node, which is how you distinguish cache hits from disk reads. Through PostgreSQL 17 it must be requested explicitly alongside `ANALYZE`.

## postgres-L3-01-explain-analyze-q05

```yaml
id: postgres-L3-01-explain-analyze-q05
format: mcq
difficulty: 3
tags: [planner-costs, cost-units]
source: https://www.postgresql.org/docs/17/using-explain.html
last-verified: 2026-09-26
status: verified
```

### Stem

A plan node shows `cost=0.00..483.00`. In what unit is 483.00 expressed?

### Options

- A) Arbitrary planner cost units, conventionally anchored to `seq_page_cost = 1.0`
- B) Milliseconds of predicted execution time
- C) Estimated number of rows the node will emit to its parent node after its filter has been applied
- D) Number of 8 kB pages the node will read

### Answer

A

### Why

Costs are measured in arbitrary units determined by the planner's cost parameters; traditional practice sets `seq_page_cost` to 1.0 and the other cost parameters relative to it. Costs are only meaningful for comparing plans, not as time predictions.

### Why not

- B) The most common misreading — people compare `cost` to `actual time` directly, but the units are unrelated.
- C) Row estimates are the separate `rows=` field on the same line.
- D) Page fetches are the historical *anchor* for the unit, but the total also folds in CPU costs (`cpu_tuple_cost`, `cpu_operator_cost`), so it is not a page count.

## postgres-L3-01-explain-analyze-q06

```yaml
id: postgres-L3-01-explain-analyze-q06
format: mcq
difficulty: 3
tags: [planner-costs, startup-cost]
source: https://www.postgresql.org/docs/17/using-explain.html
last-verified: 2026-09-26
status: verified
```

### Stem

In `Sort (cost=713.05..713.30 ...)`, what does the first number (713.05) represent?

### Options

- A) The cost of the previous node in the plan tree
- B) The minimum cost across all plans the planner considered
- C) The cost already consumed when the snapshot was taken
- D) The estimated cost expended before the node can emit its first output row

### Answer

D

### Why

The two numbers are estimated startup cost and estimated total cost. Startup cost is what must be spent before output can begin — for a sort node, that is essentially the whole sort, which is why sorts show startup cost nearly equal to total cost.

### Why not

- A) Child costs are *included* in a node's costs, but the first number is not a reference to the child — this misconception comes from reading the plan as a ledger.
- B) The planner discards rejected plans; nothing in the output refers to them.
- C) Confuses cost estimation (planning time) with execution-time accounting; costs are pure estimates.

## postgres-L3-01-explain-analyze-q07

```yaml
id: postgres-L3-01-explain-analyze-q07
format: debug-snippet
difficulty: 4
tags: [statistics, analyze, misestimation]
source: https://www.postgresql.org/docs/17/planner-stats.html
last-verified: 2026-09-26
status: verified
```

### Stem

Right after a bulk load into a brand-new table, a join query is slow. The plan shows the fragment below. What is the most likely diagnosis and first fix?

### Code

```
Nested Loop  (cost=0.42..25.50 rows=1 width=64)
             (actual time=0.05..48211.20 rows=52840 loops=1)
  -> Index Scan using events_pkey on events e
  -> Index Scan using users_pkey on users u
```

### Options

- A) `work_mem` is too small — raise it so the join fits in memory
- B) The nested loop implementation is buggy — set `enable_nestloop = off` in postgresql.conf permanently
- C) Table statistics are stale or absent — run `ANALYZE` so `pg_statistic` reflects the loaded data
- D) The primary-key indexes are bloated — `REINDEX` both tables

### Answer

C

### Why

`rows=1` estimated vs 52 840 actual is a textbook misestimation: a freshly loaded table has no (or pre-load) statistics, so the planner picks a nested loop that is only cheap for tiny row counts. `ANALYZE` refreshes `pg_statistic`; autovacuum would eventually do it, but after a bulk load you run it yourself.

### Why not

- A) `work_mem` affects hash/sort memory; a nested loop over index scans barely uses it, and no spill is shown.
- B) Disabling a join method globally treats the symptom and degrades other queries; the planner chose nested loop *because* the estimate was wrong.
- D) Bloat inflates I/O per lookup, but it cannot explain a 50 000× row misestimate; new tables aren't bloated.

## postgres-L3-01-explain-analyze-q08

```yaml
id: postgres-L3-01-explain-analyze-q08
format: command-recall
difficulty: 3
tags: [explain-options, buffers]
source: https://www.postgresql.org/docs/17/sql-explain.html
last-verified: 2026-09-26
status: verified
```

### Stem

Write the command to show the execution plan of `SELECT * FROM t` with true per-node timing/row counts *and* buffer (I/O) statistics.

### Answer

`EXPLAIN (ANALYZE, BUFFERS) SELECT * FROM t;`

(accepted: option order swapped — `EXPLAIN (BUFFERS, ANALYZE) ...`; lowercase keywords)

### Why

`ANALYZE` executes the statement and records actual times and rows; `BUFFERS` adds shared/local/temp block hit-and-read counts per node. Together they are the standard first tool for diagnosing a slow query; in 16/17, `BUFFERS` requires `ANALYZE` to show execution-time buffer usage and is not on by default.

## postgres-L3-01-explain-analyze-q09

```yaml
id: postgres-L3-01-explain-analyze-q09
format: debug-snippet
difficulty: 4
tags: [work-mem, sort-spill, external-merge]
source: https://www.postgresql.org/docs/17/using-explain.html
last-verified: 2026-09-26
status: verified
```

### Stem

A report query's plan contains the node below. Which single change most directly makes this sort run in memory?

### Code

```
Sort  (cost=112583.61..113783.61 rows=480000 width=112)
      (actual time=2841.05..3455.11 rows=480000 loops=1)
  Sort Key: created_at
  Sort Method: external merge  Disk: 63488kB
```

### Options

- A) Raise `shared_buffers` so the sort happens inside the buffer cache
- B) Add `ORDER BY` to the query so the planner can skip the sort
- C) Raise `maintenance_work_mem`, which governs sort memory
- D) Raise `work_mem` for this session above the sort's memory need

### Answer

D

### Why

`Sort Method: external merge  Disk: ...` means the sort exceeded `work_mem` and spilled to temporary files. `work_mem` is the per-sort/hash memory budget; raising it (e.g. `SET work_mem = '128MB'` for the session) lets the sort use quicksort in memory. An index on the sort key is the longer-term alternative.

### Why not

- A) `shared_buffers` caches table/index pages; sort workspace comes from private backend memory, not shared buffers.
- B) The sort node exists *because* of an `ORDER BY` (or similar); adding one changes nothing. Only a suitable index removes the sort.
- C) `maintenance_work_mem` applies to maintenance commands (`VACUUM`, `CREATE INDEX`), not query-time sorts — a very common mix-up.

## postgres-L3-01-explain-analyze-q10

```yaml
id: postgres-L3-01-explain-analyze-q10
format: cloze-config
difficulty: 3
tags: [work-mem, configuration]
source: https://www.postgresql.org/docs/17/runtime-config-resource.html
last-verified: 2026-09-26
status: verified
```

### Stem

Fill in the parameter that sets the maximum memory a single sort or hash operation may use before spilling to temporary disk files (default 4MB).

### Config

```ini
# postgresql.conf — per-operation query workspace
____ = 64MB
```

### Answer

work_mem

### Why

`work_mem` is the base maximum a query operation (sort, hash table, bitmap) may use before writing to temp files; a complex query can run several such operations concurrently, each entitled to this much, so it multiplies — which is why it is kept modest globally and raised per session for heavy reports.

## postgres-L3-01-explain-analyze-q11

```yaml
id: postgres-L3-01-explain-analyze-q11
format: mcq
difficulty: 3
tags: [plan-reading, filter, rows-removed]
source: https://www.postgresql.org/docs/17/using-explain.html
last-verified: 2026-09-26
status: verified
```

### Stem

A `Seq Scan` node shows `rows=100` (actual) and `Rows Removed by Filter: 999900`. What does the second line tell you?

### Options

- A) 999,900 rows were trimmed from the node's output by a `LIMIT` clause before the result was returned
- B) The planner overestimated the row count by 999,900
- C) The scan read ~1,000,000 rows and discarded 999,900 that failed the `Filter` condition
- D) 999,900 rows were deleted from the table during the scan

### Answer

C

### Why

"Rows Removed by Filter" counts rows fetched and then rejected by the node's filter condition. A tiny surviving fraction like 100 of 1 M is the classic signal that an index on the filtered column would avoid scanning and discarding almost everything.

### Why not

- A) A `LIMIT` shows up as a separate Limit node stopping the scan early, not as filter-removed rows.
- B) Estimation error is read by comparing `rows=` estimate vs actual — a different comparison entirely.
- D) `EXPLAIN` reports query execution, not concurrent DML; nothing was deleted.

## postgres-L3-01-explain-analyze-q12

```yaml
id: postgres-L3-01-explain-analyze-q12
format: order-steps
difficulty: 3
tags: [tuning-workflow, explain-analyze]
source: https://www.postgresql.org/docs/17/using-explain.html
last-verified: 2026-09-26
status: verified
```

### Stem

Order the standard workflow for diagnosing and fixing one slow query safely.

### Steps

- A) Compare estimated vs actual rows per node and find where they diverge or where time concentrates
- B) Capture the plan with `EXPLAIN (ANALYZE, BUFFERS)` (inside `BEGIN`/`ROLLBACK` if the statement modifies data)
- C) Re-run `EXPLAIN (ANALYZE, BUFFERS)` and confirm the plan and timing improved
- D) Apply one targeted fix — `ANALYZE` for stale stats, an index for a selective filter, or session `work_mem` for a spilling sort

### Answer

B, A, D, C

### Why

Measure first (B), localize the problem by reading the plan (A), change exactly one thing so cause and effect stay attributable (D), then verify with the same instrument (C). Fixing before reading the plan is how people add indexes that the real bottleneck never touches.
