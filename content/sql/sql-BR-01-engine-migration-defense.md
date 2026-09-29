---
lesson: sql-BR-01-engine-migration-defense
title: "Engine migration: defend it"
skill: sql
track: engine-dialects
level: BR
status: verified
version-pin: "PostgreSQL 17.11, MySQL 8.4.5, SQLite 3.51.0"
question-count: 10
updated: 2026-09-29
---

## sql-BR-01-engine-migration-defense-q01

```yaml
id: sql-BR-01-engine-migration-defense-q01
format: what-breaks
difficulty: 5
tags: [isolation-level, repeatable-read, serialization-failure, engine-migration]
source: https://www.postgresql.org/docs/17/transaction-iso.html
last-verified: 2026-09-29
status: verified
trap: true
```

### Stem

Cutover from MySQL 8.4 to PostgreSQL 17 is Saturday, and a teammate added `ALTER DATABASE app SET default_transaction_isolation = 'repeatable read'` so the app keeps the isolation level it ran under on MySQL. Which failure do you expect to see first after cutover?

Constraints: checkout runs `BEGIN`, a stock `SELECT`, then `UPDATE stock SET qty = qty - 1`, then `COMMIT`, with no retry on any database error; 200 checkouts a minute land on a handful of hot SKUs.

### Scenario

```
T1  BEGIN; SELECT qty FROM stock WHERE sku = 'K-7';     -- sees 10
T2  UPDATE stock SET qty = qty - 1 WHERE sku = 'K-7';   -- autocommit, commits
T1  UPDATE stock SET qty = qty - 1 WHERE sku = 'K-7';
T1  COMMIT;
```

### Options

- A) Lost decrements: T1's UPDATE computes `qty - 1` from its snapshot value 10 and writes 9, erasing T2's decrement
- B) Phantom rows: a checkout that re-reads a SKU range sees rows inserted by others since its first read, as the standard allows
- C) Lock queues: T1's SELECT holds a read lock on the K-7 row, so T2's UPDATE waits until T1 commits and checkouts pile up
- D) Failed checkouts: T1's UPDATE aborts with `could not serialize access due to concurrent update`, and the sale rolls back

### Answer

D

### Why

The two engines share the name REPEATABLE READ, not the contract. In PostgreSQL a repeatable read transaction "cannot modify or lock rows changed by other transactions after the repeatable read transaction began", so T1's UPDATE aborts, and the docs say applications at this level "must be prepared to retry transactions due to serialization failures". InnoDB's snapshot "applies to SELECT statements within a transaction, not necessarily to DML statements": its UPDATE acts on the latest committed row, which is why MySQL ended at 8 with no error. On the probe: PostgreSQL's READ COMMITTED default gives checkout back, because the second updater waits and then will "attempt to apply its operation to the updated version of the row"; what it gives up is the one snapshot per transaction that InnoDB's plain SELECTs had, since under READ COMMITTED "two successive SELECT commands can see different data". Keep READ COMMITTED for writers and open multi-query reports as `REPEATABLE READ READ ONLY`, which never modify rows and so never hit this error.

### Why not

- A) Applies the snapshot to the UPDATE's read. PostgreSQL refuses to write over a row changed after the snapshot, so it errors instead of losing the decrement.
- B) The standard allows phantoms at REPEATABLE READ, but PostgreSQL's table marks them "Allowed, but not in PG" at this level.
- C) Describes lock-based isolation. In PostgreSQL's MVCC "reading never blocks writing", so T2 commits at once; the cost surfaces at T1's UPDATE.

### Probe

Would leaving PostgreSQL at its READ COMMITTED default give the app back everything it had under MySQL's REPEATABLE READ?

### Verified-output

```
== PostgreSQL, T1 (psql -a)
SHOW transaction_isolation;
 transaction_isolation 
-----------------------
 repeatable read
(1 row)

SELECT qty FROM stock WHERE sku = 'K-7';
 qty 
-----
  10
(1 row)

SELECT pg_sleep(2);
UPDATE stock SET qty = qty - 1 WHERE sku = 'K-7';
ERROR:  could not serialize access due to concurrent update
== PostgreSQL, after both
 qty 
-----
   9
(1 row)

== MySQL, T1 (mysql -v)
| @@transaction_isolation |
+-------------------------+
| REPEATABLE-READ         |
SELECT qty FROM stock WHERE sku = 'K-7'
|  10 |
DO SLEEP(2)
UPDATE stock SET qty = qty - 1 WHERE sku = 'K-7'
SELECT qty FROM stock WHERE sku = 'K-7'
|   8 |
== MySQL, after both
|   8 |
```
docker postgres:17 (PostgreSQL 17.11, `ALTER DATABASE ... SET default_transaction_isolation = 'repeatable read'`), docker mysql:8.4 (8.4.5, default REPEATABLE-READ); T2's autocommit UPDATE ran 0.7 s into T1's 2 s pause; excerpted lines, table borders trimmed

