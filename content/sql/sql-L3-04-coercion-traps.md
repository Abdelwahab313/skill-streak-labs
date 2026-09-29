---
lesson: sql-L3-04-coercion-traps
title: Implicit conversion traps
skill: sql
track: engine-dialects
level: L3
status: verified
version-pin: "PostgreSQL 17.11, MySQL 8.4.5, SQLite 3.51.0"
question-count: 12
updated: 2026-09-29
---

## sql-L3-04-coercion-traps-q01

```yaml
id: sql-L3-04-coercion-traps-q01
format: predict-output
difficulty: 4
tags: [implicit-conversion, string-number-compare, auth-bypass]
source: https://dev.mysql.com/doc/refman/8.4/en/type-conversion.html
last-verified: 2026-09-29
status: verified
trap: true
```

### Stem

A security review finds that the password-reset endpoint binds the JSON body
`{"token": 0}` as an integer parameter in the query below. On MySQL 8.4, which
`user_id`s come back?

### Code

```sql
CREATE TABLE password_resets (user_id int PRIMARY KEY, token varchar(64) NOT NULL);
INSERT INTO password_resets VALUES (1, 'k9Qz7Lw2'), (2, 'Xa81mP0t'), (3, '7c1e44ab');
SELECT user_id FROM password_resets WHERE token = 0 ORDER BY user_id;
```

### Options

- A) None: the integer 0 is converted to the string '0' first
- B) 1 and 2: tokens with no leading digits convert to 0
- C) 1, 2 and 3: a token that is not a plain number converts to 0
- D) None: strict sql_mode turns warning 1292 into an error

### Answer

B

### Why

When MySQL compares a string with a number, "the arguments are compared as
floating-point (double-precision) numbers", and a string converts by its
leading numeric prefix. 'k9Qz7Lw2' and 'Xa81mP0t' have no prefix and become 0,
while '7c1e44ab' becomes 7, so `token = 0` hands out users 1 and 2 (and
`token = 7` would return user 3). PostgreSQL rejects the query with
`operator does not exist`, and SQLite converts the 0 to text and matches
nothing. Fix: bind the token as a string and reject non-string JSON.

### Why not

- A) Describes SQLite, which applies the TEXT column's affinity to the 0; MySQL converts the string side to a number instead.
- C) Assumes every non-numeric string becomes 0; MySQL keeps a leading numeric prefix, so '7c1e44ab' becomes 7.
- D) Strict mode governs "invalid or missing values in data-change statements such as INSERT or UPDATE"; this SELECT only warns.

### Verified-output

```
MySQL, token = 0:
+---------+
| user_id |
+---------+
|       1 |
|       2 |
+---------+
Warning (Code 1292): Truncated incorrect DOUBLE value: 'k9Qz7Lw2'
Warning (Code 1292): Truncated incorrect DOUBLE value: 'Xa81mP0t'
Warning (Code 1292): Truncated incorrect DOUBLE value: '7c1e44ab'
MySQL, token = 7:
+---------+
| user_id |
+---------+
|       3 |
+---------+
PostgreSQL, token = 0:
ERROR:  operator does not exist: character varying = integer at character 49
SQLite, SELECT count(*) AS matches ... WHERE token = 0:
matches
0
```
docker mysql:8.4 (MySQL 8.4.5, default sql_mode), docker postgres:17 (PostgreSQL 17.11), SQLite 3.51.0 (sqlite3 CLI)

## sql-L3-04-coercion-traps-q02

```yaml
id: sql-L3-04-coercion-traps-q02
format: debug-snippet
difficulty: 3
tags: [implicit-conversion, index-skip, explain, mysql]
source: https://dev.mysql.com/doc/refman/8.4/en/type-conversion.html
last-verified: 2026-09-29
status: verified
```

### Stem

The slow-query log keeps flagging the support tool's phone lookup on MySQL 8.4,
although `phone` is indexed and ANALYZE TABLE ran this morning. Which change
lets the lookup use `idx_phone`?

### Code

