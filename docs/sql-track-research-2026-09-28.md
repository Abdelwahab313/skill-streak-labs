---
title: SQL track research and proof of concept
status: proposal (grooming input, not approved)
created: 2026-09-28
---

# SQL track: research, proposal and 12 sample questions

Grooming input for a possible `sql` track: SQL query writing across PostgreSQL, MySQL and
SQLite, with every stem set in a job moment. Nothing here is content yet. Per CLAUDE.md the
owner grills this before any lesson file exists, and the 12 samples live only in this doc.

Evidence labels used throughout:

- **verified (run)**: reproduced on this host on 2026-09-28 with docker `postgres:17`
  (PostgreSQL 17.11), docker `mysql:8.4` (8.4.5), and SQLite 3.51.0 (python3 `sqlite3` and
  `/usr/bin/sqlite3`).
- **verified (doc)**: the sentence was read in the raw page text on 2026-09-28, fetched with
  a plain HTTP client and grepped, not summarised by a model.
- **assumed**: not opened or not run. It is stated as open.

Why SQL, as demand: SQL is used by 61.3% of professional developers; among databases,
PostgreSQL 58.2%, MySQL 39.6%, SQLite 36.9%, Microsoft SQL Server 30.9% (verified (doc),
https://survey.stackoverflow.co/2025/technology, "Professional Developers" tabs).

## 1. Overlap map

What the bank already tests on query writing, from reading the stems of every lesson below
on 2026-09-28. The `sql` track must not restate these facts. It adds (a) cross-engine
divergence and (b) job-moment framing of query bugs.

| Existing lesson | What it already tests (query side) | Consequence for `sql` |
| --- | --- | --- |
| postgres-L1-01-select-basics | LIMIT without ORDER BY, PG NULL sort position (q02), DISTINCT ON fill-blank (q03), alias scope, ILIKE, logical clause order | PG NULL ordering and DISTINCT ON are covered. `sql` tests only the MySQL/SQLite contrast, and cross-lists q02/q03 |
| postgres-L1-02-joins | LEFT JOIN turned inner by WHERE (q05), NATURAL JOIN breakage, USING vs ON, LATERAL, join row counts | Do not re-author LEFT-JOIN-in-WHERE. Cross-list q05 |
| postgres-L1-03-ddl-data-types | text/varchar/char, varchar overflow, identity, serial, timestamptz storage (q07), numeric for money | Time zones: `sql` adds only the MySQL TIMESTAMP vs DATETIME contrast |
| postgres-L1-05-constraints-keys | FK actions, UNIQUE with NULLs, NULLS NOT DISTINCT, CHECK with NULL (q07) | NULL-vs-CHECK is covered |
| postgres-L2-01-aggregates-grouping | count(*) vs count(col), sum of no rows, WHERE vs HAVING, FILTER, PG GROUP BY error (q07), string_agg | The PG error is covered. `sql` sample Q3 tests the SQLite/MySQL contrast, which is not covered |
| postgres-L2-02-subqueries-ctes | CTE inlining, WITH RECURSIVE fill-blank and order-steps, NOT IN with NULL (q04), EXISTS, data-modifying CTEs | NOT IN is covered (cross-list q04). Cycle handling and the MySQL recursion limit are new |
| postgres-L2-04-window-functions | OVER vs GROUP BY, rank, frames, lag, named windows, dense_rank for top-N ties (q11) | Ranking functions are covered as definitions. Gaps-and-islands and streaks are new |
| postgres-L2-08-json-jsonb | json vs jsonb, operators, GIN | Out of scope for `sql` v1 |
| postgres-BR-01-schema-tradeoffs | UUIDv4 PK, jsonb EAV, enums, surrogate keys, timestamptz, counters, soft-delete partial unique | Schema design stays in postgres. `sql` BR is about engine migration and report correctness |
| postgres-L2-03-indexes-basics, L3-01, L4-01, L4-04 | Expression index for `lower(email)` (L2-03 q07), EXPLAIN ANALYZE, planner, GIN/BRIN/partial | PG plan reading is covered. `sql` adds only MySQL/SQLite plan reading |
| postgres-L2-05-isolation-levels, L3-07 | PG default READ COMMITTED, REPEATABLE READ 40001, locking | Covered |
| data-intensive-BR-02-isolation-level-defense | q04: a PG-to-MySQL port loses updates at InnoDB REPEATABLE READ | The cross-engine isolation fact is covered. Cross-list; do not re-author |
| backend-engineering-L1-03-indexes-and-queries | Composite index order, unused indexes, `LIKE '%x%'`, FK index on delete | Sargability is covered on PG. Cross-list |
| backend-engineering-L2-01-pagination-strategies | Offset vs keyset, tie-breaking cursors, row-value comparison | Keyset pagination is fully covered. Cross-list, never re-author |
| backend-engineering-L3-05-n-plus-one-queries | N+1, batching, `IN` placeholder limits, bulk INSERT (q07) | Covered |

Cross-list mechanics (verified (doc), `content/SCHEMA.md:177`): `also` sits on the
question in its home track, so pulling an existing postgres question into a `sql` lesson
means adding `also: [sql-…]` to a shipped, frozen track. That is a metadata edit to a frozen
track under ADR-0003 (open question 5).

## 2. Source pools

All URLs below were opened on 2026-09-28. "Seeds" names the job-moment stems each pool
supports.

| Source | What it seeds | Verified |
| --- | --- | --- |
| PostgreSQL wiki "Don't Do This", https://wiki.postgresql.org/wiki/Don't_Do_This | NOT IN, BETWEEN with timestamps, upper-case identifiers, timestamp without time zone, char(n), money, serial | yes (doc): sections "Don't use NOT IN", "Don't use BETWEEN (especially with timestamps)", "Don't use upper case table or column names" |
| PostgreSQL 17 manual: functions-math, functions-string, queries-table-expressions, queries-with, queries-order, sql-insert, sql-select, sql-merge, functions-window, citext, collation, transaction-iso (all https://www.postgresql.org/docs/17/…) | Integer division, concat vs `\|\|`, join cardinality, recursive CTE cycles and the LIMIT trick, NULLS LAST default, ON CONFLICT and EXCLUDED, cardinality violation, WITH TIES, MERGE, dense_rank, citext, nondeterministic collations, READ COMMITTED default | yes (doc), sentences quoted in the samples' Why |
| PostgreSQL 18 release notes, https://www.postgresql.org/docs/release/18.0/ | "After upgrade" stems: "Allow LIKE with nondeterministic collations … These used to generate an error." | yes (doc) |
| PostgreSQL SQL conformance appendix, https://www.postgresql.org/docs/17/features.html | Free stand-in for the ISO text: names ISO/IEC 9075:2023 and lists supported feature ids | yes (doc) |
| pgsql-bugs archive, https://www.postgresql.org/list/pgsql-bugs/ | Real "this query changed" reports | reachable (HTTP 200). No thread read, so no stem is seeded from it yet |
| MySQL 8.4 manual: group-by-handling, sql-mode, type-conversion, arithmetic-functions, string-functions, update, delete, subquery-restrictions, insert-on-duplicate, with, working-with-null, datetime, charset-unicode-sets, innodb-transaction-isolation-levels, innodb-online-ddl-operations, identifier-case-sensitivity, problems (https://dev.mysql.com/doc/refman/8.4/en/…) | ONLY_FULL_GROUP_BY and "free to choose any value", `\|\|` as OR, string-vs-number compares as double, `/` scale from div_precision_increment, CONCAT with NULL, left-to-right UPDATE, error 1093, VALUES() deprecation and row alias, multiple unique keys in upserts, cte_max_recursion_depth 1000, NULLs first on ASC, TIMESTAMP tz conversion, `_ai_ci` accent-insensitivity, REPEATABLE READ default, INSTANT DDL default, lower_case_table_names | yes (doc) |
| MySQL 8.4 "Problems and Common Errors", https://dev.mysql.com/doc/refman/8.4/en/problems.html | Index of query-side pitfalls: "Problems with NULL Values", "Problems Using DATE Columns", "Case Sensitivity in String Searches", "Problems with Floating-Point Values" | yes (doc), table of contents read; sub-pages not yet opened |
| MySQL 8.0 "What Is New", https://dev.mysql.com/doc/refman/8.0/en/mysql-nutshell.html | Version-shift stems: "Queries that previously relied on GROUP BY sorting may produce results that differ from previous MySQL versions" | yes (doc) |
| MySQL release notes, https://dev.mysql.com/doc/relnotes/mysql/8.4/en/ | Would seed per-patch behaviour changes | **no**: HTTP 403 to the fetch client (section 8) |
| SQLite "Quirks, Caveats, and Gotchas", https://www.sqlite.org/quirks.html | Flexible typing, FK enforcement off by default, NULLs in PRIMARY KEY, bare columns in aggregates, `1='1'` is false, AUTOINCREMENT differs from MySQL, comma-join precedence | yes (doc) |
| SQLite datatype3, lang_select (§2.5 bare columns), foreignkeys, stricttables, omitted, release log 3.39.0 (https://www.sqlite.org/…) | "STRING has an affinity of NUMERIC, not TEXT", the min()/max() bare-column rule, `PRAGMA foreign_keys` per connection, STRICT since 3.37.0, RIGHT/FULL JOIN only since 3.39.0 | yes (doc) |
| SQL Server T-SQL docs | Would seed MERGE and SQL Server divergences | not used: engine excluded (section 5, pins) |
| Sakila sample DB, https://dev.mysql.com/doc/sakila/en/sakila-license.html | Realistic rental schema | yes (doc): "sakila-schema.sql and sakila-data.sql files are licensed under the New BSD license"; the documentation is "not licensed under an open license" |
| MySQL employees DB, https://dev.mysql.com/doc/employee/en/employees-license.html | HR schema with date ranges | yes (doc): "Creative Commons Attribution-Share Alike 3.0 Unported". Share-alike, so do not copy rows into content |
| Chinook, https://github.com/lerocha/chinook-database and its LICENSE.md | One schema shipped for SQL Server, Oracle, MySQL, PostgreSQL, SQLite, DB2: a ready cross-engine fixture | yes (doc): MIT ("Permission is hereby granted, free of charge") |
| TPC-H, https://www.tpc.org/tpch/ | "a suite of business oriented ad-hoc queries": report-style stems | page yes (doc); spec PDF reachable (HTTP 200), licence terms **not read** |
| ISO/IEC 9075 (SQL:2023), https://www.iso.org/standard/76583.html | Standard wording | **no**: HTTP 403 and paywalled. Cite the PG conformance appendix and MySQL "MySQL Differences from Standard SQL" instead |
| modern-sql.com, use-the-index-luke.com | Cross-engine support matrices; indexing explanations | pages opened (doc). Classification below |

**Author-run reference sites (owner decides).** Both are written by one person, Markus
Winand ("Markus Winand provides insights into SQL and shows how different systems support it
at modern-sql.com. Previously he made use-the-index-luke.com", verified (doc),
https://modern-sql.com/). use-the-index-luke.com is "the free web-edition of my book SQL
Performance Explained" (verified (doc)). Neither is vendor documentation, a spec or an RFC, so
under AUTHORING rule 1 they sit with blogs. They are better than blogs: modern-sql.com
publishes per-engine test matrices with engine versions (for example its `concat()` NULL
table, https://modern-sql.com/concept/null, which matches the MySQL/PostgreSQL behaviour
reproduced for Q2). **Recommendation: allowed as a lead for finding divergences, never as the
`source` field.** Every key fact is then re-sourced to engine docs or reproduced.

## 3. Scenario catalogue

Level is the proposed lesson level. "Engines" names where behaviour differs (`all` = same on
PG 17, MySQL 8.4 and SQLite 3.51). Status: R = verified (run) 2026-09-28, D = verified (doc)
2026-09-28, A = assumed, X = already in the bank (cross-list).

| # | Job moment | Mechanism | Engines | Lvl | Format | Source | Status |
| --- | --- | --- | --- | :---: | --- | --- | :---: |
| 1 | Shipped-revenue tile is 16000; ledger says 11000 | Join fan-out: one output row per matching pair | all | L2 | debug-snippet | https://www.postgresql.org/docs/17/queries-table-expressions.html | R (sample Q4) |
| 2 | Conversion tile reads 0 after moving to PG | Integer `/` truncates on PG and SQLite; MySQL returns decimal with scale +4 | PG=SQLite≠MySQL | L1 | predict-output | functions-math; MySQL arithmetic-functions | R (Q1) |
| 3 | Nightly ratio job crashes after the port | Division by zero: PG error; MySQL `SELECT` returns NULL; SQLite NULL | PG≠MySQL=SQLite | L1 | predict-output | MySQL sql-mode ("For SELECT, division by zero returns NULL") | R |
| 4 | Users without a middle name show a blank name | MySQL `CONCAT` returns NULL on any NULL arg; PG `concat` ignores NULLs | PG≠MySQL | L1 | debug-snippet | MySQL string-functions; PG functions-string | R (Q2) |
| 5 | Ported display-name query prints 0 for everyone | MySQL `\|\|` is OR (deprecated synonym, warning 1287) unless PIPES_AS_CONCAT | MySQL≠PG=SQLite | L1 | predict-output | MySQL sql-mode PIPES_AS_CONCAT | R |
| 6 | Integration tests on SQLite pass; CI on PG fails | SQLite bare columns take values from the max() row; PG and MySQL 8.4 reject | SQLite≠PG=MySQL | L2 | what-breaks | https://www.sqlite.org/lang_select.html §2.5 | R (Q3) |
| 7 | Report values change run to run on a legacy MySQL | ONLY_FULL_GROUP_BY off: "server is free to choose any value from each group" | MySQL config | L2 | debug-snippet | MySQL group-by-handling | D |
| 8 | Report order changed after the MySQL 5.7 to 8.0 upgrade | GROUP BY no longer sorts implicitly | MySQL version | L3 | version-shift (schema 2) or mcq | MySQL 8.0 mysql-nutshell | D |
| 9 | "Users who never ordered" returns nothing | NOT IN with a NULL in the subquery | all | L1 | predict-output | PG wiki Don't Do This | X postgres-L2-02-subqueries-ctes-q04 |
| 10 | "All users with their 2025 orders" drops users | WHERE on the right table turns LEFT JOIN inner | all | L1 | debug-snippet | queries-table-expressions | X postgres-L1-02-joins-q05 |
| 11 | September revenue misses the 30th after midnight | BETWEEN is closed; a date literal means 00:00 | all | L1 | predict-output | PG wiki Don't Do This | R (2 of 3 rows on PG and MySQL) |
| 12 | Leaderboard shows unfinished runs first on MySQL, last on PG | NULL sort position on ASC: PG last, MySQL and SQLite first | PG≠MySQL=SQLite | L1 | predict-output | PG queries-order; MySQL working-with-null | R (PG `1,2,NULL`; MySQL, SQLite `NULL,1,2`); PG half X postgres-L1-01-select-basics-q02 |
| 13 | "Top 3 sellers" hides the tied 4th | `FETCH FIRST n ROWS WITH TIES` exists on PG; MySQL 8.4 is a syntax error | PG≠MySQL | L2 | fill-blank | PG sql-select | R (MySQL 1064) |
| 14 | Dedupe keeps two "latest" rows per email | rank() keeps ties; row_number() picks one | all | L2 | predict-output | PG functions-window | A (not run) |
| 15 | DISTINCT ON dedupe must also run on self-hosted MySQL | DISTINCT ON is PG-only (MySQL 1064); portable form is row_number() | PG≠MySQL | L2 | debug-snippet | PG sql-select | R; PG half X postgres-L1-01-select-basics-q03 |
| 16 | Duplicate-cleanup DELETE fails on MySQL | Error 1093; a materialised derived table is the documented exception | MySQL≠PG | L2 | debug-snippet | MySQL subquery-restrictions, delete | R (NOT EXISTS, FOR UPDATE, sql_mode all still 1093; derived table and CTE succeed) |
| 17 | "Latest 5 per customer" IN-subquery fails on MySQL | `LIMIT` inside `IN (subquery)`: error 1235 | MySQL≠PG | L2 | debug-snippet | MySQL subquery-restrictions | R |
| 18 | Fix script swaps first/last names; MySQL writes the same name twice | MySQL single-table UPDATE assigns left to right | MySQL≠PG=SQLite | L2 | predict-output | MySQL update | R (sample Q9) |
| 19 | Page-view upsert port | `EXCLUDED` (PG) vs row alias `AS new` (MySQL); `VALUES()` deprecated, warning 1287 | PG≠MySQL | L2 | cloze-config | PG sql-insert; MySQL insert-on-duplicate | R (Q6) |
| 20 | Batch upsert fails the night two servers report the same key | PG `ON CONFLICT DO UPDATE` may not touch a row twice; MySQL applies both | PG≠MySQL | L3 | what-breaks | PG sql-insert | R (Q8) |
| 21 | Upsert on a table with two unique keys updates the "wrong" row | MySQL updates only one row; "avoid … multiple unique indexes" | MySQL | L4 | what-breaks | MySQL insert-on-duplicate | D |
| 22 | Sync job moves to `MERGE` | PG 15+ MERGE semantics vs ON CONFLICT | PG | L3 | mcq | PG sql-merge | D (definition only; race behaviour A) |
| 23 | Password reset accepts `{"token": 0}` | String vs number compares as double; leading digits kept | MySQL≠PG≠SQLite | L3 | predict-output | MySQL type-conversion | R (Q7) |
| 24 | Phone lookup does a full scan despite its index | String column compared with a number cannot use the index | MySQL | L3 | read EXPLAIN | MySQL type-conversion ("cannot use an index on the column") | D (EXPLAIN output not captured: A) |
| 25 | Login search slow after `WHERE lower(email) = ?` | A function on the column needs an expression index | PG, MySQL | L3 | debug-snippet | PG indexes | X postgres-L2-03-indexes-basics-q07, backend-engineering-L1-03 |
| 26 | Zip codes lose their leading zero in the mobile cache | SQLite `STRING` gives NUMERIC affinity | SQLite | L2 | debug-snippet | https://www.sqlite.org/datatype3.html | R (Q5) |
| 27 | Orphan order rows in the device DB | SQLite FK enforcement off unless `PRAGMA foreign_keys = ON` per connection | SQLite | L2 | what-breaks | https://www.sqlite.org/foreignkeys.html | R (orphan insert accepted; `PRAGMA foreign_keys` = 0) |
| 28 | Duplicate NULL primary keys in a SQLite table | Non-INTEGER PRIMARY KEY columns accept NULL (historical bug) | SQLite | L2 | predict-output | quirks.html §5 | D |
| 29 | Cache lookup `WHERE id = '1'` misses on the device | SQLite `1='1'` is false; PG and MySQL say true | SQLite≠PG=MySQL | L2 | predict-output | quirks.html §13 | R (PG `t`, MySQL `1`, SQLite `0`) |
| 30 | `RIGHT JOIN` fails on older phones | SQLite added RIGHT and FULL OUTER JOIN in 3.39.0 | SQLite version | L3 | version-shift | https://www.sqlite.org/releaselog/3_39_0.html | D |
| 31 | Review streak badge shows 4 days across a gap | Gaps-and-islands needs dense_rank when days repeat | all (date arithmetic differs) | L3 | fill-blank | PG functions-window | R (Q10) |
| 32 | Session count doubles after a 31-minute idle gap rule change | lag() gap flag + running sum defines sessions | all | L3 | predict-output | PG functions-window | A (not run) |
| 33 | Org-chart query errors on MySQL, hangs on PG after a bad import | MySQL stops at cte_max_recursion_depth 1000 (error 3636); PG loops; CYCLE clause | MySQL≠PG | L4 | debug-snippet | PG queries-with; MySQL with | R (Q11) |
| 34 | Daily revenue shifts by a day after a region move | MySQL TIMESTAMP converts from the session time zone; DATETIME does not | MySQL | L3 | predict-output | MySQL datetime | D (not run) |
| 35 | Case-insensitive login lost after the MySQL-to-PG move | `_0900_ai_ci` compares case- and accent-insensitively; PG text does not | MySQL≠PG | BR | mcq + Probe | MySQL charset-unicode-sets; PG citext, collation | R (Q12) |
| 36 | `jose@` and `josé@` collide on MySQL, not on PG | Accent-insensitive `_ai` collation | MySQL≠PG | L3 | predict-output | MySQL charset-unicode-sets | R (MySQL 1062; PG citext accepts both) |
| 37 | Admin prefix search errors after moving to a nondeterministic collation | PG 17: LIKE unsupported with nondeterministic collations; PG 18 allows it | PG version | L4 | version-shift | PG collation; PG 18 release notes | R (PG 17 error) + D (PG 18) |
| 38 | Query works on dev Mac, fails on Linux CI | MySQL table-name case follows lower_case_table_names (Unix 0, Windows 1, macOS 2) | MySQL platform | L2 | what-breaks | MySQL identifier-case-sensitivity | D |
| 39 | Quoted `"Orders"` table unreachable as `Orders` | PG folds unquoted identifiers to lower case | PG | L1 | predict-output | PG wiki Don't Do This | R (`SELECT * FROM Orders` read table `orders`) |
| 40 | Counter port loses updates at REPEATABLE READ | InnoDB snapshot covers SELECT, not DML | MySQL≠PG | L4 | what-breaks | MySQL innodb-transaction-isolation-levels | X data-intensive-BR-02-isolation-level-defense-q04 |
| 41 | "Add a column" migration on MySQL vs PG | INSTANT is the default algorithm in MySQL 8.4 | MySQL≠PG | L3 | mcq | MySQL innodb-online-ddl-operations | D (PG side X postgres-BR-03, backend-engineering-L3-02) |
| 42 | Keyset pagination skips rows on timestamp ties | Cursor must include a tiebreaker | all | L2 | debug-snippet | n/a | X backend-engineering-L2-01-pagination-strategies |

Count: 42 scenario types. 26 are new to the bank with cross-engine divergence; 7 are covered
already and cross-list only.

## 4. Engagement and format recommendation

**What makes a SQL card engaging daily** (from the framing audit's calibration, verified
(doc) `docs/real-world-framing-audit-2026-09-28.md` §4, applied here):

- **A wrong number with a witness.** "Finance says 11000, the tile says 16000." The learner
  has to find the gap, not recall a rule. SQL is the one skill where a tiny table (3–5 rows)
  makes the answer computable in the head, so predict-output stays honest.
- **The second engine.** "Passes on SQLite in CI, fails on PG", "ported from MySQL", "the
  fix script was reviewed on PG, runs on MySQL". The other engine's behaviour is the best
  distractor source: it is a real belief held by a competent engineer. Nine of the 12 samples
  use it.
- **A security or data-loss edge.** `{"token": 0}` matching two users; a batch upsert that
  writes nothing. These carry `trap: true`.
- **Real error text.** Error 1093, 3636, 1055, "cannot affect row a second time", pasted from
  runs. A learner who meets the error at work recognises the card.
- **Avoid**: bare "what does this query return" with no frame. That is the audit's biggest
  boring class (173 bare predict-output stems bank-wide).

**Schema 1 vs schema 2: recommend schema 1** (12 per lesson, BR 10), plus two house rules
borrowed from the scenario tracks: every item with SQL carries `### Verified-output` naming
engine and version, and `Why` names the other engines' behaviour when it differs. Reasons:

- The launch formats (mcq, predict-output, fill-blank, debug-snippet, what-breaks,
  order-steps, cloze-config, command-recall) are the only ones the converter renders today
  (verified (doc) `scripts/build_content.py:22-24`, `LAUNCH_FORMATS`). A schema-2 lesson's
  hands-on quota (6 at L2) would be spent on formats the app does not ship.
- Schema-2 quotas (16–24 items, case-file, review-diff, variant families) roughly double the
  authoring cost per lesson for a track that is held out of the bundle anyway (ADR-0003).
- Enrich later: `version-shift` fits rows 8, 30, 37 exactly, and `read-the-output` fits engine
  error text. Plan those for a schema-2 pass after the checkpoint.

**Tradeoffs vs plain Why not: recommend plain Why not.** `### Tradeoffs` is for "choice of
strategy for a job task", where "a fact findable in one tool's docs belongs to that tool's
track" (verified (doc) `content/AUTHORING.md:184-189`). Nearly every `sql` key is an engine
fact findable in one manual page. The validator also ties Tradeoffs to the three scenario
skills (verified (doc) `scripts/validate_content.py:53`, `SCENARIO_SKILLS`). BR items keep
Why not, but each line names a concrete failure point (sample Q12 shows the shape).

**One format question for the grill.** Options that pair two engines' outcomes ("MySQL
`0.0480`, PostgreSQL `0`", sample Q1) are not the banned "Both A and B" combination: each
option is one complete outcome (AUTHORING rule 6). This is my reading and needs the owner's
ruling (open question 8).

## 5. Track proposal

**Blurb.** Write and debug SQL that gives the right answer on the engine you are actually
running: PostgreSQL, MySQL or SQLite. Every card starts from a wrong report, a failed port,
a CI failure or a review comment.

**Domains (editorial weights, assumed, by lesson count):**
`engine-dialects` 40% · `analytics-patterns` 21% · `query-correctness` 18% ·
`data-changes` 14% · `query-performance` 7%. Dialects dominate on purpose: cross-engine
behaviour is what no other track tests.

**Version pins.**

| Engine | Pin | Evidence |
| --- | --- | --- |
| PostgreSQL | 17 (17.11 image) | verified (run) `SELECT version()`. Note: the PG docs list 18 as "Current" and 19 beta (verified (doc) citext page header, 2026-09-28). The 17 pin matches the `postgres` track; version-dependent items carry `min-version` |
| MySQL | 8.4 LTS (8.4.5 image) | verified (run). LTS: "5 years of premier support and 3 years of extended support", "no removals within an LTS release" (verified (doc) mysql-releases). The manual's version switcher also lists 9.7 and 26.7; whether 9.7 is an LTS was **not verified** |
| SQLite | 3.51 (3.51.0 host). Upstream current is 3.53.4 (2026-07-24) | verified (run) `python3 -c 'import sqlite3;print(sqlite3.sqlite_version)'`; chronology verified (doc) https://www.sqlite.org/chronology.html. The SQLite version inside `expo-sqlite` (the app's own stack) is **assumed unknown**. Pin to whichever the owner's device path ships |
| SQL Server | excluded | the host is `arm64` (`uname -m`). `mcr.microsoft.com/mssql/server:2022-latest` and `:2025-latest` are single-arch `amd64` (verified (run), `docker buildx imagetools inspect`). Microsoft: "supported only on Linux hosts running on Intel and AMD x86-64 CPUs. Emulation or translation environments (for example, Rosetta 2 …) aren't tested or supported" (verified (doc) https://learn.microsoft.com/en-us/sql/linux/quickstart-install-connect-docker) |

**Lesson table** (TRACKS.md format. The last column is for this doc only and would not go
into TRACKS.md):

| Lesson id | Title | Level | Track | Target Q | Status | Overlap / cross-list |
| --- | --- | :---: | --- | :---: | --- | --- |
| sql-L1-01-nulls-three-valued | NULLs and three-valued logic | L1 | query-correctness | 12 | planned | cross-list postgres-L2-02-subqueries-ctes-q04, postgres-L1-05-constraints-keys-q07 |
| sql-L1-02-join-row-counts | Join row counts | L1 | query-correctness | 12 | planned | cross-list postgres-L1-02-joins-q05 |
| sql-L1-03-arithmetic-types | Division, rounding and numeric types | L1 | engine-dialects | 12 | planned | new (sample Q1) |
| sql-L1-04-strings-concat | Strings, concat and NULL | L1 | engine-dialects | 12 | planned | new (sample Q2) |
| sql-L1-05-dates-ranges | Date ranges and BETWEEN | L1 | query-correctness | 12 | planned | new |
| sql-L1-06-sorting-nulls | Sort order and NULL placement | L1 | engine-dialects | 12 | planned | PG half: cross-list postgres-L1-01-select-basics-q02 |
| sql-L2-01-grouping-portability | GROUP BY across engines | L2 | engine-dialects | 12 | planned | sample Q3; PG error: postgres-L2-01-aggregates-grouping-q07 |
| sql-L2-02-join-fan-out | Fan-out and double counting | L2 | query-correctness | 12 | planned | new (sample Q4) |
| sql-L2-03-dedupe-latest-row | Dedupe, keep the latest row | L2 | analytics-patterns | 12 | planned | DISTINCT ON: cross-list postgres-L1-01-select-basics-q03 |
| sql-L2-04-top-n-ties | Top-N per group and ties | L2 | analytics-patterns | 12 | planned | cross-list postgres-L2-04-window-functions-q11 |
| sql-L2-05-upsert-dialects | Upserts across engines | L2 | data-changes | 12 | planned | new (sample Q6) |
| sql-L2-06-update-delete-semantics | UPDATE and DELETE semantics | L2 | data-changes | 12 | planned | new (sample Q9, row 16) |
| sql-L2-07-sqlite-on-device | SQLite on the device | L2 | engine-dialects | 12 | planned | new (sample Q5) |
| sql-L2-08-subquery-portability | Subqueries that do not port | L2 | engine-dialects | 12 | planned | new (rows 16, 17) |
| sql-L3-01-gaps-islands | Gaps, islands and streaks | L3 | analytics-patterns | 12 | planned | new (sample Q10) |
| sql-L3-02-sessionization | Sessions and running totals | L3 | analytics-patterns | 12 | planned | new |
| sql-L3-03-recursive-hierarchies | Recursive hierarchies | L3 | analytics-patterns | 12 | planned | basics: cross-list postgres-L2-02-subqueries-ctes |
| sql-L3-04-coercion-traps | Implicit conversion traps | L3 | engine-dialects | 12 | planned | new (sample Q7) |
| sql-L3-05-timezones-reports | Time zones in daily reports | L3 | engine-dialects | 12 | planned | PG storage: postgres-L1-03-ddl-data-types-q07, postgres-BR-01 |
| sql-L3-06-sargable-predicates | Predicates that skip the index | L3 | query-performance | 12 | planned | cross-list postgres-L2-03-indexes-basics-q07, backend-engineering-L1-03-indexes-and-queries |
| sql-L3-07-case-accent-uniqueness | Case, accents and uniqueness | L3 | engine-dialects | 12 | planned | new |
| sql-L3-08-batch-writes-conflicts | Batch writes and conflicts | L3 | data-changes | 12 | planned | sample Q8; bulk insert: backend-engineering-L3-05-n-plus-one-queries-q07 |
| sql-L4-01-explain-across-engines | Reading plans in MySQL and SQLite | L4 | query-performance | 12 | planned | PG plans: postgres-L3-01-explain-analyze |
| sql-L4-02-locking-reads-dialects | Locking reads across engines | L4 | data-changes | 12 | planned | cross-list data-intensive-BR-02-isolation-level-defense-q04, postgres-L2-05-isolation-levels |
| sql-L4-03-porting-queries | Porting a query between engines | L4 | engine-dialects | 12 | planned | new (sample Q11) |
| sql-BR-01-engine-migration-defense | Engine migration: defend it | BR | engine-dialects | 10 | planned | new (sample Q12) |
| sql-BR-02-report-numbers-what-breaks | Report numbers: what breaks | BR | query-correctness | 10 | planned | new |
| sql-BR-03-query-shape-tradeoffs | Query shape: tradeoffs | BR | analytics-patterns | 10 | planned | new |

Totals: 28 lessons, 25 × 12 + 3 × 10 = **330 questions**. Level spread 6 / 8 / 8 / 3 / 3.

**Alternative: extend `postgres` with query-scenario lessons instead.**

- For: no new skill slug, and no new validator or converter paths. The PG half of every
  divergence already lives there, so cross-listing is not needed. Users who picked
  `postgres` see it without choosing a new track.
- Against: the `postgres` pin is "PostgreSQL 16/17" and its lessons are PG-only by
  definition (verified (doc) `content/AUTHORING.md:230`). MySQL and SQLite items would break
  the track's identity, and the demand signal is SQL across engines (MySQL 39.6%, SQLite
  36.9%). Blocking: ADR-0003 limits shipped-track work to "fixes and re-verification" until
  the MVP checkpoint (verified (doc) `docs/adr/0003-mvp-ships-all-tracks.md`, Consequences).
  New lessons in `postgres` are neither, so they wait for the checkpoint. A new track "may be
  authored and verified in parallel" and is held out of the bundle.
- Net: **recommend the new `sql` track**, authored now under the ADR-0003 parallel rule and
  held out of the launch bundle. Revisit merging PG-only rows into `postgres` at the
  checkpoint.

Adding the slug needs, at authoring time (not done here): `sql` in SCHEMA.md's slug list
and file layout, a TRACKS.md section, an AUTHORING.md pin row, and `sql` in the converter's
`held` set (`scripts/build_content.py:257`) so it stays out of the launch bundle.

## 6. Twelve sample questions

The format is exact SCHEMA.md schema 1, with `### Verified-output` added to every code item.
Ids use the lesson ids proposed above. Status is `draft`, because the owner has not approved
the track. Every query and output below came from a run on 2026-09-28.

Spread: levels L1 ×2, L2 ×5, L3 ×3, L4 ×1, BR ×1. Formats: predict-output ×3,
debug-snippet ×4, what-breaks ×2, cloze-config ×1, fill-blank ×1, mcq ×1 (6 formats).
Cross-engine divergence items: Q1, Q2, Q3, Q5, Q6, Q7, Q8, Q9, Q11, Q12 (10). Keys over the
10 option items: A ×2, B ×3, C ×3, D ×2.

## sql-L1-03-arithmetic-types-q01

```yaml
id: sql-L1-03-arithmetic-types-q01
format: predict-output
difficulty: 2
tags: [integer-division, ratios, cross-engine]
source: https://www.postgresql.org/docs/17/functions-math.html
last-verified: 2026-09-28
status: draft
trap: true
```

### Stem

The growth dashboard moved from MySQL 8.4 to PostgreSQL 17, and its conversion tile now
reads 0 every day. What does this query return for 2026-09-27 on each engine?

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

PostgreSQL's `/` on two integers is integer division: "for integral types, division
truncates the result towards zero", so 12 / 250 is 0 (SQLite 3.51 also returns 0). MySQL's
`/` on exact values returns a decimal whose scale is the first operand's plus
`div_precision_increment` (4 by default), so 12 / 250 prints `0.0480`. Cast one operand,
`signups::numeric / visits`, to keep the ratio on PostgreSQL.

### Why not

- A) Assumes MySQL's `/` truncates too; MySQL's integer division is the separate `DIV` operator.
- B) Expects float division on both engines, the way Python 3 prints 12 / 250.
- D) Swaps the engines: the truncating one is PostgreSQL, the one that ran without complaint before the move.

### Verified-output

```
PostgreSQL:
    day     | conversion
------------+------------
 2026-09-27 |          0
 2026-09-28 |          0
MySQL:
| 2026-09-27 |     0.0480 |
| 2026-09-28 |     0.0225 |
SQLite:
2026-09-27  0
2026-09-28  0
```
docker postgres:17 (PostgreSQL 17.11), docker mysql:8.4 (8.4.5), SQLite 3.51.0 CLI; second derivation `python3 -c 'print(12/250, 9/400)'` gives 0.048 0.0225

## sql-L1-04-strings-concat-q01

```yaml
id: sql-L1-04-strings-concat-q01
format: debug-snippet
difficulty: 2
tags: [concat, null-propagation, cross-engine]
source: https://dev.mysql.com/doc/refman/8.4/en/string-functions.html
last-verified: 2026-09-28
status: draft
```

### Stem

After the profile service moved from PostgreSQL 17 to MySQL 8.4, users without a middle
name show a blank name. Which change makes row 2 display exactly `Ada Lovelace` on MySQL?

### Code

```sql
CREATE TABLE users (id int PRIMARY KEY, first_name varchar(40) NOT NULL,
                    middle_name varchar(40), last_name varchar(40) NOT NULL);
INSERT INTO users VALUES (1, 'Grace', 'Brewster', 'Hopper'), (2, 'Ada', NULL, 'Lovelace');
SELECT id, CONCAT(first_name, ' ', middle_name, ' ', last_name) AS display_name
FROM users ORDER BY id;
-- MySQL 8.4:
-- |  1 | Grace Brewster Hopper |
-- |  2 | NULL                  |
```

### Options

- A) Wrap the whole call as `COALESCE(CONCAT(...), '')` so the NULL result becomes an empty string
- B) Switch to `CONCAT_WS(' ', first_name, middle_name, last_name)`, which skips NULL arguments
- C) Rewrite it as `first_name || ' ' || middle_name || ' ' || last_name`, the PostgreSQL form
- D) Wrap only the middle name as `COALESCE(middle_name, '')` inside the existing `CONCAT` call