## sql-BR-01-engine-migration-defense-q02

```yaml
id: sql-BR-01-engine-migration-defense-q02
format: debug-snippet
difficulty: 5
tags: [limit-without-order-by, heap-order, keyset-pagination, engine-migration]
source: https://www.postgresql.org/docs/17/queries-limit.html
last-verified: 2026-09-29
status: verified
trap: true
```

### Stem

The nightly invoice export ran for years on MySQL 8.4; after its first night on PostgreSQL 17 the audit found invoice 3 missing and invoice 1 exported twice. Which fix do you ship before tonight's run?

Constraints: 30M invoices; a payments job updates and a cleanup job deletes invoices during the 40-minute export; other reports scan `invoices` at the same time.

### Code

```sql
-- the export, reduced to 4 rows and pages of 2
SELECT id FROM invoices LIMIT 2 OFFSET 0;          -- page 1
UPDATE invoices SET status = 'paid' WHERE id = 1;  -- payments job, between pages
SELECT id FROM invoices LIMIT 2 OFFSET 2;          -- page 2
```

### Options

- A) Run `CLUSTER invoices USING invoices_pkey` after the load, so the heap sits in id order the way InnoDB stores rows
- B) Page by key: `WHERE id > :last_id ORDER BY id LIMIT 1000`, resuming each page after the last id it exported
- C) Add `ORDER BY id` to the export and keep `LIMIT 1000 OFFSET :n` paging, so every page reads one fixed order
- D) Run every page inside one REPEATABLE READ transaction, so updates made during the export stay invisible to it

### Answer

B

### Why

Without ORDER BY, "you will get an unpredictable subset of the query's rows". PostgreSQL returned heap order, and the UPDATE wrote invoice 1's new version at the end of the heap, so page 2's OFFSET 2 landed on 4 and 1. MySQL's order was an artifact: InnoDB stores rows in its clustered index, which "typically ... is synonymous with the primary key". Keyset paging on the unique id gives a total order and resumes after a value rather than a count, so neither an update nor a delete moves the next page's start. On the probe: wrap the keyset pages in one `REPEATABLE READ READ ONLY` transaction, where "successive SELECT commands within a single transaction see the same data"; the cost is a 40-minute snapshot, and old row versions stay on disk that long, because a row version "must not be deleted while it is still potentially visible to other transactions".

### Why not

- A) Breaks at the first update after the CLUSTER: "Clustering is a one-time operation: when the table is subsequently updated, the changes are not clustered" (reproduced: 2, 3, 4, 1).
- C) Breaks when the cleanup job deletes a row from an exported page: every later row shifts one place left under OFFSET and one invoice is skipped (reproduced: page 2 returned only 4).
- D) Hides the update but still pages an unordered scan; with other reports scanning, `synchronize_seqscans` lets a scan "start in the middle of the table", which changes row order between pages.

### Probe

Finance now wants the export to be one consistent point-in-time copy. What do you add to the keyset export, and what does it cost over a 40-minute run?

### Verified-output

```
== PostgreSQL
 id 
----
  1
  2
(2 rows)

 id 
----
  4
  1
(2 rows)

== MySQL
|  1 |
|  2 |
|  3 |
|  4 |
== PostgreSQL, CLUSTER, then UPDATE id = 1
 id 
----
  2
  3
  4
  1
(4 rows)

== PostgreSQL, ORDER BY id with OFFSET, DELETE id = 1 between pages
 id 
----
  1
  2
(2 rows)

 id 
----
  4
(1 row)
```
docker postgres:17 (PostgreSQL 17.11), docker mysql:8.4 (8.4.5, InnoDB); MySQL rows are page 1 then page 2, table borders trimmed; the CLUSTER run loaded ids in the order 3, 1, 4, 2

## sql-BR-01-engine-migration-defense-q03

```yaml
id: sql-BR-01-engine-migration-defense-q03
format: what-breaks
difficulty: 4
tags: [integer-division, silent-divergence, smoke-test, engine-migration]
source: https://www.postgresql.org/docs/17/functions-math.html
last-verified: 2026-09-29
status: verified
trap: true
```

### Stem

The port from MySQL 8.4 to PostgreSQL 17 is gated by a smoke test that runs every report query once against PG staging and fails on any error. You argue the gate is not enough; which ported query proves your point?

### Scenario

Staging holds a prod-shaped copy. `ad_stats.clicks` and `ad_stats.views` are `int`, `ad_stats.sku` is `varchar(12)`, and `orders.customer_id` is not a key. The MySQL server ran with `ONLY_FULL_GROUP_BY` removed from sql_mode.

### Options

