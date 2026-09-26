---
lesson: postgres-L1-02-joins
title: Joins
skill: postgres
track: sql-queries
level: L1
status: verified
version-pin: "PostgreSQL 16/17"
question-count: 12
updated: 2026-09-26
---

## postgres-L1-02-joins-q01

```yaml
id: postgres-L1-02-joins-q01
format: mcq
difficulty: 1
tags: [left-join, outer-join]
source: https://www.postgresql.org/docs/17/queries-table-expressions.html
last-verified: 2026-09-26
status: verified
```

### Stem

In `T1 LEFT OUTER JOIN T2 ON ...`, what happens to a T1 row that matches no T2 row?

### Options

- A) It raises an error unless the join column is nullable
- B) It is dropped from the result
- C) It appears once, with T2 columns set to their default values
- D) It appears once, with NULL in every T2 column

### Answer

D

### Why

A left outer join first performs the inner join, then adds one row for each unmatched T1 row with null values in T2's columns — the joined table always has at least one row per T1 row.

### Why not

- A) Join padding has nothing to do with column nullability constraints; no error is possible here.
- B) Dropping unmatched rows is INNER JOIN behavior; keeping them is the whole point of LEFT.
- C) Column defaults apply only on INSERT; joins pad with NULL, never defaults.

## postgres-L1-02-joins-q02

```yaml
id: postgres-L1-02-joins-q02
format: predict-output
difficulty: 2
tags: [left-join, duplicate-matches]
source: https://www.postgresql.org/docs/17/queries-table-expressions.html
last-verified: 2026-09-26
status: verified
```

### Stem

How many rows does this query return, and what are they?

### Code

```sql
SELECT t1.x, t2.y
FROM (VALUES (1), (2)) AS t1(x)
LEFT JOIN (VALUES (1, 'a'), (1, 'b')) AS t2(x, y) ON t1.x = t2.x
ORDER BY t1.x, t2.y;
```

### Options

- A) 3 rows: `(1, a)`, `(1, b)`, `(2, NULL)`
- B) 2 rows: `(1, a)`, `(2, NULL)`
- C) 4 rows: `(1, a)`, `(1, b)`, `(2, a)`, `(2, b)`
- D) 2 rows: `(1, a)`, `(1, b)`

### Answer

A

### Why

Joins are not one-to-one: x=1 matches two t2 rows, so it appears twice (row multiplication), and x=2 matches none, so LEFT JOIN keeps it with `y` NULL — three rows total.

### Why not

- B) Assumes a join picks one match per left row; every matching pair is emitted.
- C) That is the CROSS JOIN result; the ON condition restricts pairs to equal x.
- D) Drops the unmatched left row — INNER JOIN behavior, not LEFT.

## postgres-L1-02-joins-q03

```yaml
id: postgres-L1-02-joins-q03
format: mcq
difficulty: 2
tags: [using-clause, join-syntax]
source: https://www.postgresql.org/docs/17/queries-table-expressions.html
last-verified: 2026-09-26
status: verified
```

### Stem

How does `JOIN ... USING (id)` differ from `JOIN ... ON a.id = b.id` in the output of `SELECT *`?

### Options

- A) There is no difference; USING is pure shorthand with identical output
- B) USING allows NULL ids to match each other; ON does not
- C) USING emits the id column once; ON emits both tables' id columns
- D) USING performs a case-insensitive comparison; ON is case-sensitive

### Answer

C

### Why

`JOIN USING` suppresses redundant columns: it outputs one column per listed pair (the merged join column), then the remaining columns of each table, whereas `JOIN ON` outputs all columns of T1 followed by all columns of T2 — so `SELECT *` shows `id` once versus twice.

### Why not

- A) The join condition is equivalent, but the output column list is not — the merged column is the documented difference.
- B) Equality never matches NULLs in either form; that behavior belongs to `IS NOT DISTINCT FROM`.
- D) USING expands to plain equality (`ON t1.id = t2.id`); comparison semantics are unchanged.

## postgres-L1-02-joins-q04

```yaml
id: postgres-L1-02-joins-q04
format: what-breaks
difficulty: 2
tags: [natural-join, schema-change]
source: https://www.postgresql.org/docs/17/queries-table-expressions.html
last-verified: 2026-09-26
status: verified
```

### Stem

A report uses `orders NATURAL JOIN customers`, joining on their one common column `customer_id`. A migration later adds an `updated_at` column to *both* tables. What breaks?

### Scenario

`NATURAL JOIN` forms its USING list from all column names that appear in both input tables — the list is recomputed from the current schemas at query time.

### Options

