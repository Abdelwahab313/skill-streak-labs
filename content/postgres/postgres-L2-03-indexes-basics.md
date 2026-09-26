---
lesson: postgres-L2-03-indexes-basics
title: Indexes basics
skill: postgres
track: performance-indexing
level: L2
status: verified
version-pin: "PostgreSQL 16/17"
question-count: 12
updated: 2026-09-26
---

## postgres-L2-03-indexes-basics-q01

```yaml
id: postgres-L2-03-indexes-basics-q01
format: mcq
difficulty: 2
tags: [btree, index-types]
source: https://www.postgresql.org/docs/17/indexes-types.html
last-verified: 2026-09-26
status: verified
```

### Stem

`CREATE INDEX` is run with no `USING` clause. Which index type is built, and what query shapes can it serve?

### Options

- A) B-tree — equality lookups only; range predicates (`<`, `<=`, `>=`, `>`) and BETWEEN always require a separate BRIN index on the column
- B) Hash — equality only, but faster than any alternative
- C) B-tree — equality and range comparisons (`<`, `<=`, `=`, `>=`, `>`), plus BETWEEN, IN, IS NULL, and sorted output
- D) GIN — any operator, since it indexes every component value

### Answer

C

### Why

By default `CREATE INDEX` creates a B-tree, which handles equality and range operators, their equivalents BETWEEN and IN, IS [NOT] NULL, anchored LIKE patterns (locale permitting), and can return rows in sorted order.

### Why not

- A) B-tree's core strength *is* range scanning; BRIN is an optional space-saving alternative, not a requirement.
- B) Hash is never the default and must be requested with `USING hash`.
- D) GIN targets composite values (arrays, tsvector, jsonb), not general scalar comparisons.

## postgres-L2-03-indexes-basics-q02

```yaml
id: postgres-L2-03-indexes-basics-q02
format: mcq
difficulty: 2
tags: [gin, arrays, index-types]
source: https://www.postgresql.org/docs/17/indexes-types.html
last-verified: 2026-09-26
status: verified
```

### Stem

A `tags text[]` column is queried with the containment operator (`tags @> ARRAY['urgent']`). Which index type is designed for this?

### Options

- A) B-tree
- B) Hash
- C) BRIN
- D) GIN

### Answer

D

### Why

GIN indexes are inverted indexes appropriate for values containing multiple component values, such as arrays: each element gets index entries pointing at the rows containing it, which is exactly what containment queries need.

### Why not

- A) A B-tree on an array column indexes the whole array value, useless for element containment.
- B) Hash handles only whole-value equality (`=`), and only via a 32-bit hash of the entire value.
- C) BRIN summarizes block ranges of scalar-ordered data; it has no notion of elements inside a value.

## postgres-L2-03-indexes-basics-q03

```yaml
id: postgres-L2-03-indexes-basics-q03
format: mcq
difficulty: 3
tags: [multicolumn-index, leading-column]
source: https://www.postgresql.org/docs/17/indexes-multicolumn.html
last-verified: 2026-09-26
status: verified
```

### Stem

Table `t` has one index: on `(a, b)`. A query filters with `WHERE b = 5` only. How can that index serve the query?

### Options

- A) Efficiently, but only if `b` is unique
- B) Not at all — an index is unusable unless the first column is constrained
- C) Only by scanning the entire index, so the planner usually prefers a sequential table scan
- D) Efficiently — column order in an index is irrelevant to lookups

### Answer

C

### Why

The docs' rule: equality constraints on *leading* columns (plus one inequality on the first non-equality column) limit the scanned portion of the index. With no constraint on `a`, the docs say such an index "could in principle be used for queries that have constraints on b and/or c with no constraint on a — but the entire index would have to be scanned, so in most cases the planner would prefer a sequential table scan over using the index."

### Why not

- A) Uniqueness of `b` does not help locate entries ordered primarily by `a`.
- B) Overstates it: a full index scan is possible, just rarely worthwhile.
- D) Column order is decisive — this is the leading-column rule multicolumn indexes live by.

## postgres-L2-03-indexes-basics-q04

```yaml
id: postgres-L2-03-indexes-basics-q04
format: fill-blank
difficulty: 2
tags: [create-index-concurrently, locking]
source: https://www.postgresql.org/docs/17/sql-createindex.html
last-verified: 2026-09-26
status: verified
```

### Stem

Complete the command so building this index does not block INSERT/UPDATE/DELETE on the busy production table.

### Code

```sql
CREATE INDEX ____ orders_created_idx ON orders (created_at);
```

### Answer

`CONCURRENTLY` (accepted: `concurrently`)

### Why

`CREATE INDEX CONCURRENTLY` builds without locking out writes, at the cost of two table scans and waiting for existing transactions to finish — a plain CREATE INDEX blocks all writes to the table for the duration of the build.

