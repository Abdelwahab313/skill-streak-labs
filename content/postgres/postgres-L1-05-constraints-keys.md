---
lesson: postgres-L1-05-constraints-keys
title: Constraints & keys
skill: postgres
track: sql-queries
level: L1
status: verified
version-pin: "PostgreSQL 16/17"
question-count: 12
updated: 2026-09-26
---

## postgres-L1-05-constraints-keys-q01

```yaml
id: postgres-L1-05-constraints-keys-q01
format: mcq
difficulty: 2
tags: [foreign-keys, referential-actions]
source: https://www.postgresql.org/docs/17/ddl-constraints.html
last-verified: 2026-09-26
status: verified
```

### Stem

A foreign key is declared with no `ON DELETE` clause. What happens when you delete a referenced parent row that still has children?

### Options

- A) The delete succeeds and children keep a dangling reference
- B) The delete fails with an error (`NO ACTION` is the default)
- C) The child rows are deleted too
- D) The child foreign-key columns are set to NULL

### Answer

B

### Why

The default referential action is `NO ACTION`: if any referencing rows still exist when the constraint is checked, an error is raised. Cascading or nulling behavior must be requested explicitly.

### Why not

- A) Dangling references are exactly what foreign keys exist to prevent; they can never persist past constraint checking.
- C) That is `ON DELETE CASCADE` — opt-in, never the default.
- D) That is `ON DELETE SET NULL` — also opt-in.

## postgres-L1-05-constraints-keys-q02

```yaml
id: postgres-L1-05-constraints-keys-q02
format: predict-output
difficulty: 2
tags: [unique, null-handling]
source: https://www.postgresql.org/docs/17/ddl-constraints.html
last-verified: 2026-09-26
status: verified
```

### Stem

What is the outcome of the second INSERT?

### Code

```sql
CREATE TABLE t (email text UNIQUE);
INSERT INTO t VALUES (NULL);
INSERT INTO t VALUES (NULL);
```

### Options

- A) It fails: duplicate key value violates unique constraint
- B) It succeeds — the table now holds two NULL emails
- C) It fails: UNIQUE columns cannot store NULL at all
- D) It succeeds but overwrites the first NULL row

### Answer

B

### Why

By default two null values are not considered equal, so a unique constraint permits any number of NULLs in the column (default `NULLS DISTINCT` behavior). Only `UNIQUE NULLS NOT DISTINCT` treats NULLs as conflicting.

### Why not

- A) NULL never equals NULL under default semantics, so no duplicate is detected — assuming otherwise is the classic unique-vs-null misconception.
- C) UNIQUE does not imply NOT NULL; those are independent constraints.
- D) INSERT never overwrites; upsert requires `ON CONFLICT` explicitly.

## postgres-L1-05-constraints-keys-q03

```yaml
id: postgres-L1-05-constraints-keys-q03
format: fill-blank
difficulty: 2
tags: [unique, nulls-not-distinct]
source: https://www.postgresql.org/docs/17/ddl-constraints.html
last-verified: 2026-09-26
status: verified
```

### Stem

Complete the constraint so that at most one NULL is allowed in `product_no` (NULLs treated as equal to each other).

### Code

```sql
CREATE TABLE products (
  product_no integer UNIQUE ____ NOT DISTINCT,
  name text
);
```

### Answer

`NULLS` (i.e. `UNIQUE NULLS NOT DISTINCT`)

### Why

`UNIQUE NULLS NOT DISTINCT` changes the default so null values are treated as equal, making a second NULL a uniqueness violation; the default behavior can be spelled explicitly as `NULLS DISTINCT`. (Available since PostgreSQL 15, so present in both 16 and 17.)

## postgres-L1-05-constraints-keys-q04

```yaml
id: postgres-L1-05-constraints-keys-q04
format: mcq
difficulty: 2
tags: [foreign-keys, restrict, no-action]
source: https://www.postgresql.org/docs/17/ddl-constraints.html
last-verified: 2026-09-26
status: verified
```

### Stem

Both `ON DELETE RESTRICT` and `ON DELETE NO ACTION` block deleting a referenced row. What is the essential difference between them?

### Options

- A) `RESTRICT` also blocks updates; `NO ACTION` only blocks deletes
- B) They are identical; `RESTRICT` is a deprecated alias
- C) `NO ACTION` allows the check to be deferred until later in the transaction; `RESTRICT` does not
- D) `RESTRICT` raises an error at once; `NO ACTION` silently skips the delete, leaving parent and children unchanged

### Answer

C

### Why

Both raise an error if referencing rows exist, but a `NO ACTION` check can be deferred (with a deferrable constraint) to the end of the transaction, letting you, for example, delete parent and children in the same transaction; `RESTRICT` checks immediately and cannot be deferred.

