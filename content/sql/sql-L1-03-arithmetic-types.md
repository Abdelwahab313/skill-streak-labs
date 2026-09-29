---
lesson: sql-L1-03-arithmetic-types
title: Division, rounding and numeric types
skill: sql
track: engine-dialects
level: L1
status: verified
version-pin: "PostgreSQL 17.11, MySQL 8.4.5, SQLite 3.51.0"
question-count: 12
updated: 2026-09-29
---

## sql-L1-03-arithmetic-types-q01

```yaml
id: sql-L1-03-arithmetic-types-q01
format: predict-output
difficulty: 2
tags: [integer-division, ratios, cross-engine]
source: https://www.postgresql.org/docs/17/functions-math.html
last-verified: 2026-09-29
status: verified
trap: true
```

### Stem

The growth dashboard moved from MySQL 8.4 to PostgreSQL 17, and its conversion tile now reads 0 every day. What does this query return for 2026-09-27 on each engine?

### Code

```sql
CREATE TABLE daily_funnel (day date PRIMARY KEY, visits int NOT NULL, signups int NOT NULL);
INSERT INTO daily_funnel VALUES ('2026-09-27', 250, 12), ('2026-09-28', 400, 9);
SELECT day, signups / visits AS conversion FROM daily_funnel ORDER BY day;
```

### Options

- A) MySQL `0`, PostgreSQL `0`
- B) MySQL `0.048`, PostgreSQL `0.048`
- C) MySQL `0.0480`, PostgreSQL `0`
- D) MySQL `0`, PostgreSQL `0.0480`

### Answer

C

### Why

PostgreSQL's `/` on two integers is integer division: "for integral types, division truncates the result towards zero", so 12 / 250 is 0 (SQLite 3.51 also returns 0). MySQL's `/` on exact values returns a decimal whose scale is the first operand's plus `div_precision_increment` (4 by default), so 12 / 250 prints `0.0480`. Cast one operand, `signups::numeric / visits`, to keep the ratio on PostgreSQL.

### Why not

- A) Assumes MySQL's `/` truncates too; MySQL keeps integer division in the separate `DIV` operator.
- B) Expects float division on both engines, the way Python 3 prints 12 / 250, and ignores MySQL's fixed scale of 4.
- D) Swaps the engines: the truncating one is PostgreSQL, the engine the tile moved to.

### Verified-output

```
PostgreSQL:
    day     | conversion 
------------+------------
 2026-09-27 |          0
 2026-09-28 |          0
(2 rows)

MySQL:
+------------+------------+
| day        | conversion |
+------------+------------+
| 2026-09-27 |     0.0480 |
| 2026-09-28 |     0.0225 |
+------------+------------+
SQLite:
day         conversion
----------  ----------
2026-09-27  0         
2026-09-28  0         
```

docker postgres:17 (PostgreSQL 17.11), docker mysql:8.4 (8.4.5), SQLite 3.51.0 CLI; second derivation `python3 -c 'print(12/250, 9/400)'` gives 0.048 0.0225.

## sql-L1-03-arithmetic-types-q02

```yaml
id: sql-L1-03-arithmetic-types-q02
format: what-breaks
difficulty: 2
tags: [division-by-zero, null, cross-engine]
source: https://dev.mysql.com/doc/refman/8.4/en/sql-mode.html
last-verified: 2026-09-29
status: verified
```

### Stem

The nightly conversion query ran for a year on MySQL 8.4 and was ported unchanged to PostgreSQL 17. What happens on each engine the first time a day has zero visits?

### Scenario

```sql
CREATE TABLE daily_funnel (day date PRIMARY KEY, visits int NOT NULL, signups int NOT NULL);
INSERT INTO daily_funnel VALUES ('2026-09-26', 250, 12), ('2026-09-27', 0, 0);
SELECT day, 100.0 * signups / visits AS pct FROM daily_funnel ORDER BY day;
```

### Options

- A) MySQL returns NULL for 2026-09-27 with a warning; PostgreSQL also returns NULL for it
- B) MySQL returns NULL for 2026-09-27 with a warning; PostgreSQL fails the whole query
- C) MySQL fails with error 1365; PostgreSQL fails the whole query with a division-by-zero error
- D) MySQL returns NULL for 2026-09-27 with a warning; PostgreSQL returns `NaN` for it

### Answer

B

### Why

