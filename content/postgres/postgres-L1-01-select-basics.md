---
lesson: postgres-L1-01-select-basics
title: SELECT basics
skill: postgres
track: sql-queries
level: L1
status: verified
version-pin: "PostgreSQL 16/17"
question-count: 12
updated: 2026-09-26
---

## postgres-L1-01-select-basics-q01

```yaml
id: postgres-L1-01-select-basics-q01
format: mcq
difficulty: 2
tags: [limit, ordering]
source: https://www.postgresql.org/docs/17/sql-select.html
last-verified: 2026-09-26
status: verified
```

### Stem

A query uses `LIMIT 10` with no `ORDER BY` clause. What does PostgreSQL guarantee about which rows are returned?

### Options

- A) The 10 most recently committed rows
- B) The first 10 rows in primary-key order
- C) The first 10 rows in physical (insertion) order
- D) An unpredictable subset of 10 rows that may differ between executions

### Answer

D

### Why

Without `ORDER BY`, PostgreSQL returns whichever rows the chosen plan produces first; the docs state you get "an unpredictable subset of the query's rows" and that repeated executions of the same `LIMIT` query may return different subsets. Plan changes, parallelism, and synchronized sequential scans all shift the result.

### Why not

- A) PostgreSQL has no "recency" default; commit time plays no role in scan order.
- B) There is no implicit primary-key ordering; that assumption is imported from tools that display PK-sorted rows.
- C) Heap order is not guaranteed either — updates, vacuum, and synchronized scans reorder what a scan sees first.

## postgres-L1-01-select-basics-q02

```yaml
id: postgres-L1-01-select-basics-q02
format: predict-output
difficulty: 2
tags: [order-by, null-ordering]
source: https://www.postgresql.org/docs/17/sql-select.html
last-verified: 2026-09-26
status: verified
```

### Stem

What row order does this query produce (PostgreSQL 16/17)?

### Code

```sql
SELECT x
FROM (VALUES (3), (NULL), (1)) AS t(x)
ORDER BY x DESC;
```

### Options

- A) An error: NULL cannot be sorted
- B) `NULL, 3, 1`
- C) `3, NULL, 1`
- D) `3, 1, NULL`

### Answer

B

### Why

The default for `DESC` is `NULLS FIRST`: PostgreSQL sorts as though nulls are larger than every non-null value, so descending order puts NULL on top, then 3, then 1. (`ASC` defaults to `NULLS LAST` for the same reason.)

### Why not

- A) NULLs are sortable; they simply get a defined position rather than raising an error.
- C) NULL does not sort "between" values; it is treated as larger than all non-nulls.
- D) That is what `ORDER BY x DESC NULLS LAST` would produce — the explicit override, not the default.

## postgres-L1-01-select-basics-q03

```yaml
id: postgres-L1-01-select-basics-q03
format: fill-blank
difficulty: 2
tags: [distinct-on, deduplication]
source: https://www.postgresql.org/docs/17/sql-select.html
last-verified: 2026-09-26
status: verified
```

### Stem

Complete the query so it returns exactly one row per `location` — the most recent report for each. Fill the single blank with the PostgreSQL-specific clause.

### Code

```sql
SELECT ____ (location) location, time, report
FROM weather_reports
ORDER BY location, time DESC;
```

### Answer

`DISTINCT ON` (accepted: `distinct on`)

### Why

`SELECT DISTINCT ON (expr)` keeps only the first row of each set of rows sharing the expression's value. Which row is "first" is defined by `ORDER BY`, whose leftmost expressions must match the `DISTINCT ON` expressions — here `location, time DESC` makes the newest report per location the kept row.

## postgres-L1-01-select-basics-q04

```yaml
id: postgres-L1-01-select-basics-q04
format: mcq
difficulty: 2
tags: [column-alias, where-clause]
source: https://www.postgresql.org/docs/17/sql-select.html
last-verified: 2026-09-26
status: verified
```

### Stem

A `SELECT` list defines the alias `total` (e.g. `price * qty AS total`). In which clauses can `total` be referenced by name?

### Options

- A) `WHERE` and `ORDER BY`
- B) `WHERE` and `HAVING`
- C) `ORDER BY` and `GROUP BY`
- D) Only in the `SELECT` list itself

### Answer

C

### Why

Output-column names can be used in `ORDER BY` and `GROUP BY`, but not in `WHERE` or `HAVING` — there you must repeat the expression. `WHERE` is evaluated before the SELECT list computes the alias, so the name does not exist yet.