### Answer

B

### Why

MySQL's `CONCAT()` "returns NULL if any argument is NULL", while PostgreSQL's `concat()`
ignores NULL arguments, so the same query changed meaning in the move. MySQL's
`CONCAT_WS()` skips NULL values after the separator, so the separator is not doubled either.

### Why not

- A) Turns the NULL into an empty string, so row 2 still shows no name.
- C) In MySQL's default sql_mode `||` is a (deprecated) synonym for `OR`, so every row prints `0`; it concatenates only under `PIPES_AS_CONCAT`.
- D) Gets the name back but with two spaces, `Ada  Lovelace`, because both separators survive.

### Verified-output

```
CONCAT_WS:                 |  2 | Ada Lovelace  |
COALESCE(CONCAT(...), ''): |  2 |               |
|| operator:               |  1 |             0 |  |  2 |             0 |
  Warning (Code 1287): '|| as a synonym for OR' is deprecated and will be removed in a future release. Please use OR instead
COALESCE(middle_name, ''): |  2 | Ada  Lovelace |
PostgreSQL 17, original CONCAT query: 2 | Ada  Lovelace
```
docker mysql:8.4 (8.4.5) with `--show-warnings`; docker postgres:17 (PostgreSQL 17.11)

## sql-L2-01-grouping-portability-q01