The MySQL 8.4 manual states it directly: "For SELECT, division by zero returns NULL", and `ERROR_FOR_DIVISION_BY_ZERO` (on by default) adds warning 1365. PostgreSQL raises SQLSTATE 22012 `division_by_zero`, which aborts the whole statement, so no row comes back, not even 2026-09-26. SQLite 3.51 behaves like MySQL here and returned NULL in the reproduction.

### Why not

- A) NULL is what MySQL and SQLite return; PostgreSQL has no warning-and-continue path for a zero divisor.
- C) Error 1365 is MySQL's behaviour for INSERT and UPDATE under the default strict mode; a plain SELECT still returns NULL.
- D) PostgreSQL's `numeric` does have a `NaN` value, but a zero divisor raises 22012 instead of producing it.

### Verified-output

```
PostgreSQL:
ERROR:  division by zero
MySQL:
+------------+---------+
| day        | pct     |
+------------+---------+
| 2026-09-26 | 4.80000 |
| 2026-09-27 |    NULL |
+------------+---------+
Warning (Code 1365): Division by 0
SQLite:
day         pct 
----------  ----
2026-09-26  4.8 
2026-09-27  NULL
--- Why not D, PostgreSQL: SELECT 'NaN'::numeric AS nan_value; SELECT 0.0 / 0 AS zero_by_zero;
 nan_value 
-----------
       NaN
(1 row)

ERROR:  division by zero
```

docker postgres:17 (PostgreSQL 17.11), docker mysql:8.4 (8.4.5, default sql_mode), SQLite 3.51.0 CLI; second derivation `python3 -c 'print(100.0*12/250)'` gives 4.8.

## sql-L1-03-arithmetic-types-q03

```yaml
id: sql-L1-03-arithmetic-types-q03
format: fill-blank
difficulty: 1
tags: [nullif, division-by-zero, portable-sql]
source: https://www.postgresql.org/docs/17/functions-conditional.html
last-verified: 2026-09-29
status: verified
```

### Stem

Fix the conversion query so zero-visit days show NULL instead of failing on PostgreSQL 17. Fill the blank with one function that runs unchanged on PostgreSQL 17, MySQL 8.4 and SQLite.

### Code

```sql
CREATE TABLE daily_funnel (day date PRIMARY KEY, visits int NOT NULL, signups int NOT NULL);
INSERT INTO daily_funnel VALUES ('2026-09-26', 250, 12), ('2026-09-27', 0, 0);
SELECT day, 100.0 * signups / ____(visits, 0) AS pct FROM daily_funnel ORDER BY day;
```

### Answer

`NULLIF` (accepted: `nullif`)

### Why

`NULLIF(value1, value2)` "returns a null value if value1 equals value2; otherwise it returns value1", so a zero divisor becomes NULL and any arithmetic with NULL yields NULL instead of an error. All three engines ship it under the same name (MySQL flow-control functions, SQLite core functions), which makes it the portable guard.

### Verified-output

```
PostgreSQL:
    day     |        pct         
------------+--------------------
 2026-09-26 | 4.8000000000000000
 2026-09-27 |               NULL
(2 rows)

MySQL:
+------------+---------+
| day        | pct     |
+------------+---------+
| 2026-09-26 | 4.80000 |
| 2026-09-27 |    NULL |
+------------+---------+
SQLite:
day         pct 
----------  ----
2026-09-26  4.8 
2026-09-27  NULL
```

docker postgres:17 (PostgreSQL 17.11, psql `\pset null NULL`), docker mysql:8.4 (8.4.5), SQLite 3.51.0 CLI (`.nullvalue NULL`), blank filled with `NULLIF`.

## sql-L1-03-arithmetic-types-q04

```yaml
id: sql-L1-03-arithmetic-types-q04
format: fill-blank
difficulty: 2
tags: [integer-division, div-operator, mysql]
source: https://dev.mysql.com/doc/refman/8.4/en/arithmetic-functions.html
last-verified: 2026-09-29
status: verified
```

### Stem

A retention report ported from PostgreSQL 17 to MySQL 8.4 now shows `3.1429` full weeks for a user active 22 days. Fill the blank with the MySQL operator that returns whole weeks, 3, as PostgreSQL's `/` did.

### Code

