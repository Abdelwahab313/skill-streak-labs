---
lesson: postgres-L4-05-rls-audit
title: Row-level security & auditing
skill: postgres
track: security
level: L4
status: verified
version-pin: "PostgreSQL 16/17"
question-count: 12
updated: 2026-09-26
---

## postgres-L4-05-rls-audit-q01

```yaml
id: postgres-L4-05-rls-audit-q01
format: mcq
difficulty: 4
tags: [rls, default-deny]
source: https://www.postgresql.org/docs/17/ddl-rowsecurity.html
last-verified: 2026-09-26
status: verified
```

### Stem

`ALTER TABLE accounts ENABLE ROW LEVEL SECURITY;` runs on a table that has no policies yet. What can an ordinary role with GRANTed SELECT now do?

### Options

- A) SELECT works but writes are blocked
- B) The ALTER fails because at least one policy must exist first
- C) Nothing row-wise — with RLS enabled and no policy, a default-deny policy applies: no rows are visible or modifiable for non-exempt roles
- D) Everything, until the first policy narrows access

### Answer

C

### Why

Once row security is enabled on a table, every row access must be allowed by some policy; absent any, the documented default-deny policy applies and the table appears empty to affected roles. This makes enabling RLS safe-by-default but also means "enable first, add policies later" is an availability incident for the application role. Whole-table operations like TRUNCATE and REFERENCES are not subject to row security.

### Why not

- A) The default-deny covers reads and writes alike; there is no read carve-out.
- B) Enabling RLS with zero policies is legal — that is exactly when default-deny matters.
- D) Default-*allow* would make a forgotten policy a data leak; PostgreSQL chose the opposite.

## postgres-L4-05-rls-audit-q02

```yaml
id: postgres-L4-05-rls-audit-q02
format: mcq
difficulty: 4
tags: [rls, using, with-check]
source: https://www.postgresql.org/docs/17/sql-createpolicy.html
last-verified: 2026-09-26
status: verified
```

### Stem

In `CREATE POLICY`, what is the division of labor between the `USING` expression and the `WITH CHECK` expression?

### Options

- A) They are synonyms kept for compatibility; `WITH CHECK` is the newer spelling, and a policy may use either one to hold the same row predicate for every command
- B) `USING` filters which existing rows are visible/actionable (SELECT, UPDATE's targets, DELETE); `WITH CHECK` validates new rows (INSERT, UPDATE's new values)
- C) `USING` applies to reads, while `WITH CHECK` governs DDL on the table — ALTER, TRUNCATE, and DROP are allowed only when its predicate passes
- D) `USING` names the roles the policy applies to, while `WITH CHECK` holds the row predicate those roles are filtered by

### Answer

B

### Why

`USING` is the visibility gate: rows failing it are silently filtered from queries and from being update/delete targets. `WITH CHECK` is the write gate: new or updated rows failing it raise a policy-violation error rather than being silently dropped. For `ALL` and `UPDATE` policies with no `WITH CHECK`, the `USING` expression does both jobs.

### Why not

- A) They coexist in one policy precisely because reading and writing need different predicates (e.g. read your team's rows, write only your own).
- C) Policies govern rows, never DDL; DDL rights remain the owner's.
- D) Roles are named in the `TO role` clause; both expressions are predicates over the row.

## postgres-L4-05-rls-audit-q03

```yaml
id: postgres-L4-05-rls-audit-q03
format: what-breaks
difficulty: 5
tags: [rls, owner-bypass, force-rls]
source: https://www.postgresql.org/docs/17/ddl-rowsecurity.html
last-verified: 2026-09-26
status: verified
```

### Stem

Tenant-isolation policies pass every test in staging. In production, the app connects as the role that *owns* the tables — and every tenant can see every other tenant's rows. Why, and what is the smallest fix at the database level?

### Scenario

RLS enabled, correct policies exist; application role = table owner.

### Options

- A) Policies are session-scoped and dropped when a new connection starts unless re-created per session, which the staging test harness did on every connection but the production app never does
- B) Table owners normally bypass row security; connect as a non-owner role or run `ALTER TABLE ... FORCE ROW LEVEL SECURITY` so the owner is subject to its policies
- C) RLS is not enforced for queries arriving through connection poolers, because the pooler's shared server connections carry no per-tenant session identity
- D) The staging policies were PERMISSIVE; production needs RESTRICTIVE ones, since only restrictive policies bind a table's owner

### Answer

B

### Why

