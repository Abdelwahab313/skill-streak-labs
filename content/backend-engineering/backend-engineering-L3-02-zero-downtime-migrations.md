---
lesson: backend-engineering-L3-02-zero-downtime-migrations
title: Zero-downtime schema migrations
skill: backend-engineering
track: data-changes
level: L3
status: verified
version-pin: "PostgreSQL 17.11 (code items); concepts unpinned"
question-count: 12
updated: 2026-09-28
---

## backend-engineering-L3-02-zero-downtime-migrations-q01

```yaml
id: backend-engineering-L3-02-zero-downtime-migrations-q01
format: mcq
difficulty: 3
tags: [add-column, constant-default, table-rewrite]
source: https://www.postgresql.org/docs/17/sql-altertable.html
last-verified: 2026-09-28
status: verified
also: [postgres-BR-03-zero-downtime-migrations]
```

### Stem

A PR adds `status text NOT NULL DEFAULT 'active'` to `orders` (400M rows,
2,000 writes/s) as one ALTER TABLE, and the reviewer asks for it to be split
into add-nullable, backfill, then SET NOT NULL. What do you ship?

Constraints: PostgreSQL 17; migrations run through the deploy pipeline under
`lock_timeout = '2s'` with retries; the default is a constant; no maintenance
window.

### Options

- A) The single ALTER TABLE exactly as written, run through the pipeline under its lock_timeout and retry loop
- B) Add the column nullable, backfill 'active' in 5,000-row batches, then SET NOT NULL through a validated CHECK constraint
- C) Build a copy of the table with the new column, sync it with logical replication, and swap the names in one transaction
- D) The single ALTER TABLE, but from a manual psql session in the lowest-traffic hour, without the pipeline's lock_timeout

### Answer

A

### Why

With a non-volatile default, "the default is evaluated at the time of the
statement and the result stored in the table's metadata" and "in neither case
is a rewrite of the table required" (ALTER TABLE docs, Notes). One stored
value stands in for every existing row, so the statement is a catalog change:
on a 3M-row copy it took 5.8 ms and the table's filenode did not change,
while the same statement with a volatile default took 7.8 s and produced a
new file. The three-step dance exists for the volatile case.

### Tradeoffs

- A) fits — accept: a brief ACCESS EXCLUSIVE lock that may need several retries behind long transactions. The constant is stored once in the catalog, so the 400M rows are never touched.
- B) wins when the default is volatile or computed per row (`now()`, `gen_random_uuid()`) — here it is a constant, so three migrations and a 400M-row backfill buy nothing.
- C) wins when the change forces a rewrite anyway (a type change on the primary key) — here a copy, a replication slot and a swap replace a 6 ms catalog change.
- D) breaks at a long-running transaction on `orders` — without lock_timeout the ALTER queues behind it, and every later query on the table queues behind the ALTER (reproduced in q02).

### Verified-output

```
 filenode_before 
-----------------
           16425
ALTER TABLE
Time: 5.818 ms
 filenode_after_constant_default 
---------------------------------
                           16425
ALTER TABLE
Time: 7761.322 ms (00:07.761)
 filenode_after_volatile_default 
---------------------------------
                           16435
```
docker postgres:17 (PostgreSQL 17.11 on aarch64-unknown-linux-gnu), `orders` with 3,000,000 rows; first `ADD COLUMN status text NOT NULL DEFAULT 'active'`, then `ADD COLUMN batch_id uuid NOT NULL DEFAULT gen_random_uuid()`

## backend-engineering-L3-02-zero-downtime-migrations-q02

```yaml
id: backend-engineering-L3-02-zero-downtime-migrations-q02
format: what-breaks
difficulty: 4
tags: [lock-timeout, lock-queue, migration-runner]
source: https://www.postgresql.org/docs/17/runtime-config-client.html
last-verified: 2026-09-28
status: verified
also: [postgres-L3-07-locking-contention]
```

### Stem

Your pipeline runs each migration right after merge, at any hour, and last
Tuesday an `ADD COLUMN` queued behind a 20-minute report and took the whole
`orders` table down with it. Which guard do you add to the migration runner?