```sql
CREATE TABLE users (user_id int PRIMARY KEY, days_active int NOT NULL);
INSERT INTO users VALUES (1, 22), (2, 6);
SELECT user_id, days_active ____ 7 AS full_weeks FROM users ORDER BY user_id;
```

### Answer

`DIV` (accepted: `div`)

### Why

MySQL's `/` on exact values always returns a decimal (scale raised by `div_precision_increment`), so integer division needs its own operator: `DIV` "discards from the division result any fractional part to the right of the decimal point". PostgreSQL gets the same result from `/` because it truncates when both operands are integers; its function form is `div(22, 7)`.

### Verified-output

```
PostgreSQL:
 user_id | full_weeks 
---------+------------
       1 |          3
       2 |          0
(2 rows)

MySQL:
+---------+------------+
| user_id | full_weeks |
+---------+------------+
|       1 |     3.1429 |
|       2 |     0.8571 |
+---------+------------+
+---------+------------+
| user_id | full_weeks |
+---------+------------+
|       1 |          3 |
|       2 |          0 |
+---------+------------+
```

docker postgres:17 (PostgreSQL 17.11) with `days_active / 7`; docker mysql:8.4 (8.4.5) with `/` first, then `DIV`; second derivation `python3 -c 'print(round(22/7,4), 22//7)'` gives 3.1429 3.

## sql-L1-03-arithmetic-types-q05

```yaml
id: sql-L1-03-arithmetic-types-q05
format: debug-snippet
difficulty: 2
tags: [round, double-precision, numeric, cross-engine]
source: https://www.postgresql.org/docs/17/functions-math.html
last-verified: 2026-09-29
status: verified
```

### Stem

A ratings query that ran on MySQL 8.4 fails in the PostgreSQL 17 CI job with the error in the comment. Which change makes it return 4.24 and 3.50?

### Code

```sql
CREATE TABLE ratings (item_id int PRIMARY KEY, avg_score double precision NOT NULL);
INSERT INTO ratings VALUES (1, 4.236), (2, 3.5);
SELECT item_id, ROUND(avg_score, 2) AS score FROM ratings ORDER BY item_id;
-- ERROR:  function round(double precision, integer) does not exist
```

### Options

- A) `ROUND(avg_score, 2.0)`, passing the digit count as a decimal literal
- B) `ROUND(avg_score::real, 2)`, rounding a single-precision copy of the score
- C) `TRUNC(avg_score, 2)`, cutting the score to two decimal places instead
- D) `ROUND(avg_score::numeric, 2)`, rounding an exact-decimal copy of the score

### Answer

D

### Why

PostgreSQL 17 defines `round(double precision)` but only `round(v numeric, s integer)` for rounding to decimal places, and no implicit cast turns the double into numeric to find a match (the error's HINT asks for an explicit cast). MySQL's `ROUND(X, D)` accepts a DOUBLE, which is why the query ran there. Casting to `numeric` selects the existing function, and numeric rounding breaks ties away from zero.

### Why not

- A) The failing argument is the first one; `round(double precision, numeric)` does not exist either.
- B) `real` is also a float type, and there is no `round(real, integer)`.
- C) `trunc(v, s)` is also numeric-only, and it would print 4.23, not 4.24.

### Verified-output

```
PostgreSQL:
ERROR:  function round(double precision, integer) does not exist
LINE 1: SELECT item_id, ROUND(avg_score, 2) AS score FROM ratings OR...
                        ^
HINT:  No function matches the given name and argument types. You might need to add explicit type casts.
ERROR:  function round(double precision, numeric) does not exist
LINE 1: SELECT item_id, ROUND(avg_score, 2.0) AS score FROM ratings ...
                        ^
HINT:  No function matches the given name and argument types. You might need to add explicit type casts.
ERROR:  function round(real, integer) does not exist
LINE 1: SELECT item_id, ROUND(avg_score::real, 2) AS score FROM rati...
                        ^
HINT:  No function matches the given name and argument types. You might need to add explicit type casts.
ERROR:  function trunc(double precision, integer) does not exist
LINE 1: SELECT item_id, TRUNC(avg_score, 2) AS score FROM ratings OR...
                        ^
HINT:  No function matches the given name and argument types. You might need to add explicit type casts.
 item_id | score 
---------+-------
       1 |  4.24
       2 |  3.50
(2 rows)

MySQL:
+---------+-------+
| item_id | score |
+---------+-------+
|       1 |  4.24 |
|       2 |   3.5 |
+---------+-------+
```