- A) `SELECT ad_id, clicks / views AS ctr FROM ad_stats`, the click-through rate on the dashboard
- B) `SELECT ad_id FROM ad_stats WHERE sku = 12345`, the SKU lookup behind the ad editor
- C) `SELECT ad_id FROM ad_stats ORDER BY ad_id LIMIT 20, 10`, page 3 of the ad list
- D) `SELECT customer_id, customer_name, count(*) FROM orders GROUP BY customer_id`, orders per customer

### Answer

A

### Why

PostgreSQL's `/` on integers truncates ("for integral types, division truncates the result towards zero"), so every click-through rate below 1 becomes 0 and the query succeeds. MySQL gives `/` on exact values "the scale of the first operand plus the value of the div_precision_increment system variable (which is 4 by default)", which is why the dashboard showed 0.0750. The other three fail loudly on PostgreSQL, so a gate that only watches for errors catches exactly the divergences that were never silent. On the probe: only a result comparison finds this: run each query on both engines against the same snapshot and diff the rows, then fix with `clicks * 1.0 / views` or a numeric cast.

### Why not

- B) Fails loudly with `operator does not exist: character varying = integer`; the belief that PostgreSQL converts quietly comes from MySQL, where a string and a number "are compared as floating-point (double-precision) numbers".
- C) Fails loudly with `LIMIT #,# syntax is not supported`; PostgreSQL does not quietly read it as `LIMIT 20`.
- D) Fails loudly because `customer_name` "must appear in the GROUP BY clause"; the lenient behaviour, where "the server is free to choose any value from each group", belongs to MySQL without ONLY_FULL_GROUP_BY.

### Probe

What check would have caught the dashboard bug before cutover, and how would you run it across 300 report queries?

### Verified-output

```
== PostgreSQL
 ad_id | ctr 
-------+-----
     1 |   0
     2 |   0
     3 |   0
(3 rows)

ERROR:  operator does not exist: character varying = integer
ERROR:  LIMIT #,# syntax is not supported
HINT:  Use separate LIMIT and OFFSET clauses.
ERROR:  column "orders.customer_name" must appear in the GROUP BY clause or be used in an aggregate function
== MySQL, sql_mode without ONLY_FULL_GROUP_BY
| ad_id | ctr    |
+-------+--------+
|     1 | 0.0750 |
|     2 | 0.1500 |
|     3 | 0.0625 |
| ad_id |
+-------+
|     1 |
| customer_id | customer_name | count(*) |
+-------------+---------------+----------+
|           7 | Ann           |        2 |
|           9 | Bo            |        1 |
```
docker postgres:17 (PostgreSQL 17.11), docker mysql:8.4 (8.4.5); ad_stats rows (1, 3, 40, '012345'), (2, 9, 60, '777'), (3, 5, 80, '9'); MySQL's `LIMIT 20, 10` returned an empty set on 3 rows, so it printed no table; excerpted lines

## sql-BR-01-engine-migration-defense-q04

```yaml
id: sql-BR-01-engine-migration-defense-q04
format: cloze-config
difficulty: 4
tags: [null-ordering, dual-run, index-order, engine-migration]
source: https://www.postgresql.org/docs/17/queries-order.html
last-verified: 2026-09-29
status: verified
```

### Stem

For two weeks after cutover, a dual-run job sends each leaderboard query to MySQL 8.4 and PostgreSQL 17 and diffs the rows, and you chose to make PostgreSQL match MySQL's order rather than change the UI. Fill the blank so unfinished runs (NULL `finished_at`) sort where MySQL puts them.

### Config

```sql
SELECT id, finished_at
FROM runs
ORDER BY finished_at ASC NULLS ____, id;
```

### Answer

`FIRST` (accepted: `first`)

### Why

PostgreSQL sorts nulls "as if larger than any non-null value; that is, NULLS FIRST is the default for DESC order, and NULLS LAST otherwise", while MySQL presents NULLs "first if you do ORDER BY ... ASC", and SQLite agrees with MySQL. `NULLS FIRST` makes the PostgreSQL order match, and the `id` tiebreaker keeps the diff deterministic. On the probe: the existing index on `finished_at` is ascending with nulls last, so it serves `ASC NULLS LAST` forward and `DESC NULLS FIRST` backward, but never `ASC NULLS FIRST`, and the plan drops to a sort over a sequential scan. Build the index as `(finished_at NULLS FIRST)`: "An index stored in ascending order with nulls first can satisfy either ORDER BY x ASC NULLS FIRST or ORDER BY x DESC NULLS LAST".

### Probe

The leaderboard reads its top 20 rows through a plain index on `finished_at`. What does adding `NULLS FIRST` do to that plan, and how do you get the index back?

### Verified-output