```sql
CREATE TABLE customers (
  id    int PRIMARY KEY AUTO_INCREMENT,
  phone varchar(20) NOT NULL,
  name  varchar(40),
  KEY idx_phone (phone)
);
-- 5,000 rows, phones '0612000001' .. '0612005000'
EXPLAIN FORMAT=TREE SELECT id, name FROM customers WHERE phone = 612004821;
```

Plan from the run:

```
-> Filter: (customers.phone = 612004821)  (cost=504 rows=500)
    -> Table scan on customers  (cost=504 rows=5000)
```

### Options

- A) Add a functional index on `(CAST(phone AS UNSIGNED))` for numeric lookups
- B) Change the `phone` column's collation to `utf8mb4_bin` and rebuild the index
- C) Rewrite the predicate as `CAST(phone AS UNSIGNED) = ?` to line up the types
- D) Have the driver bind the phone parameter as the string '0612004821'

### Answer

D

### Why

A string column compared with a number is compared as doubles, and "MySQL
cannot use an index on the column to look up the value quickly" because "many
different strings ... may convert to the value 1, such as '1', ' 1', or '1a'".
The index is ordered by string, not by numeric value, so only a string-to-string
comparison can seek it: bound as '0612004821', the plan becomes an index lookup
on `idx_phone` with 1 row. The integer also drops the leading zero, so the
string bind is the correct value as well as the fast one.

### Why not

- A) The optimizer uses a functional index only for a query that contains the same expression; the implicit conversion in `phone = 612004821` is not `CAST(phone AS UNSIGNED)`, and the plan stays a table scan.
- B) Treats it as a collation mismatch; the conversion here is string to double, and the rerun on `utf8mb4_bin` still scans.
- C) Making the types match by wrapping the column in a function still hides the column from `idx_phone`; the plan filters `cast(customers.phone as unsigned)` over a table scan.

### Verified-output

```
phone = 612004821 (warnings):
Warning (Code 1739): Cannot use ref access on index 'idx_phone' due to type or collation conversion on field 'phone'
Warning (Code 1739): Cannot use range access on index 'idx_phone' due to type or collation conversion on field 'phone'
after ADD INDEX idx_phone_num ((CAST(phone AS UNSIGNED))), phone = 612004821:
-> Filter: (customers.phone = 612004821)  (cost=504 rows=500)
    -> Table scan on customers  (cost=504 rows=5000)
phone = '0612004821':
-> Index lookup on customers using idx_phone (phone='0612004821')  (cost=0.35 rows=1)
phone COLLATE utf8mb4_bin, phone = 612004821:
-> Filter: (customers.phone = 612004821)  (cost=504 rows=500)
    -> Table scan on customers  (cost=504 rows=5000)
CAST(phone AS UNSIGNED) = 612004821:
-> Filter: (cast(customers.phone as unsigned) = 612004821)  (cost=504 rows=5000)
    -> Table scan on customers  (cost=504 rows=5000)
```
docker mysql:8.4 (MySQL 8.4.5), ANALYZE TABLE run before each EXPLAIN

## sql-L3-04-coercion-traps-q03

```yaml
id: sql-L3-04-coercion-traps-q03
format: mcq
difficulty: 3
tags: [implicit-conversion, index-use, explain, mysql]
source: https://dev.mysql.com/doc/refman/8.4/en/type-conversion.html
last-verified: 2026-09-29
status: verified
```

### Stem

In review, a teammate flags `SELECT id, name FROM customers WHERE id = ?`
because the order service binds the URL segment as the string '4821' against
the INT primary key. On MySQL 8.4, which access type does EXPLAIN report?

### Options

- A) `const` on PRIMARY, the same plan the integer 4821 gets
- B) `ALL`: every id is converted to text before the comparison
- C) `index` on PRIMARY: every key is compared as a double
- D) No table access: EXPLAIN reports an impossible WHERE

### Answer

A

### Why