docker postgres:17 (PostgreSQL 17.11) running the original query, then options A, B, C and D in that order; docker mysql:8.4 (8.4.5) running the original query on a `double` column.

## sql-L1-03-arithmetic-types-q06

```yaml
id: sql-L1-03-arithmetic-types-q06
format: predict-output
difficulty: 2
tags: [round, half-even, decimal-vs-double, cross-engine]
source: https://dev.mysql.com/doc/refman/8.4/en/precision-math-rounding.html
last-verified: 2026-09-29
status: verified
trap: true
```

### Stem

The review service moved from MySQL 8.4 to PostgreSQL 17 on Linux (the official docker image), and the port declared `score` as `double precision` instead of `DECIMAL(3,1)`. What does the star query show for a 2.5 score on each engine?

### Code

```sql
-- MySQL 8.4 schema
CREATE TABLE reviews (id int PRIMARY KEY, score DECIMAL(3,1) NOT NULL);
-- PostgreSQL 17 port
CREATE TABLE reviews (id int PRIMARY KEY, score double precision NOT NULL);
-- both engines
INSERT INTO reviews VALUES (1, 2.5);
SELECT id, ROUND(score) AS stars FROM reviews;
```

### Options

- A) MySQL `3`, PostgreSQL `2`
- B) MySQL `3`, PostgreSQL `3`
- C) MySQL `2`, PostgreSQL `2`
- D) MySQL `2`, PostgreSQL `3`

### Answer

A

### Why

The tie rule follows the type, not the engine. For exact values MySQL's `ROUND()` rounds half away from zero, so DECIMAL 2.5 becomes 3. PostgreSQL's `double precision` rounds ties "to the nearest even number" on most machines, so 2.5 becomes 2 (MySQL does the same for a DOUBLE: its manual shows `ROUND(25E-1)` returning 2).

### Why not

- B) Expects school rounding everywhere; that holds only for exact types such as DECIMAL and `numeric`.
- C) Applies half-to-even to MySQL too, but the MySQL column is DECIMAL, an exact type.
- D) Swaps the engines' tie rules; the float column is the one on PostgreSQL.

### Verified-output

```
PostgreSQL:
 id | stars 
----+-------
  1 |     2
(1 row)

MySQL:
+----+-------+
| id | stars |
+----+-------+
|  1 |     3 |
+----+-------+
```

docker postgres:17 (PostgreSQL 17.11, aarch64) with the `double precision` table; docker mysql:8.4 (8.4.5) with the `DECIMAL(3,1)` table; second derivation in python: `Decimal('2.5').quantize(Decimal('1'), ROUND_HALF_UP)` gives 3, `round(2.5)` (half-even) gives 2.

## sql-L1-03-arithmetic-types-q07

```yaml
id: sql-L1-03-arithmetic-types-q07
format: what-breaks
difficulty: 2
tags: [integer-overflow, strict-mode, cross-engine]
source: https://dev.mysql.com/doc/refman/8.4/en/out-of-range-and-overflow.html
last-verified: 2026-09-29
status: verified
```

### Stem

A migration test bumps a hit counter that already sits at the 32-bit maximum on PostgreSQL 17, SQLite and MySQL 8.4 with its default sql_mode. What does the UPDATE do on each engine?

### Scenario

```sql
CREATE TABLE counters (name varchar(20) PRIMARY KEY, hits int NOT NULL);
INSERT INTO counters VALUES ('home', 2147483647);
UPDATE counters SET hits = hits + 1 WHERE name = 'home';
SELECT name, hits FROM counters;
```

### Options

- A) All three engines store 2147483648, because the addition itself runs in 64-bit arithmetic
- B) All three engines wrap the counter to -2147483648, the way a 32-bit int overflows in C
- C) PostgreSQL and MySQL reject it with an out-of-range error; SQLite stores 2147483648
- D) PostgreSQL rejects it; MySQL clips the value to 2147483647; SQLite stores 2147483648

### Answer

C

### Why

PostgreSQL's `integer` holds -2147483648 to +2147483647 and "attempts to store values outside of the allowed range will result in an error". MySQL computes `hits + 1` in BIGINT, but storing 2147483648 into an INT column under the default strict mode is error 1264 and the row stays unchanged. SQLite ignores the declared width: an INTEGER value is stored in up to 8 bytes, so it keeps 2147483648.

