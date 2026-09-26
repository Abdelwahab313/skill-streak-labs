---
lesson: postgres-L2-01-aggregates-grouping
title: Aggregates & grouping
skill: postgres
track: sql-queries
level: L2
status: verified
version-pin: "PostgreSQL 16/17"
question-count: 12
updated: 2026-09-26
---

## postgres-L2-01-aggregates-grouping-q01

```yaml
id: postgres-L2-01-aggregates-grouping-q01
format: predict-output
difficulty: 2
tags: [count, null-handling]
source: https://www.postgresql.org/docs/17/functions-aggregate.html
last-verified: 2026-09-26
status: verified
```

### Stem

What does this query return?

### Code

```sql
SELECT count(*), count(x)
FROM (VALUES (1), (NULL), (3)) AS t(x);
```

### Options

- A) `3, 2`
- B) `3, 3`
- C) `2, 2`
- D) `3, NULL`

### Answer

A

### Why

`count(*)` computes the number of input rows (3), while `count(expression)` counts only rows where the expression is not null (2) — the NULL row is excluded from the second count.

### Why not

- B) Treats `count(x)` like `count(*)`; the null-skipping difference is the whole point.
- C) `count(*)` never skips rows — NULLs are still rows.
- D) `count` never returns NULL; even over zero rows it returns 0.

## postgres-L2-01-aggregates-grouping-q02

```yaml
id: postgres-L2-01-aggregates-grouping-q02
format: mcq
difficulty: 3
tags: [sum, null-handling]
source: https://www.postgresql.org/docs/17/functions-aggregate.html
last-verified: 2026-09-26
status: verified
```

### Stem

`SELECT sum(amount) FROM orders WHERE created_at >= '2026-09-01'` matches zero rows. What does it return?

### Options

- A) `NULL`
- B) No row at all
- C) An error: aggregate over empty input
- D) `0`

### Answer

A

### Why

The docs call this out explicitly: except for `count`, aggregate functions return null when no rows are selected — "sum of no rows returns null, not zero as one might expect". `coalesce(sum(amount), 0)` is the documented substitution.

### Why not

- B) An aggregate query with no GROUP BY always returns exactly one row.
- C) Aggregating empty input is well-defined, never an error.
- D) Zero is the intuitive-but-wrong answer the docs warn about; only `count` returns 0.

## postgres-L2-01-aggregates-grouping-q03

```yaml
id: postgres-L2-01-aggregates-grouping-q03
format: mcq
difficulty: 2
tags: [where-vs-having, grouping]
source: https://www.postgresql.org/docs/17/tutorial-agg.html
last-verified: 2026-09-26
status: verified
```

### Stem

What is the fundamental difference between `WHERE` and `HAVING` in an aggregate query?

### Options

- A) HAVING filters input rows before grouping so aggregates see less data; WHERE then filters the grouped result
- B) WHERE is faster but HAVING is more standard SQL
- C) WHERE filters input rows before grouping; HAVING filters group rows after aggregates are computed
- D) They are interchangeable when the query has a GROUP BY

### Answer

C

### Why

WHERE selects input rows before groups and aggregates are computed — controlling what feeds the aggregates — whereas HAVING selects group rows afterwards; consequently WHERE must not contain aggregate functions, while HAVING typically does.

### Why not

- A) Exactly reversed — pre-grouping filtering is WHERE's job.
- B) Both are standard; the difference is semantic (evaluation stage), not stylistic.
- D) A condition on an aggregate can only go in HAVING; a row-level condition in HAVING wastes work and can change semantics.

## postgres-L2-01-aggregates-grouping-q04

```yaml
id: postgres-L2-01-aggregates-grouping-q04
format: debug-snippet
difficulty: 2
tags: [aggregates, where-clause, subquery]
source: https://www.postgresql.org/docs/17/tutorial-agg.html
last-verified: 2026-09-26
status: verified
```

### Stem

This query fails with `aggregate functions are not allowed in WHERE`. How do you correctly get the city with the highest low temperature?

### Code

```sql
SELECT city FROM weather WHERE temp_lo = max(temp_lo);
```

### Options

- A) `SELECT city FROM weather WHERE temp_lo = (SELECT max(temp_lo) FROM weather);`
- B) `SELECT city FROM weather HAVING temp_lo = max(temp_lo);`
- C) `SELECT max(city) FROM weather WHERE temp_lo = temp_lo;`
- D) `SELECT city FROM weather GROUP BY city WHERE temp_lo = max(temp_lo) ORDER BY city;`

### Answer

A

### Why