Superusers and roles with BYPASSRLS always bypass row security, and table owners normally do too — a sensible default for maintenance that becomes a silent full-table leak when the application runs as owner. `FORCE ROW LEVEL SECURITY` subjects the owner to the table's policies; the sounder architecture is a dedicated unprivileged application role. Note the failure is silent: queries succeed, just unfiltered.

### Why not

- A) Policies are persistent catalog objects; sessions never affect their existence.
- C) RLS is evaluated per role/query inside the server; poolers are irrelevant (barring role-switching mistakes, a different bug).
- D) Permissive vs restrictive changes how multiple policies combine, not whether the owner is exempt.

## postgres-L4-05-rls-audit-q04

```yaml
id: postgres-L4-05-rls-audit-q04
format: fill-blank
difficulty: 4
tags: [rls, with-check, tenancy]
source: https://www.postgresql.org/docs/17/sql-createpolicy.html
last-verified: 2026-09-26
status: verified
```

### Stem

The policy below lets tenants see their rows, but an UPDATE can still *re-point* a row to another tenant. Complete it so written rows must also belong to the current tenant.

### Code

```sql
CREATE POLICY tenant_rw ON documents
  USING (tenant_id = current_setting('app.tenant_id')::bigint)
  ____ (tenant_id = current_setting('app.tenant_id')::bigint);
```

### Answer

`WITH CHECK` (accepted: `with check`)

### Why

`USING` alone controls which rows are reachable; the values a write *produces* are validated by `WITH CHECK`. Without it, an UPDATE that satisfies `USING` on the old row could set `tenant_id` to another tenant — leaking the row out of the writer's own partition. (When `WITH CHECK` is omitted, `USING` is applied to new rows too, but stating both makes the asymmetric cases explicit and survives later edits to either side.)

## postgres-L4-05-rls-audit-q05

```yaml
id: postgres-L4-05-rls-audit-q05
format: mcq
difficulty: 5
tags: [rls, permissive, restrictive]
source: https://www.postgresql.org/docs/17/sql-createpolicy.html
last-verified: 2026-09-26
status: verified
```

### Stem

A table has three applicable policies: two PERMISSIVE (P1, P2) and one RESTRICTIVE (R1). Which boolean combination decides whether a row is visible?

### Options

- A) `P1 OR P2 OR R1`
- B) `P1 AND P2 AND R1`
- C) `(P1 OR P2) AND R1`
- D) `(P1 AND P2) OR R1`

### Answer

C

### Why

Permissive policies are combined with OR (any one grants access); restrictive policies are combined with AND (every one must pass). A record is accessible only if at least one permissive policy allows it *and* all restrictive policies pass — and at least one permissive policy must exist at all, since restrictive-only means nothing is ever granted.

### Why not

- A) OR-ing a restrictive policy would let it widen access; restrictive policies can only subtract.
- B) AND-ing permissive policies would make each new grant *narrow* access — the opposite of their role.
- D) This inverts both combination rules.

## postgres-L4-05-rls-audit-q06

```yaml
id: postgres-L4-05-rls-audit-q06
format: debug-snippet
difficulty: 5
tags: [rls, restrictive, permissive]
source: https://www.postgresql.org/docs/17/sql-createpolicy.html
last-verified: 2026-09-26
status: verified
```

### Stem

Security hardening added the policy below as the *only* policy on the table. Now the application role sees zero rows, even ones matching the predicate. Why?

### Code

```sql
ALTER TABLE invoices ENABLE ROW LEVEL SECURITY;

CREATE POLICY invoices_region ON invoices
  AS RESTRICTIVE
  USING (region = current_setting('app.region'));

SET app.region = 'eu';
SELECT count(*) FROM invoices;  -- returns 0, table has EU rows
```

### Options

- A) Restrictive policies only *reduce* access that permissive policies grant; with no permissive policy nothing is granted — add a permissive policy (or make this one permissive)
- B) `current_setting` always returns NULL when evaluated inside a policy expression, because custom settings are hidden from RLS, so every comparison fails
- C) RESTRICTIVE policies apply only to superusers; for ordinary roles the table falls back to default-deny, hiding every row
- D) The SET must be issued as `SET LOCAL` inside the same transaction as the query, because policies read settings from the transaction's snapshot, not the session — a plain session-level SET is invisible to them

### Answer

A

### Why

The CREATE POLICY docs state it directly: there must be at least one permissive policy to grant access before restrictive policies can usefully reduce it — only-restrictive means no records are accessible. The mental model is "permissive builds the allowed set with OR; restrictive intersects it with AND"; intersecting an empty set yields nothing.