Constraints: 2 devs; the report is a nightly job that must finish; migrations
also include `VALIDATE CONSTRAINT` and `CREATE INDEX CONCURRENTLY` steps that
take minutes; PostgreSQL 17.

### Scenario

```
pid 116  report: SELECT ... FROM orders ..., running for 20 min (holds ACCESS SHARE)

 pid | state  | wait_event_type | blocked_by |                   query
-----+--------+-----------------+------------+--------------------------------------------
 124 | active | Lock            | {116}      | ALTER TABLE orders ADD COLUMN note2 text;
 130 | active | Lock            | {124}      | SELECT count(*) FROM orders WHERE id = 42;
```

### Options

- A) `SET statement_timeout = '2s'` at the start of every migration, so no migration statement can run for longer than that
- B) Schedule the runner to apply merged migrations only in a 03:00 window, when interactive traffic is at its lowest
- C) `SET lock_timeout = '2s'` before each DDL statement, and retry the statement with backoff when it is cancelled
- D) Before each migration, terminate every backend whose transaction has been open longer than 60 s with `pg_terminate_backend`

### Answer

C

### Why

`lock_timeout` aborts "any statement that waits longer than the specified
amount of time while attempting to acquire a lock", whereas
`statement_timeout` bounds the whole statement (runtime-config-client). The
ALTER needs ACCESS EXCLUSIVE, which conflicts with the report's ACCESS SHARE,
and every later request on the table queues behind the waiting ALTER. With a
2 s lock_timeout the ALTER is cancelled and the queue drains: in the
reproduction the blocked SELECT returned after 1,016 ms, and the migration
simply retries later.

### Tradeoffs

- A) breaks at the `VALIDATE CONSTRAINT` and `CREATE INDEX CONCURRENTLY` steps — statement_timeout measures the whole statement, so minutes-long steps are cancelled after 2 s, and a cancelled concurrent build leaves an INVALID index behind.
- B) wins when merges can wait for a window with no long transactions — here the report runs at night, and the pipeline applies migrations on merge at any hour.
- C) fits — accept: migrations sometimes fail and re-run, and someone owns the retry loop. The ALTER gives up after 2 s of waiting, so the queue behind it drains instead of growing.
- D) wins when every long transaction is disposable, such as ad-hoc analyst sessions — here the nightly report must finish, and killing it on every deploy only reruns it.

### Verified-output

```
== session 2 (ALTER, lock_timeout 2s)
SET
ERROR:  canceling statement due to lock timeout
Time: 2005.281 ms (00:02.005)
== session 3 (SELECT, started 1 s after the ALTER)
 count 
-------
     1
(1 row)

Time: 1016.046 ms (00:01.016)
== observer at t=1.4 s after the ALTER
 pid | state  | wait_event_type | blocked_by |                   query                    
-----+--------+-----------------+------------+--------------------------------------------
 124 | active | Lock            | {116}      | ALTER TABLE orders ADD COLUMN note2 text;
 130 | active | Lock            | {124}      | SELECT count(*) FROM orders WHERE id = 42;
```
docker postgres:17 (PostgreSQL 17.11); session 1 (pid 116) held an open transaction after `SELECT count(*) FROM orders`; observer query joined `pg_stat_activity` with `pg_blocking_pids(pid)`

## backend-engineering-L3-02-zero-downtime-migrations-q03

```yaml
id: backend-engineering-L3-02-zero-downtime-migrations-q03
format: debug-snippet
difficulty: 3
tags: [create-index-concurrently, transaction-block, migration-runner]
source: https://www.postgresql.org/docs/17/sql-createindex.html
last-verified: 2026-09-28
status: verified
```

### Stem

The migration below fails in CI with the output shown; the runner wraps every
migration in a transaction. What is the fix?

Constraints: `orders` has 400M rows and 2,000 writes/s; the index must go in
without blocking writes; PostgreSQL 17.

### Code