## postgres-L2-03-indexes-basics-q05

```yaml
id: postgres-L2-03-indexes-basics-q05
format: what-breaks
difficulty: 3
tags: [create-index-concurrently, invalid-index]
source: https://www.postgresql.org/docs/17/sql-createindex.html
last-verified: 2026-09-26
status: verified
```

### Stem

A `CREATE INDEX CONCURRENTLY` for a unique index fails halfway through because of a uniqueness violation in existing data. What state does that leave the table in?

### Scenario

Failed concurrent build of `CREATE UNIQUE INDEX CONCURRENTLY users_email_uniq ON users (email);`

### Options

- A) An "invalid" index remains: ignored by queries but still updated by writes until dropped or rebuilt
- B) The table is left locked until a superuser intervenes
- C) No trace — the failed build is rolled back completely
- D) The index exists, is marked valid, and gets used by the planner, but silently returns wrong results for the duplicated keys

### Answer

A

### Why

If a concurrent build fails, it leaves behind an *invalid* index — queries ignore it, but it still imposes update overhead; the documented recovery is `DROP INDEX` and retry, or `REINDEX INDEX CONCURRENTLY`. Cleanup is on you, unlike a normal (transactional) build.

### Why not

- B) No lingering lock exists — the cost is silent write overhead, which is why forgotten invalid indexes are a real production smell.
- C) A normal CREATE INDEX rolls back cleanly; CONCURRENTLY explicitly cannot, since it commits work across multiple transactions.
- D) Invalid indexes are never used by the planner; wrong results are not the failure mode.

## postgres-L2-03-indexes-basics-q06

```yaml
id: postgres-L2-03-indexes-basics-q06
format: mcq
difficulty: 3
tags: [brin, index-types]
source: https://www.postgresql.org/docs/17/indexes-types.html
last-verified: 2026-09-26
status: verified
```

### Stem

An append-only events table (billions of rows, `created_at` increases with insertion order) is queried by `created_at` ranges, and the index must stay tiny. Which index type fits best?

### Options

- A) B-tree
- B) BRIN
- C) GIN
- D) Hash

### Answer

B

### Why

BRIN indexes store summaries (e.g. min/max) for consecutive physical block ranges, so they are most effective when column values correlate well with physical row order — exactly the append-only timestamp case — at a size orders of magnitude smaller than a B-tree.

### Why not

- A) A B-tree works but costs one entry per row — enormous at billions of rows, which the constraint rules out.
- C) GIN indexes component values of composite data; a scalar timestamp gains nothing.
- D) Hash cannot serve range queries at all.

## postgres-L2-03-indexes-basics-q07

```yaml
id: postgres-L2-03-indexes-basics-q07
format: debug-snippet
difficulty: 3
tags: [expression-index, lower]
source: https://www.postgresql.org/docs/17/indexes-expressional.html
last-verified: 2026-09-26
status: verified
```

### Stem

Lookups are slow: EXPLAIN shows a sequential scan despite the index. Why, and what fixes it?

### Code

```sql
CREATE INDEX users_email_idx ON users (email);

SELECT * FROM users WHERE lower(email) = 'ada@example.com';
```

### Options

- A) The planner just needs a hint: rewrite the predicate as `WHERE email = lower('ada@example.com')` so it can match the existing index
- B) The query filters on `lower(email)`, not `email`; create an index on the expression: `CREATE INDEX ON users (lower(email));`
- C) B-tree cannot index text; recreate the index `USING gin`
- D) Add `text_pattern_ops` to the existing index

### Answer

B

### Why

An index matches the *expression* being searched: `lower(email)` is a different expression from `email`, so the plain index is unusable. The docs' canonical example is exactly this — define the index on `lower(col)` and the case-insensitive query can use it (at the cost of computing the expression on each insert and non-HOT update).

### Why not

- A) That changes query semantics — mixed-case stored emails would no longer match; PostgreSQL has no hints anyway.
- C) B-tree indexes text fine; the mismatch is the expression, not the type.
- D) `text_pattern_ops` helps anchored LIKE patterns under non-C locales, not function-wrapped equality.

## postgres-L2-03-indexes-basics-q08

```yaml
id: postgres-L2-03-indexes-basics-q08
format: fill-blank
difficulty: 2
tags: [partial-index, predicate]
source: https://www.postgresql.org/docs/17/indexes-partial.html
last-verified: 2026-09-26
status: verified
```

### Stem

Complete the command so the index covers only unbilled orders (a small fraction of the table), keeping it small and cheap to maintain.

### Code

```sql
CREATE INDEX orders_unbilled_idx ON orders (order_nr)
____ billed IS NOT TRUE;
```

### Answer

`WHERE` (accepted: `where`)

### Why

A partial index is built over the subset of rows satisfying the `WHERE` predicate; only those rows get index entries. Avoiding entries for the common case (billed orders) shrinks the index and speeds the queries that do use it.