```yaml
id: sql-L2-01-grouping-portability-q01
format: what-breaks
difficulty: 3
tags: [group-by, bare-columns, only-full-group-by, sqlite]
source: https://www.sqlite.org/lang_select.html
last-verified: 2026-09-28
status: draft
trap: true
```

### Stem

Integration tests run on SQLite, and the "last order per customer" query passes there. The
PR's CI job now runs it on PostgreSQL 17 and on MySQL 8.4 with its default sql_mode; what
happens?

### Scenario

```sql
CREATE TABLE orders (id int PRIMARY KEY, customer_id int NOT NULL,
                     created_at timestamp NOT NULL, amount_cents int NOT NULL);
INSERT INTO orders VALUES (1, 7, '2026-09-01 10:00', 1500),
                          (2, 7, '2026-09-20 18:30', 4200),
                          (3, 9, '2026-09-05 09:15', 999);
SELECT customer_id, max(created_at) AS last_order_at, amount_cents
FROM orders GROUP BY customer_id ORDER BY customer_id;
-- SQLite 3.51:  7 | 2026-09-20 18:30 | 4200
--               9 | 2026-09-05 09:15 | 999
```

### Options

- A) Both engines reject it, because `amount_cents` is neither grouped nor aggregated
- B) PostgreSQL rejects it; MySQL returns SQLite's rows, since it allows nonaggregated columns
- C) Both return SQLite's rows, because `max()` makes the bare column come from the latest row
- D) Both run it, and each returns `amount_cents` from an arbitrary row of each customer

