---
lesson: postgres-L3-05-roles-privileges
title: Roles & privileges
skill: postgres
track: security
level: L3
status: verified
version-pin: "PostgreSQL 16/17"
question-count: 12
updated: 2026-09-26
---

## postgres-L3-05-roles-privileges-q01

```yaml
id: postgres-L3-05-roles-privileges-q01
format: mcq
difficulty: 3
tags: [public-role, default-privileges, functions]
source: https://www.postgresql.org/docs/17/ddl-priv.html
last-verified: 2026-09-26
status: verified
```

### Stem

You create a new function without granting anything. Which privilege does the `PUBLIC` pseudo-role hold on it by default?

### Options

- A) `USAGE` — callers can reference but not execute it
- B) No privilege — functions are locked down until explicitly granted
- C) `EXECUTE`, but only for functions in the `public` schema
- D) `EXECUTE` — every role can call new functions and procedures unless you revoke it

### Answer

D

### Why

PostgreSQL grants some privileges to `PUBLIC` at object creation: `CONNECT` and `TEMPORARY` on databases, `EXECUTE` on functions/procedures, and `USAGE` on languages and types. Security-sensitive functions (especially `SECURITY DEFINER`) therefore need an explicit `REVOKE EXECUTE ... FROM PUBLIC` — forgetting this is a recurring audit finding.

### Why not

- A) `USAGE` does not apply to functions; `EXECUTE` is the function privilege.
- B) True for tables, columns, sequences, schemas and tablespaces — but functions are on the "granted to PUBLIC" list, which is exactly the asymmetry people miss.
- C) The default is schema-independent; callable-everywhere is what makes it dangerous.

## postgres-L3-05-roles-privileges-q02

```yaml
id: postgres-L3-05-roles-privileges-q02
format: mcq
difficulty: 4
tags: [public-schema, pg15-change, create-privilege]
source: https://www.postgresql.org/docs/17/ddl-schemas.html
last-verified: 2026-09-26
status: verified
```

### Stem

An app that worked on a PostgreSQL 14 database fails on a freshly created PostgreSQL 16 database with `permission denied for schema public` when an unprivileged role runs `CREATE TABLE`. What changed?

### Options

- A) Since 15, only superusers may create tables in any schema
- B) The role lost its `LOGIN` attribute during the upgrade
- C) The `public` schema was removed entirely in PostgreSQL 15; databases upgraded from 14 keep it only for compatibility, so every unqualified `CREATE TABLE` fails
- D) Since PostgreSQL 15, `PUBLIC` no longer has `CREATE` on the `public` schema — only `USAGE`; creating objects there needs an explicit grant or ownership

### Answer

D

### Why

PostgreSQL 15 revoked `CREATE` on the `public` schema from `PUBLIC` (and made the schema owned by `pg_database_owner`), closing a long-standing CVE-2018-1058-style attack path where any user could plant objects ahead of others' `search_path`. Databases upgraded in place from an older version keep the old ACL, which is why the break shows up on new databases. Apps now get a dedicated schema or an explicit `GRANT CREATE ON SCHEMA public TO app;`.

### Why not

- A) Any role with `CREATE` on some schema can create there — no superuser requirement was added.
- B) `LOGIN` failures show up at connection time, not at `CREATE TABLE`.
- C) The schema still exists in every new database; only its default ACL changed.

## postgres-L3-05-roles-privileges-q03

```yaml
id: postgres-L3-05-roles-privileges-q03
format: what-breaks
difficulty: 4
tags: [default-privileges, grants, future-objects]
source: https://www.postgresql.org/docs/17/sql-alterdefaultprivileges.html
last-verified: 2026-09-26
status: verified
```

### Stem

A DBA provisions a reporting role with the command below. Two weeks later the app deploys a migration adding table `app.invoices_2026`. What happens when `reporting` queries it?

### Scenario

```sql
GRANT SELECT ON ALL TABLES IN SCHEMA app TO reporting;
```

### Options