```sql
-- 0042_orders_customer_idx.sql, as the runner executes it
BEGIN;
CREATE INDEX CONCURRENTLY orders_customer_idx ON orders (customer_id);
COMMIT;
```

```
BEGIN
ERROR:  CREATE INDEX CONCURRENTLY cannot run inside a transaction block
ROLLBACK
```

### Options

- A) Drop `CONCURRENTLY`: inside the runner's transaction the build is atomic anyway, and a plain CREATE INDEX only blocks writes briefly
- B) Mark this migration as non-transactional in the runner (its disable-transaction flag) so the concurrent build runs on its own, outside BEGIN and COMMIT
- C) Add `SET lock_timeout = '2s'` before the CREATE INDEX; the error is the runner's transaction waiting on a lock the concurrent build cannot take
- D) The name collides with an INVALID index left by an earlier failed attempt; drop that index first and the migration runs inside the transaction

### Answer

B

### Why

A concurrent build is several transactions by design: "the index is actually
entered as an 'invalid' index into the system catalogs in one transaction,
then two table scans occur in two more transactions", each waiting for
existing writers to finish (CREATE INDEX docs). It therefore cannot be a step
inside somebody else's transaction, so the migration must run with the
wrapper off, as one statement on its own, still under the runner's
lock_timeout.

### Why not

- A) A plain CREATE INDEX takes SHARE, which blocks every INSERT, UPDATE and DELETE for the whole build on 400M rows; minutes of write outage at 2,000 writes/s.
- C) lock_timeout bounds waiting for a lock; this error is raised before any lock is requested, because of the transaction block itself.
- D) A leftover INVALID index gives "relation already exists"; this message names the transaction block, and the fix for an INVALID leftover is to drop it and rerun outside a transaction.

### Verified-output

```
BEGIN
psql:<stdin>:3: ERROR:  CREATE INDEX CONCURRENTLY cannot run inside a transaction block
ROLLBACK
```
docker postgres:17 (PostgreSQL 17.11), the three statements above fed to psql from a file

## backend-engineering-L3-02-zero-downtime-migrations-q04

```yaml
id: backend-engineering-L3-02-zero-downtime-migrations-q04
format: predict-output
difficulty: 4
trap: true
tags: [lock-queue, access-share, lock-timeout]
source: https://www.postgresql.org/docs/17/explicit-locking.html
last-verified: 2026-09-28
status: verified
also: [postgres-L3-07-locking-contention]
```

### Stem

Session 1 has read `orders` inside a transaction it left open; session 2 runs
the migration below; session 3 is an app request started 1 s after session 2.
What does session 3 print?

Constraints: PostgreSQL 17; session 1 stays open for 8 s; `\timing on` in
session 3.

### Code

```sql
-- session 2 (migration), started while session 1 is open
SET lock_timeout = '2s';
ALTER TABLE orders ADD COLUMN note2 text;

-- session 3 (app), started 1 s after session 2
SELECT count(*) FROM orders WHERE id = 42;
```

### Options

- A) The count at once, in a few milliseconds: a waiting ALTER holds no lock yet, so a plain SELECT is not blocked by it
- B) The count after about 7 s, once session 1's transaction ends and the ALTER has run to completion ahead of it
- C) `ERROR: canceling statement due to lock timeout` after 2 s, because the SELECT inherits the migration session's lock_timeout
- D) The count after about 1 s, the moment the ALTER gives up its lock request and the queue behind it drains

### Answer

D

### Why

ACCESS SHARE, which every SELECT takes, "conflicts with the ACCESS EXCLUSIVE
lock mode only" (explicit-locking), and conflicting requests are granted in
arrival order, so the SELECT waits behind the ALTER's pending ACCESS EXCLUSIVE
request even though the ALTER holds nothing yet. The ALTER is cancelled 2 s
after it started, 1 s after the SELECT arrived, and the SELECT then runs
(1,016 ms measured). That 1 s blip is the whole point of the short timeout:
without it the SELECT waits for session 1.

### Why not