### Why not

- B) `current_setting('app.region')` returns the set value here; even so, a NULL comparison would be a data-dependent filter, not a guaranteed empty result on *all* rows regardless of predicate.
- C) Superusers bypass RLS entirely; policy kind never targets them.
- D) Plain `SET` is visible to subsequent statements in the session; LOCAL only scopes it to a transaction.

## postgres-L4-05-rls-audit-q07

```yaml
id: postgres-L4-05-rls-audit-q07
format: cloze-config
difficulty: 4
tags: [pgaudit, shared-preload-libraries]
source: https://github.com/pgaudit/pgaudit
last-verified: 2026-09-26
status: verified
```

### Stem

pgAudit must be active cluster-wide so `pgaudit.log = 'write, ddl'` takes effect. Complete the `postgresql.conf` line (requires a restart).

### Config

```conf
shared_preload_libraries = '____'
```

### Answer

`pgaudit`

### Why

pgAudit hooks into the executor and utility paths, so its library must be loaded at server start via `shared_preload_libraries`; `CREATE EXTENSION pgaudit` alone (or setting `pgaudit.*` GUCs) does nothing without it. This is the standard pattern for audit/stats extensions (`pg_stat_statements` likewise).

## postgres-L4-05-rls-audit-q08

```yaml
id: postgres-L4-05-rls-audit-q08
format: mcq
difficulty: 5
tags: [pgaudit, session-object-logging]
source: https://github.com/pgaudit/pgaudit
last-verified: 2026-09-26
status: verified
```

### Stem

pgAudit offers session audit logging and object audit logging. An auditor wants statements logged *only* when they touch three specific sensitive tables — not every WRITE in the database. Which mode fits, and how is its scope defined?

### Options

- A) Neither mode; per-table auditing requires an AFTER trigger on each of the three tables that writes every touching statement into a separate audit table, since pgAudit has no way to scope logging to individual tables
- B) Session audit logging plus a WHERE-style filter in `pgaudit.log`, e.g. naming the three tables so only matching statements are logged
- C) Session audit logging with `pgaudit.log = 'read, write'` — it is automatically scoped to tables that have audit grants
- D) Object audit logging — grant privileges on just those tables to the role named in `pgaudit.role`; only statements touching objects granted to that role are logged

### Answer

D

### Why

Session logging is class-based (`pgaudit.log` = READ, WRITE, DDL, ROLE, FUNCTION, MISC, …) and applies to everything a session does in those classes. Object logging inverts the scoping: you designate an audit role in `pgaudit.role` and GRANT it the privileges (e.g. SELECT, UPDATE) on exactly the relations to watch — pgAudit then logs statements affecting those objects only, giving fine-grained scope without log-flooding the whole cluster.

### Why not

- A) Trigger-based auditing is the pre-pgAudit workaround and cannot see SELECTs at all.
- B) `pgaudit.log` accepts class names only; no predicate syntax exists.
- C) Session logging has no per-table scope; `'read, write'` logs those classes everywhere.

## postgres-L4-05-rls-audit-q09

```yaml
id: postgres-L4-05-rls-audit-q09
format: what-breaks
difficulty: 5
tags: [rls, referential-integrity, covert-channel]
source: https://www.postgresql.org/docs/17/ddl-rowsecurity.html
last-verified: 2026-09-26
status: verified
```

### Stem

Tenant A cannot SELECT tenant B's `customers` rows thanks to RLS. Yet tenant A can *learn which customer ids exist* for tenant B. Through what mechanism?

### Scenario

`orders.customer_id` has a foreign key to `customers(id)`; both tables have tenant RLS policies.

### Options

- A) Referential-integrity checks always bypass row security — inserting an order with a guessed `customer_id` succeeds or fails depending on whether the hidden row exists
- B) `EXPLAIN (ANALYZE, VERBOSE)` output prints the hidden rows' key values in its filter and index-condition lines, even when the policy removes them from the result
- C) The FK constraint copies the referenced rows into tenant A's visibility, so any `customers` row an order points at becomes readable through the policy, exposing tenant B's ids to tenant A
- D) RLS policies do not apply to tables reached through JOINs, only to the query's first FROM item, so joining `orders` to `customers` reveals tenant B's rows

### Answer

A

### Why

The docs call this out: referential integrity checks always bypass row security to keep data consistent, and schema designers must take care to avoid such "covert channel" leaks. An FK validation errors (`violates foreign key constraint`) exactly when the referenced hidden row is absent — turning constraint errors into an existence oracle. Mitigations: don't let untrusted tenants reference shared tables directly, use composite keys that include `tenant_id`, or validate through security-definer functions.