```
== PostgreSQL, ORDER BY finished_at ASC, id / then ASC NULLS FIRST, id
 id |     finished_at     
----+---------------------
  3 | 2026-09-29 09:50:00
  1 | 2026-09-29 10:05:00
  2 | 
(3 rows)

 id |     finished_at     
----+---------------------
  2 | 
  3 | 2026-09-29 09:50:00
  1 | 2026-09-29 10:05:00
(3 rows)

== MySQL, ORDER BY finished_at ASC, id
|  2 | NULL                |
|  3 | 2026-09-29 09:50:00 |
|  1 | 2026-09-29 10:05:00 |
== SQLite, ORDER BY finished_at ASC, id
sqlite 3.51.0
[(2, None), (3, '2026-09-29 09:50:00'), (1, '2026-09-29 10:05:00')]
== PostgreSQL, 200000 rows, index on (finished_at); ASC LIMIT 20, then ASC NULLS FIRST LIMIT 20
 Limit
   ->  Index Scan using runs_big_finished on runs_big
(2 rows)

 Limit
   ->  Gather Merge
         Workers Planned: 1
         ->  Sort
               Sort Key: finished_at NULLS FIRST
               ->  Parallel Seq Scan on runs_big
(6 rows)

== after CREATE INDEX runs_big_finished_nf ON runs_big (finished_at NULLS FIRST)
 Limit
   ->  Index Scan using runs_big_finished_nf on runs_big
(2 rows)
```
docker postgres:17 (PostgreSQL 17.11), docker mysql:8.4 (8.4.5), SQLite 3.51.0 (python3 sqlite3); plans from `EXPLAIN (COSTS OFF)`, QUERY PLAN headers and MySQL table borders trimmed

## sql-BR-01-engine-migration-defense-q05

```yaml
id: sql-BR-01-engine-migration-defense-q05
format: order-steps
difficulty: 5
tags: [collation, case-insensitive-unique, cutover-runbook, engine-migration]
source: https://dev.mysql.com/doc/refman/8.4/en/charset-unicode-sets.html
last-verified: 2026-09-29
status: verified
```

### Stem

You are moving `users` from PostgreSQL 17 to MySQL 8.4, and product wants MySQL's default `utf8mb4_0900_ai_ci` collation so logins become case- and accent-insensitive; PostgreSQL's unique index on `email` stores `Ann.Lee@` and `ann.lee@` as two accounts. Order the steps that get a unique index on `email` in place at cutover.

Constraints: support signs off every account merge; PostgreSQL stays the live source, taking signups, until cutover.

### Steps

- A) Merge or rename the accounts in each listed group on PostgreSQL, with support's sign-off
- B) Load a snapshot of `users` into a MySQL 8.4 staging table whose `email` has no unique index
- C) At cutover, load the final data, create the unique index on `email`, then switch writes
- D) List the email groups equal under the collation with `GROUP BY email HAVING count(*) > 1`
- E) Load a fresh snapshot into staging and rerun the collision query, expecting zero groups

### Answer

B, D, A, E, C

### Why

`utf8mb4_0900_ai_ci` "is accent-insensitive and case-insensitive", so rows that were distinct on PostgreSQL become duplicates, and adding the unique index fails with error 1062; hitting that inside the cutover freeze is a failed cutover. Staging without the index (B) is the only place the collision query (D) can run, because MySQL groups by the column's collation. Fixes land on PostgreSQL (A), the live source, since a fix made only in staging is overwritten by the final load. A fresh snapshot (E) proves the fixes landed before cutover (C). On the probe: signups after E can still collide, because PostgreSQL's case-sensitive index accepts them. Close the gap with a PostgreSQL unique index under an ICU nondeterministic collation, `und-u-ks-level1`, which the PG docs list as "ignore differences in accents and case". ICU here reports Unicode 16.0 while MySQL's collation is "based on UCA 9.0.0", so rerun the collision query inside the freeze anyway.

### Probe

PostgreSQL keeps taking signups for two weeks between step E and cutover. How can a new collision still reach the final load, and what closes that gap on the PostgreSQL side?

### Verified-output

```
MySQL, users loaded without a unique index (client --default-character-set=utf8mb4):
| email               | n |
| Ann.Lee@example.com | 2 |
| jose@example.com    | 2 |
ERROR 1062 (23000) at line 5: Duplicate entry 'Ann.Lee@example.com' for key 'users.u_email'
PostgreSQL, same 5 rows, email varchar(254) UNIQUE:
 count
-------
     5
PostgreSQL, unique index on (email COLLATE ci_ai), ci_ai = ICU 'und-u-ks-level1', deterministic = false:
ERROR:  duplicate key value violates unique constraint "users_pg_email_ai"
DETAIL:  Key (email)=(ann.lee@example.com) already exists.
ERROR:  duplicate key value violates unique constraint "users_pg_email_ai"
DETAIL:  Key (email)=(josé@example.com) already exists.
 icu_unicode_version
---------------------
 16.0
```
docker mysql:8.4 (8.4.5, collation utf8mb4_0900_ai_ci), docker postgres:17 (PostgreSQL 17.11, ICU); rows: Ann.Lee@, ann.lee@, jose@, josé@, bo@ example.com