- A) A queued lock request is not nothing: new conflicting requests wait behind it, otherwise the DDL could starve forever.
- B) That is the outcome without lock_timeout; the guard cuts the wait to the timeout.
- C) lock_timeout is a per-session setting session 3 never set, and a lock wait by itself raises no error.

### Verified-output

```
Timing is on.
 count 
-------
     1
(1 row)

Time: 1016.046 ms (00:01.016)
```
docker postgres:17 (PostgreSQL 17.11), session 3; session 2 printed `ERROR:  canceling statement due to lock timeout` after 2005 ms

## backend-engineering-L3-02-zero-downtime-migrations-q05

```yaml
id: backend-engineering-L3-02-zero-downtime-migrations-q05
format: order-steps
difficulty: 3
tags: [expand-contract, rename-column, rolling-deploy]
source: https://www.postgresql.org/docs/17/sql-altertable.html
last-verified: 2026-09-28
status: verified
also: [postgres-BR-03-zero-downtime-migrations]
```

### Stem

`users.username` must become `users.handle`, and 30 app instances roll over
in 10 minutes on every deploy. Order the change so that at every step every
running instance works.

Constraints: no instance may see a column it expects missing; each step is a
separate deploy; PostgreSQL 17.

### Steps

- A) Add a nullable `handle` column (a catalog-only ADD COLUMN)
- B) Deploy code that writes both `username` and `handle` and still reads `username`
- C) Backfill `handle` from `username` in batches for rows written before step B
- D) Deploy code that reads `handle` and still writes both columns
- E) Deploy code that writes only `handle`
- F) Drop `username`

### Answer

A, B, C, D, E, F

### Why

A RENAME is a catalog change, but no schema state suits both builds during
the roll, so the rename is decomposed into steps that each leave a schema
both the old and the new build tolerate. The column must exist before any
code writes it (A before B); the backfill runs after dual-writes start, so
rows written during the backfill are not missed (B before C); reads move only
once every row has the value (C before D); writes to the old column stop only
when nothing reads it (D before E); the drop, which needs ACCESS EXCLUSIVE
like most ALTER TABLE forms, comes last, when no build references the column
(E before F).

## backend-engineering-L3-02-zero-downtime-migrations-q06

```yaml
id: backend-engineering-L3-02-zero-downtime-migrations-q06
format: cloze-config
difficulty: 4
tags: [primary-key-swap, using-index, bigint-migration]
source: https://www.postgresql.org/docs/17/sql-altertable.html
last-verified: 2026-09-28
status: verified
also: [postgres-BR-03-zero-downtime-migrations]
```

### Stem

The `orders.id` int-to-bigint swap is at its last step: the unique index on
`id_new` was built with CONCURRENTLY and `id_new` is already NOT NULL. Fill
the clause that makes the primary key attach without scanning the table.

Constraints: 400M rows; the statement below is the only ACCESS EXCLUSIVE
moment and must hold for milliseconds; PostgreSQL 17.

### Config

```sql
SET lock_timeout = '2s';
ALTER TABLE orders
  DROP CONSTRAINT orders_pkey,
  ADD CONSTRAINT orders_pkey PRIMARY KEY ____ orders_id_new_idx;
```

### Answer

`USING INDEX`

### Why

`ADD table_constraint_using_index` adopts an existing unique index as the
constraint; the docs note it "can be helpful in situations where a new
constraint needs to be added without blocking table updates for a long time"
by building the index with CREATE UNIQUE INDEX CONCURRENTLY first. The only
scan it may do is `SET NOT NULL` on columns not yet marked NOT NULL; "in all
other cases, this is a fast operation". Measured on 3M rows: the concurrent
index build took 3.6 s without blocking writes, the attach 35 ms. A plain
`ADD CONSTRAINT ... PRIMARY KEY (id_new)` would build the index itself under
ACCESS EXCLUSIVE.

### Verified-output