The index problem runs one way only. A string column compared with a number
cannot use its index because many strings map to one number; a numeric column
compared with a string constant converts the constant once, to one number, and
the numeric index can seek it. EXPLAIN shows `type const` on PRIMARY, the same
plan as `id = 4821`. The case worth flagging is the reverse: a string column
compared with a number.

### Why not

- B) Converts in the wrong direction; MySQL turns the string into a number, not each id into text.
- C) Assumes the double comparison runs per key; the constant is converted once and the key is sought directly.
- D) Treats different types as unequal; MySQL compares them numerically and finds row 4821.

### Verified-output

```
id = '4821':
+----+-------------+-----------+------------+-------+---------------+---------+---------+-------+------+----------+-------+
| id | select_type | table     | partitions | type  | possible_keys | key     | key_len | ref   | rows | filtered | Extra |
+----+-------------+-----------+------------+-------+---------------+---------+---------+-------+------+----------+-------+
|  1 | SIMPLE      | customers | NULL       | const | PRIMARY       | PRIMARY | 4       | const |    1 |   100.00 | NULL  |
+----+-------------+-----------+------------+-------+---------------+---------+---------+-------+------+----------+-------+
id = 4821:
+----+-------------+-----------+------------+-------+---------------+---------+---------+-------+------+----------+-------+
| id | select_type | table     | partitions | type  | possible_keys | key     | key_len | ref   | rows | filtered | Extra |
+----+-------------+-----------+------------+-------+---------------+---------+---------+-------+------+----------+-------+
|  1 | SIMPLE      | customers | NULL       | const | PRIMARY       | PRIMARY | 4       | const |    1 |   100.00 | NULL  |
+----+-------------+-----------+------------+-------+---------------+---------+---------+-------+------+----------+-------+
SELECT id, name FROM customers WHERE id = '4821':
id	name
4821	c4821
```
docker mysql:8.4 (MySQL 8.4.5), 5,000-row `customers` table with ids 1 to 5000

## sql-L3-04-coercion-traps-q04

```yaml
id: sql-L3-04-coercion-traps-q04
format: predict-output
difficulty: 4
tags: [type-affinity, text-compare, sqlite]
source: https://www.sqlite.org/datatype3.html
last-verified: 2026-09-29
status: verified
trap: true
```

### Stem

The app's force-update check runs against the device's SQLite cache, where a
migration declared `build` as TEXT. Which builds does the "build 9 or later"
query return?

### Code

```sql
CREATE TABLE app_builds (id INTEGER PRIMARY KEY, build TEXT NOT NULL);
INSERT INTO app_builds (build) VALUES (8), (9), (10), (11);
SELECT build FROM app_builds WHERE build >= 9 ORDER BY build;
```

### Options

- A) 9, 10 and 11, since the literal 9 makes SQLite compare as numbers
- B) 8, 9, 10 and 11, since TEXT values sort after INTEGER values
- C) 9 only, since each build is compared as text with the string '9'
- D) None: SQLite raises an error comparing a TEXT column to an integer

### Answer

C

### Why

A TEXT-affinity column converts numbers to text on insert, so the rows hold
'8', '9', '10' and '11'. In a comparison, "If one operand has TEXT affinity and
the other has no affinity, then TEXT affinity is applied to the other operand",
so the literal 9 becomes '9', and text order puts '10' and '11' before '9'.
Cast the column (`CAST(build AS INTEGER) >= 9`) or declare it INTEGER.

### Why not

- A) Is what MySQL does with a string column against a number; SQLite's rule converts the number to the column's affinity instead.
- B) Is the rule when neither side has affinity, where INTEGER sorts before TEXT; the column's TEXT affinity converts the 9 first.
- D) Is PostgreSQL's reaction to text versus integer; SQLite has no such error and converts silently.

### Verified-output

```
build
9
build|typeof(build)
8|text
9|text
10|text
11|text
```
SQLite 3.51.0 (sqlite3 CLI, `.headers on`); the second query is `SELECT build, typeof(build) FROM app_builds ORDER BY id`

## sql-L3-04-coercion-traps-q05