## sql-BR-01-engine-migration-defense-q06

```yaml
id: sql-BR-01-engine-migration-defense-q06
format: fill-blank
difficulty: 4
tags: [identity-sequence, auto-increment, bulk-load, engine-migration]
source: https://www.postgresql.org/docs/17/functions-sequence.html
last-verified: 2026-09-29
status: verified
trap: true
```

### Stem

Cutover copies `orders` from MySQL 8.4 into PostgreSQL 17 with their existing ids (`OVERRIDING SYSTEM VALUE`), because partners store order ids and they must not change. Fill the runbook step that has to run before writes switch to PostgreSQL.

### Code

```sql
-- orders.id is bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY
-- rows 1..3 were loaded with explicit ids
SELECT ____(pg_get_serial_sequence('orders', 'id'), max(id)) FROM orders;
```

### Answer

`setval` (accepted: `SETVAL`, `pg_catalog.setval`)

### Why

An explicit id never advances the identity column's sequence, so the first INSERT from the app asks the sequence for 1 and fails with a duplicate key on the primary key. The two-parameter `setval` "sets the sequence's last_value field to the specified value and sets its is_called field to true, meaning that the next nextval will advance the sequence before returning a value", so the next id is `max(id) + 1`; `pg_get_serial_sequence` finds "the sequence internally created" for an identity column. MySQL never needed the step: in InnoDB, when an inserted value "is greater than the current maximum counter value, the counter is set to the specified value". On the probe: copying PostgreSQL's new orders back into MySQL with their ids needs no equivalent step, because that same InnoDB rule moves the counter as the higher ids arrive.

### Probe

Cutover is rolled back after two hours of PostgreSQL writes, and those orders are copied back into MySQL with their ids. Does the reverse copy need an equivalent step?

### Verified-output

```
PostgreSQL, rows 1..3 loaded with OVERRIDING SYSTEM VALUE, then an app insert:
ERROR:  duplicate key value violates unique constraint "orders_m_pkey"
DETAIL:  Key (id)=(1) already exists.
after SELECT setval(pg_get_serial_sequence('orders_m', 'id'), max(id)) FROM orders_m:
 setval
--------
      3
INSERT ... RETURNING id:
 id
----
  4
MySQL, rows 1..3 inserted with explicit ids, then an insert without id:
| id | total_cents |
|  1 |         500 |
|  2 |         700 |
|  3 |         900 |
|  4 |        1100 |
```
docker postgres:17 (PostgreSQL 17.11), docker mysql:8.4 (8.4.5, InnoDB AUTO_INCREMENT); table named `orders_m` in the run

## sql-BR-01-engine-migration-defense-q07

```yaml
id: sql-BR-01-engine-migration-defense-q07
format: debug-snippet
difficulty: 4
tags: [sqlite-in-tests, varchar-length, test-strategy, engine-migration]
source: https://www.sqlite.org/quirks.html
last-verified: 2026-09-29
status: verified
```

### Stem

In one sprint three bugs passed CI, which runs the repository tests on in-memory SQLite in 4 s, and then failed on PostgreSQL 17 staging; each is below. The retro picks one change to the test setup: which do you defend?

Constraints: the CI runner can start database service containers; 40 raw-SQL report queries live beside the ORM code.

### Code

```sql
CREATE TABLE users (id integer PRIMARY KEY, handle varchar(20) NOT NULL,
                    status varchar(10) NOT NULL, team_id integer NOT NULL,
                    joined_at date NOT NULL);
INSERT INTO users VALUES (1, 'ada_lovelace_the_first_1815', 'active', 7, '2026-09-01');
SELECT id FROM users WHERE status = "active";
SELECT team_id, max(joined_at) AS last_join, handle FROM users GROUP BY team_id;
-- SQLite 3.51: all four statements succeed
```

### Options

- A) Declare every SQLite test table `STRICT`, so values that break a column's declared type fail in CI as they do on PG
- B) Run the repository tests on MySQL 8.4 in a CI service container, the strict engine the team ran before the move
- C) Run the repository tests on PostgreSQL 17 in a CI service container, and keep SQLite only for pure unit tests
- D) Build the test SQLite with `-DSQLITE_DQS=0` and add length validators to the ORM models, keeping the 4 s suite

### Answer

C

### Why

The three escapes are three separate SQLite rules: it "does not enforce the length of a VARCHAR", it will "interpret a double-quotes string as string literal if it does not match any valid identifier", and with one `max()` "all bare columns in the result set take values from an input row which also contains the minimum or maximum". Each patch covers one rule and the next divergence has none; the engine that ships rejects all three, as the run shows. A strict engine is not a substitute for that one: MySQL 8.4 rejects two of the three and accepts the third. On the probe: the line is whether a test asserts what a SQL statement does. Tests of pure logic can run without a database; any test that sends SQL runs on PostgreSQL 17, because that is the engine whose answers ship.