```
CREATE INDEX
Time: 3584.976 ms (00:03.585)
NOTICE:  ALTER TABLE / ADD CONSTRAINT USING INDEX will rename index "orders_id_new_idx" to "orders_pkey"
ALTER TABLE
Time: 34.897 ms
```
docker postgres:17 (PostgreSQL 17.11), 3,000,000 rows with `id_new bigint NOT NULL`; `CREATE UNIQUE INDEX CONCURRENTLY orders_id_new_idx ON orders (id_new)` then the ALTER above with `USING INDEX` filled in

## backend-engineering-L3-02-zero-downtime-migrations-q07

```yaml
id: backend-engineering-L3-02-zero-downtime-migrations-q07
format: debug-snippet
difficulty: 4
trap: true
tags: [prepared-statements, select-star, additive-change]
source: https://www.postgresql.org/docs/17/sql-prepare.html
last-verified: 2026-09-28
status: verified
```

### Stem

Right after the migration that added `orders.currency` went out, the
still-running old instances began failing every order lookup with the error
below, until they were restarted. What is the defect?

Constraints: old instances use server-side prepared statements through the
driver; the column is nullable with no default; PostgreSQL 17.

### Code

```sql
-- app (old build), prepared once per connection
PREPARE order_by_id AS SELECT * FROM orders WHERE id = $1;
EXECUTE order_by_id(42);   -- fine before the migration

-- migration
ALTER TABLE orders ADD COLUMN currency char(3);

-- app, same connection, next request
EXECUTE order_by_id(42);
```

```
ERROR:  cached plan must not change result type
```

### Options

- A) `SELECT *` lets the statement's result shape follow the table; the new column changes it, and a prepared statement may not change its result type. Name the columns
- B) The ADD COLUMN invalidated the plan cache but the driver kept the old plan; running `DISCARD PLANS` after every migration would let old instances carry on
- C) The new column has no default, so old rows return NULL for it and the old build's row mapper rejects the NULL; add `DEFAULT 'USD'` to the migration
- D) The migration should run inside the deploy, after the old instances stop; adding columns while old code runs is the mistake, whatever the query says

### Answer

A

### Why

PostgreSQL "will force re-analysis and re-planning of the statement before
using it whenever database objects used in the statement have undergone
definitional (DDL) changes" (PREPARE docs), so the plan is rebuilt, but the
rebuilt `SELECT *` now returns one more column than the statement was
prepared with, and the server refuses to change a prepared statement's result
type. A statement that names its columns keeps the same result type
whatever is added, which is what makes an additive migration invisible to
running code.

### Why not

- B) The plan was invalidated and rebuilt; it is the rebuilt plan's result type that is rejected, and DISCARD PLANS acts on the session that runs it.
- C) The error is raised by the server before any row is returned; a NULL in a column the old build never names is never seen by it.
- D) Waiting for every old instance to stop is a downtime deploy; the additive column is safe for any statement that does not use `SELECT *`.

### Verified-output

```
== app session (old code, prepared SELECT *)
PREPARE
 id | customer_id | amount_cents | note |          created_at           | status |               batch_id               
----+-------------+--------------+------+-------------------------------+--------+--------------------------------------
 42 |       28946 |         3152 | n42  | 2026-09-28 09:40:57.927741+00 | active | 1ca4f565-b5e2-4017-b060-0774dfcb5f9e
(1 row)

ERROR:  cached plan must not change result type
== migration session
ALTER TABLE
```
docker postgres:17 (PostgreSQL 17.11); the app session ran `pg_sleep(2)` between the two EXECUTEs while the migration session added the column

## backend-engineering-L3-02-zero-downtime-migrations-q08

```yaml
id: backend-engineering-L3-02-zero-downtime-migrations-q08
format: mcq
difficulty: 3
tags: [drop-column, rolling-deploy, deploy-order]
source: https://www.postgresql.org/docs/17/sql-altertable.html
last-verified: 2026-09-28
status: verified
```

### Stem

`orders.legacy_ref` is unused by the current build, and a teammate wants the
DROP COLUMN in the same release as the code change that stops referencing it.
How do you sequence it?

Constraints: rolling deploy, 30 instances over 10 minutes; the ORM builds
INSERT column lists from its model; PostgreSQL 17.

### Options