- A) The join silently also requires `orders.updated_at = customers.updated_at`, so most rows disappear
- B) Nothing — NATURAL JOIN remembers the columns it originally joined on
- C) The join degenerates to a CROSS JOIN
- D) The query errors: ambiguous column "updated_at"

### Answer

A

### Why

NATURAL is shorthand for USING over *all* shared column names, evaluated against the current schemas — after the migration the join condition becomes `customer_id` AND `updated_at` equality, silently filtering out nearly every row. This fragility is why NATURAL JOIN is avoided in production SQL.

### Why not

- B) Nothing is remembered; the shared-column list is derived fresh each time the query is planned.
- C) CROSS JOIN behavior occurs only when there are *no* common columns; here there are now two.
- D) There is no ambiguity error — NATURAL's job is precisely to merge same-named columns.

## postgres-L1-02-joins-q05

```yaml
id: postgres-L1-02-joins-q05
format: debug-snippet
difficulty: 2
tags: [left-join, on-vs-where]
source: https://www.postgresql.org/docs/17/queries-table-expressions.html
last-verified: 2026-09-26
status: verified
```

### Stem

This query is meant to list *all* users, with their 2025 orders where present — but users without 2025 orders vanish from the result. What is the correct fix?

### Code

```sql
SELECT u.name, o.total
FROM users u
LEFT JOIN orders o ON o.user_id = u.id
WHERE o.year = 2025;
```

### Options

- A) Change LEFT JOIN to FULL JOIN
- B) Change the filter to `WHERE o.year >= 2025`
- C) Add `ORDER BY u.name` so unmatched users sort back in
- D) Move the filter into the join: `ON o.user_id = u.id AND o.year = 2025`

### Answer

D

### Why

An ON restriction is applied *before* the join (deciding what counts as a match), while WHERE is applied *after* — so `WHERE o.year = 2025` discards the NULL-padded rows of unmatched users (NULL = 2025 is not true). Filtering the right table inside ON keeps every left row.

### Why not

- A) FULL JOIN adds unmatched *orders* rows; the WHERE clause still strips the NULL-padded user rows afterwards.
- B) Any comparison with NULL yields NULL, which WHERE treats as false — the operator does not matter.
- C) Sorting cannot resurrect rows that WHERE already removed.

## postgres-L1-02-joins-q06

```yaml
id: postgres-L1-02-joins-q06
format: predict-output
difficulty: 1
tags: [cross-join, cardinality]
source: https://www.postgresql.org/docs/17/queries-table-expressions.html
last-verified: 2026-09-26
status: verified
```

### Stem

How many rows does this query return?

### Code

```sql
SELECT *
FROM (VALUES (1), (2), (3)) AS a(x)
CROSS JOIN (VALUES ('p'), ('q')) AS b(y);
```

### Answer

`6` (3 × 2 rows — every combination of a row from each side)

### Why

CROSS JOIN produces the Cartesian product: one output row for every possible pair of input rows, so 3 × 2 = 6. It is equivalent to `FROM a, b` with no join condition.

## postgres-L1-02-joins-q07

```yaml
id: postgres-L1-02-joins-q07
format: fill-blank
difficulty: 2
tags: [lateral, subquery]
source: https://www.postgresql.org/docs/17/queries-table-expressions.html
last-verified: 2026-09-26
status: verified
```

### Stem

Complete the query so the subquery may reference `u.id` from the preceding FROM item (top 3 orders per user). One keyword fills the blank.

### Code

```sql
SELECT u.id, o.total
FROM users u
CROSS JOIN ____ (
  SELECT total FROM orders
  WHERE orders.user_id = u.id
  ORDER BY total DESC LIMIT 3
) AS o;
```

### Answer

`LATERAL` (accepted: `lateral`)

### Why

Subqueries in FROM normally cannot reference columns of preceding FROM items; the `LATERAL` keyword allows exactly that, re-evaluating the subquery for each row of the preceding item — the standard "top-N per group" join pattern.

## postgres-L1-02-joins-q08

```yaml
id: postgres-L1-02-joins-q08
format: mcq
difficulty: 1
tags: [full-join, outer-join]
source: https://www.postgresql.org/docs/17/queries-table-expressions.html
last-verified: 2026-09-26
status: verified
```

### Stem

Which join type keeps unmatched rows from *both* input tables, NULL-padding the other side?

### Options

- A) `LEFT OUTER JOIN`
- B) `CROSS JOIN`
- C) `FULL OUTER JOIN`
- D) `INNER JOIN`

### Answer

C

### Why

FULL OUTER JOIN performs the inner join, then adds unmatched T1 rows padded with NULLs in T2's columns *and* unmatched T2 rows padded with NULLs in T1's columns.