WHERE decides which rows feed the aggregates, so it cannot itself use an aggregate; the docs' workaround is a scalar subquery, which computes its own aggregate independently and hands WHERE a plain value to compare against.

### Why not

- B) HAVING without GROUP BY treats the whole table as one group; `city` is then neither grouped nor aggregated — a different error (`column "weather.city" must appear in the GROUP BY clause`).
- C) `max(city)` answers a different question (alphabetically last city) and the WHERE clause is a tautology.
- D) WHERE cannot follow GROUP BY syntactically, and the aggregate-in-WHERE problem remains.

## postgres-L2-01-aggregates-grouping-q05

```yaml
id: postgres-L2-01-aggregates-grouping-q05
format: fill-blank
difficulty: 2
tags: [filter-clause, conditional-aggregation]
source: https://www.postgresql.org/docs/17/sql-expressions.html
last-verified: 2026-09-26
status: verified
```

### Stem

Complete the query so the second count only counts failed jobs, using the SQL-standard aggregate clause.

### Code

```sql
SELECT count(*) AS total,
       count(*) ____ (WHERE status = 'failed') AS failed
FROM jobs;
```

### Answer

`FILTER` (accepted: `filter`)

### Why

With `FILTER (WHERE ...)`, only input rows for which the filter clause evaluates to true are fed to that aggregate; other rows are discarded — per-aggregate conditional counting without CASE expressions.

## postgres-L2-01-aggregates-grouping-q06

```yaml
id: postgres-L2-01-aggregates-grouping-q06
format: predict-output
difficulty: 2
tags: [filter-clause, count]
source: https://www.postgresql.org/docs/17/sql-expressions.html
last-verified: 2026-09-26
status: verified
```

### Stem

What does this query (from the PostgreSQL docs) return?

### Code

```sql
SELECT count(*) AS unfiltered,
       count(*) FILTER (WHERE i < 5) AS filtered
FROM generate_series(1, 10) AS s(i);
```

### Options

- A) `10, 10`
- B) `10, 5`
- C) `10, 4`
- D) `4, 4`

### Answer

C

### Why

The unfiltered count sees all 10 rows; the FILTER clause feeds only rows with i < 5 — that is i ∈ {1,2,3,4}, four rows — to the second aggregate.

### Why not

- A) FILTER is not a no-op; it discards non-matching rows for its aggregate.
- B) Off-by-one: `i < 5` excludes 5 itself; `i <= 5` would give 5.
- D) FILTER applies per aggregate, not to the whole query; the first count is unaffected.

## postgres-L2-01-aggregates-grouping-q07

```yaml
id: postgres-L2-01-aggregates-grouping-q07
format: debug-snippet
difficulty: 2
tags: [group-by, grouping-rules]
source: https://www.postgresql.org/docs/17/tutorial-agg.html
last-verified: 2026-09-26
status: verified
```

### Stem

This query fails. What is the correct diagnosis?

### Code

```sql
SELECT dept, name, count(*)
FROM employees
GROUP BY dept;
```

### Options

- A) `count(*)` cannot be combined with non-aggregated columns at all
- B) GROUP BY requires every SELECT column to be aggregated, including `dept`
- C) The query needs a HAVING clause to be valid
- D) `name` must appear in the GROUP BY clause or be used in an aggregate function

### Answer

D

### Why

Each output column must be either a grouping column or wrapped in an aggregate — otherwise there would be multiple possible `name` values to return for a single `dept` group. The error message names the offending column verbatim.

### Why not

- A) Non-aggregated columns are fine when they are grouping columns — `dept` here is legal.
- B) Grouping columns are exempt; only non-grouped columns need aggregation.
- C) HAVING filters groups; it cannot legalize an ambiguous SELECT list.

## postgres-L2-01-aggregates-grouping-q08

```yaml
id: postgres-L2-01-aggregates-grouping-q08
format: predict-output
difficulty: 3
tags: [avg, null-handling]
source: https://www.postgresql.org/docs/17/functions-aggregate.html
last-verified: 2026-09-26
status: verified
```

### Stem

What is the conceptual result of this query?

### Code

```sql
SELECT avg(x)
FROM (VALUES (1), (NULL), (2)) AS t(x);
```

### Options

- A) 1.0 — NULL is treated as 0, so (1+0+2)/3
- B) 1.5 — the NULL row is ignored, so the mean of 1 and 2
- C) NULL — one NULL input propagates, so the whole average collapses to NULL
- D) An error: cannot average a NULL

### Answer

B

### Why