- A) Ship the drop and the model change together; the ALTER is catalog-only, so at most a few requests fail during the 10-minute roll
- B) Rename the column to `legacy_ref_deleted` in this release, watch the logs for a week, and drop it in the release after that
- C) Keep the column and write NULL to it on every insert; a nullable column nobody reads costs nothing and dropping it needs a lock
- D) Remove the column from the model in this release; drop it in a later migration, once no instance of the old build is running

### Answer

D

### Why

During the roll the old build is still running and its ORM still names
`legacy_ref` in every INSERT; the moment the column is gone those inserts
fail with "column does not exist", for up to 10 minutes. The rule is the same
as for a rename: every deploy must leave a schema both builds tolerate. Code
stops using a column first; the drop, an ACCESS EXCLUSIVE ALTER TABLE like
most forms, waits for the release after.

### Tradeoffs

- A) breaks at the first old-build INSERT after the drop — the ORM names `legacy_ref` in its column list, so writes fail with "column does not exist" for up to 10 minutes.
- B) wins when you cannot enumerate a column's readers (reports, other services) and want stray uses to fail loudly for a week — here the current build is the only client, and the rename breaks the old build during the roll exactly as a drop would.
- C) wins when something you cannot change soon references the column (a foreign key from another team's table) — here nothing does, and every unread column still ships in every `SELECT *` and every dump.
- D) fits — accept: the column lingers for one release, and the drop still needs a brief ACCESS EXCLUSIVE lock under lock_timeout. No running build names the column when it disappears.

## backend-engineering-L3-02-zero-downtime-migrations-q09

```yaml
id: backend-engineering-L3-02-zero-downtime-migrations-q09
format: what-breaks
difficulty: 4
tags: [volatile-default, table-rewrite, add-column]
source: https://www.postgresql.org/docs/17/sql-altertable.html
last-verified: 2026-09-28
status: verified
also: [postgres-BR-03-zero-downtime-migrations]
```

### Stem

A PR adds `import_batch uuid NOT NULL DEFAULT gen_random_uuid()` to `events`
(900M rows) as one statement; the reviewer approves because "ADD COLUMN with
a default is instant since PostgreSQL 11". What do you do with the PR?

Constraints: 900M rows, 5,000 inserts/s, no maintenance window; the value
must differ per row; PostgreSQL 17.

### Scenario

```
-- the two shapes of the statement on a 3,000,000-row copy
ALTER TABLE orders ADD COLUMN status   text NOT NULL DEFAULT 'active';            -- 5.8 ms, filenode unchanged
ALTER TABLE orders ADD COLUMN batch_id uuid NOT NULL DEFAULT gen_random_uuid();  -- 7,761 ms, new filenode
```

### Options

- A) Approve it: ship the statement under lock_timeout and retries, since the default is stored in the catalog and no row is rewritten
- B) Split it: add the column nullable with no default, backfill in batches, then set the default for new rows and add NOT NULL via a validated CHECK
- C) Change the default to a constant placeholder UUID so the add is instant, then backfill real values in batches and drop the placeholder later
- D) Add the column on a fresh copy of the table, sync the copy with logical replication and swap the two tables in one transaction

### Answer

B

### Why

"Adding a column with a volatile DEFAULT ... will require the entire table
and its indexes to be rewritten" (ALTER TABLE docs). The stored-metadata
shortcut works because one value stands in for all existing rows;
`gen_random_uuid()` must produce a distinct value per row, so every row is
materialised, under ACCESS EXCLUSIVE. At the measured rate (3M rows in
7.8 s) 900M rows is about 39 minutes with no reads or writes on `events`.
Nullable add, batched backfill, then default and NOT NULL each hold only a
brief or a weak lock.

### Tradeoffs