### Why not

- A) True of MySQL's arithmetic step and of SQLite, but MySQL still range-checks the INT column on assignment.
- B) Carries C's two's-complement overflow into SQL; none of the three engines wraps silently.
- D) Clipping to the column maximum is MySQL's behavior with strict mode off, which is not the 8.4 default.

### Verified-output

```
PostgreSQL:
ERROR:  integer out of range
 name |    hits    
------+------------
 home | 2147483647
(1 row)

MySQL:
ERROR 1264 (22003) at line 3: Out of range value for column 'hits' at row 1
+------+------------+
| name | hits       |
+------+------------+
| home | 2147483647 |
+------+------------+
SQLite:
name  hits      
----  ----------
home  2147483648
```

docker postgres:17 (PostgreSQL 17.11), docker mysql:8.4 (8.4.5, default sql_mode with STRICT_TRANS_TABLES), SQLite 3.51.0 CLI; second derivation `python3 -c 'print(2**31-1, 2**31)'` gives 2147483647 2147483648.

## sql-L1-03-arithmetic-types-q08

```yaml
id: sql-L1-03-arithmetic-types-q08
format: predict-output
difficulty: 2
tags: [numeric-literals, floating-point, cross-engine]
source: https://dev.mysql.com/doc/refman/8.4/en/precision-math-examples.html
last-verified: 2026-09-29
status: verified
trap: true
```

### Stem

A shared test asserts `0.1 + 0.2 = 0.3` against every engine the app supports, and CI goes red. What does each engine return?

### Code

```sql
SELECT 0.1 + 0.2 = 0.3 AS exact;
```

### Options

- A) PostgreSQL `f`, MySQL `0`, SQLite `0`
- B) PostgreSQL `t`, MySQL `1`, SQLite `0`
- C) PostgreSQL `t`, MySQL `0`, SQLite `0`
- D) PostgreSQL `f`, MySQL `1`, SQLite `0`

### Answer

B

### Why

A literal with a decimal point is exact in PostgreSQL ("always initially presumed to be type numeric") and in MySQL (an exact-value DECIMAL literal; the manual's own example `SELECT (.1 + .2) = .3` returns 1). SQLite treats any literal with a decimal point as a floating point literal, and 0.1 + 0.2 in binary floating point is 0.30000000000000004.

### Why not

- A) Assumes every engine reads `0.1` as a binary float, as most programming languages do.
- C) Treats MySQL literals as DOUBLE; only scientific notation such as `.1E0` is approximate in MySQL.
- D) Treats PostgreSQL literals as `double precision`; without a cast they start as `numeric`.

### Verified-output

```
PostgreSQL:
 exact 
-------
 t
(1 row)

MySQL:
+-------+
| exact |
+-------+
|     1 |
+-------+
SQLite:
exact
-----
0    
```

docker postgres:17 (PostgreSQL 17.11), docker mysql:8.4 (8.4.5), SQLite 3.51.0 CLI; second derivation in python: `0.1 + 0.2 == 0.3` is False, `Decimal('0.1') + Decimal('0.2') == Decimal('0.3')` is True.

## sql-L1-03-arithmetic-types-q09

```yaml
id: sql-L1-03-arithmetic-types-q09
format: predict-output
difficulty: 2
tags: [decimal-scale, rounding, sqlite-affinity, cross-engine]
source: https://dev.mysql.com/doc/refman/8.4/en/precision-math-rounding.html
last-verified: 2026-09-29
status: verified
```

### Stem

A product import writes a price of `19.999` into a `DECIMAL(5,2)` column on PostgreSQL 17, SQLite and MySQL 8.4 with its default sql_mode, and MySQL reports the insert shown in the comment. What does `SELECT price` return afterwards?

### Code

```sql
CREATE TABLE products (sku varchar(10) PRIMARY KEY, price DECIMAL(5,2) NOT NULL);
INSERT INTO products VALUES ('mug', 19.999);
-- MySQL: Query OK, 1 row affected, 1 warning
SELECT sku, price FROM products;
```

### Options

- A) PostgreSQL `19.99`, MySQL `19.99`, SQLite `19.99`
- B) PostgreSQL `20.00`, MySQL `20.00`, SQLite `20.00`
- C) PostgreSQL `20.00`, MySQL `19.99`, SQLite `19.999`
- D) PostgreSQL `20.00`, MySQL `20.00`, SQLite `19.999`

