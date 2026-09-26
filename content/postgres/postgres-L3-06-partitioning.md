---
lesson: postgres-L3-06-partitioning
title: Declarative partitioning
skill: postgres
track: performance-indexing
level: L3
status: verified
version-pin: "PostgreSQL 16/17"
question-count: 12
updated: 2026-09-26
---

## postgres-L3-06-partitioning-q01

```yaml
id: postgres-L3-06-partitioning-q01
format: mcq
difficulty: 3
tags: [partitioning-methods, range-partitioning]
source: https://www.postgresql.org/docs/17/ddl-partitioning.html
last-verified: 2026-09-26
status: verified
```

### Stem

An events table grows by ~50M rows/month and old months are deleted wholesale after a year. Which partitioning method fits this retention pattern?

### Options

- A) `LIST` on the event type — groups semantically related rows
- B) `HASH` on the event id — spreads rows evenly across partitions
- C) No partitioning — monthly `DELETE` plus `VACUUM` achieves the same result
- D) `RANGE` on the event timestamp — each month is a partition that can be detached or dropped as a unit

### Answer

D

### Why

Range partitioning divides rows into non-overlapping key ranges, so time-based retention becomes `DETACH`/`DROP` of one partition — far faster than deleting millions of rows individually, and it entirely avoids the vacuum overhead a bulk `DELETE` creates.

### Why not

- A) List works for low-cardinality discrete keys (region, tenant tier), not continuous time ranges.
- B) Hash spreads each month's rows across *all* partitions, making time-based drops impossible — the classic wrong default for time-series.
- C) Bulk `DELETE` writes a dead tuple per row and leaves the table bloated; the docs recommend partition drops precisely to avoid this.

## postgres-L3-06-partitioning-q02

```yaml
id: postgres-L3-06-partitioning-q02
format: mcq
difficulty: 4
tags: [range-bounds, partition-definition]
source: https://www.postgresql.org/docs/17/ddl-partitioning.html
last-verified: 2026-09-26
status: verified
```

### Stem

A partition is defined `FOR VALUES FROM ('2026-01-01') TO ('2026-02-01')`. Where does a row with the key exactly `2026-02-01` land?

### Options

- A) It is rejected as ambiguous between the two partitions
- B) In whichever of the two partitions currently has fewer rows
- C) In the next partition — range bounds are inclusive at the lower end and exclusive at the upper end
- D) In this partition — both bounds are inclusive

### Answer

C

### Why

Range bounds are inclusive at the lower end and exclusive at the upper end: the docs' own example says with ranges 1–10 and 10–20, the value 10 belongs to the second partition. This half-open convention is what lets adjacent partitions share a boundary value without overlap.

### Why not

- A) There is no ambiguity to reject; the rule assigns boundary values deterministically.
- B) Partition routing is purely key-based; row counts never influence it.
- D) Fully inclusive bounds would make boundary values ambiguous — exactly what the half-open rule prevents.

## postgres-L3-06-partitioning-q03

```yaml
id: postgres-L3-06-partitioning-q03
format: what-breaks
difficulty: 4
tags: [partition-routing, default-partition, operations]
source: https://www.postgresql.org/docs/17/ddl-partitioning.html
last-verified: 2026-09-26
status: verified
```

### Stem

A table is range-partitioned by month with partitions created through September 2026 and no `DEFAULT` partition. Nobody creates October's partition. What happens at 2026-10-01 00:00:00?

### Scenario

```sql
INSERT INTO measurements (logged_at, value)
VALUES ('2026-10-01 00:00:00', 42.0);
```

### Options

- A) The row goes into the September partition — when no exact match exists, routing falls back to the nearest existing range so no data is lost
- B) PostgreSQL auto-creates the missing monthly partition
- C) The insert fails with an error like `no partition of relation "measurements" found for row` — writes break until the partition is added
- D) The row is stored in the parent table until a partition exists

### Answer

C

### Why

