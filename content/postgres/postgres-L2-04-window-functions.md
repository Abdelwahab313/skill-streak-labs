---
lesson: postgres-L2-04-window-functions
title: Window functions
skill: postgres
track: sql-queries
level: L2
status: verified
version-pin: "PostgreSQL 16/17"
question-count: 12
updated: 2026-09-26
---

## postgres-L2-04-window-functions-q01

```yaml
id: postgres-L2-04-window-functions-q01
format: mcq
difficulty: 2
tags: [window-functions, aggregates]
source: https://www.postgresql.org/docs/17/tutorial-window.html
last-verified: 2026-09-26
status: verified
```

### Stem

A query computes `avg(salary) OVER (PARTITION BY depname)`. How does its result shape differ from `avg(salary) ... GROUP BY depname`?

### Options

- A) Rows collapse to one per department, exactly like GROUP BY
- B) The window version returns only rows whose salary exceeds the average
- C) The window version returns one extra summary row per department
- D) Every input row remains its own output row, each annotated with its partition's average

### Answer

D

### Why

Unlike regular aggregates, a window function does not cause rows to be grouped into a single output row — the rows retain their separate identities, and the aggregate is computed across the window frame each row belongs to.

### Why not

- A) Collapsing rows is precisely what distinguishes GROUP BY from a window; carrying the GROUP BY mental model over is the classic confusion.
- B) Filtering against the average requires an explicit outer WHERE; the window itself filters nothing.
- C) No summary rows are added; the aggregate value is attached to existing rows.

## postgres-L2-04-window-functions-q02

```yaml
id: postgres-L2-04-window-functions-q02
format: predict-output
difficulty: 2
tags: [rank, ties]
source: https://www.postgresql.org/docs/17/functions-window.html
last-verified: 2026-09-26
status: verified
```

### Stem

What values does the `rank()` column contain, top to bottom?

### Code

```sql
SELECT v, rank() OVER (ORDER BY v)
FROM (VALUES (10), (10), (20)) t(v);
```

### Options

- A) 1, 1, 2
- B) 1, 1, 3
- C) 1, 3, 3
- D) 1, 2, 3

### Answer

B

### Why

`rank()` gives peer rows (equal in the ORDER BY) the same rank and then leaves a gap: after two rows ranked 1, the next distinct value ranks 3. `dense_rank()` is the gapless variant that would produce 1, 1, 2.

### Why not

- A) That is `dense_rank()` — no gaps after ties.
- C) Ranks start at the tied rows' position, not after it.
- D) That is `row_number()` — arbitrary tie-breaking, never equal values.

## postgres-L2-04-window-functions-q03

```yaml
id: postgres-L2-04-window-functions-q03
format: fill-blank
difficulty: 2
tags: [partition-by, over-clause]
source: https://www.postgresql.org/docs/17/tutorial-window.html
last-verified: 2026-09-26
status: verified
```

### Stem

Complete the query so each employee row shows the average salary of that employee's own department.

### Code

```sql
SELECT depname, empno, salary,
       avg(salary) OVER (____ depname)
FROM empsalary;
```

### Answer

`PARTITION BY` (accepted: `partition by`)

### Why

`PARTITION BY` inside OVER splits the rows into groups sharing the same value; the window function is computed over the rows of the current row's partition. Without it, the window is the whole result set.

## postgres-L2-04-window-functions-q04

```yaml
id: postgres-L2-04-window-functions-q04
format: mcq
difficulty: 3
tags: [window-functions, query-clauses]
source: https://www.postgresql.org/docs/17/tutorial-window.html
last-verified: 2026-09-26
status: verified
```

### Stem

In which parts of a query does PostgreSQL allow a window function call?

### Options

- A) The SELECT list and the ORDER BY clause only
- B) Only the SELECT list
- C) Anywhere an aggregate is allowed, including HAVING
- D) The SELECT list and WHERE clause

### Answer

A

### Why

Window functions are permitted only in the SELECT list and the ORDER BY clause of the query, because they logically execute after WHERE, GROUP BY, and HAVING have already determined the row set.

### Why not

- B) ORDER BY runs on the final rows, so a window expression is legal there too.
- C) Aggregates may appear in HAVING; window functions may not — they run after HAVING.
- D) WHERE is evaluated before windows exist; allowing them there would be circular.

