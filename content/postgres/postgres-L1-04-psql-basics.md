---
lesson: postgres-L1-04-psql-basics
title: psql basics
skill: postgres
track: administration
level: L1
status: verified
version-pin: "PostgreSQL 16/17"
question-count: 12
updated: 2026-09-26
---

## postgres-L1-04-psql-basics-q01

```yaml
id: postgres-L1-04-psql-basics-q01
format: command-recall
difficulty: 1
tags: [psql-metacommands, databases]
source: https://www.postgresql.org/docs/17/app-psql.html
last-verified: 2026-09-26
status: verified
```

### Stem

In psql, which meta-command lists all databases on the server, with owners and encodings?

### Answer

`\l` (accepted: `\list`, `\l+`)

### Why

`\l` (or `\list`) lists the server's databases with names, owners, character-set encodings, and access privileges; `\l+` adds size and tablespace details.

## postgres-L1-04-psql-basics-q02

```yaml
id: postgres-L1-04-psql-basics-q02
format: command-recall
difficulty: 1
tags: [psql-metacommands, describe]
source: https://www.postgresql.org/docs/17/app-psql.html
last-verified: 2026-09-26
status: verified
```

### Stem

In psql, which meta-command shows the columns, types, defaults, indexes, and constraints of the table `users`?

### Answer

`\d users` (accepted: `\d+ users` for extra detail)

### Why

`\d pattern` shows all columns with their types and special attributes such as NOT NULL and defaults, plus associated indexes, constraints, rules, and triggers for the matching relation.

## postgres-L1-04-psql-basics-q03

```yaml
id: postgres-L1-04-psql-basics-q03
format: debug-snippet
difficulty: 2
tags: [copy, client-server]
source: https://www.postgresql.org/docs/17/app-psql.html
last-verified: 2026-09-26
status: verified
```

### Stem

You are connected from your laptop to a remote PostgreSQL server. This command fails with `could not open file ... No such file or directory`, although the CSV definitely exists on your laptop. What is the right fix?

### Code

```sql
COPY users FROM '/Users/me/users.csv' WITH (FORMAT csv);
```

### Options

- A) Add `LOCAL` to the COPY command, as in MySQL's `LOAD DATA LOCAL`
- B) Run the command as a superuser so the server can read the file
- C) Quote the path with double quotes instead of single quotes
- D) Use psql's `\copy users FROM '/Users/me/users.csv' WITH (FORMAT csv)`

### Answer

D

### Why

SQL `COPY` makes the *server* read the file from its own filesystem; the laptop's path does not exist there. `\copy` performs a frontend (client) copy: psql reads the local file and streams it to the server, using the local user's file permissions and requiring no special privileges.

### Why not

- A) `LOCAL` is MySQL syntax; PostgreSQL's client-side variant is psql's `\copy` (or `COPY FROM STDIN`).
- B) Privileges cannot help — the file simply is not on the server's filesystem.
- C) The path syntax is fine; double quotes would actually make it an identifier and break it.

## postgres-L1-04-psql-basics-q04

```yaml
id: postgres-L1-04-psql-basics-q04
format: mcq
difficulty: 2
tags: [psql-help, metacommands]
source: https://www.postgresql.org/docs/17/app-psql.html
last-verified: 2026-09-26
status: verified
```

### Stem

In psql, what is the difference between `\?` and `\h`?

### Options

- A) `\?` gives syntax help on SQL commands; `\h` lists psql's client-side configuration commands
- B) `\?` lists psql's backslash commands; `\h` gives syntax help on SQL commands
- C) `\?` shows server version info; `\h` opens the HTML manual
- D) They are aliases for the same help screen

### Answer

B

### Why

`\?` shows help on psql itself (defaulting to a description of the backslash commands), while `\h [command]` gives syntax help on the specified SQL command — `\h ALTER TABLE` prints that statement's synopsis.

### Why not

- A) Exactly inverted — the classic mix-up between the two help commands.
- C) Neither prints version info (`SELECT version()` does) nor opens external docs.
- D) They cover different layers: client meta-commands versus server SQL grammar.

## postgres-L1-04-psql-basics-q05

```yaml
id: postgres-L1-04-psql-basics-q05
format: fill-blank
difficulty: 1
tags: [psql-connect, databases]
source: https://www.postgresql.org/docs/17/app-psql.html
last-verified: 2026-09-26
status: verified
```

### Stem

Fill the blank to switch the current psql session to the database `analytics` without leaving psql.

### Code

```text
\____ analytics
```

### Answer

`c` (i.e. `\c analytics`; accepted: `connect`)

### Why

`\c` / `\connect` establishes a new connection, reusing the previous user/host/port for any parameter you omit — the standard way to hop databases inside one psql session.

## postgres-L1-04-psql-basics-q06

```yaml
id: postgres-L1-04-psql-basics-q06
format: mcq
difficulty: 2
tags: [expanded-output, psql-metacommands]
source: https://www.postgresql.org/docs/17/app-psql.html
last-verified: 2026-09-26
status: verified
```