### Answer

A

### Why

SQLite documents a special case: with exactly one `min()` or `max()`, "all bare columns in
the result set take values from an input row which also contains the minimum or maximum".
PostgreSQL has no such rule. MySQL 8.4's default sql_mode includes `ONLY_FULL_GROUP_BY`,
which rejects nonaggregated columns that are not functionally dependent on the GROUP BY
columns. A portable "latest row per group" uses `row_number()` or a join back on the max.

### Why not

- B) Describes MySQL with `ONLY_FULL_GROUP_BY` removed from sql_mode, a common legacy server setting, not the 8.4 default.
- C) Treats SQLite's documented special case as standard SQL; neither other engine implements it.
- D) Is what MySQL does only with `ONLY_FULL_GROUP_BY` off, where "the server is free to choose any value from each group".

### Verified-output

```
PostgreSQL:
ERROR:  column "orders.amount_cents" must appear in the GROUP BY clause or be used in an aggregate function
MySQL:
ERROR 1055 (42000) at line 3: Expression #3 of SELECT list is not in GROUP BY clause and contains nonaggregated column 'app.orders.amount_cents' which is not functionally dependent on columns in GROUP BY clause; this is incompatible with sql_mode=only_full_group_by
SQLite:
customer_id  last_order_at     amount_cents
7            2026-09-20 18:30  4200
9            2026-09-05 09:15  999
```
docker postgres:17 (PostgreSQL 17.11), docker mysql:8.4 (8.4.5, sql_mode ONLY_FULL_GROUP_BY,STRICT_TRANS_TABLES,…), SQLite 3.51.0 CLI