### Why not

- A) STRICT allows only "INT INTEGER REAL TEXT BLOB ANY", so `varchar(20)` fails at CREATE, TEXT has no length limit, and STRICT changes neither quoting nor bare columns.
- B) Catches two of three (error 1406 on the length, 1055 on the bare column), but in MySQL a string literal is "enclosed within either single quote … or double quote … characters" unless ANSI_QUOTES is set, so `status = "active"` passes.
- D) Catches two of three: with double-quoted literals off, SQLite still accepts the bare `handle` column, and the 40 raw report queries never pass through ORM validators.

### Probe

A teammate says the PostgreSQL container makes the suite slower and wants SQLite back for "most" tests. Where do you draw the line?

### Verified-output

```
SQLite 3.51.0:
CREATE -> ok
INSERT -> ok
SELECT -> [(1,)]
SELECT -> [(7, '2026-09-01', 'ada_lovelace_the_first_1815')]
SQLite 3.51.0, STRICT with varchar(20):
OperationalError unknown datatype for users_s.handle: "varchar(20)"
SQLite 3.51.0, SQLITE_DBCONFIG_DQS_DML and _DDL off:
DQS off: OperationalError no such column: "active" - should this be a string literal in single-quotes?
GROUP BY: [(7, '2026-09-01', 'ada')]
PostgreSQL:
ERROR:  value too long for type character varying(20)
ERROR:  column "active" does not exist
ERROR:  column "users.handle" must appear in the GROUP BY clause or be used in an aggregate function
MySQL 8.4 (default sql_mode; a second, valid row with id 2 added so the literal query has a row to find):
ERROR 1406 (22001) at line 4: Data too long for column 'handle' at row 1
| id |
+----+
|  2 |
ERROR 1055 (42000) at line 7: Expression #3 of SELECT list is not in GROUP BY clause and contains nonaggregated column 'app.users.handle' which is not functionally dependent on columns in GROUP BY clause; this is incompatible with sql_mode=only_full_group_by
```
SQLite 3.51.0 (python3 3.13.11 sqlite3), docker postgres:17 (PostgreSQL 17.11), docker mysql:8.4 (8.4.5, sql_mode ONLY_FULL_GROUP_BY,STRICT_TRANS_TABLES,...)

## sql-BR-01-engine-migration-defense-q08

```yaml
id: sql-BR-01-engine-migration-defense-q08
format: mcq
difficulty: 5
tags: [collation, case-insensitive, citext, engine-migration]
source: https://www.postgresql.org/docs/17/citext.html
last-verified: 2026-09-29
status: verified
```

### Stem

You are moving `users` (8M rows) from MySQL 8.4, where the default `utf8mb4_0900_ai_ci` collation made email uniqueness and `WHERE email = ?` logins case-insensitive, to PostgreSQL 17 by Friday. Which column design do you ship?

Constraints: the ORM's `email = $1` login and `email LIKE $1 || '%'` admin search cannot change this quarter; emails display as users typed them.

### Options

- A) Change the column to `citext` and keep the unique constraint on it
- B) Keep `varchar(254)` and add a unique index on `lower(email)`
- C) Lowercase every email at migration and on each write, with a plain unique index
- D) Give the column an ICU nondeterministic collation, `und-u-ks-level2`

### Answer

A

### Why

`citext` "internally calls lower when comparing values", so `=`, `LIKE` and the unique constraint turn case-insensitive while the stored value keeps its casing, and no ORM query changes. The price, per the docs: it "is not as efficient as text", because comparisons copy both values and lower-case them. The docs' tip points to nondeterministic collations instead, and that is the right call once pattern matching is not needed. On the probe: MySQL's `_ai` collation is also accent-insensitive and citext is not, so `jose@` and `josé@` become two accounts; record that as a product decision before cutover, and if the answer is "one account", add a second unique index on `(email::text COLLATE ci_ai)`, where `ci_ai` is an ICU `und-u-ks-level1` collation that ignores accents and case, while LIKE keeps running on the citext column.

### Why not

- B) Breaks at login: the ORM's `email = $1` stays case-sensitive, so `ann.lee@example.com` finds none of the stored `Ann.Lee@Example.com` rows; the expression index serves only `lower(email) = lower($1)`.
- C) Breaks the display requirement: the casing users typed is gone after migration.
- D) Breaks at admin search on PostgreSQL 17, where the run fails with "nondeterministic collations are not supported for LIKE"; the docs list pattern matching among operations "not possible with nondeterministic collations".

### Probe

After cutover, `jose@example.com` and `josé@example.com` register as two separate accounts, where MySQL refused the second one. Is that a regression, and what would you change?

### Verified-output