### Answer

D

### Why

PostgreSQL rounds a value with too many fractional digits to the declared scale, and MySQL uses "round half away from zero" for inserts into a DECIMAL column (with note 1265 "Data truncated", even though the value was rounded). SQLite ignores the "(5,2)": numeric arguments after a type name are not enforced, and DECIMAL only gives the column NUMERIC affinity, so 19.999 is stored as is.

### Why not

- A) Truncation is what the word "truncated" suggests, but both server engines round to the declared scale.
- B) Credits SQLite with enforcing the declared scale, which it ignores.
- C) Reads the MySQL warning, note 1265 "Data truncated", literally; the stored value is rounded all the same.

### Verified-output

```
PostgreSQL:
 sku | price 
-----+-------
 mug | 20.00
(1 row)

MySQL:
Note (Code 1265): Data truncated for column 'price' at row 1
+-----+-------+
| sku | price |
+-----+-------+
| mug | 20.00 |
+-----+-------+
SQLite:
sku  price 
---  ------
mug  19.999
--- MySQL interactive client, same INSERT, then SHOW WARNINGS:
mysql> INSERT INTO products VALUES ('mug', 19.999);
Query OK, 1 row affected, 1 warning (0.01 sec)

mysql> SHOW WARNINGS;
+-------+------+--------------------------------------------+
| Level | Code | Message                                    |
+-------+------+--------------------------------------------+
| Note  | 1265 | Data truncated for column 'price' at row 1 |
+-------+------+--------------------------------------------+
1 row in set (0.00 sec)
```

docker postgres:17 (PostgreSQL 17.11), docker mysql:8.4 (8.4.5), SQLite 3.51.0 CLI; second derivation `Decimal('19.999').quantize(Decimal('0.01'), ROUND_HALF_UP)` gives 20.00.

## sql-L1-03-arithmetic-types-q10

```yaml
id: sql-L1-03-arithmetic-types-q10
format: debug-snippet
difficulty: 2
tags: [cast, truncation, sqlite, cross-engine]
source: https://www.sqlite.org/lang_expr.html
last-verified: 2026-09-29
status: verified
```

### Stem

The API on PostgreSQL 17 buckets a 4.6-day average as 5, but the app's SQLite cache shows 4 for the same user with the expression below. Which rewrite makes the app's bucket an INTEGER, 5 for 4.6 and 4 for 4.2, like the API?

### Code

```sql
-- app cache, SQLite 3.51
CREATE TABLE streaks (user_id INTEGER PRIMARY KEY, avg_days REAL NOT NULL);
INSERT INTO streaks VALUES (1, 4.6), (2, 4.2);
SELECT user_id, CAST(avg_days AS INTEGER) AS bucket FROM streaks ORDER BY user_id;
```

### Options

- A) `CAST(round(avg_days) AS INTEGER)`, rounding first and casting the result
- B) `round(avg_days)`, SQLite's round with the digits argument left at its default of 0
- C) `CAST(round(avg_days, 1) AS INTEGER)`, rounding to one place before the cast
- D) `CAST(avg_days AS DECIMAL(10,0))`, a decimal type with zero fraction digits

### Answer

A

### Why

In SQLite "a cast of a REAL value into an INTEGER results in the integer between the REAL value and zero that is closest to the REAL value", so 4.6 becomes 4. PostgreSQL rounds when it casts `numeric` to `integer`, which is why the API shows 5 (reproduced below). Rounding first with `round()` gives 5.0, and the cast then keeps 5.

### Why not

- B) Rounds correctly, but SQLite's round "returns a floating-point value", so the bucket is the REAL 5.0, not an INTEGER.
- C) Rounding to one place leaves 4.6 as 4.6, and the cast then drops the fraction toward zero, giving 4.
- D) SQLite ignores the "(10,0)", and "casting a REAL or INTEGER value to NUMERIC is a no-op", so 4.6 stays 4.6.

### Verified-output

```
PostgreSQL:
 user_id | bucket 
---------+--------
       1 |      5
       2 |      4
(2 rows)

SQLite:
user_id  bucket  type   
-------  ------  -------
1        4       integer
2        4       integer
user_id  bucket  type
-------  ------  ----
1        5.0     real
2        4.0     real
user_id  bucket  type   
-------  ------  -------
1        4       integer
2        4       integer
user_id  bucket  type
-------  ------  ----
1        4.6     real
2        4.2     real
user_id  bucket  type   
-------  ------  -------
1        5       integer
2        4       integer
```