```yaml
id: sql-L3-04-coercion-traps-q05
format: cloze-config
difficulty: 3
tags: [strict-tables, type-affinity, sqlite]
source: https://www.sqlite.org/stricttables.html
last-verified: 2026-09-29
status: verified
```

### Stem

A bug ticket shows a cart row whose `qty` holds the text '2 pcs' in the device's
SQLite database, and the totals screen sums it wrong. Fill in the table option
that makes SQLite reject that insert instead of storing the text.

### Config

```sql
CREATE TABLE cart_items (
  id  INTEGER PRIMARY KEY,
  sku TEXT NOT NULL,
  qty INTEGER NOT NULL
) ____;
```

### Answer

`STRICT` (accepted: `strict`)

### Why

An ordinary INTEGER column keeps a value it cannot convert losslessly, so
'2 pcs' is stored as TEXT. With the STRICT table option, added after the
closing parenthesis, SQLite still converts '3' to the integer 3, but a value that
"cannot be losslessly converted" raises SQLITE_CONSTRAINT_DATATYPE. STRICT
tables exist since SQLite 3.37.0 and are set per table.

### Verified-output

```
Runtime error near line 7: cannot store TEXT value in INTEGER column cart_items.qty (19)
A-1|3|integer
```
SQLite 3.51.0 (sqlite3 CLI): inserts `('A-1', '3')` then `('A-2', '2 pcs')`, then `SELECT sku, qty, typeof(qty)`. Without STRICT the same script stores `A-2|2 pcs|text`.

## sql-L3-04-coercion-traps-q06

```yaml
id: sql-L3-04-coercion-traps-q06
format: mcq
difficulty: 3
tags: [implicit-conversion, operator-resolution, engine-port]
source: https://www.postgresql.org/docs/17/sql-createcast.html
last-verified: 2026-09-29
status: verified
```

### Stem

After a MySQL-to-PostgreSQL 17 port, the partner lookup is prepared as
`PREPARE find_partner(int) AS SELECT id FROM accounts WHERE external_id = $1`,
where `external_id` is `text` and holds '42' and '0042'. What does PostgreSQL
do with this lookup for partner 42?

### Options

- A) Fails at PREPARE: no text-to-integer comparison exists
- B) Returns both rows, comparing '42' and '0042' as numbers
- C) Returns the '42' row only, after turning 42 into text
- D) Casts external_id to integer and fails only on text rows

### Answer

A

### Why

PostgreSQL has no `=` operator for text and integer, and it will not add an
implicit cast to make one: "The automatic casts to string types are treated as
assignment casts, while the automatic casts from string types are
explicit-only." The error appears at PREPARE, before any row is read. Had the
parameter been left untyped, PostgreSQL would have resolved it as text and
returned only the '42' row.

### Why not

- B) Is MySQL's behavior: a string compared with a number is compared as doubles, so '0042' matches too.
- C) Is SQLite's behavior: the TEXT column's affinity turns 42 into '42' before comparing.
- D) Assumes an implicit text-to-integer cast; casts from string types are explicit-only, so no row is ever read.

### Verified-output

```
PostgreSQL, PREPARE find_partner(int) AS SELECT id FROM accounts WHERE external_id = $1;
ERROR:  operator does not exist: text = integer at character 72
PostgreSQL, PREPARE find_partner_untyped AS ... = $1; EXECUTE find_partner_untyped(42);
 id 
----
  1
(1 row)

MySQL, WHERE external_id = 42:
+----+
| id |
+----+
|  1 |
|  2 |
+----+
SQLite, WHERE external_id = 42:
id
1
```
docker postgres:17 (PostgreSQL 17.11), docker mysql:8.4 (MySQL 8.4.5), SQLite 3.51.0 (sqlite3 CLI); rows (1, '42') and (2, '0042')

## sql-L3-04-coercion-traps-q07