### Why not

- A) `WHERE` runs before the SELECT list; the alias is not visible there — the most common alias mistake.
- B) Both `WHERE` and `HAVING` are evaluated before output columns are named; neither accepts the alias.
- D) Too restrictive — `ORDER BY total` and `GROUP BY total` are both legal PostgreSQL.

## postgres-L1-01-select-basics-q05

```yaml
id: postgres-L1-01-select-basics-q05
format: debug-snippet
difficulty: 2
tags: [column-alias, where-clause]
source: https://www.postgresql.org/docs/17/sql-select.html
last-verified: 2026-09-26
status: verified
```

### Stem

This query fails with `ERROR: column "revenue" does not exist`. What is the correct fix?

### Code

```sql
SELECT price * qty AS revenue
FROM sales
WHERE revenue > 100;
```

### Options

- A) Move the alias into the FROM clause: `FROM sales AS revenue`
- B) Repeat the expression: `WHERE price * qty > 100`
- C) Declare the alias before use: `SELECT AS revenue price * qty`
- D) Quote the alias: `WHERE "revenue" > 100`

### Answer

B

### Why

`WHERE` is processed before the SELECT list, so aliases defined there are invisible to it; the documented remedy is to write out the expression (or wrap the query in a subquery/CTE and filter outside). `WHERE price * qty > 100` is the direct fix.

### Why not

- A) A FROM alias renames the table, not the computed column; `revenue.price` would exist but the column `revenue` still would not.
- C) Invented syntax; assumes alias placement is the problem rather than evaluation order.
- D) Quoting affects case-sensitivity, not visibility — the alias still does not exist at WHERE time.

## postgres-L1-01-select-basics-q06

```yaml
id: postgres-L1-01-select-basics-q06
format: order-steps
difficulty: 2
tags: [query-processing, evaluation-order]
source: https://www.postgresql.org/docs/17/sql-select.html
last-verified: 2026-09-26
status: verified
```

### Stem

Put these SELECT processing stages in the logical order PostgreSQL applies them.

### Steps

- A) `WHERE` filters rows
- B) `LIMIT` / `OFFSET` trims the result
- C) `FROM` computes the source table (including joins)
- D) `ORDER BY` sorts the rows
- E) SELECT-list expressions are computed
- F) `GROUP BY` groups rows and `HAVING` filters groups

### Answer

C, A, F, E, D, B

### Why

The documented processing order is: FROM produces the working table, WHERE filters individual rows, GROUP BY/HAVING aggregate and filter groups, then output expressions are computed, then ORDER BY sorts, and LIMIT/OFFSET trims last. This order is exactly why WHERE cannot see SELECT aliases while ORDER BY can.

## postgres-L1-01-select-basics-q07

```yaml
id: postgres-L1-01-select-basics-q07
format: predict-output
difficulty: 1
tags: [limit, offset]
source: https://www.postgresql.org/docs/17/sql-select.html
last-verified: 2026-09-26
status: verified
```

### Stem

Which values does this query return?

### Code

```sql
SELECT g
FROM generate_series(1, 10) AS g
ORDER BY g
OFFSET 3
LIMIT 2;
```

### Options

- A) `3, 4`
- B) `4, 5, 6`
- C) `7, 8`
- D) `4, 5`

### Answer

D

### Why

`OFFSET 3` skips the first three rows (1, 2, 3) of the sorted result, then `LIMIT 2` returns the next two: 4 and 5. OFFSET rows are skipped before LIMIT counting starts.

### Why not

- A) Off-by-one: OFFSET skips 3 rows, it does not start *at* row 3.
- B) Ignores `LIMIT 2`; only two rows can be returned.
- C) Treats OFFSET as if it skipped `LIMIT * page` rows (page 3 of size 2 plus one) — a pagination-math slip.

## postgres-L1-01-select-basics-q08

```yaml
id: postgres-L1-01-select-basics-q08
format: mcq
difficulty: 2
tags: [fetch-first, sql-standard]
source: https://www.postgresql.org/docs/17/sql-select.html
last-verified: 2026-09-26
status: verified
```

### Stem

Which clause is the SQL-standard equivalent of PostgreSQL's `LIMIT 5`?

### Options

- A) `ROWNUM <= 5`
- B) `TOP 5`
- C) `FETCH FIRST 5 ROWS ONLY`
- D) `SAMPLE 5`

### Answer

C

### Why