docker postgres:17 (PostgreSQL 17.11) with `avg_days numeric` and `CAST(avg_days AS INTEGER)`; SQLite 3.51.0 CLI running the original expression, then options B, C, D and A in that order, each with `typeof()` of the same expression as `type`; option C ran in a separate SQLite 3.51.0 session on the same two rows.

## sql-L1-03-arithmetic-types-q11

```yaml
id: sql-L1-03-arithmetic-types-q11
format: debug-snippet
difficulty: 2
tags: [division-by-zero, strict-mode, sql-mode, mysql]
source: https://dev.mysql.com/doc/refman/8.4/en/sql-mode.html
last-verified: 2026-09-29
status: verified
```

### Stem

In the MySQL 8.4 console the conversion query returns NULL for the zero-visit day, but the nightly job that wraps it in INSERT ... SELECT fails on the same server with the error below. Why does the same division behave differently?

### Code

```sql
CREATE TABLE daily_funnel (day date PRIMARY KEY, visits int NOT NULL, signups int NOT NULL);
CREATE TABLE daily_rate (day date PRIMARY KEY, pct decimal(7,2) NULL);
INSERT INTO daily_funnel VALUES ('2026-09-26', 250, 12), ('2026-09-27', 0, 0);
INSERT INTO daily_rate (day, pct)
SELECT day, 100 * signups / visits FROM daily_funnel;
-- ERROR 1365 (22012): Division by 0
```

### Options

- A) `STRICT_TRANS_TABLES` with `NO_ZERO_IN_DATE`: together they reject the zero in `visits` on writes
- B) `STRICT_TRANS_TABLES` with `ERROR_FOR_DIVISION_BY_ZERO`: together they make it an error on writes
- C) `ERROR_FOR_DIVISION_BY_ZERO` alone, without strict mode: it makes it an error on writes
- D) `STRICT_TRANS_TABLES` alone, on the `decimal(7,2)` column: it rejects the extra digits of 4.8000

### Answer

B

### Why

With `ERROR_FOR_DIVISION_BY_ZERO` and strict mode both enabled, as in the 8.4 default `sql_mode`, "division by zero produces an error" for data-change statements, while "for SELECT, division by zero returns NULL" with a warning. The job's INSERT is a data-change statement, so it aborts and writes no rows. Guard the divisor with `NULLIF(visits, 0)` rather than relaxing `sql_mode`; the manual marks `ERROR_FOR_DIVISION_BY_ZERO` as deprecated, to be folded into strict mode.

### Why not

- A) `NO_ZERO_IN_DATE` governs dates "in which the year part is nonzero but the month or day part is 0", not zero numbers; with only these two modes the run below writes both rows.
- C) With the mode enabled but strict mode off, "division by zero inserts NULL and produces a warning"; the run below writes both rows.
- D) Extra fractional digits are rounded to the column's scale, not rejected; inserting only the 2026-09-26 row succeeds and stores 4.80.

### Verified-output

```
--- console SELECT:
+------------+--------+
| day        | pct    |
+------------+--------+
| 2026-09-26 | 4.8000 |
| 2026-09-27 |   NULL |
+------------+--------+
Warning (Code 1365): Division by 0
--- job INSERT ... SELECT:
ERROR 1365 (22012) at line 1: Division by 0
--- rows:
+--------------+
| rows_written |
+--------------+
|            0 |
+--------------+
--- Why not A: SET SESSION sql_mode = 'STRICT_TRANS_TABLES,NO_ZERO_IN_DATE', then the INSERT ... SELECT and SELECT day, pct FROM daily_rate
Warning (Code 3135): 'NO_ZERO_DATE', 'NO_ZERO_IN_DATE' and 'ERROR_FOR_DIVISION_BY_ZERO' sql modes should be used with strict mode. They will be merged with strict mode in a future release.
+------------+------+
| day        | pct  |
+------------+------+
| 2026-09-26 | 4.80 |
| 2026-09-27 | NULL |
+------------+------+
--- Why not C: SET SESSION sql_mode = 'ERROR_FOR_DIVISION_BY_ZERO', then the same two statements
Warning (Code 3135): 'NO_ZERO_DATE', 'NO_ZERO_IN_DATE' and 'ERROR_FOR_DIVISION_BY_ZERO' sql modes should be used with strict mode. They will be merged with strict mode in a future release.
Warning (Code 1365): Division by 0
+------------+------+
| day        | pct  |
+------------+------+
| 2026-09-26 | 4.80 |
| 2026-09-27 | NULL |
+------------+------+
--- Why not D: default sql_mode, INSERT ... SELECT ... WHERE visits > 0, then the same SELECT
+------------+------+
| day        | pct  |
+------------+------+
| 2026-09-26 | 4.80 |
+------------+------+
```