### Stem

A query returns rows far too wide for the terminal. Which psql meta-command switches to one-field-per-line (expanded) output?

### Options

- A) `\x`
- B) `\a`
- C) `\timing`
- D) `\g`

### Answer

A

### Why

`\x` sets or toggles expanded table formatting mode (equivalent to `\pset expanded`), printing each column of a row on its own line — the standard remedy for wide rows.

### Why not

- B) `\a` toggles aligned/unaligned output format, which changes separators, not row orientation.
- C) `\timing` toggles the per-statement execution-time display, unrelated to layout.
- D) `\g` just sends the query buffer for execution, like a semicolon.

## postgres-L1-04-psql-basics-q07

```yaml
id: postgres-L1-04-psql-basics-q07
format: fill-blank
difficulty: 2
tags: [watch, monitoring]
source: https://www.postgresql.org/docs/17/app-psql.html
last-verified: 2026-09-26
status: verified
```

### Stem

Fill the blank so psql re-executes the query every 5 seconds until interrupted.

### Code

```text
SELECT count(*) FROM jobs \____ 5
```

### Answer

`watch` (i.e. `\watch 5`)

### Why

`\watch` repeatedly executes the current query buffer (as `\g` does) until interrupted or the query fails, waiting the given number of seconds (default 2) between executions — psql's built-in poor-man's monitoring loop.

## postgres-L1-04-psql-basics-q08

```yaml
id: postgres-L1-04-psql-basics-q08
format: command-recall
difficulty: 2
tags: [psql-scripts, include]
source: https://www.postgresql.org/docs/17/app-psql.html
last-verified: 2026-09-26
status: verified
```

### Stem

From inside psql, which meta-command executes the SQL statements contained in the file `seed.sql` as though you had typed them?

### Answer

`\i seed.sql` (accepted: `\include seed.sql`)

### Why

`\i filename` reads input from the file and executes it as though it had been typed on the keyboard — the in-session equivalent of `psql -f seed.sql`.

## postgres-L1-04-psql-basics-q09

```yaml
id: postgres-L1-04-psql-basics-q09
format: command-recall
difficulty: 2
tags: [timing, psql-metacommands]
source: https://www.postgresql.org/docs/17/app-psql.html
last-verified: 2026-09-26
status: verified
```

### Stem

Which psql meta-command toggles the display of how long each SQL statement takes?

### Answer

`\timing` (accepted: `\timing on` to set explicitly)

### Why

`\timing` without a parameter toggles the elapsed-time display on or off; with a parameter (`on`/`off`) it sets it explicitly. The time shown is client-measured wall clock per statement.

## postgres-L1-04-psql-basics-q10

```yaml
id: postgres-L1-04-psql-basics-q10
format: mcq
difficulty: 1
tags: [roles, psql-metacommands]
source: https://www.postgresql.org/docs/17/app-psql.html
last-verified: 2026-09-26
status: verified
```

### Stem

Which psql meta-command lists the database roles (users/groups) on the server?

### Options

- A) `\dt`
- B) `\dn`
- C) `\du`
- D) `\l`

### Answer

C

### Why

`\du` lists database roles; since users and groups were unified into roles, it is equivalent to `\dg`.

### Why not

- A) `\dt` lists tables — the adjacent describe-command confusion.
- B) `\dn` lists schemas (namespaces).
- D) `\l` lists databases, not the roles that own them.

## postgres-L1-04-psql-basics-q11

```yaml
id: postgres-L1-04-psql-basics-q11
format: predict-output
difficulty: 2
tags: [describe, psql-metacommands]
source: https://www.postgresql.org/docs/17/app-psql.html
last-verified: 2026-09-26
status: verified
```

### Stem

In a database containing tables, views, materialized views, sequences, and indexes, you run the meta-command below. Which object kinds appear in the listing?

### Code

```text
\d
```

### Answer

Tables, views, materialized views, sequences, and foreign tables — but not indexes (bare `\d` is equivalent to `\dtvmsE`)

### Why

`\d` without a pattern is documented as equivalent to `\dtvmsE`: all visible tables (t), views (v), materialized views (m), sequences (s), and foreign tables (E). Indexes show up only via `\di` or within `\d tablename` output.

## postgres-L1-04-psql-basics-q12

```yaml
id: postgres-L1-04-psql-basics-q12
format: command-recall
difficulty: 2
tags: [editor, query-buffer]
source: https://www.postgresql.org/docs/17/app-psql.html
last-verified: 2026-09-26
status: verified
```

### Stem

Which psql meta-command opens the current query buffer in an external editor, so you can fix a long query before re-running it?

### Answer

`\e` (accepted: `\edit`)

### Why

`\e` opens the current query buffer (or a named file) in the editor from `PSQL_EDITOR`/`EDITOR`; on exit, the edited text becomes the new query buffer and is re-executed when it ends with a semicolon.