```yaml
id: sql-L3-04-coercion-traps-q07
format: debug-snippet
difficulty: 4
tags: [unknown-literal, operator-resolution, cte]
source: https://www.postgresql.org/docs/17/typeconv-select.html
last-verified: 2026-09-29
status: verified
```

### Stem

A PR moves a report's hard-coded account id into a CTE for readability, and CI
on PostgreSQL 17 now fails on the second query with SQLSTATE 42883
(undefined_function). What is the diagnosis and fix?

### Code

```sql
CREATE TABLE accounts (id int PRIMARY KEY, name text NOT NULL);
INSERT INTO accounts VALUES (1, 'Acme'), (2, 'Globex');
-- before the PR
SELECT a.id, a.name FROM accounts a WHERE a.id = '1';
-- after the PR
WITH req AS (SELECT '1' AS account_id)
SELECT a.id, a.name FROM accounts a JOIN req r ON a.id = r.account_id;
```

CI output (psql with `VERBOSITY=sqlstate`):

```
 id | name 
----+------
  1 | Acme
(1 row)

ERROR:  42883
```

### Options

- A) A materialized CTE loses its column types; mark it `NOT MATERIALIZED`
- B) ON skips the literal cast that WHERE applies; join with a comma and filter in WHERE
- C) The CTE resolves its untyped '1' as text; write `'1'::int` inside the CTE
- D) The CTE has no column list, so its column is untyped; write `req(account_id)`

### Answer

C

### Why

A quoted literal starts as type unknown. In `a.id = '1'` it takes the type of
the other operand ("assume it is the same type as the other argument"), so it
becomes an integer. Inside the CTE it is a bare SELECT output column, where
"PostgreSQL will fall back to resolving the literal's type as text", so the
join compares integer with text and no operator exists. Typing the literal in
the CTE restores the integer comparison.

### Why not

- A) Inlining changes the plan, not the column's resolved type; `NOT MATERIALIZED` fails with the same error.
- B) The first query works because the literal is still untyped at the comparison, not because WHERE casts; the WHERE form of the join fails too.
- D) A column list renames the column but does not type it; `req(account_id)` still resolves '1' as text and fails.

### Verified-output

```
the PR's query with VERBOSITY=terse:
ERROR:  operator does not exist: integer = text at character 95
NOT MATERIALIZED:
ERROR:  operator does not exist: integer = text at character 112
comma join, WHERE a.id = r.account_id:
ERROR:  operator does not exist: integer = text at character 94
WITH req(account_id) AS (SELECT '1'):
ERROR:  operator does not exist: integer = text at character 93
SELECT pg_typeof(account_id) FROM (SELECT '1' AS account_id) s:
 pg_typeof 
-----------
 text
(1 row)

WITH req AS (SELECT '1'::int AS account_id):
 id | name 
----+------
  1 | Acme
(1 row)
```
docker postgres:17 (PostgreSQL 17.11), psql with `VERBOSITY=terse`

## sql-L3-04-coercion-traps-q08

```yaml
id: sql-L3-04-coercion-traps-q08
format: what-breaks
difficulty: 3
tags: [boolean-int, tinyint, authorization]
source: https://dev.mysql.com/doc/refman/8.4/en/numeric-type-syntax.html
last-verified: 2026-09-29
status: verified
```

### Stem

A backfill PR reuses the MySQL 8.4 `is_admin BOOLEAN` column and writes 2 to
mark support admins. What breaks once it runs?

### Scenario

```sql
-- users.is_admin BOOLEAN NOT NULL DEFAULT FALSE
UPDATE users SET is_admin = 2 WHERE id = 2;   -- backfill: 2 = support admin

-- admin-audit report
SELECT id FROM users WHERE is_admin = TRUE ORDER BY id;
-- permission check
SELECT 1 AS allowed FROM users WHERE id = ? AND is_admin;
-- admin seat count for billing
SELECT count(*) AS seats FROM users WHERE is_admin IS TRUE;
```

### Options