## postgres-L2-04-window-functions-q05

```yaml
id: postgres-L2-04-window-functions-q05
format: debug-snippet
difficulty: 2
tags: [window-functions, subquery]
source: https://www.postgresql.org/docs/17/tutorial-window.html
last-verified: 2026-09-26
status: verified
```

### Stem

This query fails with "window functions are not allowed in WHERE". What is the correct fix?

### Code

```sql
SELECT depname, empno, salary
FROM empsalary
WHERE row_number() OVER (PARTITION BY depname ORDER BY salary DESC) = 1;
```

### Options

- A) Add `GROUP BY depname` so the window becomes an aggregate
- B) Compute the window function in a subquery (or CTE) and filter on its result in the outer query
- C) Move the window call into the HAVING clause, which is evaluated only after window functions have been computed
- D) Replace `WHERE` with `QUALIFY`

### Answer

B

### Why

Rows must be filtered *after* window results exist, so the documented pattern is wrapping the windowed SELECT in a subquery and applying the filter outside: `SELECT * FROM (SELECT ..., row_number() OVER (...) rn FROM empsalary) s WHERE rn = 1;`.

### Why not

- A) GROUP BY changes the row set entirely and does not make window calls legal in WHERE.
- C) HAVING also runs before window functions; the same restriction applies.
- D) `QUALIFY` is Snowflake/Teradata/BigQuery syntax; PostgreSQL has no such clause.

## postgres-L2-04-window-functions-q06

```yaml
id: postgres-L2-04-window-functions-q06
format: predict-output
difficulty: 3
tags: [default-frame, peers, running-total]
source: https://www.postgresql.org/docs/17/tutorial-window.html
last-verified: 2026-09-26
status: verified
```

### Stem

What values does the `sum` column contain, top to bottom? (Note the tie in `g`.)

### Code

```sql
SELECT v, sum(v) OVER (ORDER BY g)
FROM (VALUES (1, 1), (2, 1), (3, 2)) t(v, g);
```

### Options

- A) 1, 3, 6
- B) 6, 6, 6
- C) 1, 2, 3
- D) 3, 3, 6

### Answer

D

### Why

With ORDER BY and no explicit frame, the default frame is RANGE from the partition start through the current row's last *peer*. The two rows with `g = 1` are peers, so both see the frame {1, 2} and sum to 3; the `g = 2` row sums all three rows to 6.

### Why not

- A) A strict row-by-row running total requires `ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW`; the default RANGE frame includes all peers.
- B) 6 everywhere is the frame with no ORDER BY at all — the whole partition.
- C) That would be summing only the current row.

## postgres-L2-04-window-functions-q07

```yaml
id: postgres-L2-04-window-functions-q07
format: fill-blank
difficulty: 3
tags: [frame-clause, moving-average]
source: https://www.postgresql.org/docs/17/sql-expressions.html#SYNTAX-WINDOW-FUNCTIONS
last-verified: 2026-09-26
status: verified
```

### Stem

Complete the frame clause so the average covers exactly the current row and the two rows physically before it (a 3-row moving average), regardless of ties.

### Code

```sql
SELECT day, avg(sales) OVER (
  ORDER BY day
  ____ BETWEEN 2 PRECEDING AND CURRENT ROW
)
FROM daily_sales;
```

### Answer

`ROWS` (accepted: `rows`)

### Why

`ROWS` mode counts physical rows, so `2 PRECEDING` means exactly two rows back. `RANGE` mode works in ORDER BY *values* and groups peers together, which would break the fixed 3-row window when days tie or gap.

## postgres-L2-04-window-functions-q08

```yaml
id: postgres-L2-04-window-functions-q08
format: predict-output
difficulty: 2
tags: [lag, default-argument]
source: https://www.postgresql.org/docs/17/functions-window.html
last-verified: 2026-09-26
status: verified
```

### Stem

What values does the `lag` column contain, top to bottom?

### Code

```sql
SELECT v, lag(v, 1, 0) OVER (ORDER BY v)
FROM (VALUES (5), (7)) t(v);
```

### Answer

`0, 5`

### Why

