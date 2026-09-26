---
lesson: postgres-L2-02-subqueries-ctes
title: Subqueries & CTEs
skill: postgres
track: sql-queries
level: L2
status: verified
version-pin: "PostgreSQL 16/17"
question-count: 12
updated: 2026-09-26
---

## postgres-L2-02-subqueries-ctes-q01

```yaml
id: postgres-L2-02-subqueries-ctes-q01
format: mcq
difficulty: 3
tags: [cte, materialization, planner]
source: https://www.postgresql.org/docs/17/queries-with.html
last-verified: 2026-09-26
status: verified
```

### Stem

In PostgreSQL 16/17, when is a plain (non-recursive, side-effect-free) `WITH` query folded into the parent query instead of being evaluated separately?

### Options

- A) Always — CTEs are pure syntax and never materialized
- B) When the parent query references it exactly once
- C) Only when it contains no joins
- D) Never — CTEs are always optimization fences

### Answer

B

### Why

By default a non-recursive, side-effect-free CTE referenced just once is merged into the parent query (allowing predicate pushdown and index use); referenced more than once, it is materialized. `MATERIALIZED` / `NOT MATERIALIZED` override the default in either direction.

### Why not

- A) Multiple references (and volatile functions, and recursion) still force materialization.
- C) Join contents are irrelevant; reference count and side effects drive the decision.
- D) The always-a-fence rule is pre-PostgreSQL-12 folklore; it stopped being true in v12.

## postgres-L2-02-subqueries-ctes-q02

```yaml
id: postgres-L2-02-subqueries-ctes-q02
format: predict-output
difficulty: 2
tags: [recursive-cte, union-all]
source: https://www.postgresql.org/docs/17/queries-with.html
last-verified: 2026-09-26
status: verified
```

### Stem

What does this docs-example query return?

### Code

```sql
WITH RECURSIVE t(n) AS (
    VALUES (1)
  UNION ALL
    SELECT n + 1 FROM t WHERE n < 100
)
SELECT sum(n) FROM t;
```

### Options

- A) `4950`
- B) `5050`
- C) It loops forever
- D) `100`

### Answer

B

### Why

The non-recursive term seeds 1; the recursive term repeatedly adds n+1 while n < 100, producing 1..100; the recursion stops when the recursive term returns no rows, and sum(1..100) = 5050.

### Why not

- A) 4950 is sum(1..99) — an off-by-one on the `n < 100` guard, which still emits 100 (generated from n=99).
- C) The WHERE guard makes the recursive term eventually return zero rows, which terminates the iteration.
- D) 100 is the last generated value, not the sum.

## postgres-L2-02-subqueries-ctes-q03

```yaml
id: postgres-L2-02-subqueries-ctes-q03
format: fill-blank
difficulty: 2
tags: [recursive-cte, syntax]
source: https://www.postgresql.org/docs/17/queries-with.html
last-verified: 2026-09-26
status: verified
```

### Stem

Complete the query so the CTE may reference its own output (walking an org hierarchy).

### Code

```sql
WITH ____ subordinates AS (
    SELECT id, manager_id FROM employees WHERE id = 42
  UNION ALL
    SELECT e.id, e.manager_id
    FROM employees e
    JOIN subordinates s ON e.manager_id = s.id
)
SELECT * FROM subordinates;
```

### Answer

`RECURSIVE` (accepted: `recursive`)

### Why

Only a `WITH RECURSIVE` query may refer to its own output; the form is always a non-recursive term, then `UNION [ALL]`, then a recursive term containing the self-reference. Without the keyword, the self-reference is an undefined-table error.

## postgres-L2-02-subqueries-ctes-q04

```yaml
id: postgres-L2-02-subqueries-ctes-q04
format: predict-output
difficulty: 3
tags: [not-in, null-handling]
source: https://www.postgresql.org/docs/17/functions-subquery.html
last-verified: 2026-09-26
status: verified
```

### Stem

How many rows does this query return?

### Code

```sql
SELECT x
FROM (VALUES (1), (2)) AS a(x)
WHERE x NOT IN (SELECT y FROM (VALUES (2), (NULL)) AS b(y));
```

### Options

- A) 0 rows
- B) 2 rows: `1` and `2`
- C) An error: NULL in an IN list
- D) 1 row: `1`

### Answer

A

### Why

When there is no equal right-hand value and at least one right-hand row yields null, `NOT IN` evaluates to null, not true — so for x=1 the result is NULL (filtered out) and for x=2 it is false. A NULL anywhere in a NOT IN subquery can silently empty the result; `NOT EXISTS` is the null-safe alternative.

### Why not

- B) x=2 has an equal value on the right; NOT IN is plainly false there.
- C) NULLs are legal in the subquery; the trap is semantic, not syntactic.
- D) The intuitive answer — but 1 vs the NULL row is "unknown", and WHERE drops unknowns.

## postgres-L2-02-subqueries-ctes-q05