Inserting data that does not map to an existing partition causes an error; a partition must be added manually (or a `DEFAULT` partition must exist to catch strays). Month-boundary outages from missing partitions are a signature partitioning incident — production setups pre-create partitions ahead of time via a scheduled job or pg_partman.

### Why not

- A) Ranges are strict; routing never falls back to a "nearest" partition.
- B) PostgreSQL has no native auto-creation; that convenience is exactly what extensions like pg_partman add.
- D) The partitioned parent is virtual with no storage of its own; it can never hold rows.

## postgres-L3-06-partitioning-q04

```yaml
id: postgres-L3-06-partitioning-q04
format: mcq
difficulty: 4
tags: [primary-key, unique-constraints, partition-key]
source: https://www.postgresql.org/docs/17/ddl-partitioning.html
last-verified: 2026-09-26
status: verified
```

### Stem

`orders` is partitioned by `RANGE (created_at)`. Why does `ALTER TABLE orders ADD PRIMARY KEY (id)` fail?

### Options

- A) A unique or primary key constraint on a partitioned table must include all partition key columns — here it would have to be `(id, created_at)`
- B) `id` must be of type `uuid` on partitioned tables
- C) Partitioned tables cannot have primary keys at all
- D) Primary keys can only be added before the first partition is attached; once partitions exist, the constraint can no longer be retrofitted across them

### Answer

A

### Why

Each partition's index can only enforce uniqueness within that partition, so the partition structure itself must guarantee no duplicates across partitions — which requires the constraint's columns to include every partition key column. The practical consequence: globally unique `id` across partitions needs application-level guarantees (sequences/UUIDs) because the enforced key is composite.

### Why not

- B) Column type is irrelevant to the constraint rule.
- C) They can — with the partition-key-inclusion restriction; "no PKs on partitions" is an outdated pre-v11 belief.
- D) Timing doesn't lift the cross-partition enforcement problem.

## postgres-L3-06-partitioning-q05

```yaml
id: postgres-L3-06-partitioning-q05
format: command-recall
difficulty: 4
tags: [detach-partition, concurrently, locking]
source: https://www.postgresql.org/docs/17/ddl-partitioning.html
last-verified: 2026-09-26
status: verified
```

### Stem

Write the command that removes partition `measurements_2025_01` from partitioned table `measurements` (keeping it as a standalone table) while taking only `SHARE UPDATE EXCLUSIVE` on the parent instead of `ACCESS EXCLUSIVE`.

### Answer

`ALTER TABLE measurements DETACH PARTITION measurements_2025_01 CONCURRENTLY;`

(accepted: lowercase; schema-qualified names)

### Why

Plain `DETACH PARTITION` needs `ACCESS EXCLUSIVE` on the parent — blocking all queries on the whole partitioned table. The `CONCURRENTLY` form (v14+) downgrades to `SHARE UPDATE EXCLUSIVE`, at the cost of restrictions (it cannot run inside a transaction block and there may not be a default partition).

## postgres-L3-06-partitioning-q06

```yaml
id: postgres-L3-06-partitioning-q06
format: mcq
difficulty: 4
tags: [attach-partition, locking, bulk-load]
source: https://www.postgresql.org/docs/17/ddl-partitioning.html
last-verified: 2026-09-26
status: verified
```

### Stem

To add next month's partition on a busy system, why do teams pre-create and load a standalone table and then `ATTACH PARTITION` it, rather than running `CREATE TABLE ... PARTITION OF` directly?

### Options

- A) `CREATE TABLE ... PARTITION OF` cannot specify range bounds
- B) `ATTACH` skips WAL logging for the new partition
- C) Attached partitions are automatically indexed to match the parent's indexes, while partitions created with `PARTITION OF` are left unindexed until reindexed manually
- D) `ATTACH PARTITION` needs only `SHARE UPDATE EXCLUSIVE` on the partitioned table, while `CREATE TABLE ... PARTITION OF` takes `ACCESS EXCLUSIVE`, blocking everything

### Answer

D

### Why