## sql-L2-02-join-fan-out-q01

```yaml
id: sql-L2-02-join-fan-out-q01
format: debug-snippet
difficulty: 3
tags: [join-fan-out, double-counting, semi-join]
source: https://www.postgresql.org/docs/17/queries-table-expressions.html
last-verified: 2026-09-28
status: draft
trap: true
```

### Stem

Finance flags that September's "shipped revenue" tile shows 16000 while the ledger says
11000. Last week's PR added the join below to count only shipped orders; which rewrite
returns 11000?

### Code

```sql
-- f_orders:    (1, 5000), (2, 3000), (3, 3000), (4, 2000)
-- f_shipments: order 1 shipped twice (split shipment), orders 2 and 3 once, order 4 not yet
SELECT sum(o.total_cents) AS shipped_revenue
FROM f_orders o JOIN f_shipments s ON s.order_id = o.id;
-- shipped_revenue: 16000
```

### Options

- A) Write `SELECT DISTINCT sum(o.total_cents)` so the repeated shipment rows are dropped first
- B) Write `sum(DISTINCT o.total_cents)` so each order's total is added to the sum only once
- C) Write `LEFT JOIN f_shipments s` so an order with two shipments is matched only once
- D) Filter with `WHERE EXISTS (SELECT 1 FROM f_shipments s WHERE s.order_id = o.id)`

### Answer

D

### Why

An inner join yields "a row for each row in T2 that satisfies the join condition" with each
T1 row, so order 1 appears twice and its 5000 is summed twice: 10000 + 3000 + 3000 = 16000.
`EXISTS` is a semi-join: it asks whether a shipment exists without multiplying rows, giving
5000 + 3000 + 3000 = 11000. The same query returns the same numbers on MySQL 8.4 and SQLite.

### Why not

- A) `DISTINCT` applies to the single output row after aggregation, so it still returns 16000.
- B) Deduplicates values, not orders: orders 2 and 3 both total 3000, so it returns 8000.
- C) A left join still fans out on order 1 and adds unshipped order 4, returning 18000.

### Verified-output

```
join            16000
exists          11000
sum_distinct     8000
select_distinct 16000
left_join       18000
```
identical on docker postgres:17 (PostgreSQL 17.11), docker mysql:8.4 (8.4.5) and SQLite 3.51.0; second derivation by hand: 5000×2+3000+3000 = 16000, 5000+3000+3000 = 11000

## sql-L2-07-sqlite-on-device-q01

```yaml
id: sql-L2-07-sqlite-on-device-q01
format: debug-snippet
difficulty: 3
tags: [sqlite, type-affinity, leading-zeros]
source: https://www.sqlite.org/datatype3.html
last-verified: 2026-09-28
status: draft
trap: true
```