- A) `permission denied` — `GRANT ... ON ALL TABLES` affects only tables existing at grant time; future tables need `ALTER DEFAULT PRIVILEGES`
- B) The query works — the grant is re-evaluated against the schema on each query
- C) The query works only if the new table is empty
- D) `permission denied` — but only until the next `ANALYZE` over the schema refreshes the ACL cache, after which the two-week-old grant finally applies to the new table

### Answer

A

### Why

`GRANT ... ON ALL TABLES IN SCHEMA` is a one-time bulk grant over the tables that exist at that moment. Coverage for future objects comes from `ALTER DEFAULT PRIVILEGES [FOR ROLE creator] IN SCHEMA app GRANT SELECT ON TABLES TO reporting;` — and it must be set for each role that will create the tables. This pair-of-commands requirement is the most common cause of "read-only role randomly loses access".

### Why not

- B) ACLs are stored per object at grant time; there is no live schema-level SELECT grant on tables (schemas only have `USAGE`/`CREATE`).
- C) Row contents never affect privilege checks.
- D) `ANALYZE` maintains statistics; ACLs have no cache to refresh.

## postgres-L3-05-roles-privileges-q04

```yaml
id: postgres-L3-05-roles-privileges-q04
format: command-recall
difficulty: 4
tags: [default-privileges, alter-default-privileges]
source: https://www.postgresql.org/docs/17/sql-alterdefaultprivileges.html
last-verified: 2026-09-26
status: verified
```

### Stem

Write the command that makes every table *the current role creates in the future* in schema `app` readable by role `reporting`.

### Answer

`ALTER DEFAULT PRIVILEGES IN SCHEMA app GRANT SELECT ON TABLES TO reporting;`

(accepted: with explicit `FOR ROLE <current role>`; without `IN SCHEMA app` if scoped globally)

### Why

`ALTER DEFAULT PRIVILEGES` changes the privileges applied to objects created *later*; it never touches existing objects (that's `GRANT ... ON ALL TABLES`). It is scoped to the creating role — defaults set by one migration user do not apply to tables created by another — a subtlety that keeps biting multi-user deployment pipelines.

## postgres-L3-05-roles-privileges-q05

```yaml
id: postgres-L3-05-roles-privileges-q05
format: mcq
difficulty: 4
tags: [aclitem, psql, grant-option]
source: https://www.postgresql.org/docs/17/ddl-priv.html
last-verified: 2026-09-26
status: verified
```

### Stem

`\dp` shows this ACL entry on a table: `calvin=r*w/hobbes`. What does it mean?

### Options

- A) `calvin` granted SELECT and UPDATE to `hobbes`
- B) `calvin` has read-write access to all of `hobbes`' tables
- C) `calvin` has SELECT with grant option and UPDATE without it, both granted by `hobbes`
- D) `calvin` has SELECT and UPDATE, and `hobbes` can revoke neither

### Answer

C

### Why

In aclitem notation the letters are privilege abbreviations (`r` = SELECT/"read", `w` = UPDATE/"write", `a` = INSERT/"append", `d` = DELETE, `D` = TRUNCATE, `x` = REFERENCES, `t` = TRIGGER), `*` marks grant option on the preceding privilege, and `/grantor` names who granted. So: SELECT with grant option, UPDATE without, granted by `hobbes`.

### Why not

- A) Reads the notation backwards: the role *before* `=` is the grantee, the role after `/` the grantor.
- B) The entry is per-object; nothing spans "all of a role's tables".
- D) The grantor (`hobbes`) — and the owner — can always revoke what they granted.

## postgres-L3-05-roles-privileges-q06

```yaml
id: postgres-L3-05-roles-privileges-q06
format: mcq
difficulty: 4
tags: [grant-option, revoke, cascade]
source: https://www.postgresql.org/docs/17/ddl-priv.html
last-verified: 2026-09-26
status: verified
```

### Stem