- A) breaks at the table rewrite — the volatile default rewrites every row and index under ACCESS EXCLUSIVE, about 39 minutes at the measured rate, with no reads or writes on `events` meanwhile.
- B) fits — accept: four migrations instead of one, a batched 900M-row backfill and a window in which old rows are NULL. Each step holds only a brief or a weak lock.
- C) wins when a sentinel value is acceptable in the data and can be told from real values — here the requirement is a distinct value per row, and a placeholder shared by 900M rows also defeats any index on the column.
- D) wins when the table needs a full rewrite for other reasons (a type change, a re-partition) — here a nullable ADD COLUMN is catalog-only, so a copy, a replication slot and a swap buy nothing.

### Verified-output

```
ALTER TABLE
Time: 5.818 ms
 filenode_after_constant_default 
---------------------------------
                           16425
ALTER TABLE
Time: 7761.322 ms (00:07.761)
 filenode_after_volatile_default 
---------------------------------
                           16435
```
docker postgres:17 (PostgreSQL 17.11), 3,000,000-row `orders`, filenode before both statements 16425

## backend-engineering-L3-02-zero-downtime-migrations-q10

```yaml
id: backend-engineering-L3-02-zero-downtime-migrations-q10
format: order-steps
difficulty: 4
tags: [unique-constraint, invalid-index, duplicates]
source: https://www.postgresql.org/docs/17/sql-createindex.html
last-verified: 2026-09-28
status: verified
```

### Stem

`accounts.email` (300M rows) must become unique, but 0.01% of rows are
duplicates and signups keep arriving at 50/s. Order the steps so the
constraint lands without blocking writes.

Constraints: PostgreSQL 17; a failed concurrent build must not be repeated.

### Steps

- A) Deploy application validation that rejects a signup whose email already exists
- B) Merge or repair the existing duplicate rows in batches until a duplicate check returns zero
- C) `CREATE UNIQUE INDEX CONCURRENTLY accounts_email_uidx ON accounts (email)`
- D) `ALTER TABLE accounts ADD CONSTRAINT accounts_email_key UNIQUE USING INDEX accounts_email_uidx`

### Answer

A, B, C, D

### Why

A concurrent unique build fails on any duplicate present during its scans
and, per the docs, "will leave behind an 'invalid' index" that must be
dropped before a retry (reproduced below). So duplicates must be gone and
stay gone before the build starts: the application gate (A) stops new ones
while the cleanup (B) removes old ones; cleaning before gating lets a
duplicate slip in between the last cleanup batch and the build. The build
itself (C) lets reads and writes continue, and attaching the constraint to
the prebuilt index (D) is a fast catalog change.

### Verified-output

```
UPDATE 200000
UPDATE 1
psql:<stdin>:5: ERROR:  could not create unique index "orders_email_uidx"
DETAIL:  Key (email)=(u1@example.com) is duplicated.
Indexes:
    "orders_pkey" PRIMARY KEY, btree (id_new)
    "orders_email_uidx" UNIQUE, btree (email) INVALID

    indexrelid     | indisvalid 
-------------------+------------
 orders_pkey       | t
 orders_email_uidx | f
```
docker postgres:17 (PostgreSQL 17.11); 200,000 emails with one duplicate, `CREATE UNIQUE INDEX CONCURRENTLY`, then `\d` and `pg_index`

## backend-engineering-L3-02-zero-downtime-migrations-q11

```yaml
id: backend-engineering-L3-02-zero-downtime-migrations-q11
format: mcq
difficulty: 3
tags: [rollback, additive-migration, down-migration]
source: https://www.postgresql.org/docs/17/sql-altertable.html
last-verified: 2026-09-28
status: verified
```

### Stem

The release that added nullable `orders.promo_code` (migration 0051) is being
rolled back for an unrelated bug 20 minutes after deploy, and the on-call
asks whether to run 0051's down migration, which drops the column. What do
you do?

Constraints: the old build names its columns and never references
`promo_code`; 2,000 writes/s on `orders`; the fix is expected tomorrow;
PostgreSQL 17.

### Options

- A) Run the down migration first, then roll the app back, so the database matches the build that will be running
- B) Roll the app back and run the down migration right after, so no orphaned column drifts away from the migration history
- C) Roll the app back only and leave the column in place; the migration is additive and the next release will use it again
- D) Restore the database to the pre-deploy snapshot and roll the app back, so schema and data both return to the known state