- A) The backfill fails, since strict sql_mode rejects 2 for a BOOLEAN column
- B) Only the permission check counts user 2; the report and seat count miss them
- C) MySQL stores the 2 as a 1, so the three queries count user 2 as an admin
- D) Only the audit report misses user 2; the check and seat count include them

### Answer

D

### Why

BOOL and BOOLEAN "are synonyms for TINYINT(1)", so 2 is stored as 2. A bare
`is_admin` is a truth test where "Nonzero values are considered true", but
`TRUE` is just the constant 1, so `is_admin = TRUE` is `2 = 1`; `IS TRUE`
tests truth like the bare column. The access check and billing see an admin
the audit cannot. Test booleans with `IS TRUE` or a bare
column, and keep roles out of boolean columns.

### Why not

- A) Is PostgreSQL's behavior, where boolean is a real type; MySQL accepts any TINYINT value, and 2 is in range.
- B) Reads `IS TRUE` as a comparison with 1, like `= TRUE`; it is a truth test, so the nonzero 2 passes.
- C) Reads the (1) in TINYINT(1) as a limit; "Display width is unrelated to the range of values a type can store", so 2 stays 2.

### Verified-output

```
MySQL, after the backfill:
+----+----------+
| id | is_admin |
+----+----------+
|  1 |        1 |
|  2 |        2 |
|  3 |        0 |
+----+----------+
audit report:
+----+
| id |
+----+
|  1 |
+----+
permission check for user 2:
+---------+
| allowed |
+---------+
|       1 |
+---------+
seat count:
+-------+
| seats |
+-------+
|     2 |
+-------+
information_schema COLUMN_TYPE:
+-------------+
| COLUMN_TYPE |
+-------------+
| tinyint(1)  |
+-------------+
PostgreSQL, UPDATE users SET is_admin = 2 on a boolean column:
ERROR:  column "is_admin" is of type boolean but expression is of type integer at character 29
```
docker mysql:8.4 (MySQL 8.4.5), docker postgres:17 (PostgreSQL 17.11)

## sql-L3-04-coercion-traps-q09

```yaml
id: sql-L3-04-coercion-traps-q09
format: predict-output
difficulty: 4
tags: [dates-as-text, text-compare, sqlite]
source: https://www.sqlite.org/lang_datefunc.html
last-verified: 2026-09-29
status: verified
```

### Stem

In your offline-first app, the sync worker writes `created_at` with a "T" and
the app writes it with a space, and the afternoon digest counts events since
noon. Which ids does the query return on SQLite?

### Code

```sql
CREATE TABLE events (id INTEGER PRIMARY KEY, created_at TEXT NOT NULL);
INSERT INTO events (created_at) VALUES
  ('2026-09-30 09:15:00'),  -- app
  ('2026-09-30T08:40:00'),  -- sync worker
  ('2026-09-30 13:05:00'),  -- app
  ('2026-09-30T14:20:00');  -- sync worker
SELECT id FROM events WHERE created_at >= '2026-09-30 12:00:00' ORDER BY id;
```

### Options

- A) 3 and 4, since both strings are valid SQLite time values
- B) 2, 3 and 4, since 'T' sorts after a space in a text comparison
- C) 3 only, since 'T' sorts before a space in a text comparison
- D) None: SQLite rejects a comparison across two datetime formats

### Answer

B

### Why

SQLite has no date type: the column holds TEXT, and two TEXT values compare
with the BINARY collation, byte by byte. The strings agree up to the 11th
character, where 'T' (0x54) is greater than a space (0x20), so every "T" row
sorts after every space row of the same day, 08:40 included. The date
functions accept both forms, so normalising with `datetime(created_at)` returns
ids 3 and 4.

### Why not

- A) Assumes a chronological comparison; that happens only after `datetime()` normalises both forms.
- C) Gets the byte order backwards; a space (0x20) sorts before 'T' (0x54).
- D) Expects a type check that SQLite does not make; it compares the two strings as they are.

### Verified-output

```
id
2
3
4
id
3
4
```
SQLite 3.51.0 (sqlite3 CLI, `.headers on`); the second query wraps the column in `datetime(created_at)`