### Stem

Boston users report that their saved zip code shows as 2139 in the app's offline cache,
while the API sends `"02139"`. The cache schema, replayed in the sqlite3 shell, is below;
what is the cause?

### Code

```sql
CREATE TABLE addresses (id INTEGER PRIMARY KEY, zip STRING NOT NULL);
INSERT INTO addresses (id, zip) VALUES (1, '02139');
SELECT id, zip FROM addresses;
-- 1|2139
```

### Options

- A) `STRING` is not a name SQLite maps to TEXT, so the column has NUMERIC affinity and stores 2139
- B) Columns in a table without STRICT turn numeric-looking text into numbers, whatever the type
- C) The shell prints numeric-looking text without its leading zero; the stored value is '02139'
- D) SQLite reads '02139' as a number because it holds only digits; quotes do not make it text

### Answer

A

### Why

SQLite derives a column's affinity from substrings of the declared type: "INT" gives
INTEGER, "CHAR", "CLOB" or "TEXT" give TEXT, and anything unmatched falls through to
NUMERIC. The docs call out this exact case: "the declared type of 'STRING' has an affinity of
NUMERIC, not TEXT". A NUMERIC column converts well-formed numeric text on insert, so
`typeof(zip)` is `integer`. Declaring `zip TEXT` (or `VARCHAR(5)`) keeps `'02139'`; a STRICT
table would have rejected `STRING` outright.

### Why not

- B) Affinity depends on the declared type: the same insert into a `TEXT` or `VARCHAR(5)` column keeps '02139' as text.
- C) `typeof(zip)` returns `integer`, so the value itself changed, not its display.
- D) SQLite keeps text and integer literals apart (its quirks page shows `SELECT 1='1'` is false); the conversion happens at storage, per column.

### Verified-output

```
id  zip   typeof(zip)
--  ----  -----------
1   2139  integer
STRING        [(1, 2139, 'integer'), (2, 10001, 'integer')]
TEXT          [(1, '02139', 'text'), (2, '10001', 'text')]
VARCHAR(5)    [(1, '02139', 'text'), (2, '10001', 'text')]
STRING STRICT OperationalError: unknown datatype for addresses.zip: "STRING"
```
SQLite 3.51.0 (/usr/bin/sqlite3 and python3 3.13 sqlite3 module)

## sql-L2-05-upsert-dialects-q01

```yaml
id: sql-L2-05-upsert-dialects-q01
format: cloze-config
difficulty: 2
tags: [upsert, on-conflict, excluded, porting]
source: https://www.postgresql.org/docs/17/sql-insert.html
last-verified: 2026-09-28
status: draft
```

### Stem

You are porting the page-view counter from MySQL 8.4, where it reads
`... VALUES (...) AS new ON DUPLICATE KEY UPDATE hits = page_views.hits + new.hits`, to
PostgreSQL 17. Fill the blank so a repeat hit adds the incoming count to the stored one.

### Config

```sql
INSERT INTO page_views (path, day, hits) VALUES ('/pricing', '2026-09-28', 5)
  ON CONFLICT (path, day) DO UPDATE SET hits = page_views.hits + ____.hits;
```

### Answer

`EXCLUDED` (accepted: `excluded`)

### Why

In `ON CONFLICT DO UPDATE`, PostgreSQL gives access to "the existing row using the table's
name (or an alias), and to the row proposed for insertion using the special excluded
table". MySQL's row alias `new` has no meaning there. MySQL 8.4 still accepts the older
`VALUES(hits)` form, but warns that it is deprecated in favour of the row alias.

### Verified-output

```
PostgreSQL, EXCLUDED (stored 3, incoming 5):
   path   |    day     | hits
 /pricing | 2026-09-28 |    8
PostgreSQL, new.hits:
ERROR:  missing FROM-clause entry for table "new"
MySQL, VALUES(hits):
Warning 1287 'VALUES function' is deprecated and will be removed in a future release. Please use an alias (INSERT INTO ... VALUES (...) AS alias) and replace VALUES(col) in the ON DUPLICATE KEY UPDATE clause with alias.col instead
```
docker postgres:17 (PostgreSQL 17.11), docker mysql:8.4 (8.4.5)

## sql-L3-04-coercion-traps-q01

```yaml
id: sql-L3-04-coercion-traps-q01
format: predict-output
difficulty: 4
tags: [implicit-conversion, string-number-compare, auth-bypass]
source: https://dev.mysql.com/doc/refman/8.4/en/type-conversion.html
last-verified: 2026-09-28
status: draft
trap: true
```

### Stem

A security review finds that the password-reset endpoint passes a JSON body
`{"token": 0}` to the query below as an integer parameter. On MySQL 8.4, which `user_id`s
come back?

### Code

```sql
CREATE TABLE password_resets (user_id int PRIMARY KEY, token varchar(64) NOT NULL);
INSERT INTO password_resets VALUES (1, 'k9Qz7Lw2'), (2, 'Xa81mP0t'), (3, '7c1e44ab');
SELECT user_id FROM password_resets WHERE token = 0 ORDER BY user_id;
```

### Options

- A) No rows, since no stored token equals the string '0'
- B) Users 1 and 2
- C) Users 1, 2 and 3
- D) No rows; strict sql_mode turns the conversion warning into error 1292

### Answer

B

### Why

When MySQL compares a string with a number, "the arguments are compared as floating-point
(double-precision) numbers". A string converts by its leading numeric prefix: 'k9Qz7Lw2' and
'Xa81mP0t' have none and become 0, while '7c1e44ab' becomes 7. So `token = 0` matches users 1
and 2, and `token = 7` would return user 3. PostgreSQL rejects the query
(`operator does not exist: character varying = integer`), and SQLite applies TEXT affinity to
the 0 and returns nothing. Fix: bind the token as a string and reject non-string JSON.

### Why not

- A) Is the answer on PostgreSQL (an error) and SQLite (no rows), which never compare text with a number as doubles.
- C) Assumes every non-numeric string becomes 0; MySQL keeps a leading numeric prefix, so '7c1e44ab' becomes 7.
- D) Strict mode governs "invalid or missing values in data-change statements such as INSERT or UPDATE"; a SELECT only warns.

### Verified-output

```
MySQL, token = 0:
| user_id |
|       1 |
|       2 |
Warning 1292 Truncated incorrect DOUBLE value: 'k9Qz7Lw2'
Warning 1292 Truncated incorrect DOUBLE value: 'Xa81mP0t'
Warning 1292 Truncated incorrect DOUBLE value: '7c1e44ab'
MySQL, token = 7:
|       3 |
PostgreSQL:
ERROR:  operator does not exist: character varying = integer
SQLite: (no rows)
```
docker mysql:8.4 (8.4.5), docker postgres:17 (PostgreSQL 17.11), SQLite 3.51.0 CLI

## sql-L3-08-batch-writes-conflicts-q01

```yaml
id: sql-L3-08-batch-writes-conflicts-q01
format: what-breaks
difficulty: 4
tags: [upsert, on-conflict, batch-write, cardinality-violation]
source: https://www.postgresql.org/docs/17/sql-insert.html
last-verified: 2026-09-28
status: draft
trap: true
```

### Stem

The nightly job that flushes each app server's page-view buffer as one multi-row upsert was
ported from MySQL 8.4 to PostgreSQL 17. Tonight two servers both buffered `/pricing` for
2026-09-29, so the batch carries that key twice; what does PostgreSQL do?

### Scenario

```sql
-- page_views has PRIMARY KEY (path, day); no rows exist yet for 2026-09-29
INSERT INTO page_views (path, day, hits) VALUES
  ('/pricing', '2026-09-29', 4), ('/docs', '2026-09-29', 1), ('/pricing', '2026-09-29', 6)
  ON CONFLICT (path, day) DO UPDATE SET hits = page_views.hits + EXCLUDED.hits;
-- The MySQL 8.4 version of this batch (AS new ON DUPLICATE KEY UPDATE) left /pricing at 10.
```

### Options

- A) It applies both rows in order, as MySQL did, and /pricing ends at 10
- B) It keeps the last proposed row for the key, so /pricing ends at 6
- C) It inserts the first /pricing row and silently skips the second one
- D) The whole statement fails with a cardinality error and writes no rows

### Answer

D

### Why

"INSERT with an ON CONFLICT DO UPDATE clause is a 'deterministic' statement … the command
will not be allowed to affect any single existing row more than once; a cardinality
violation error will be raised". The statement is atomic, so `/docs` is lost too. Collapse
the batch first (`GROUP BY path, day` with `sum(hits)`) so each key appears once.

### Why not

- A) Is MySQL's behaviour: each row of a multi-row `ON DUPLICATE KEY UPDATE` is applied in turn.
- B) Assumes a last-writer-wins merge of the batch; PostgreSQL does not deduplicate proposed rows.
- C) Is what `ON CONFLICT DO NOTHING` does with a repeated key; `DO UPDATE` raises an error instead.