The docs recommend exactly this: create the new table outside the partition structure and attach it later, because `ATTACH PARTITION` requires only `SHARE UPDATE EXCLUSIVE` on the parent versus the `ACCESS EXCLUSIVE` of `CREATE TABLE ... PARTITION OF`. Adding a `CHECK` constraint matching the future bounds before attaching also lets PostgreSQL skip the full validation scan.

### Why not

- A) Bounds syntax (`FOR VALUES FROM ... TO ...`) is identical in both forms.
- B) Attaching is a catalog operation; WAL logging of the table's data is unaffected.
- C) Index handling is symmetric — partitions inherit the partitioned table's indexes either way (matching indexes are required/created at attach).

## postgres-L3-06-partitioning-q07

```yaml
id: postgres-L3-06-partitioning-q07
format: predict-output
difficulty: 3
tags: [partitioned-table, storage, truncate]
source: https://www.postgresql.org/docs/17/ddl-partitioning.html
last-verified: 2026-09-26
status: verified
```

### Stem

`measurements` is a declaratively partitioned table with three partitions. What does this command do?

### Code

```sql
TRUNCATE ONLY measurements;
```

### Options

- A) Empties only the rows held directly in the parent table itself, leaving the three partitions and their contents intact
- B) Fails with an error — a partitioned table has no storage of its own, so `TRUNCATE ONLY` on it is always an error
- C) Empties all three partitions
- D) Succeeds as a no-op

### Answer

B

### Why

The partitioned table is virtual: storage belongs entirely to the partitions. Because the parent holds no data, `TRUNCATE ONLY` (which restricts the operation to the named table alone) always returns an error on a partitioned table. Plain `TRUNCATE measurements` — without `ONLY` — truncates all partitions.

### Why not

- A) There are no "directly held rows"; that mental model comes from old inheritance-based partitioning where parents could hold rows.
- C) That is the behavior of `TRUNCATE` *without* `ONLY`.
- D) PostgreSQL rejects rather than ignores the meaningless request.

## postgres-L3-06-partitioning-q08

```yaml
id: postgres-L3-06-partitioning-q08
format: debug-snippet
difficulty: 4
tags: [partition-pruning, sargability]
source: https://www.postgresql.org/docs/17/ddl-partitioning.html
last-verified: 2026-09-26
status: verified
```

### Stem

`events` is range-partitioned by `logged_at` into 36 monthly partitions, yet `EXPLAIN` shows this query scanning all 36. What is wrong?

### Code

```sql
SELECT count(*)
FROM events
WHERE extract(year FROM logged_at) = 2026
  AND extract(month FROM logged_at) = 3;
```

### Options

- A) Wrapping the partition key in expressions defeats pruning — rewrite as a direct range: `WHERE logged_at >= '2026-03-01' AND logged_at < '2026-04-01'`
- B) Pruning only works for `SELECT *`, not aggregates
- C) 36 partitions exceeds the pruning limit of 32
- D) Monthly partitions can only be pruned by day-precision predicates; a month-granularity condition on the key makes the planner keep every partition as a candidate

### Answer

A

### Why

The planner prunes a partition when it can *prove* from the WHERE clause that the partition cannot contain matching rows; it reasons about comparisons against the partition key itself, not arbitrary expressions over it. `extract(...)` hides the range relationship, so every partition survives. Sargable range predicates on the raw key column restore plan-time pruning (also check `enable_partition_pruning` is on).

### Why not

- B) Pruning is independent of the select list; aggregates prune fine.
- C) No such limit exists — planners handle up to a few thousand partitions when pruning works.
- D) Predicate granularity is irrelevant; any provable range over the key prunes.

## postgres-L3-06-partitioning-q09

```yaml
id: postgres-L3-06-partitioning-q09
format: cloze-config
difficulty: 3
tags: [partition-pruning, configuration]
source: https://www.postgresql.org/docs/17/ddl-partitioning.html
last-verified: 2026-09-26
status: verified
```

### Stem