## postgres-L2-03-indexes-basics-q09

```yaml
id: postgres-L2-03-indexes-basics-q09
format: mcq
difficulty: 3
tags: [partial-index, predicate-implication]
source: https://www.postgresql.org/docs/17/indexes-partial.html
last-verified: 2026-09-26
status: verified
```

### Stem

An index is defined `ON jobs (run_at) WHERE status = 'pending'`. Which query can use it?

### Options

- A) `... WHERE status = 'pending' AND run_at < now()`
- B) `... WHERE status = $1 AND run_at < now()` (generic plan, parameter unknown)
- C) `... WHERE run_at < now()`
- D) `... WHERE status IN ('pending', 'running')`

### Answer

A

### Why

A partial index is usable only when the system can recognize that the query's WHERE condition mathematically implies the index predicate — and beyond simple inequality implications, the predicate "must exactly match part of the query's WHERE condition". Only option A contains `status = 'pending'` verbatim.

### Why not

- B) With an unknown parameter, the planner cannot prove `$1 = 'pending'`; the implication fails at plan time.
- C) Nothing constrains status, so rows outside the index could match — the index would miss them.
- D) `IN ('pending','running')` admits rows the index does not contain; there is no theorem prover to split the disjunction.

## postgres-L2-03-indexes-basics-q10

```yaml
id: postgres-L2-03-indexes-basics-q10
format: what-breaks
difficulty: 2
tags: [create-index, locking, migrations]
source: https://www.postgresql.org/docs/17/sql-createindex.html
last-verified: 2026-09-26
status: verified
```

### Stem

A deploy migration runs a plain `CREATE INDEX` on a 200M-row table that receives constant order traffic. What breaks while it runs?

### Scenario

`CREATE INDEX orders_user_idx ON orders (user_id);` executed during peak hours, no CONCURRENTLY.

### Options

- A) Reads and writes both block — the table is fully locked
- B) Nothing blocks; index builds are always online since PostgreSQL 12
- C) All INSERT/UPDATE/DELETE on the table block until the build finishes; reads continue
- D) Writes proceed but silently miss the new index, corrupting it

### Answer

C

### Why

A normal index build locks the table against writes and builds with a single scan: other transactions can still read, but inserts, updates, and deletes block until the build is finished — on a 200M-row table, that is an outage for write traffic. `CONCURRENTLY` exists for exactly this situation.

### Why not

- A) The lock taken (SHARE) permits concurrent reads; a full ACCESS EXCLUSIVE lock is not used.
- B) Online-by-default is other databases' behavior; PostgreSQL still requires opting in with CONCURRENTLY.
- D) Blocked writes wait; they are never allowed to bypass a build and corrupt it.

## postgres-L2-03-indexes-basics-q11

```yaml
id: postgres-L2-03-indexes-basics-q11
format: command-recall
difficulty: 3
tags: [reindex, invalid-index]
source: https://www.postgresql.org/docs/17/sql-createindex.html
last-verified: 2026-09-26
status: verified
```

### Stem

A concurrent build left `users_email_uniq` marked INVALID. Which single command rebuilds it in place without blocking writes?

### Answer

`REINDEX INDEX CONCURRENTLY users_email_uniq;` (alternative: `DROP INDEX users_email_uniq;` then re-run `CREATE INDEX CONCURRENTLY ...`)

### Why

The CREATE INDEX reference names two recovery paths for an invalid index: drop it and retry the concurrent build, or rebuild it with `REINDEX INDEX CONCURRENTLY` — the latter does it in one command while still avoiding write locks.

## postgres-L2-03-indexes-basics-q12

```yaml
id: postgres-L2-03-indexes-basics-q12
format: predict-output
difficulty: 3
tags: [expression-index, syntax]
source: https://www.postgresql.org/docs/17/indexes-expressional.html
last-verified: 2026-09-26
status: verified
```

### Stem

What happens when this DDL runs?

### Code

```sql
CREATE INDEX people_names ON people (first_name || ' ' || last_name);
```

### Options

- A) Error: expressions are not allowed in CREATE INDEX
- B) It succeeds and creates a three-column index
- C) It succeeds as written and creates a single-column expression index keyed on the concatenated string `first_name || ' ' || last_name`
- D) Syntax error — a non-trivial index expression must be wrapped in its own parentheses: `((first_name || ' ' || last_name))`

### Answer

D

### Why

CREATE INDEX normally requires parentheses around index expressions; they may be omitted only when the expression is a bare function call like `lower(col)`. An operator expression such as concatenation needs the extra parentheses, giving the double-paren form.

### Why not

- A) Expression indexes are fully supported; only the syntax here is wrong.
- B) The list syntax would need commas; operators do not silently split into columns.
- C) That is the outcome once the extra parentheses are added — the given form does not parse.