## sql-L3-04-coercion-traps-q10

```yaml
id: sql-L3-04-coercion-traps-q10
format: predict-output
difficulty: 4
tags: [strict-sql-mode, implicit-conversion, mysql]
source: https://dev.mysql.com/doc/refman/8.4/en/sql-mode.html
last-verified: 2026-09-29
status: verified
trap: true
```

### Stem

An ops script cancels an order by reference, and its CLI passes the reference
1001 as a number to both statements below. The server is MySQL 8.4 with the
default sql_mode, which includes STRICT_TRANS_TABLES; what happens?

### Code

```sql
CREATE TABLE orders (order_ref varchar(12) PRIMARY KEY, status varchar(12) NOT NULL);
INSERT INTO orders VALUES ('1001', 'paid'), ('01001', 'paid'), ('R-1002', 'paid');
SELECT order_ref, status FROM orders WHERE order_ref = 1001;
UPDATE orders SET status = 'cancelled' WHERE order_ref = 1001;
```

### Options

- A) The preview lists '1001' and '01001'; the UPDATE fails with error 1292
- B) Both statements match '1001' and '01001', with warning 1292 only
- C) Both statements fail with error 1292 under STRICT_TRANS_TABLES
- D) Both statements match only '1001', comparing the refs as strings

### Answer

A

### Why

'1001' and '01001' both convert to the number 1001, while 'R-1002' has no
numeric prefix and raises warning 1292, so the SELECT returns two rows and a
warning. Strict mode "applies to the following statements", DELETE and UPDATE
among them, and its error list includes ER_TRUNCATED_WRONG_VALUE (1292), so the
same conversion inside the UPDATE aborts it and nothing is cancelled. The abort
depends on some scanned value raising 1292, so it is no guard: bind the
reference as a string.

### Why not

- B) Is the outcome with an empty sql_mode, which the rerun shows cancelling both orders; STRICT_TRANS_TABLES turns the UPDATE's warning into an error.
- C) Strict mode covers data-change statements; the SELECT returns its rows with a warning.
- D) Is how PostgreSQL or SQLite would read a text column; MySQL compares a string with a number as doubles, so '01001' matches.

### Verified-output

```
+-----------+--------+
| order_ref | status |
+-----------+--------+
| 01001     | paid   |
| 1001      | paid   |
+-----------+--------+
Warning (Code 1292): Truncated incorrect DOUBLE value: 'R-1002'
ERROR 1292 (22007) at line 4: Truncated incorrect DOUBLE value: 'R-1002'
then SELECT order_ref, status FROM orders ORDER BY order_ref:
+-----------+--------+
| order_ref | status |
+-----------+--------+
| 01001     | paid   |
| 1001      | paid   |
| R-1002    | paid   |
+-----------+--------+
rerun with SET SESSION sql_mode = '', UPDATE, then the same SELECT:
Warning (Code 1292): Truncated incorrect DOUBLE value: 'R-1002'
+-----------+-----------+
| order_ref | status    |
+-----------+-----------+
| 01001     | cancelled |
| 1001      | cancelled |
| R-1002    | paid      |
+-----------+-----------+
```
docker mysql:8.4 (MySQL 8.4.5), default sql_mode `ONLY_FULL_GROUP_BY,STRICT_TRANS_TABLES,NO_ZERO_IN_DATE,NO_ZERO_DATE,ERROR_FOR_DIVISION_BY_ZERO,NO_ENGINE_SUBSTITUTION`

## sql-L3-04-coercion-traps-q11

```yaml
id: sql-L3-04-coercion-traps-q11
format: predict-output
difficulty: 4
tags: [json-compare, implicit-conversion, engine-port]
source: https://dev.mysql.com/doc/refman/8.4/en/json-search-functions.html
last-verified: 2026-09-29
status: verified
```

### Stem

A webhook dedupe check ported from PostgreSQL, where it matched event 1, now
runs on MySQL 8.4 against a `json` column. Which ids does it return?

### Code