Fill in the planner parameter that must remain enabled (its default) for the optimizer to exclude partitions that a query cannot touch.

### Config

```ini
____ = on
```

### Answer

enable_partition_pruning

### Why

`enable_partition_pruning` controls both plan-time pruning (pruned partitions never appear in `EXPLAIN`) and execution-time pruning (for values only known at run time, e.g., prepared-statement parameters or nested-loop parameters). Disabled, every query plans against every partition.

## postgres-L3-06-partitioning-q10

```yaml
id: postgres-L3-06-partitioning-q10
format: order-steps
difficulty: 4
tags: [retention, partition-rotation, operations]
source: https://www.postgresql.org/docs/17/ddl-partitioning.html
last-verified: 2026-09-26
status: verified
```

### Stem

Order a safe monthly rotation for a range-partitioned events table with 12-month retention on a busy system.

### Steps

- A) Detach the oldest partition: `ALTER TABLE events DETACH PARTITION events_2025_09 CONCURRENTLY`
- B) Pre-create next month's partition (before the month starts) so inserts never hit a routing gap
- C) Drop the standalone table to release its disk space
- D) Archive the detached table's data (dump/copy) while it is still queryable as an ordinary table

### Answer

B, A, D, C

### Why

Creating the upcoming partition first removes the midnight-insert failure window; detaching (concurrently, to avoid `ACCESS EXCLUSIVE` on the parent) turns the old partition into an ordinary table that can still be read for archiving; dropping last makes the destructive step the one you can delay. The docs present detaching exactly this way: both forms "allow further operations to be performed on the data before it is dropped" — backing it up with `COPY` or `pg_dump` is their example.

## postgres-L3-06-partitioning-q11

```yaml
id: postgres-L3-06-partitioning-q11
format: mcq
difficulty: 4
tags: [partition-count, planning-overhead]
source: https://www.postgresql.org/docs/17/ddl-partitioning.html
last-verified: 2026-09-26
status: verified
```

### Stem

A design proposes daily partitions with 10-year retention (~3,650 partitions) plus hash sub-partitioning ×16 (~58,000 relations). Per the documentation, what is the cost of over-partitioning like this?

### Options

- A) Nothing measurable — partition metadata is loaded lazily, so however many partitions exist, they cost nothing in planning or memory until a query actually touches them, and pruning keeps that set small
- B) Longer planning times and higher memory use — especially when pruning can't narrow queries to a few partitions, and each session caches metadata for every partition it touches
- C) The optimizer refuses to use indexes above 10,000 partitions
- D) Write amplification, since every insert is written to all partitions

### Answer

B

### Why

The planner handles up to a few thousand partitions "fairly well, provided that typical queries allow the query planner to prune all but a small number"; beyond that, planning time and memory climb, and per-session relation metadata for touched partitions accumulates in each backend's local memory. The docs' bottom line: never just assume more partitions are better.

### Why not

- A) Partition metadata costs planning and per-backend memory even before execution — "free until queried" ignores the planner.
- C) There is no such cliff; degradation is gradual, which makes it sneakier.
- D) Each row is routed to exactly one leaf partition; inserts are never duplicated.

## postgres-L3-06-partitioning-q12

```yaml
id: postgres-L3-06-partitioning-q12
format: fill-blank
difficulty: 3
tags: [detach-partition, bulk-delete]
source: https://www.postgresql.org/docs/17/ddl-partitioning.html
last-verified: 2026-09-26
status: verified
```

### Stem

Complete the command that removes January's data from the partitioned table in milliseconds — keeping it around as an ordinary table — instead of a multi-hour `DELETE`.

### Code

```sql
ALTER TABLE measurements ____ PARTITION measurements_2025_01;
```

### Answer

DETACH

### Why

`DETACH PARTITION` removes the partition from the partitioned table but retains it as a table in its own right — a metadata operation, so it is far faster than row-by-row deletion and creates zero dead tuples for vacuum to chase. (`DROP TABLE` on the partition is the equally fast, destructive alternative.)