### Why not

- A) LEFT keeps only unmatched rows of the left table; unmatched right rows are dropped.
- B) CROSS JOIN has no match concept at all — it pairs everything with everything.
- D) INNER keeps only matched pairs; all unmatched rows are dropped.

## postgres-L1-02-joins-q09

```yaml
id: postgres-L1-02-joins-q09
format: predict-output
difficulty: 2
tags: [using-clause, select-star]
source: https://www.postgresql.org/docs/17/queries-table-expressions.html
last-verified: 2026-09-26
status: verified
```

### Stem

What does `SELECT *` output here — how many columns and which values?

### Code

```sql
SELECT *
FROM (VALUES (1, 'x')) AS a(id, av)
JOIN (VALUES (1, 'y')) AS b(id, bv) USING (id);
```

### Options

- A) 4 columns: `id=1, av=x, id=1, bv=y`
- B) 3 columns: `id=1, av=x, bv=y`
- C) An error: column "id" specified more than once
- D) 2 columns: `av=x, bv=y`

### Answer

B

### Why

JOIN USING outputs the merged join column once (first), followed by the remaining columns of the left table, then of the right table — so the row is `(1, 'x', 'y')` in columns `id, av, bv`.

### Why not

- A) Four columns is what `JOIN ... ON a.id = b.id` would produce; USING suppresses the redundant copy.
- C) Same-named columns across joined tables are legal; only referencing one *ambiguously* errors, and USING removes even that ambiguity.
- D) The merged column is kept, not removed — it leads the output.

## postgres-L1-02-joins-q10

```yaml
id: postgres-L1-02-joins-q10
format: mcq
difficulty: 1
tags: [inner-join, join-syntax]
source: https://www.postgresql.org/docs/17/queries-table-expressions.html
last-verified: 2026-09-26
status: verified
```

### Stem

When you write `A JOIN B ON ...` with no qualifier before `JOIN`, which join type does PostgreSQL perform?

### Options

- A) `NATURAL JOIN`
- B) `INNER JOIN`
- C) `CROSS JOIN`
- D) `LEFT OUTER JOIN`

### Answer

B

### Why

`INNER` is the default: the words `INNER` and `OUTER` are optional noise words, and a bare `JOIN` means `INNER JOIN` — only matching pairs are returned.

### Why not

- A) NATURAL is a distinct keyword that *replaces* the ON/USING condition, not a default.
- C) CROSS JOIN takes no ON condition at all; a conditioned join is never cross.
- D) Outer behavior must be requested explicitly with `LEFT`/`RIGHT`/`FULL`.

## postgres-L1-02-joins-q11

```yaml
id: postgres-L1-02-joins-q11
format: order-steps
difficulty: 2
tags: [left-join, join-semantics]
source: https://www.postgresql.org/docs/17/queries-table-expressions.html
last-verified: 2026-09-26
status: verified
```

### Stem

Order the conceptual steps PostgreSQL's documentation uses to define `T1 LEFT OUTER JOIN T2 ON cond`.

### Steps

- A) Evaluate the ON condition for pairs of T1 and T2 rows
- B) Emit each pair that satisfies the condition (the inner-join result)
- C) Identify T1 rows that satisfy the join condition with no T2 row
- D) Emit those T1 rows extended with NULLs in T2's columns

### Answer

A, B, C, D

### Why

The docs define LEFT JOIN as: first an inner join is performed (pairs are matched via ON and emitted), then for each T1 row without any match a joined row is added with null values in T2's columns — guaranteeing at least one output row per T1 row.

## postgres-L1-02-joins-q12

```yaml
id: postgres-L1-02-joins-q12
format: predict-output
difficulty: 2
tags: [full-join, cardinality]
source: https://www.postgresql.org/docs/17/queries-table-expressions.html
last-verified: 2026-09-26
status: verified
```

### Stem

How many rows does this query return?

### Code

```sql
SELECT a.x, b.x
FROM (VALUES (1), (2)) AS a(x)
FULL JOIN (VALUES (2), (3)) AS b(x) ON a.x = b.x;
```

### Options

- A) 4
- B) 1
- C) 2
- D) 3

### Answer

D

### Why

The inner join matches only x=2 (one row); FULL JOIN then adds the unmatched left row `(1, NULL)` and the unmatched right row `(NULL, 3)` — three rows total.

### Why not

- A) Four is the Cartesian product size; FULL JOIN still matches on the ON condition.
- B) One row is the INNER JOIN result; FULL keeps both unmatched sides too.
- C) Two rows would mean only one side's unmatched row was kept (LEFT or RIGHT behavior).