```
== PostgreSQL, citext: = 'ann.lee@example.com', LIKE 'ann%', INSERT 'ANN.LEE@example.com', jose@ and josé@
 citext = |  1 | Ann.Lee@Example.com
 citext LIKE |  1 | Ann.Lee@Example.com
ERROR:  duplicate key value violates unique constraint "u_citext_email_key"
DETAIL:  Key (email)=(ANN.LEE@example.com) already exists.
 citext jose |     2
== PostgreSQL, varchar + UNIQUE (lower(email)): = 'ann.lee@example.com'
 lower-index = |             0
== PostgreSQL, COLLATE und-u-ks-level2 (deterministic = false): =, then LIKE 'ann%'
 nondeterministic = |  1 | Ann.Lee@Example.com
ERROR:  nondeterministic collations are not supported for LIKE
== MySQL, utf8mb4_0900_ai_ci: = and LIKE 'ann%', then jose@ and josé@
|  1 | Ann.Lee@Example.com | utf8mb4_0900_ai_ci |
ERROR 1062 (23000) at line 6: Duplicate entry 'josé@example.com' for key 'u_my.email'
== PostgreSQL, citext column plus UNIQUE ((email::text COLLATE ci_ai)), ci_ai = ICU und-u-ks-level1: jose@, josé@, LIKE 'jo%'
ERROR:  duplicate key value violates unique constraint "u_c2_ai"
DETAIL:  Key ((email::text))=(josé@example.com) already exists.
  1 | jose@example.com
```
docker postgres:17 (PostgreSQL 17.11, citext extension, ICU), docker mysql:8.4 (8.4.5, client utf8mb4)

## sql-BR-01-engine-migration-defense-q09

```yaml
id: sql-BR-01-engine-migration-defense-q09
format: predict-output
difficulty: 5
tags: [merge, upsert-cardinality, batch-import, engine-migration]
source: https://www.postgresql.org/docs/17/sql-merge.html
last-verified: 2026-09-29
status: verified
trap: true
```

### Stem

After cutover from MySQL 8.4, the nightly stock import's `ON CONFLICT DO UPDATE` failed on a batch that listed SKU `K-7` twice, which MySQL's `ON DUPLICATE KEY UPDATE` had applied row by row. A teammate rewrites it as `MERGE` for tonight; what does tonight's batch produce on PostgreSQL 17?

### Code

```sql
-- stock_levels before: K-7 = 10, P-2 = 5; sku is the primary key
MERGE INTO stock_levels t
USING (VALUES ('P-2', 6), ('K-7', 4), ('K-7', 9)) AS s(sku, qty)
  ON t.sku = s.sku
WHEN MATCHED THEN UPDATE SET qty = s.qty
WHEN NOT MATCHED THEN INSERT (sku, qty) VALUES (s.sku, s.qty);
SELECT sku, qty FROM stock_levels ORDER BY sku;
```

### Options

- A) `MERGE 3`; afterwards K-7 = 9 and P-2 = 6, because source rows apply in order and the last K-7 row wins
- B) `ERROR: MERGE command cannot affect row a second time`; afterwards K-7 = 10 and P-2 = 5, both rolled back
- C) `MERGE 2`; afterwards K-7 = 4 and P-2 = 6, because the first K-7 row updates the target and the second is skipped
- D) `ERROR: duplicate key value violates unique constraint`; afterwards K-7 = 10 and P-2 = 5, from the INSERT branch

### Answer

B

### Why

MERGE requires that "a target row shouldn't join to more than one data source row"; a second UPDATE of the same row is "a cardinality violation", which "is required by the SQL standard", and the error rolls back the whole statement, P-2 included. The rewrite moves the failure without removing it: `ON CONFLICT DO UPDATE` is refused for the same reason ("will not be allowed to affect any single existing row more than once"), while MySQL applied both rows and left 9. On the probe: when the duplicated SKU is new, both source rows are NOT MATCHED, and "If the repeated action is an INSERT, this will cause a uniqueness violation". The fix for both nights is to collapse the batch to one row per SKU before writing, for example `SELECT DISTINCT ON (sku) … ORDER BY sku, seq DESC`, which then works with either statement.

### Why not

- A) Is MySQL's `ON DUPLICATE KEY UPDATE` result, carried over to MERGE; PostgreSQL does not apply source rows one after another.
- C) Is PostgreSQL's historical `UPDATE … FROM` join behaviour, "where second and subsequent attempts to modify the same row are simply ignored"; the MERGE page contrasts itself with exactly that.
- D) Is what happens when the duplicated SKU is not yet in the table; K-7 exists, so both rows take the MATCHED branch.

### Probe

Tomorrow's batch lists a brand-new SKU twice. What does MERGE do then, and which single change fixes both nights?

### Verified-output