```yaml
id: postgres-L2-02-subqueries-ctes-q05
format: mcq
difficulty: 2
tags: [exists, subquery]
source: https://www.postgresql.org/docs/17/functions-subquery.html
last-verified: 2026-09-26
status: verified
```

### Stem

How does PostgreSQL evaluate `WHERE EXISTS (SELECT 1 FROM orders o WHERE o.user_id = u.id)`?

### Options

- A) It runs the subquery to completion and counts the rows
- B) It materializes the subquery once and hash-joins against it
- C) It compares the value 1 against the outer row's columns
- D) It runs the subquery only long enough to find one row; true if any row exists

### Answer

D

### Why

EXISTS is true if the subquery returns at least one row, and the docs note the subquery "will generally only be executed long enough to determine whether at least one row is returned" — which is why `SELECT 1` is the conventional body: the output list is irrelevant.

### Why not

- A) Counting all matches is wasted work EXISTS explicitly avoids.
- B) The planner may choose semi-join strategies, but the *semantics* are per-outer-row existence, and correlated evaluation with early termination is the documented model.
- C) The `1` is a dummy output; EXISTS checks row existence, never values.

## postgres-L2-02-subqueries-ctes-q06

```yaml
id: postgres-L2-02-subqueries-ctes-q06
format: debug-snippet
difficulty: 3
tags: [data-modifying-cte, returning]
source: https://www.postgresql.org/docs/17/queries-with.html
last-verified: 2026-09-26
status: verified
```

### Stem

This archive-and-delete statement fails with `WITH query "moved" does not have a RETURNING clause`. What is the fix?

### Code

```sql
WITH moved AS (
    DELETE FROM products
    WHERE "date" < '2026-01-01'
)
INSERT INTO products_log
SELECT * FROM moved;
```

### Options

- A) Change `DELETE` to `SELECT`, then delete in a second statement
- B) Add `MATERIALIZED` after `moved AS` so the rows are kept
- C) Add `RETURNING *` to the DELETE inside the CTE
- D) Move the DELETE after the INSERT in the same WITH clause

### Answer

C

### Why

A data-modifying statement in WITH only produces rows for the rest of the query if it has a `RETURNING` clause — that output, not the target table, forms the CTE's temporary table. `DELETE ... RETURNING *` makes the deleted rows available to the INSERT, giving an atomic move in one statement.

### Why not

- A) Two statements lose atomicity — rows could change between the SELECT and DELETE.
- B) MATERIALIZED controls planning of *SELECT* CTEs; it cannot conjure output from a DELETE without RETURNING.
- D) Order inside WITH is irrelevant; all parts run concurrently against the same snapshot.

## postgres-L2-02-subqueries-ctes-q07

```yaml
id: postgres-L2-02-subqueries-ctes-q07
format: mcq
difficulty: 3
tags: [data-modifying-cte, snapshot]
source: https://www.postgresql.org/docs/17/queries-with.html
last-verified: 2026-09-26
status: verified
```

### Stem

What prices does the outer SELECT show here?

```sql
WITH t AS (
    UPDATE products SET price = price * 1.05
    RETURNING *
)
SELECT * FROM products;
```

### Options

- A) The updated prices — the CTE runs first
- B) A mix, depending on which pages the UPDATE reached first
- C) It errors: a table modified in WITH cannot be read in the same query
- D) The original prices, before the 5% increase

### Answer

D

### Why

All statements in a WITH query execute with the *same snapshot*, so sub-statements cannot see one another's effects on target tables: the outer SELECT reads the pre-update data. To see the new prices you must select from `t` (the RETURNING output) instead.

### Why not

- A) "CTE runs first" is procedural intuition; snapshot semantics, not execution order, decide visibility.
- B) Snapshot isolation guarantees a consistent view — never a torn mix.
- C) Reading the modified table is legal; the docs only warn that updating the *same row* twice in one statement is unsupported (which modification wins is unpredictable).

## postgres-L2-02-subqueries-ctes-q08

```yaml
id: postgres-L2-02-subqueries-ctes-q08
format: what-breaks
difficulty: 3
tags: [materialized, planner, optimization]
source: https://www.postgresql.org/docs/17/queries-with.html
last-verified: 2026-09-26
status: verified
```

### Stem

A query `WITH w AS (SELECT * FROM big_table) SELECT * FROM w WHERE key = 123` runs fast using the index on `key`. A developer changes it to `WITH w AS MATERIALIZED (SELECT * FROM big_table) ...`. What breaks?

### Scenario

`MATERIALIZED` added to a single-reference CTE over an indexed table.

### Options

- A) Nothing — MATERIALIZED only documents the default behavior
- B) The index is still used, but the materialized result is cached across statements, so later runs risk returning stale rows
- C) The WHERE can no longer be pushed into the CTE, so big_table is scanned and materialized in full before filtering
- D) The query errors: MATERIALIZED requires the CTE be referenced twice