### Verified-output

```
PostgreSQL, DO UPDATE:
ERROR:  ON CONFLICT DO UPDATE command cannot affect row a second time
HINT:  Ensure that no rows proposed for insertion within the same command have duplicate constrained values.
(no 2026-09-29 rows afterwards)
PostgreSQL, DO NOTHING with ('a', 1), ('a', 2):
a|1
MySQL 8.4, same batch with AS new ON DUPLICATE KEY UPDATE:
| /docs    | 2026-09-29 |    1 |
| /pricing | 2026-09-29 |   10 |
```
docker postgres:17 (PostgreSQL 17.11), docker mysql:8.4 (8.4.5)

## sql-L2-06-update-delete-semantics-q01

```yaml
id: sql-L2-06-update-delete-semantics-q01
format: predict-output
difficulty: 3
tags: [update, assignment-order, cross-engine]
source: https://dev.mysql.com/doc/refman/8.4/en/update.html
last-verified: 2026-09-28
status: draft
trap: true
```

### Stem

An import stored names reversed, and the fix script below was reviewed against
PostgreSQL 17 in staging. It then runs on the MySQL 8.4 primary; what does row 1 hold
afterwards?

### Code

```sql
CREATE TABLE contacts (id int PRIMARY KEY, first_name varchar(40), last_name varchar(40));
INSERT INTO contacts VALUES (1, 'Hopper', 'Grace'), (2, 'Lovelace', 'Ada');
UPDATE contacts SET first_name = last_name, last_name = first_name;
SELECT id, first_name, last_name FROM contacts WHERE id = 1;
```

### Options

- A) first_name `Grace`, last_name `Hopper`
- B) first_name `Hopper`, last_name `Hopper`
- C) first_name `Grace`, last_name `Grace`
- D) first_name `Hopper`, last_name `Grace`

### Answer

C

### Why

"Single-table UPDATE assignments are generally evaluated from left to right" in MySQL, so
`last_name = first_name` reads the first_name that the first assignment just set to
'Grace'; the manual flags that "this behavior differs from standard SQL". PostgreSQL and
SQLite evaluate every right-hand side against the old row, so staging swapped the names.
On MySQL, stage the swap through a scratch column instead.

### Why not

- A) Is the standard-SQL result that PostgreSQL gave in staging.
- B) Assumes MySQL assigns right to left; it goes left to right.
- D) Assumes MySQL spots the self-reference and skips the row; it reports `Rows matched: 2  Changed: 2`.

### Verified-output

```
MySQL 8.4:
Rows matched: 2  Changed: 2  Warnings: 0
| id | first_name | last_name |
|  1 | Grace      | Grace     |
|  2 | Ada        | Ada       |
PostgreSQL 17 and SQLite 3.51:
  1 | Grace      | Hopper
  2 | Ada        | Lovelace
```
docker mysql:8.4 (8.4.5, `mysql -vv`), docker postgres:17 (PostgreSQL 17.11), SQLite 3.51.0 CLI

## sql-L3-01-gaps-islands-q01

```yaml
id: sql-L3-01-gaps-islands-q01
format: fill-blank
difficulty: 4
tags: [gaps-and-islands, window-functions, streaks, duplicate-days]
source: https://www.postgresql.org/docs/17/functions-window.html
last-verified: 2026-09-28
status: draft
trap: true
```

### Stem

The review-streak badge showed user 7 a 4-day streak across a 2-day gap. `review_events`
logs one row per review, so a day can repeat; fill the blank so the PostgreSQL 17 query
returns the two streaks shown at the bottom.

### Code

```sql
-- review_events(user_id, day): 7 reviewed on 09-20, 09-21 (twice), 09-24,
--                              09-25 (twice) and 09-26
WITH tagged AS (
  SELECT user_id, day,
         day - (____ OVER (PARTITION BY user_id ORDER BY day))::int AS island
  FROM review_events
)
SELECT user_id, min(day) AS first_day, max(day) AS last_day,
       count(DISTINCT day) AS streak_days
FROM tagged
GROUP BY user_id, island
ORDER BY first_day;
--  user_id | first_day  |  last_day  | streak_days
--        7 | 2026-09-20 | 2026-09-21 |           2
--        7 | 2026-09-24 | 2026-09-26 |           3
```

### Answer

`dense_rank()` (accepted: `DENSE_RANK()`)

### Why

Subtracting a counter that rises by exactly 1 per distinct day from the day leaves a value
that stays constant inside a run of consecutive days, and that value is the island key.
`dense_rank()` "effectively counts peer groups", so a repeated day gets the same number and
no gap follows. `row_number()` counts the duplicate rows and splits a run; `rank()` leaves
a gap after each tie and merges the wrong days.

### Verified-output

```
dense_rank():
       7 | 2026-09-20 | 2026-09-21 |           2
       7 | 2026-09-24 | 2026-09-26 |           3
row_number():
       7 | 2026-09-20 | 2026-09-26 |           4
       7 | 2026-09-21 | 2026-09-21 |           1
       7 | 2026-09-24 | 2026-09-25 |           2
rank():
       7 | 2026-09-20 | 2026-09-26 |           3
       7 | 2026-09-24 | 2026-09-25 |           2
```
docker postgres:17 (PostgreSQL 17.11); second derivation by hand of the row_number keys (09-19 for 20, 21, 25, 26; 09-18 for the second 21; 09-20 for 24, 25) matches

## sql-L4-03-porting-queries-q01

```yaml
id: sql-L4-03-porting-queries-q01
format: debug-snippet
difficulty: 4
tags: [recursive-cte, cycle-detection, cross-engine]
source: https://www.postgresql.org/docs/17/queries-with.html
last-verified: 2026-09-28
status: draft
```

### Stem

After a bad reorg import made Joon report to Tomas, the manager-chain query fails on
MySQL 8.4 with error 3636 and runs until `statement_timeout` on PostgreSQL 17. Which change
makes the PostgreSQL query return Ines, Joon and Tomas and stop?

### Code

```sql
-- staff: (1 Mara, NULL), (2 Joon, 4), (3 Ines, 2), (4 Tomas, 3)  -- 2 -> 4 -> 3 -> 2
WITH RECURSIVE chain AS (
  SELECT id, name, manager_id, 1 AS depth FROM staff WHERE id = 3
  UNION ALL
  SELECT s.id, s.name, s.manager_id, c.depth + 1
  FROM staff s JOIN chain c ON s.id = c.manager_id
)
SELECT id, name, depth FROM chain ORDER BY depth;
-- MySQL 8.4:      ERROR 3636 (HY000): Recursive query aborted after 1001 iterations.
-- PostgreSQL 17:  ERROR:  canceling statement due to statement timeout
```

### Options

- A) Replace `UNION ALL` with `UNION`, so the rows repeated by the loop are discarded
- B) Add `CYCLE id SET is_cycle USING path` to the CTE and keep rows `WHERE NOT is_cycle`
- C) Run `SET cte_max_recursion_depth = 10` first, the limit that stopped the MySQL run
- D) Add `LIMIT 10` to the outer query, so evaluation stops once ten rows are fetched

### Answer

B

### Why

PostgreSQL 14+ rewrites a `CYCLE` clause into path tracking: it records each visited `id`
in an array, marks the row that revisits one with `is_cycle`, and stops recursing from it.
MySQL stopped only because `cte_max_recursion_depth` defaults to 1000; PostgreSQL has no
such limit and no such setting. MySQL 8.4 has no `CYCLE` clause (a syntax error), so a
query that must run on both engines tracks the path as a string itself.

### Why not

- A) The docs warn that "often a cycle does not involve output rows that are completely duplicate"; the `depth` column makes every lap distinct, so it still times out.
- C) Is a MySQL system variable; PostgreSQL answers `unrecognized configuration parameter "cte_max_recursion_depth"`.
- D) The LIMIT trick "usually won't work if you make the outer query sort the recursive query's results"; with `ORDER BY depth` it still times out.

### Verified-output

```
B) CYCLE id SET is_cycle USING path ... WHERE NOT is_cycle ORDER BY depth:
 id | name  | depth
  3 | Ines  |     1
  2 | Joon  |     2
  4 | Tomas |     3
A) UNION:            ERROR:  canceling statement due to statement timeout
C) SET:              ERROR:  unrecognized configuration parameter "cte_max_recursion_depth"
D) ... LIMIT 10:     ERROR:  canceling statement due to statement timeout
MySQL, original:     ERROR 3636 (HY000) at line 5: Recursive query aborted after 1001 iterations. Try increasing @@cte_max_recursion_depth to a larger value.
MySQL, CYCLE clause: ERROR 1064 (42000) ... near 'CYCLE id SET is_cycle USING path SELECT id FROM chain'
```
docker postgres:17 (PostgreSQL 17.11) with `SET statement_timeout = '3s'`; docker mysql:8.4 (8.4.5, `@@cte_max_recursion_depth` = 1000)