### Answer

C

### Why

The old build tolerates an extra nullable column it never names, so the
column is not what needs undoing. Dropping it is another ACCESS EXCLUSIVE
ALTER TABLE, which under 2,000 writes/s means another lock-queue exposure
today and a third tomorrow when the column comes back. Additive migrations
are rolled back by leaving them in place; down migrations earn their keep for
destructive ones.

### Tradeoffs

- A) breaks at the DROP's ACCESS EXCLUSIVE request — it queues behind any open transaction on `orders`, and 2,000 writes/s then queue behind it, for a column the old build never reads.
- B) wins when the migration history must match the running build exactly, as a compliance rule may demand — here the cost is a second lock-queue exposure today and a third tomorrow when the column comes back.
- C) fits — accept: schema and migration history disagree for a day, and tomorrow's deploy must treat 0051 as already applied. The old build never names the column, so nothing changes for it.
- D) wins when the release corrupted data the old build cannot read — here the bug is unrelated, and a restore discards 20 minutes of writes.

## backend-engineering-L3-02-zero-downtime-migrations-q12

```yaml
id: backend-engineering-L3-02-zero-downtime-migrations-q12
format: mcq
difficulty: 4
tags: [alter-column-type, binary-coercible, varchar]
source: https://www.postgresql.org/docs/17/sql-altertable.html
last-verified: 2026-09-28
status: verified
also: [postgres-BR-03-zero-downtime-migrations]
```

### Stem

`orders.note varchar(50)` must accept 255 characters by Friday, and a
teammate proposes the expand/contract dance: add `note_v2 text`, dual-write,
backfill 400M rows, swap. What do you ship?

Constraints: 400M rows, 2,000 writes/s; migrations run under lock_timeout
with retries; PostgreSQL 17.

### Options

- A) The expand/contract sequence as proposed; any ALTER COLUMN TYPE rewrites the table, so a new column is the only online path
- B) `ALTER COLUMN note TYPE text`, then a `CHECK (length(note) <= 255)` added NOT VALID and validated, so later limit changes touch only the constraint
- C) `ALTER COLUMN note TYPE varchar(255)` run through the pipeline as a single statement; widening a varchar changes no stored bytes
- D) A new table with `note varchar(255)`, populated with `INSERT ... SELECT` in batches and swapped in by rename in one transaction

### Answer

C

### Why

The rewrite rule has an exception: "when changing the type of an existing
column, if the USING clause does not change the column contents and the old
type is either binary coercible to the new type or an unconstrained domain
over the new type, a table rewrite is not needed" (ALTER TABLE docs).
varchar(50) to varchar(255) is that case: 4.6 ms on 3M rows, filenode
unchanged, while int to bigint on the same table took 7.6 s and a new file.
The expand/contract machinery is for the rewrite case.

### Tradeoffs

- A) wins when the type change is not binary coercible (int to bigint, text to jsonb) — here varchar(50) to varchar(255) is a catalog-only change, so the dual-write and 400M-row backfill are wasted work.
- B) wins when the limit will keep moving — a NOT VALID CHECK can be replaced without touching the type; here one widening is asked for, and the CHECK adds a VALIDATE scan of 400M rows.
- C) fits — accept: a brief ACCESS EXCLUSIVE lock under lock_timeout. varchar to a longer varchar is binary coercible, so no row is rewritten.
- D) breaks at the swap — the 2,000 writes/s that landed in the old table during the batched copy are not in the new one, so the rename loses rows unless writes are frozen.

### Verified-output

```
 filenode_before 
-----------------
           16435
ALTER TABLE
Time: 4.608 ms
 filenode_after_varchar_widen 
------------------------------
                        16435
ALTER TABLE
Time: 7637.616 ms (00:07.638)
 filenode_after_int_to_bigint 
------------------------------
                        16445
```
docker postgres:17 (PostgreSQL 17.11), 3,000,000-row `orders`: `ALTER COLUMN note TYPE varchar(255)` then `ALTER COLUMN amount_cents TYPE bigint`