`lag(value, offset, default)` returns the value `offset` rows before the current row within the partition; when no such row exists, it returns the third argument instead of NULL. The first row has no predecessor, so it gets the default `0`; the second row sees the first row's `5`.

## postgres-L2-04-window-functions-q09

```yaml
id: postgres-L2-04-window-functions-q09
format: fill-blank
difficulty: 3
tags: [window-clause, reuse]
source: https://www.postgresql.org/docs/17/tutorial-window.html
last-verified: 2026-09-26
status: verified
```

### Stem

Complete the query so both function calls share one named window definition instead of repeating it.

### Code

```sql
SELECT sum(salary) OVER w, avg(salary) OVER w
FROM empsalary
____ w AS (PARTITION BY depname ORDER BY salary DESC);
```

### Answer

`WINDOW` (accepted: `window`)

### Why

The `WINDOW` clause names a window specification once so multiple `OVER w` references reuse it — avoiding duplicated, drift-prone window definitions. It sits between FROM/WHERE and ORDER BY in the query.

## postgres-L2-04-window-functions-q10

```yaml
id: postgres-L2-04-window-functions-q10
format: what-breaks
difficulty: 3
tags: [order-by-in-over, running-aggregate]
source: https://www.postgresql.org/docs/17/tutorial-window.html
last-verified: 2026-09-26
status: verified
```

### Stem

A report shows each department's total next to every employee. A developer "tidies up" the window as below. What happens to the numbers?

### Scenario

`sum(salary) OVER (PARTITION BY depname)` is changed to `sum(salary) OVER (PARTITION BY depname ORDER BY salary)`.

### Options

- A) Rows are now returned sorted by salary but values are unchanged
- B) Nothing — ORDER BY inside OVER only affects display order
- C) Each row now shows a running total up to its salary peers instead of the department total
- D) The query fails: sum() does not accept ORDER BY in a window

### Answer

C

### Why

Adding ORDER BY to a window changes the default frame from the whole partition to RANGE UNBOUNDED PRECEDING through the current row's peers — turning a partition-wide total into a cumulative sum. Only the last row per department still shows the full total.

### Why not

- A) Output row order is governed by the query's outer ORDER BY, not the window's.
- B) ORDER BY in OVER defines processing order and the default frame; it is not cosmetic.
- D) Any aggregate can be used as a window function with an ordered frame.

## postgres-L2-04-window-functions-q11

```yaml
id: postgres-L2-04-window-functions-q11
format: mcq
difficulty: 2
tags: [row-number, dense-rank]
source: https://www.postgresql.org/docs/17/functions-window.html
last-verified: 2026-09-26
status: verified
```

### Stem

Two products tie for the highest price. A "top 3 distinct price points" report must rank both as 1 and the next price point as 2. Which function produces that numbering?

### Options

- A) `ntile(3)`
- B) `row_number()`
- C) `dense_rank()`
- D) `rank()`

### Answer

C

### Why

`dense_rank()` ranks peers equally *without gaps*: after two rows at rank 1 the next distinct value gets rank 2, which is what "distinct price points" numbering requires.

### Why not

- A) `ntile(3)` splits rows into three near-equal buckets; it does not rank values.
- B) `row_number()` breaks the tie arbitrarily, giving the equal-priced rows 1 and 2.
- D) `rank()` leaves a gap — the next price point would rank 3.

## postgres-L2-04-window-functions-q12

```yaml
id: postgres-L2-04-window-functions-q12
format: order-steps
difficulty: 3
tags: [query-evaluation, window-functions]
source: https://www.postgresql.org/docs/17/tutorial-window.html
last-verified: 2026-09-26
status: verified
```

### Stem

Put these stages of evaluating a single SELECT (containing a window function, grouping, and LIMIT) into the order PostgreSQL logically applies them.

### Steps

- A) Window functions are evaluated over the surviving rows
- B) FROM produces rows and WHERE filters them
- C) LIMIT cuts the result to the requested row count
- D) GROUP BY and HAVING group, aggregate, and filter groups
- E) ORDER BY sorts the final rows

### Answer

B, D, A, E, C

### Why

Window functions logically run *after* WHERE/GROUP BY/HAVING — which is why they may only appear in the SELECT list and ORDER BY — and the final sort and LIMIT apply last. This ordering explains why filtering on a window result needs a subquery.