### Why not

- B) EXPLAIN shows plans and estimates, not row values from RLS-hidden tuples.
- C) FKs verify existence; they never widen policy visibility of the referenced rows' *contents*.
- D) Policies are applied per table access inside any query shape, JOINs included.

## postgres-L4-05-rls-audit-q10

```yaml
id: postgres-L4-05-rls-audit-q10
format: command-recall
difficulty: 4
tags: [bypassrls, roles]
source: https://www.postgresql.org/docs/17/sql-createrole.html
last-verified: 2026-09-26
status: verified
```

### Stem

An ETL export job must read every row of every RLS-protected table without being a superuser. Which command creates a login role with that standing exemption?

### Answer

`CREATE ROLE etl_export LOGIN BYPASSRLS;` (accepted: attribute order variants, `CREATE USER etl_export BYPASSRLS;`)

### Why

The `BYPASSRLS` role attribute exempts the role from every row-security policy, exactly like superusers but without the rest of superuser power — the least-privilege pattern for backups and full-table ETL (`pg_dump` under RLS is the canonical use case, since a filtered dump would be a silent partial backup). Grant it deliberately: it is a standing policy exemption, and only superusers or roles that already have `BYPASSRLS` can create such a role.

## postgres-L4-05-rls-audit-q11

```yaml
id: postgres-L4-05-rls-audit-q11
format: mcq
difficulty: 4
tags: [pgaudit, log-statement]
source: https://github.com/pgaudit/pgaudit
last-verified: 2026-09-26
status: verified
```

### Stem

Compliance asks why `log_statement = 'all'` is not enough and pgAudit is needed. What is the substantive difference?

### Options

- A) pgAudit is faster on busy systems because it samples a configurable fraction of statements instead of logging every one, keeping log volume and I/O overhead predictable even under heavy compliance-driven load
- B) `log_statement` cannot log SELECT statements at any setting — it covers only DDL and data-modifying commands, so read access to sensitive tables goes unrecorded
- C) pgAudit writes its records to a tamper-proof, append-only catalog table instead of the server log, so a superuser cannot edit the audit trail afterward
- D) pgAudit produces classified audit records with class- or object-scoped filtering, and logs what statements *do* (e.g. statements inside functions) — `log_statement` dumps raw text only

### Answer

D

### Why

pgAudit's stated purpose: `log_statement` gives you the text a client sent, unclassified and unscoped — an auditor cannot reliably filter it, and `DO` blocks or function bodies hide what actually executed. pgAudit emits structured entries (AUDIT: SESSION/OBJECT, class, object identity, statement) filtered by class (`pgaudit.log`) or by object grants (`pgaudit.role`), which is what turns server logs into an audit trail.

### Why not

- A) Auditing adds overhead; pgAudit does not sample — its selectivity is scoping, not sampling.
- B) `log_statement = 'all'` logs SELECTs; the weaker settings (`ddl`, `mod`) don't.
- C) pgAudit writes to the standard server log; tamper-resistance comes from shipping logs off-host either way.

## postgres-L4-05-rls-audit-q12

```yaml
id: postgres-L4-05-rls-audit-q12
format: predict-output
difficulty: 4
tags: [rls, default-deny]
source: https://www.postgresql.org/docs/17/ddl-rowsecurity.html
last-verified: 2026-09-26
status: verified
```

### Stem

`docs` contains 500 rows. RLS was just enabled and no policy exists. A role with GRANTed SELECT (not owner, not superuser, no BYPASSRLS) runs the query. What does psql print?

### Code

```sql
SELECT count(*) FROM docs;
```

### Options

- A) `ERROR:  permission denied for table docs`
- B) `ERROR:  row-level security policy violation`
- C) ` count \n-------\n   500\n(1 row)` — count bypasses row filtering
- D) ` count \n-------\n     0\n(1 row)` — the query succeeds and counts zero rows

### Answer

D

### Why

Default-deny RLS *filters* rows rather than rejecting queries: with SELECT privilege the statement is authorized, but no rows pass the (absent) policies, so aggregation sees an empty table and returns 0. This silence is operationally important — an RLS misconfiguration looks like missing data, not like an error in the logs.

### Why not

- A) Table-level privilege was granted; RLS acts after privilege checks and never raises "permission denied" for reads.
- B) Policy-violation errors exist only on the write path (`WITH CHECK` failures), never for SELECT.
- C) Aggregates run over the policy-filtered row set like any other query.