`hobbes` granted `calvin` SELECT `WITH GRANT OPTION`, and `calvin` re-granted SELECT to three other roles. `hobbes` now revokes `calvin`'s grant option (cascading). What happens to the three downstream roles?

### Options

- A) They keep SELECT until they next reconnect
- B) They lose SELECT too — privileges received directly or through a chain from that recipient are revoked with it
- C) They keep SELECT but lose the ability to query through views
- D) They keep SELECT permanently; once made, each grant is recorded independently, with no memory of the grantor who issued it

### Answer

B

### Why

Per the privilege system: if the grant option is subsequently revoked, all who received the privilege from that recipient — directly or through a chain of grants — lose it. Practically, dependent grants force you to use `REVOKE ... CASCADE` (a plain revoke fails while dependents exist), and the cascade is what cleans up the chain.

### Why not

- A) Privileges are catalog state checked per statement, not per session.
- C) View access is governed by the view owner's privileges — an unrelated mechanism.
- D) Grant chains are tracked (each aclitem records its grantor) precisely so revocation can cascade.

## postgres-L3-05-roles-privileges-q07

```yaml
id: postgres-L3-05-roles-privileges-q07
format: cloze-config
difficulty: 3
tags: [roles, login-attribute]
source: https://www.postgresql.org/docs/17/sql-createrole.html
last-verified: 2026-09-26
status: verified
```

### Stem

Fill in the role attribute without which this new role cannot open a database connection (it is what distinguishes a "user" from a group-style role).

### Config

```sql
CREATE ROLE app_writer ____ PASSWORD 'secret';
```

### Answer

LOGIN

(accepted: `WITH LOGIN`)

### Why

Only roles with the `LOGIN` attribute can be used as the initial connection role; `CREATE USER` is exactly `CREATE ROLE` with `LOGIN` as default. Group-style roles are created `NOLOGIN` (the default for `CREATE ROLE`) and get members via `GRANT role TO member`.

## postgres-L3-05-roles-privileges-q08

```yaml
id: postgres-L3-05-roles-privileges-q08
format: order-steps
difficulty: 3
tags: [read-only-role, provisioning]
source: https://www.postgresql.org/docs/17/ddl-priv.html
last-verified: 2026-09-26
status: verified
```

### Stem

Order the provisioning of a durable read-only access path to schema `app` for analysts.

### Steps

- A) Grant object access: `GRANT USAGE ON SCHEMA app TO readonly; GRANT SELECT ON ALL TABLES IN SCHEMA app TO readonly;`
- B) Create the group role: `CREATE ROLE readonly NOLOGIN;`
- C) Create login members: `CREATE ROLE alice LOGIN PASSWORD '...' IN ROLE readonly;`
- D) Cover future tables: `ALTER DEFAULT PRIVILEGES IN SCHEMA app GRANT SELECT ON TABLES TO readonly;`

### Answer

B, A, D, C

### Why

Group role first, then existing-object grants, then default privileges so tomorrow's tables are covered, then the human logins as members. Encapsulating grants in a `NOLOGIN` group role means onboarding/offboarding is a membership change, not a privilege audit — the pattern the docs' privilege model is built around.

## postgres-L3-05-roles-privileges-q09

```yaml
id: postgres-L3-05-roles-privileges-q09
format: debug-snippet
difficulty: 4
tags: [schema-usage, permission-denied]
source: https://www.postgresql.org/docs/17/ddl-priv.html
last-verified: 2026-09-26
status: verified
```

### Stem

Despite the grant below, role `ro` gets an error on `SELECT * FROM app.orders`. Why?

### Code

```sql
GRANT SELECT ON app.orders TO ro;
-- as ro:
SELECT * FROM app.orders;
-- ERROR:  permission denied for schema app
```

### Options

- A) The grant only takes effect after `ro` reconnects
- B) `ro` lacks `USAGE` on schema `app` — table privileges are useless without the right to look up objects inside the schema
- C) `app.orders` is owned by a different role than the grantor, so the `SELECT` grant cannot attach to it until ownership is transferred
- D) `SELECT` must be granted on every column individually