### Why not

- A) Both actions exist for `ON UPDATE` as well; scope is the same.
- B) Both are current, standard SQL actions with a real semantic difference.
- D) `NO ACTION` also raises an error — nothing is ever silently skipped.

## postgres-L1-05-constraints-keys-q05

```yaml
id: postgres-L1-05-constraints-keys-q05
format: debug-snippet
difficulty: 2
tags: [foreign-keys, cascade]
source: https://www.postgresql.org/docs/17/ddl-constraints.html
last-verified: 2026-09-26
status: verified
```

### Stem

Deleting an order should automatically remove its line items, but this schema makes `DELETE FROM orders ...` fail with a foreign-key violation. What is the correct change?

### Code

```sql
CREATE TABLE order_items (
  order_id integer REFERENCES orders,
  product_no integer,
  quantity integer
);
```

### Options

- A) Drop the foreign key; the application will manage consistency
- B) Declare the FK as `REFERENCES orders ON DELETE CASCADE`
- C) Declare the FK as `DEFERRABLE INITIALLY DEFERRED`
- D) Declare the FK as `REFERENCES orders ON DELETE SET NULL`

### Answer

B

### Why

`ON DELETE CASCADE` makes deletion of a referenced row automatically delete the rows referencing it — exactly the "order owns its items" semantics wanted here.

### Why not

- A) Removing the constraint trades an error for silent orphans; it does not implement the requirement.
- C) Deferring only postpones the same NO ACTION error to commit time; the delete still fails while items exist.
- D) SET NULL would orphan line items with a NULL order_id instead of removing them.

## postgres-L1-05-constraints-keys-q06

```yaml
id: postgres-L1-05-constraints-keys-q06
format: mcq
difficulty: 1
tags: [primary-key, unique, not-null]
source: https://www.postgresql.org/docs/17/ddl-constraints.html
last-verified: 2026-09-26
status: verified
```

### Stem

Which combination of column constraints is functionally what `PRIMARY KEY` declares?

### Options

- A) `UNIQUE` only
- B) `UNIQUE NOT NULL DEFAULT nextval(...)`
- C) `NOT NULL` plus an ordinary (non-unique) index
- D) `UNIQUE NOT NULL`

### Answer

D

### Why

A primary key is a unique, non-null identifier: declaring `PRIMARY KEY` is equivalent to `UNIQUE NOT NULL` (backed by a unique index), with the additional role of being the table's designated key — of which a table can have at most one.

### Why not

- A) UNIQUE alone still admits NULLs; a key column may not be null.
- B) Value generation is a separate concern (identity/serial); PRIMARY KEY implies no default.
- C) A PK's index is necessarily unique; an ordinary index enforces nothing.

## postgres-L1-05-constraints-keys-q07

```yaml
id: postgres-L1-05-constraints-keys-q07
format: what-breaks
difficulty: 2
tags: [check-constraints, null-handling]
source: https://www.postgresql.org/docs/17/ddl-constraints.html
last-verified: 2026-09-26
status: verified
```

### Stem

A table declares `price numeric CHECK (price > 0)` and the team assumes every row now has a positive price. An insert arrives with no price at all. What happens?

### Scenario

`INSERT INTO products (name) VALUES ('widget');` — `price` is omitted and defaults to NULL.

### Options

- A) The insert succeeds: `NULL > 0` is null, and a CHECK is satisfied by null results
- B) The insert succeeds because CHECK constraints only run on UPDATE
- C) The insert is rejected by the CHECK constraint, since a missing price cannot satisfy `price > 0`
- D) The insert succeeds but price is coerced to 0

### Answer

A

### Why

A check constraint is satisfied if its expression evaluates to true *or null*; since most expressions with a NULL operand yield NULL, check constraints do not prevent NULLs. Requiring a value takes a separate `NOT NULL` constraint.

### Why not

- B) CHECKs run on both INSERT and UPDATE; timing is not the issue.
- C) The three-valued-logic loophole is exactly the trap: null is not false, so nothing is rejected.
- D) PostgreSQL never coerces missing values; the column default (NULL here) is used as-is.

## postgres-L1-05-constraints-keys-q08

```yaml
id: postgres-L1-05-constraints-keys-q08
format: mcq
difficulty: 2
tags: [unique, indexes]
source: https://www.postgresql.org/docs/17/ddl-constraints.html
last-verified: 2026-09-26
status: verified
```

### Stem

What does PostgreSQL create automatically when you add a UNIQUE constraint to a column?

### Options

- A) Nothing — you must create a supporting index yourself
- B) A hash index, since uniqueness only needs equality checks
- C) A unique B-tree index on the constrained column(s)
- D) A trigger that scans the table before each insert

### Answer

C

### Why