```sql
CREATE TABLE webhook_events (id int PRIMARY KEY, payload json NOT NULL);
INSERT INTO webhook_events VALUES
  (1, '{"order_id": 1042}'),
  (2, '{"order_id": "1042"}');
SELECT id FROM webhook_events WHERE payload->'$.order_id' = '1042' ORDER BY id;
```

### Options

- A) 1 only, since '1042' is parsed as the JSON number 1042
- B) 1 and 2, since both sides are compared as double-precision numbers
- C) 2 only, since '1042' is compared as a JSON string
- D) None, since MySQL treats JSON and a SQL string as incomparable

### Answer

C

### Why

`->` returns a JSON value, so the SQL string '1042' is compared as a JSON
string, and "If the types differ, the comparison result is determined solely
by which type has higher precedence": the JSON number 1042 never equals it.
The manual's own `WHERE c->"$.id" = "4"` example matches `{"id": "4"}` the
same way. PostgreSQL types
the untyped '1042' as jsonb, where it parses as the number 1042, hence event 1
there. Compare the unquoted `->>` text, or normalise the type at ingest.

### Why not

- A) Is PostgreSQL's result, where the untyped literal is parsed as jsonb; MySQL keeps the SQL string a JSON string.
- B) Applies MySQL's string-versus-number rule, which covers SQL scalars; a JSON value is compared by JSON type first.
- D) Expects a type error; MySQL converts the SQL string to JSON and compares, which matches row 2.

### Verified-output

```
MySQL:
+----+
| id |
+----+
|  2 |
+----+
MySQL, SELECT id, JSON_TYPE(payload->'$.order_id') AS type:
+----+---------+
| id | type    |
+----+---------+
|  1 | INTEGER |
|  2 | STRING  |
+----+---------+
MySQL, payload->>'$.order_id' = '1042':
+----+
| id |
+----+
|  1 |
|  2 |
+----+
PostgreSQL (payload jsonb), payload->'order_id' = '1042':
 id 
----
  1
(1 row)
```
docker mysql:8.4 (MySQL 8.4.5), docker postgres:17 (PostgreSQL 17.11)

## sql-L3-04-coercion-traps-q12

```yaml
id: sql-L3-04-coercion-traps-q12
format: command-recall
difficulty: 3
tags: [warnings, implicit-conversion, mysql]
source: https://dev.mysql.com/doc/refman/8.4/en/show-warnings.html
last-verified: 2026-09-29
status: verified
```

### Stem

A preview of an invoice import runs
`SELECT id, CAST(due_raw AS DATE) AS due FROM invoice_import` in the mysql
client, and two of the three rows come back with `due` NULL. Which statement,
run next, shows what went wrong with each value?

### Answer

`SHOW WARNINGS` (accepted: `SHOW WARNINGS;`, `show warnings`)

### Why

SHOW WARNINGS "displays information about the conditions (errors, warnings,
and notes) resulting from executing a statement in the current session", for
the most recent statement. In a SELECT, MySQL reports a failed conversion as a
warning and carries on with NULL or a truncated value, so the only trace is the
warning count after the result and the messages behind it.

### Verified-output

```
SELECT id, CAST(due_raw AS DATE) AS due FROM invoice_import ORDER BY id
--------------

+----+------------+
| id | due        |
+----+------------+
|  1 | 2026-09-30 |
|  2 | NULL       |
|  3 | NULL       |
+----+------------+
3 rows in set, 2 warnings

--------------
SHOW WARNINGS
--------------

+---------+------+----------------------------------------+
| Level   | Code | Message                                |
+---------+------+----------------------------------------+
| Warning | 1292 | Incorrect datetime value: '2026-09-31' |
| Warning | 1292 | Incorrect datetime value: '30/09/2026' |
+---------+------+----------------------------------------+
2 rows in set
```
docker mysql:8.4 (MySQL 8.4.5), mysql client with `-vv`; rows (1, '2026-09-30'), (2, '2026-09-31'), (3, '30/09/2026')