`avg` computes the arithmetic mean of the non-null input values: (1+2)/2 = 1.5. Ignoring nulls (rather than propagating or zeroing them) is the documented default for built-in aggregates unless their entry says otherwise — `count(*)` and `array_agg` are the notable exceptions.

### Why not

- A) Null-as-zero silently deflates averages — the misconception that causes real reporting bugs when it is *assumed* instead of implemented with coalesce.
- C) NULL-propagation is how row-level *operators* behave (1 + NULL = NULL); aggregates skip nulls instead.
- D) NULL inputs are expected and handled; no error occurs.

## postgres-L2-01-aggregates-grouping-q09

```yaml
id: postgres-L2-01-aggregates-grouping-q09
format: mcq
difficulty: 2
tags: [string-agg, aggregates]
source: https://www.postgresql.org/docs/17/functions-aggregate.html
last-verified: 2026-09-26
status: verified
```

### Stem

Which aggregate turns the values `a`, `b`, `c` of a group into the single string `a,b,c`?

### Options

- A) `concat_ws(',', col)`
- B) `string_agg(col, ',')`
- C) `array_agg(col, ',')`
- D) `group_concat(col)`

### Answer

B

### Why

`string_agg(value, delimiter)` concatenates the non-null input values into one string, placing the delimiter before each value after the first.

### Why not

- A) `concat_ws` is a scalar function combining columns *within* one row, not an aggregate across rows.
- C) `array_agg` builds an array and takes no delimiter argument; you would need `array_to_string` on top.
- D) `group_concat` is MySQL; it does not exist in PostgreSQL.

## postgres-L2-01-aggregates-grouping-q10

```yaml
id: postgres-L2-01-aggregates-grouping-q10
format: fill-blank
difficulty: 2
tags: [count-distinct, aggregates]
source: https://www.postgresql.org/docs/17/sql-expressions.html
last-verified: 2026-09-26
status: verified
```

### Stem

Complete the query so it counts each user only once, however many events they generated.

### Code

```sql
SELECT count(____ user_id) FROM events;
```

### Answer

`DISTINCT` (accepted: `distinct`)

### Why

`count(DISTINCT expression)` invokes the aggregate once per distinct non-null value of the expression, yielding the number of unique users rather than the number of event rows.

## postgres-L2-01-aggregates-grouping-q11

```yaml
id: postgres-L2-01-aggregates-grouping-q11
format: what-breaks
difficulty: 3
tags: [sum, null-handling, not-null]
source: https://www.postgresql.org/docs/17/functions-aggregate.html
last-verified: 2026-09-26
status: verified
```

### Stem

A monthly job runs `INSERT INTO revenue_reports (month, total) SELECT '2026-09', sum(amount) FROM orders WHERE month = '2026-09';` where `total` is declared `NOT NULL`. September has zero orders. What happens?

### Scenario

`sum()` over an empty input, inserted into a NOT NULL column.

### Options

- A) The insert succeeds with total = 0 because NOT NULL coerces NULL to the default
- B) No row is inserted because the SELECT returns no rows
- C) A row with total = 0 is inserted
- D) The insert fails: sum over no rows is NULL, violating the NOT NULL constraint

### Answer

D

### Why

`sum` of no rows returns null, not zero — and the aggregate query still produces exactly one row, so the INSERT attempts to store NULL into a NOT NULL column and fails. Wrapping it as `coalesce(sum(amount), 0)` is the documented fix.

### Why not

- A) NOT NULL never coerces; it only rejects.
- B) An ungrouped aggregate always returns one row, even over empty input — that is why the bad value reaches the constraint.
- C) Zero would require the explicit coalesce; sum does not provide it.

## postgres-L2-01-aggregates-grouping-q12

```yaml
id: postgres-L2-01-aggregates-grouping-q12
format: order-steps
difficulty: 2
tags: [grouping, evaluation-order]
source: https://www.postgresql.org/docs/17/tutorial-agg.html
last-verified: 2026-09-26
status: verified
```

### Stem

Order the stages of evaluating `SELECT dept, avg(salary) FROM emp WHERE active GROUP BY dept HAVING avg(salary) > 50000 ORDER BY 2`.

### Steps

- A) `WHERE active` filters the input rows
- B) Remaining rows are partitioned into groups by `dept`
- C) `avg(salary)` is computed for each group
- D) `HAVING` discards groups with average ≤ 50000
- E) Surviving group rows are sorted by the average

### Answer

A, B, C, D, E

### Why

WHERE filters rows before grouping (controlling what feeds the aggregates), groups are then formed and aggregates computed per group, HAVING filters the finished groups, and ORDER BY sorts the final group rows — which is why WHERE may not contain aggregates but HAVING may.