SQL:2008 introduced `FETCH { FIRST | NEXT } n ROWS ONLY` to do what `LIMIT` does, and PostgreSQL supports both spellings; `LIMIT` itself is not in the standard.

### Why not

- A) `ROWNUM` is an Oracle pseudo-column; PostgreSQL has no such column.
- B) `TOP` is SQL Server / MS Access syntax; not valid PostgreSQL.
- D) Confuses row limiting with `TABLESAMPLE`, which returns a random percentage of a table, not the first n rows.

## postgres-L1-01-select-basics-q09

```yaml
id: postgres-L1-01-select-basics-q09
format: fill-blank
difficulty: 2
tags: [ilike, pattern-matching]
source: https://www.postgresql.org/docs/17/functions-matching.html
last-verified: 2026-09-26
status: verified
```

### Stem

Complete the query so it matches names starting with "an", "An", "AN", etc. — a case-insensitive prefix match using the PostgreSQL extension operator.

### Code

```sql
SELECT name
FROM users
WHERE name ____ 'an%';
```

### Answer

`ILIKE` (accepted: `ilike`, `~~*`)

### Why

`ILIKE` is PostgreSQL's case-insensitive variant of `LIKE` (a PostgreSQL extension, not standard SQL); it matches according to the active locale. The operator `~~*` is its internal operator spelling.

## postgres-L1-01-select-basics-q10

```yaml
id: postgres-L1-01-select-basics-q10
format: predict-output
difficulty: 1
tags: [like, pattern-matching]
source: https://www.postgresql.org/docs/17/functions-matching.html
last-verified: 2026-09-26
status: verified
```

### Stem

What single value does this query return (as psql prints booleans)?

### Code

```sql
SELECT 'abc' LIKE 'a%';
```

### Answer

`t` (accepted: `true`)

### Why

`%` matches any sequence of zero or more characters, so the pattern `'a%'` matches any string beginning with `a` — including `'abc'`. psql renders boolean true as `t`.

## postgres-L1-01-select-basics-q11

```yaml
id: postgres-L1-01-select-basics-q11
format: mcq
difficulty: 1
tags: [order-by, ordinal]
source: https://www.postgresql.org/docs/17/sql-select.html
last-verified: 2026-09-26
status: verified
```

### Stem

In `SELECT name, created_at FROM users ORDER BY 2 DESC`, what does the `2` refer to?

### Options

- A) The second output column of the SELECT list (`created_at`)
- B) The second column of the table's definition
- C) A literal constant, so all rows tie and order is arbitrary
- D) The second row of the result

### Answer

A

### Why

In `ORDER BY`, a bare integer is an ordinal referring to the left-to-right position in the output (SELECT) list, so `2` means `created_at`. The same ordinal shorthand works in `GROUP BY`.

### Why not

- B) The ordinal indexes the SELECT list, not the table definition — they differ whenever the query reorders or omits columns.
- C) A *constant expression* like `ORDER BY 1+1` would be a constant, but a bare integer is special-cased as an ordinal.
- D) `ORDER BY` names sort keys, never row positions.

## postgres-L1-01-select-basics-q12

```yaml
id: postgres-L1-01-select-basics-q12
format: what-breaks
difficulty: 2
tags: [pagination, limit, ordering]
source: https://www.postgresql.org/docs/17/sql-select.html
last-verified: 2026-09-26
status: verified
```

### Stem

A teammate removes a tie-breaking `id` column from the ORDER BY to "simplify" it. What breaks?

### Scenario

An API paginates with `ORDER BY created_at OFFSET n LIMIT 20`, and many rows share the same `created_at` value.

### Options

- A) Rows with equal created_at may swap positions between requests, so pages can repeat or skip items
- B) Pagination gets slower because ties force a full re-sort per page
- C) PostgreSQL rejects the query with a planner error, because `OFFSET` pagination requires a provably unique sort key
- D) Nothing — sorting by created_at alone still yields a stable, repeatable page sequence across requests

### Answer

A

### Why

The docs warn that `LIMIT`/`OFFSET` need an `ORDER BY` that constrains rows "into a unique order"; when the sort key is not unique, the order among tied rows is unspecified and can change between executions, so consecutive pages may show a row twice or drop it entirely.

### Why not

- B) Ties do not change the sorting work; the failure is correctness, not speed.
- C) PostgreSQL never validates sort-key uniqueness; the query runs and silently misbehaves.
- D) Equal-key rows have no guaranteed relative order; stability across executions is exactly what is lost.