### Answer

B

### Why

Accessing any object requires `USAGE` on its containing schema in addition to the object-level privilege; the error message even names the schema, not the table. `GRANT USAGE ON SCHEMA app TO ro;` completes the pair. The two-level check is the single most frequent "but I granted SELECT!" ticket.

### Why not

- A) Privilege changes are visible immediately to existing sessions' subsequent statements.
- C) Owners grant on their own objects all the time; ownership by a third party doesn't invalidate a grant made by someone with grant rights.
- D) Column grants are an optional finer-grained mechanism; a table-level `SELECT` covers all columns.

## postgres-L3-05-roles-privileges-q10

```yaml
id: postgres-L3-05-roles-privileges-q10
format: mcq
difficulty: 4
tags: [predefined-roles, pg-read-all-data]
source: https://www.postgresql.org/docs/17/predefined-roles.html
last-verified: 2026-09-26
status: verified
```

### Stem

You need a monitoring role that can read every table, view, and sequence in every schema — including ones created later — without being superuser. Which single grant achieves this in PostgreSQL 14+?

### Options

- A) `ALTER ROLE monitor SUPERUSER;` — there is no narrower option
- B) `GRANT pg_monitor TO monitor;`
- C) `GRANT pg_read_all_data TO monitor;`
- D) `GRANT SELECT ON DATABASE mydb TO monitor;`

### Answer

C

### Why

The predefined role `pg_read_all_data` conveys the effect of SELECT on all tables, views, and sequences plus USAGE on all schemas, current and future — exactly the "global read-only" need. Its sibling `pg_write_all_data` covers INSERT/UPDATE/DELETE.

### Why not

- A) Superuser bypasses all checks — massively more than required, and the question exists because the narrower option does.
- B) `pg_monitor` bundles the monitoring *views/settings* roles (`pg_read_all_stats`, `pg_read_all_settings`, `pg_stat_scan_tables`) — it does not read user table data.
- D) `SELECT` is not a database-level privilege; the statement fails with `invalid privilege type SELECT for database`, though people expect it to exist.

## postgres-L3-05-roles-privileges-q11

```yaml
id: postgres-L3-05-roles-privileges-q11
format: fill-blank
difficulty: 3
tags: [public-role, connect-privilege, database-hardening]
source: https://www.postgresql.org/docs/17/ddl-priv.html
last-verified: 2026-09-26
status: verified
```

### Stem

Complete the privilege to revoke so that roles can no longer connect to the `payments` database merely by existing (databases grant it to `PUBLIC` at creation).

### Code

```sql
REVOKE ____ ON DATABASE payments FROM PUBLIC;
```

### Answer

CONNECT

(accepted: `CONNECT, TEMPORARY`; lowercase)

### Why

`PUBLIC` receives `CONNECT` and `TEMPORARY` on a database at creation, so any role that passes pg_hba.conf can connect unless you revoke it and grant `CONNECT` selectively. Defense-in-depth setups revoke both from PUBLIC on sensitive databases.

## postgres-L3-05-roles-privileges-q12

```yaml
id: postgres-L3-05-roles-privileges-q12
format: fill-blank
difficulty: 3
tags: [catalog-views, pg-roles]
source: https://www.postgresql.org/docs/17/view-pg-roles.html
last-verified: 2026-09-26
status: verified
```

### Stem

Complete the catalog view that any user may query to inspect role attributes (`rolsuper`, `rolcanlogin`, `rolconnlimit`, ...) with the password column blanked out.

### Code

```sql
SELECT rolname, rolsuper, rolcanlogin
FROM ____
WHERE rolname NOT LIKE 'pg\_%';
```

### Answer

pg_roles

### Why

`pg_roles` is the publicly readable view over `pg_authid`; it exposes role attributes while showing `rolpassword` as `********`. The underlying `pg_authid` catalog (which holds password hashes) is restricted — which is why tooling and monitoring should read `pg_roles`.