## sql-BR-01-engine-migration-defense-q01

```yaml
id: sql-BR-01-engine-migration-defense-q01
format: mcq
difficulty: 5
tags: [collation, case-insensitive, citext, engine-migration]
source: https://www.postgresql.org/docs/17/citext.html
last-verified: 2026-09-28
status: draft
```

### Stem

You are moving `users` (8M rows) from MySQL 8.4, where the default `utf8mb4_0900_ai_ci`
collation made email uniqueness and `WHERE email = ?` logins case-insensitive, to
PostgreSQL 17. The ORM's queries (`email = $1` for login, `email LIKE $1 || '%'` for admin
search) cannot change this quarter, and emails must display as users typed them; which
column design do you ship?

### Options

- A) Keep `varchar(254)` and add a unique index on `lower(email)`
- B) Lowercase every email at migration and on each write, with a plain unique index
- C) Change the column to `citext` and keep the unique constraint on it
- D) Give the column an ICU nondeterministic collation, `und-u-ks-level2`

### Answer

C

### Why

`citext` "internally calls lower when comparing values", so `=`, `LIKE` and the unique
constraint are case-insensitive while the stored value keeps its casing, and none of the
ORM's queries change. The price, per the docs: it is "not as efficient as text", because
every comparison lower-cases copies of both values, and case folding follows the database's
LC_CTYPE rather than full Unicode rules. On the probe: MySQL's `_ai` collation is also
accent-insensitive, which citext is not, so `jose@` and `josé@` become two accounts. Treat
that as a product decision to record before cutover, not a bug to patch afterwards.

### Why not

- A) Breaks at login: the ORM's `email = $1` is still case-sensitive, so `ann.lee@example.com` finds none of the stored `Ann.Lee@Example.com` rows; it wins when queries can change to `lower(email) = lower($1)`.
- B) Breaks the display requirement: the user's casing is gone after migration; it wins when display casing does not matter.
- D) Breaks at admin search on PostgreSQL 17 ("nondeterministic collations are not supported for LIKE"); it wins on PostgreSQL 18, whose release notes add "Allow LIKE with nondeterministic collations".

### Probe

After cutover, `jose@example.com` and `josé@example.com` register as two separate accounts,
where MySQL refused the second one. Is that a regression, and what would you change?

### Verified-output

```
PostgreSQL 17, citext:
  = 'ann.lee@example.com'   ->  1 | Ann.Lee@Example.com
  LIKE 'ann%'               ->  1 | Ann.Lee@Example.com
  INSERT 'ANN.LEE@example.com' -> ERROR:  duplicate key value violates unique constraint "u_citext_email_key"
  INSERT jose@ then josé@   ->  both rows stored
PostgreSQL 17, varchar + UNIQUE (lower(email)):
  = 'ann.lee@example.com'   ->  login_matches 0
PostgreSQL 17, COLLATE und-u-ks-level2 (deterministic = false):
  = 'ann.lee@example.com'   ->  1 | Ann.Lee@Example.com
  LIKE 'ann%'               ->  ERROR:  nondeterministic collations are not supported for LIKE
MySQL 8.4, utf8mb4_0900_ai_ci:
  = and LIKE 'ann%'         ->  1 | Ann.Lee@Example.com
  INSERT josé@ after jose@  ->  ERROR 1062 (23000): Duplicate entry 'josé@example.com' for key 'u_my.email'
```
docker postgres:17 (PostgreSQL 17.11, citext extension), docker mysql:8.4 (8.4.5)

### Format check of the 12 samples

The 12 blocks were copied into `/tmp/ss-sqlres/sql-L2-00-samples.md` with frontmatter
(`skill: sql`, `level: L2`, `question-count: 12`). Question ids were rewritten to one lesson
prefix (`sql-L2-00-samples-qNN`), because the validator splits a file on its own lesson id.
Statuses were flipped to `verified` only in that copy, because the converter renders only
verified items. Results are recorded in section 9.

## 7. Open questions for the owner's grill

1. **New `sql` track, or query lessons inside `postgres`?** Recommend the new track,
   authored in parallel under ADR-0003 and held out of the launch bundle. `postgres` stays
   PG-only and frozen.
2. **Which engines, at which pins?** Recommend PostgreSQL 17 (matches `postgres`; 18 is
   upstream "Current", so version-dependent keys carry `min-version`), MySQL 8.4 LTS, and
   SQLite pinned to the version `expo-sqlite` ships, which still needs checking. No SQL
   Server: it cannot be verified on this arm64 host, and Microsoft does not support
   emulation.
3. **MariaDB (21.7% of professionals)?** Recommend no for v1. Its behaviour diverges from
   MySQL 8.4 in exactly the places this track tests, and each item would need a third run.
4. **Tool track or scenario track?** Recommend tool track: plain `### Why not`, schema 1,
   plus a house rule that every code item carries `### Verified-output` with the engine
   version. Keep Tradeoffs for the three scenario skills.
5. **Cross-listing into frozen tracks.** Pulling postgres-L2-02-subqueries-ctes-q04,
   postgres-L1-02-joins-q05 and the others into `sql` means adding `also` to shipped
   questions. Recommend deferring those edits to the checkpoint. Until then, `sql` lessons
   simply skip those facts, and nothing is restated.
6. **modern-sql.com and use-the-index-luke.com.** Recommend: allowed as leads for finding
   divergences, never as the `source` URL.
7. **Sample databases.** Recommend hand-written 3–5 row tables (as in the samples), with
   Sakila (New BSD) or Chinook (MIT) schemas as shape references. Do not copy MySQL
   employees rows (CC BY-SA 3.0 share-alike). Treat TPC-H as inspiration only until its spec
   licence is read.
8. **Paired-engine options** ("MySQL `0.0480`, PostgreSQL `0`"). Recommend allowed: each
   option is one complete outcome, not a "Both A and B" combination under AUTHORING rule 6.
9. **Weighting.** Engine dialects at 40% of lessons makes this a portability track more than
   a SQL-fundamentals track. Recommend keeping it: fundamentals already live in `postgres`.
10. **Where SQLite items land.** The app's own stack is React Native with on-device SQLite.
    Recommend one dedicated lesson (`sql-L2-07-sqlite-on-device`) rather than spreading
    SQLite quirks thin, because mobile engineers are the likeliest audience for it.

## 8. Sources that failed

| URL | Failure | What was used instead |
| --- | --- | --- |
| https://www.iso.org/standard/76583.html | HTTP 403; ISO/IEC 9075 is paywalled regardless | PG "SQL Conformance" appendix (docs/17/features.html), MySQL "MySQL Differences from Standard SQL" |
| https://dev.mysql.com/doc/relnotes/mysql/8.4/en/ and news-8-4-0.html | HTTP 403 to the fetch client (tried with a browser user agent) | MySQL 8.0 "What Is New" page for version-shift facts; per-patch release notes are unverified |
| https://bugs.mysql.com/ | HTTP 403 | none; no stem is seeded from MySQL bug reports |
| https://modern-sql.com/about, https://modern-sql.com/blog/2019-04/order-by-nulls, https://modern-sql.com/caniuse/fetch-first | HTTP 404: URLs guessed by me, not linked from the site | modern-sql.com home page and /concept/null, which do exist |
| TPC-H specification licence | Spec PDF reachable (HTTP 200), licence terms not read | TPC-H home page description only |
| Blogs | none consulted | n/a |

## 9. Validation record

Run 2026-09-28 against the validation copy described in section 6.

- `python3 scripts/validate_content.py /tmp/ss-sqlres/sql-L2-00-samples.md` printed
  `1/1 lessons pass` and exit 0, with no errors and no warnings. The validator accepts paths
  outside `content/` when the lesson passes. It prints a failing path relative to the repo
  root, so a failing file outside the repo would crash the report; pass a relative path in
  that case. `scripts/build_content.py` already does this (line 262).
- `python3 scripts/build_content.py --check /tmp/ss-sqlres/sql-L2-00-samples.md` printed
  `options 10`, `typed 2`, `12 cards convert` and exit 0. `--check` writes no bundle. `git
  status` on `apps/`, `exports/` and `content/` was empty afterwards.
- Independent tally (validator helpers, own script): keys A 2, B 3, C 3, D 2 over 10 option
  items (max share 30%, gate 50%). The key is strictly longest in 3 of 10 (30%, gate 40%;
  q05, q08, q11). Formats: predict-output 3, debug-snippet 4, what-breaks 2, cloze-config 1,
  fill-blank 1, mcq 1.
- Not checked: the cold re-key by a second agent (AUTHORING "Cold re-key"). Recommend it
  before any of these items move into a lesson file.

Scratch cleanup: containers `ss-sqlres-pg` and `ss-sqlres-my` were removed, and
`/tmp/ss-sqlres/` was deleted after this record was written.