### Answer

C

### Why

`MATERIALIZED` forces separate calculation of the WITH query, acting as an optimization fence: the parent's `key = 123` restriction cannot be pushed down, so the whole table is read into a temporary result and filtered afterwards — the docs contrast exactly these two plans.

### Why not

- A) For a single-reference CTE the default is folding, so the keyword genuinely changes the plan.
- B) Materialization lives only for the one query; there is no cross-statement cache.
- D) MATERIALIZED is legal at any reference count.

## postgres-L2-02-subqueries-ctes-q09

```yaml
id: postgres-L2-02-subqueries-ctes-q09
format: fill-blank
difficulty: 3
tags: [not-materialized, planner]
source: https://www.postgresql.org/docs/17/queries-with.html
last-verified: 2026-09-26
status: verified
```

### Stem

The CTE is referenced twice, so PostgreSQL materializes it by default and ignores the index on `key`. Fill the blank to force it to be merged into the parent query anyway.

### Code

```sql
WITH w AS ____ MATERIALIZED (
    SELECT * FROM big_table
)
SELECT * FROM w AS w1
JOIN w AS w2 ON w1.key = w2.ref
WHERE w2.key = 123;
```

### Answer

`NOT` (i.e. `AS NOT MATERIALIZED`)

### Why

`NOT MATERIALIZED` overrides the multiple-reference default and folds the CTE into the parent, letting restrictions apply directly to the scans of `big_table` — at the price of computing the CTE body once per reference, which is why it is wrong for expensive or volatile CTE bodies.

## postgres-L2-02-subqueries-ctes-q10

```yaml
id: postgres-L2-02-subqueries-ctes-q10
format: mcq
difficulty: 3
tags: [data-modifying-cte, execution]
source: https://www.postgresql.org/docs/17/queries-with.html
last-verified: 2026-09-26
status: verified
```

### Stem

A data-modifying statement (e.g. an UPDATE with RETURNING) sits in a WITH clause, but the primary query reads none of its output rows. What happens to the UPDATE?

### Options

- A) It is skipped entirely — unreferenced CTEs are dead code
- B) It executes but rolls back at statement end since nothing consumed it
- C) It executes exactly once, to completion, regardless
- D) It executes only for the rows the parent query would have fetched

### Answer

C

### Why

Data-modifying statements in WITH are executed exactly once and always to completion, independently of whether the primary query reads any of their output — unlike SELECT CTEs, which are evaluated only as far as the parent demands rows.

### Why not

- A) Dead-code elimination applies to unreferenced *SELECT* CTEs' output, never to side effects.
- B) There is no implicit rollback; the changes commit with the transaction normally.
- D) Partial, demand-driven execution is precisely what the docs rule out for data-modifying WITH.

## postgres-L2-02-subqueries-ctes-q11

```yaml
id: postgres-L2-02-subqueries-ctes-q11
format: order-steps
difficulty: 3
tags: [recursive-cte, evaluation]
source: https://www.postgresql.org/docs/17/queries-with.html
last-verified: 2026-09-26
status: verified
```

### Stem

Order the steps of PostgreSQL's (iterative) evaluation of a `WITH RECURSIVE ... UNION ALL ...` query.

### Steps

- A) Evaluate the non-recursive term; its rows go to the result and to the working table
- B) Evaluate the recursive term, substituting the working table for the self-reference
- C) Append the recursive term's rows to the result and make them the new working table
- D) Repeat the recursive step until the working table is empty

### Answer

A, B, C, D

### Why

Recursive queries are evaluated iteratively: seed from the non-recursive term, then loop — each pass sees only the previous pass's rows via the self-reference — until an iteration produces no rows. A recursive term that never returns empty loops forever (only bounded in practice if the parent fetches a limited number of rows).

## postgres-L2-02-subqueries-ctes-q12

```yaml
id: postgres-L2-02-subqueries-ctes-q12
format: predict-output
difficulty: 2
tags: [scalar-subquery, cardinality]
source: https://www.postgresql.org/docs/17/sql-expressions.html
last-verified: 2026-09-26
status: verified
```

### Stem

What happens when this runs?

### Code

```sql
SELECT (SELECT x FROM (VALUES (1), (2)) AS t(x));
```

### Options

- A) Fails: `more than one row returned by a subquery used as an expression`
- B) Returns 1 — the first row wins
- C) Returns 2 rows: 1 and 2
- D) Returns NULL — ambiguity collapses to unknown

### Answer

A

### Why

A subquery used as a scalar expression must return at most one row (and one column); at two rows PostgreSQL raises the runtime error quoted above. Note it is a *runtime* check — the same query passes while the data happens to contain a single row, then breaks later.

### Why not

- B) First-row-wins is how some ORMs paper over this; the database itself errors.
- C) A scalar expression position cannot yield a row set; only FROM-clause subqueries can.
- D) NULL is the result of *zero* rows from a scalar subquery, not of many.