```
PostgreSQL, INSERT ... ON CONFLICT (sku) DO UPDATE with K-7 twice:
ERROR:  ON CONFLICT DO UPDATE command cannot affect row a second time
HINT:  Ensure that no rows proposed for insertion within the same command have duplicate constrained values.
PostgreSQL, the MERGE above:
ERROR:  MERGE command cannot affect row a second time
HINT:  Ensure that not more than one source row matches any one target row.
 sku | qty
-----+-----
 K-7 |  10
 P-2 |   5
PostgreSQL, MERGE with a new SKU Z-1 twice:
ERROR:  duplicate key value violates unique constraint "stock_levels_pkey"
DETAIL:  Key (sku)=(Z-1) already exists.
PostgreSQL, MERGE over SELECT DISTINCT ON (sku) ... ORDER BY sku, seq DESC:
 K-7 |   9
 P-2 |   6
 Z-1 |   9
MySQL, INSERT ... AS new ON DUPLICATE KEY UPDATE qty = new.qty:
| K-7 |   9 |
| P-2 |   6 |
```
docker postgres:17 (PostgreSQL 17.11), docker mysql:8.4 (8.4.5)

## sql-BR-01-engine-migration-defense-q10

```yaml
id: sql-BR-01-engine-migration-defense-q10
format: debug-snippet
difficulty: 5
tags: [sqlite-timestamps, text-comparison, device-sync, engine-migration]
source: https://www.sqlite.org/datatype3.html
last-verified: 2026-09-29
status: verified
trap: true
```

### Stem

On the phone, notes carry `updated_at DEFAULT CURRENT_TIMESTAMP` in SQLite 3.51, and the sync client saves its push watermark from JavaScript's `new Date().toISOString()`; the server's PostgreSQL 17 column is `timestamptz`. The audit shows note 2, edited at 10:30 UTC, skipped by this push and every push since: what is the defect?

### Code

```sql
-- device SQLite; last push watermark saved as '2026-09-29T10:00:00.000Z'
CREATE TABLE outbox (note_id integer PRIMARY KEY,
                     updated_at text NOT NULL DEFAULT CURRENT_TIMESTAMP);
-- rows as CURRENT_TIMESTAMP wrote them
INSERT INTO outbox VALUES (1, '2026-09-29 09:30:00'), (2, '2026-09-29 10:30:00'),
                          (3, '2026-09-30 00:05:00');
SELECT note_id FROM outbox WHERE updated_at > '2026-09-29T10:00:00.000Z';
-- pushes: 3
```

### Options

- A) `CURRENT_TIMESTAMP` stores the phone's local time while the watermark is UTC, so note 2 lands before the watermark
- B) The push read ran while note 2's write was still uncommitted, so the edit slipped between two consecutive pushes
- C) TEXT compares byte by byte, and the space after the date sorts below the watermark's `T`, so that day's rows sort below it
- D) Note 2 was saved in a long transaction, and `CURRENT_TIMESTAMP` is fixed at transaction start, before the watermark

### Answer

C

### Why

SQLite has no timestamp type; dates are stored as, among others, "TEXT as ISO8601 strings", and "when two TEXT values are compared an appropriate collating sequence is used", by default BINARY: "Compares string data using memcmp()". `CURRENT_TIMESTAMP` writes `"YYYY-MM-DD HH:MM:SS"` while `toISOString()` writes a `T`, so the two first differ at byte 11, where a space (0x20) sorts below `T` (0x54): every row stamped on the watermark's day loses, however late, and rows from the next day win at the day digit. PostgreSQL's `timestamptz` compares instants and returns 2 and 3. Normalising both sides with `datetime()` fixes the query, since the "Z" suffix "is a no-op". On the probe: integer epoch milliseconds compare correctly on the device, and the cost moves to the sync boundary, which must convert with `to_timestamp(ms / 1000.0)`, PostgreSQL's "Convert Unix epoch" function, and back; the device table is no longer readable at a glance.

### Why not

- A) SQLite documents `CURRENT_TIMESTAMP` as "a text representation of the current UTC date and/or time", and note 2's stored value, 10:30, matches its UTC edit time.
- B) Explains one missed push at most; a committed row with a later timestamp would qualify on the next push, and note 2 was skipped by every push since.
- D) Carries over PostgreSQL's `current_timestamp`, documented as the "start of current transaction"; the stored 10:30 already sits after the watermark, so the timestamp is not what excludes it.

### Probe

You switch the device column to INTEGER epoch milliseconds. What does that cost where rows cross into PostgreSQL's `timestamptz`, and where should the conversion live?

### Verified-output

```
SQLite 3.51.0
push query: [3]
CURRENT_TIMESTAMP shape ok: 1
'2026-09-29 10:30:00' > '2026-09-29T10:00:00.000Z': 0
datetime() both sides: [2, 3]
unixepoch() both sides: [2, 3]
PostgreSQL, updated_at timestamptz, TIME ZONE 'UTC', same rows and watermark:
 note_id
---------
       2
       3
```
SQLite 3.51.0 (python3 sqlite3), docker postgres:17 (PostgreSQL 17.11)