Adding a unique constraint automatically creates a unique B-tree index on the listed column(s); that index is both the enforcement mechanism and usable by queries.

### Why not

- A) That is true of *foreign keys* (referencing side), not unique constraints — an easy swap.
- B) Uniqueness enforcement is implemented with B-tree, not hash, indexes.
- D) Enforcement is index-based; no trigger or table scan is involved.

## postgres-L1-05-constraints-keys-q09

```yaml
id: postgres-L1-05-constraints-keys-q09
format: what-breaks
difficulty: 2
tags: [foreign-keys, indexes, performance]
source: https://www.postgresql.org/docs/17/ddl-constraints.html
last-verified: 2026-09-26
status: verified
```

### Stem

`order_items.order_id` references `orders(id)`, and nobody added any index on `order_items.order_id`. The table grows to 50M rows. Which operation degrades badly?

### Scenario

`DELETE FROM orders WHERE id = $1;` — deleting parent rows.

### Options

- A) Inserts into `order_items`, because FK checks need an index on the child column
- B) Selects on `orders`, because the FK adds a join to every query plan
- C) Nothing — declaring the FK created the needed index automatically
- D) Deletes on `orders`, because each one must scan `order_items` for referencing rows

### Answer

D

### Why

Declaring a foreign key does *not* automatically index the referencing columns; but every DELETE (or key UPDATE) on the referenced table must find referencing rows, which without an index means scanning the child table — the classic missing-FK-index incident.

### Why not

- A) Child-side inserts check the *parent* via its primary-key index, which always exists.
- B) Constraints never inject joins into unrelated SELECT plans.
- C) Auto-indexing happens for UNIQUE/PK constraints, not for the FK's referencing side — the docs call this out explicitly.

## postgres-L1-05-constraints-keys-q10

```yaml
id: postgres-L1-05-constraints-keys-q10
format: fill-blank
difficulty: 1
tags: [foreign-keys, ddl]
source: https://www.postgresql.org/docs/17/ddl-constraints.html
last-verified: 2026-09-26
status: verified
```

### Stem

Complete the column definition so `order_id` is a foreign key to the `orders` table's primary key.

### Code

```sql
CREATE TABLE order_items (
  order_id integer ____ orders,
  quantity integer
);
```

### Answer

`REFERENCES` (accepted: `references`)

### Why

A column-level foreign key is declared with `REFERENCES reftable [(refcolumn)]`; omitting the column list makes it reference the primary key of the referenced table.

## postgres-L1-05-constraints-keys-q11

```yaml
id: postgres-L1-05-constraints-keys-q11
format: predict-output
difficulty: 2
tags: [foreign-keys, set-null]
source: https://www.postgresql.org/docs/17/ddl-constraints.html
last-verified: 2026-09-26
status: verified
```

### Stem

After this script runs, what does the final SELECT return?

### Code

```sql
CREATE TABLE p (id int PRIMARY KEY);
CREATE TABLE c (pid int REFERENCES p ON DELETE SET NULL);
INSERT INTO p VALUES (1);
INSERT INTO c VALUES (1);
DELETE FROM p WHERE id = 1;
SELECT count(*), count(pid) FROM c;
```

### Options

- A) `1, 0` — the row survives with pid set to NULL
- B) `1, 1` — the delete on p failed, nothing changed
- C) An error at DELETE time
- D) `0, 0` — the child row was deleted with its parent

### Answer

A

### Why

`ON DELETE SET NULL` keeps the referencing row but sets its foreign-key column to NULL when the parent is deleted — so `count(*)` is 1 (row exists) and `count(pid)` is 0 (count over a column skips NULLs).

### Why not

- B/C) The whole point of specifying an action is that the parent delete *succeeds*; only `NO ACTION`/`RESTRICT` block it.
- D) Deleting children is `CASCADE` behavior, not `SET NULL`.

## postgres-L1-05-constraints-keys-q12

```yaml
id: postgres-L1-05-constraints-keys-q12
format: command-recall
difficulty: 2
tags: [alter-table, unique]
source: https://www.postgresql.org/docs/17/sql-altertable.html
last-verified: 2026-09-26
status: verified
```

### Stem

Write the command that adds a named unique constraint `dist_id_zipcode_key` on columns `(dist_id, zipcode)` to the existing table `distributors`.

### Answer

`ALTER TABLE distributors ADD CONSTRAINT dist_id_zipcode_key UNIQUE (dist_id, zipcode);`

### Why

`ALTER TABLE ... ADD CONSTRAINT name UNIQUE (cols)` adds a table constraint to an existing table — this exact example appears in the ALTER TABLE reference — and builds the enforcing unique index immediately (locking the table while it builds; `USING INDEX` with a concurrently built index is the low-lock variant).