docker mysql:8.4 (8.4.5, default sql_mode `ONLY_FULL_GROUP_BY,STRICT_TRANS_TABLES,NO_ZERO_IN_DATE,NO_ZERO_DATE,ERROR_FOR_DIVISION_BY_ZERO,NO_ENGINE_SUBSTITUTION`), each part sent by a separate `mysql` client call against the same database; the rows part ran `SELECT COUNT(*) AS rows_written FROM daily_rate`; each Why-not part ran on the same server in a fresh database with the same three setup statements.

## sql-L1-03-arithmetic-types-q12

```yaml
id: sql-L1-03-arithmetic-types-q12
format: debug-snippet
difficulty: 2
tags: [unsigned, subtraction, overflow, mysql]
source: https://dev.mysql.com/doc/refman/8.4/en/out-of-range-and-overflow.html
last-verified: 2026-09-29
status: verified
trap: true
```

### Stem

The available-stock report on MySQL 8.4 fails once reservations exceed stock for one SKU. Which change makes it list 2 for A1 and -2 for B2?

### Code

```sql
CREATE TABLE stock (sku varchar(10) PRIMARY KEY, on_hand INT UNSIGNED NOT NULL, reserved INT UNSIGNED NOT NULL);
INSERT INTO stock VALUES ('A1', 5, 3), ('B2', 2, 4);
SELECT sku, on_hand - reserved AS available FROM stock ORDER BY sku;
-- ERROR 1690 (22003): BIGINT UNSIGNED value is out of range in '(`shop`.`stock`.`on_hand` - `shop`.`stock`.`reserved`)'
```

### Options

- A) Replace the expression with `CAST(on_hand AS SIGNED) - reserved`
- B) Replace the expression with `CAST(on_hand - reserved AS SIGNED)`
- C) Run `SET SESSION sql_mode = ''` before the report query
- D) Replace it with `CAST(on_hand AS SIGNED) - CAST(reserved AS SIGNED)`

### Answer

D

### Why

"Subtraction between integer values, where one is of type UNSIGNED, produces an unsigned result by default", and -2 has no unsigned representation, so MySQL raises error 1690. Only when both operands are signed does the subtraction run in signed BIGINT. PostgreSQL and SQLite have no unsigned integer types, which is why this report never failed there.

### Why not

- A) One remaining UNSIGNED operand still makes the result unsigned; the run fails with the same error 1690.
- B) The cast applies to the result, but the unsigned subtraction inside it fails first with the same error 1690.
- C) The manual's own example fails with `sql_mode = ''`; the unsigned result is not a strict-mode check.

### Verified-output

```
ERROR 1690 (22003) at line 3: BIGINT UNSIGNED value is out of range in '(`shop`.`stock`.`on_hand` - `shop`.`stock`.`reserved`)'
ERROR 1690 (22003) at line 4: BIGINT UNSIGNED value is out of range in '(cast(`shop`.`stock`.`on_hand` as signed) - `shop`.`stock`.`reserved`)'
ERROR 1690 (22003) at line 5: BIGINT UNSIGNED value is out of range in '(`shop`.`stock`.`on_hand` - `shop`.`stock`.`reserved`)'
+-----+-----------+
| sku | available |
+-----+-----------+
| A1  |         2 |
| B2  |        -2 |
+-----+-----------+
ERROR 1690 (22003) at line 8: BIGINT UNSIGNED value is out of range in '(`shop`.`stock`.`on_hand` - `shop`.`stock`.`reserved`)'
```

docker mysql:8.4 (8.4.5), database `shop`, one script: lines 1-3 are the snippet, line 4 option A, line 5 option B, line 6 option D, lines 7-8 option C (`SET SESSION sql_mode = ''`, then the SELECT).
