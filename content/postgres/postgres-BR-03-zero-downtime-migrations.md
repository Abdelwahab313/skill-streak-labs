---
lesson: postgres-BR-03-zero-downtime-migrations
title: "Zero-downtime migrations: defend it"
skill: postgres
track: administration
level: BR
status: verified
version-pin: "PostgreSQL 16/17"
question-count: 10
updated: 2026-09-26
---

## postgres-BR-03-zero-downtime-migrations-q01

```yaml
id: postgres-BR-03-zero-downtime-migrations-q01
format: what-breaks
difficulty: 5
tags: [access-exclusive, lock-queue, ddl]
source: https://www.postgresql.org/docs/17/explicit-locking.html
last-verified: 2026-09-26
status: verified
```

### Stem

A migration runs `ALTER TABLE orders ADD COLUMN note text;` — a metadata-only change that normally completes in milliseconds. It is deployed mid-afternoon while a reporting query has been reading `orders` for 20 minutes. Within seconds the whole site is down, including plain SELECTs on `orders`. Why did a millisecond DDL cause an outage?

### Scenario

Long-running SELECT holds ACCESS SHARE; the ALTER waits for ACCESS EXCLUSIVE; every new query on `orders` arrives behind it.

### Options

- A) ADD COLUMN rewrites every row of orders, and the rewrite is what takes the time
- B) The ALTER needs ACCESS EXCLUSIVE and queues behind the report's ACCESS SHARE lock — and since lock waiters queue in order, every later query on the table, even SELECTs, queues behind the waiting ALTER
- C) Adding a column invalidates every cached plan across the cluster, and the resulting replanning storm — thousands of sessions re-planning their statements at once — saturates the CPU and stalls even simple SELECTs on orders
- D) The reporting query escalated its lock to EXCLUSIVE after running long

### Answer

B

### Why

ACCESS EXCLUSIVE conflicts with every lock mode, including the ACCESS SHARE that plain SELECT holds — so the ALTER must wait for the 20-minute report. The killer is queue behavior: new lock requests wait behind the queued ACCESS EXCLUSIVE rather than jumping it (otherwise the DDL could starve forever), so all traffic on the table stalls until the report finishes. The standard defense is `SET lock_timeout = '2s'` (or similar) around DDL plus a retry loop: if the lock isn't acquired quickly, the ALTER gives up, the queue drains instantly, and the migration retries — failing fast instead of blockading. `statement_timeout` also bounds the wait but would equally kill long *legitimate* statements and measures total statement time, not lock-wait time; `lock_timeout` targets exactly the dangerous phase, which is the probe.

### Why not

- A) On PostgreSQL 11+, ADD COLUMN with no default (or a non-volatile one) is metadata-only — the duration was never the problem; the queue was.
- C) Plan invalidation for one table is cheap and not remotely an outage mechanism.
- D) PostgreSQL never escalates lock modes on its own; the report holds ACCESS SHARE throughout.

### Probe

Why is `lock_timeout` the right guard here rather than `statement_timeout`, given both would abort the stuck ALTER?

## postgres-BR-03-zero-downtime-migrations-q02

```yaml
id: postgres-BR-03-zero-downtime-migrations-q02
format: order-steps
difficulty: 5
tags: [set-not-null, check-constraint, not-valid]
source: https://www.postgresql.org/docs/17/sql-altertable.html
last-verified: 2026-09-26
status: verified
```

### Stem

A 2TB `orders` table needs `customer_id` to become NOT NULL. A bare `ALTER TABLE ... SET NOT NULL` would verify by scanning the whole table under ACCESS EXCLUSIVE. Order the zero-downtime path (PostgreSQL 16/17).

### Steps

- A) Backfill remaining NULL `customer_id` rows in batches until none remain
- B) `ALTER TABLE orders ADD CONSTRAINT customer_id_nn CHECK (customer_id IS NOT NULL) NOT VALID;`
- C) `ALTER TABLE orders VALIDATE CONSTRAINT customer_id_nn;`
- D) `ALTER TABLE orders ALTER COLUMN customer_id SET NOT NULL;`
- E) `ALTER TABLE orders DROP CONSTRAINT customer_id_nn;`

### Answer

A, B, C, D, E

### Why

Backfill first (A): the CHECK will apply to new writes the moment it exists, but validation can only succeed once old NULLs are gone. `ADD CONSTRAINT ... NOT VALID` (B) is a brief metadata change — it skips the existing-row scan but immediately enforces the rule for new inserts/updates. `VALIDATE CONSTRAINT` (C) then scans the 2TB under only SHARE UPDATE EXCLUSIVE (the docs: "This command acquires a SHARE UPDATE EXCLUSIVE lock"), so writes continue during the long scan. Now the payoff the docs spell out for SET NOT NULL (D): the full-table scan "is skipped" "if a valid CHECK constraint exists (and is not dropped in the same command) which proves no NULL can exist" — so D is a quick metadata flip despite normally requiring a scan. The scaffold CHECK is then dropped (E). Every long-running step holds only weak locks; every ACCESS EXCLUSIVE step is O(1).

### Probe

Between steps B and C, an INSERT with a NULL customer_id arrives from an old app version. What happens, and what does that tell you about deploy ordering?

## postgres-BR-03-zero-downtime-migrations-q03

```yaml
id: postgres-BR-03-zero-downtime-migrations-q03
format: mcq
difficulty: 4
tags: [add-column-default, table-rewrite, volatile]
source: https://www.postgresql.org/docs/17/sql-altertable.html
last-verified: 2026-09-26
status: verified
```

### Stem

Reviewing a migration adding `created_batch uuid DEFAULT gen_random_uuid()` to a 900M-row table, a teammate objects: "any ADD COLUMN with a DEFAULT rewrites the whole table." For PostgreSQL 16/17, which correction is right?

### Options

- A) Only a *volatile* default forces the rewrite — a non-volatile default is evaluated once and stored in metadata with no rewrite; `gen_random_uuid()` is volatile, so this particular migration does rewrite 900M rows and needs a different plan
- B) No ADD COLUMN ever rewrites; defaults are always computed lazily on read
- C) The rewrite happens only if the column is also declared NOT NULL
- D) The teammate is right: every DEFAULT on ADD COLUMN rewrites the table, which is why defaults are always added in a second step

### Answer

A

### Why

The docs draw exactly this line: with a non-volatile DEFAULT, "the default is evaluated at the time of the statement and the result stored in the table's metadata," used for all existing rows — "in neither case is a rewrite of the table required." But "adding a column with a volatile DEFAULT ... will require the entire table and its indexes to be rewritten." The mechanism explains the rule (and the probe): one stored value can stand in for every existing row, but a volatile function must produce a *distinct* value per row, which forces materializing them all. So this migration, as written, is a rewrite under ACCESS EXCLUSIVE — the zero-downtime version adds the column with no default (or a null default), backfills in batches, then attaches the default for future rows.

### Why not

- B) The stored-metadata optimization applies to non-volatile defaults only; volatile ones genuinely rewrite.
- C) NOT NULL changes the constraint story, not the rewrite trigger; volatility is the trigger.
- D) True before PostgreSQL 11, and the folklore survives; it is wrong for 16/17 and leads to needlessly split migrations for constant defaults.

### Probe

Why *can't* PostgreSQL apply the metadata-default trick to a volatile default like gen_random_uuid(), mechanically speaking?

## postgres-BR-03-zero-downtime-migrations-q04

```yaml
id: postgres-BR-03-zero-downtime-migrations-q04
format: what-breaks
difficulty: 4
tags: [alter-column-type, table-rewrite, access-exclusive]
source: https://www.postgresql.org/docs/17/sql-altertable.html
last-verified: 2026-09-26
status: verified
```

### Stem

An `orders.id int` column is nearing 2^31. The proposed fix: `ALTER TABLE orders ALTER COLUMN id TYPE bigint;` executed at low-traffic time on the 3TB table. What actually happens when it runs?

### Scenario

int → bigint type change on a 3TB table with five indexes, executed as a single ALTER.

### Options

- A) It rewrites the table but holds only SHARE UPDATE EXCLUSIVE, so writes merely slow down
- B) It completes in milliseconds; widening an integer is a metadata-only change since the values fit
- C) It fails immediately because a column referenced by indexes cannot change type
- D) The entire table and all its indexes are rewritten while ACCESS EXCLUSIVE is held — hours of total unavailability for the table, plus a WAL surge that hammers replicas; int→bigint is not binary-coercible, so no fast path applies

### Answer

D

### Why

The docs: "changing the type of an existing column will require the entire table and its indexes to be rewritten," with the exception only for binary-coercible cases (e.g. varchar(30)→text) — int→bigint changes the on-disk width, so no exception. The rewrite runs under ACCESS EXCLUSIVE: no reads, no writes, for as long as 3TB + five indexes take. At this scale the zero-downtime alternative is expand/contract: add an `id_new bigint`, dual-write via trigger, backfill in batches, build the new unique index CONCURRENTLY, then swap identities in one brief transaction. Wrong-option A is the seductive one — people conflate this with VALIDATE CONSTRAINT's weak lock; type changes get no such mercy.

### Why not

- A) SHARE UPDATE EXCLUSIVE rewrites exist nowhere in ALTER COLUMN TYPE; the strong lock is held for the duration.
- B) Metadata-only widening is the varchar-length / binary-coercible case; integer width change is physical.
- C) Indexes on the column are handled — by rewriting them too, which is the cost, not a blocker.

### Probe

Which type changes *do* take the no-rewrite fast path, and what property do they share?

## postgres-BR-03-zero-downtime-migrations-q05

```yaml
id: postgres-BR-03-zero-downtime-migrations-q05
format: order-steps
difficulty: 5
tags: [expand-contract, dual-write, backfill]
source: https://www.postgresql.org/docs/17/sql-createindex.html
last-verified: 2026-09-26
status: verified
```

### Stem

Executing the expand/contract fix for the int→bigint primary key on the live 3TB `orders` table (writes never blocked beyond moments). Order the steps.

### Steps

- A) Add nullable column `id_new bigint` (metadata-only, no default)
- B) Install a trigger that copies `id` into `id_new` on every INSERT and UPDATE
- C) Backfill `id_new` for existing rows in batches, with pauses sized so autovacuum and replicas keep up
- D) `CREATE UNIQUE INDEX CONCURRENTLY` on `id_new`, then validate a NOT NULL scaffold CHECK on it
- E) In one short transaction: drop the old PK, rename columns, attach the primary key using the prebuilt unique index
- F) Drop the trigger and the old column

### Answer

A, B, C, D, E, F

### Why

The column must exist (A) before the trigger can populate it (B); the trigger must be live before the backfill (C) starts, or rows updated mid-backfill slip through the gap — trigger-then-backfill closes the set, since the backfill sweeps everything old and the trigger owns everything new. The unique index builds CONCURRENTLY (D) only after the column is fully populated, and the NOT NULL proof uses the NOT VALID→VALIDATE pattern so nothing scans under a strong lock. The swap (E) is the only ACCESS EXCLUSIVE moment, and it is O(1) because the index and constraints are prebuilt — `ADD CONSTRAINT ... PRIMARY KEY USING INDEX` attaches in metadata time. Cleanup (F) last. Run under lock_timeout + retry, per the queue-blockade rule.

### Probe

Three child tables have FKs referencing orders.id. What extra work does the swap step inherit, and where in the order does it go?

## postgres-BR-03-zero-downtime-migrations-q06

```yaml
id: postgres-BR-03-zero-downtime-migrations-q06
format: command-recall
difficulty: 4
tags: [foreign-key, not-valid, validate-constraint]
source: https://www.postgresql.org/docs/17/sql-altertable.html
last-verified: 2026-09-26
status: verified
```

### Stem

`line_items` (800M rows) needs a foreign key to `orders(id)`. A plain `ADD FOREIGN KEY` would hold its lock on both tables while it scans all 800M rows for validation. Give the two-command sequence that adds the same constraint with only a brief strong-lock moment, letting the long scan run without blocking writes.

### Answer

```sql
ALTER TABLE line_items
  ADD CONSTRAINT line_items_order_fk
  FOREIGN KEY (order_id) REFERENCES orders (id) NOT VALID;

ALTER TABLE line_items VALIDATE CONSTRAINT line_items_order_fk;
```

(Constraint name arbitrary; the required elements are `ADD CONSTRAINT ... FOREIGN KEY ... NOT VALID` followed by `VALIDATE CONSTRAINT`.)

### Why

`NOT VALID` skips the existing-row scan, so the ADD is brief — while still enforcing the FK for all *new* inserts and updates immediately. The separate `VALIDATE CONSTRAINT` then performs the 800M-row scan holding only SHARE UPDATE EXCLUSIVE on `line_items` (docs: "validation acquires only a SHARE UPDATE EXCLUSIVE lock on the table being altered", plus a ROW SHARE lock on the referenced table for a foreign key), so normal traffic proceeds during the minutes-long check. Note the docs' nuance that ADD FOREIGN KEY takes SHARE ROW EXCLUSIVE (on both tables) rather than ACCESS EXCLUSIVE — but that still blocks all writes on both tables, which is why splitting the scan out matters.

### Probe

During the window after command one and before command two, what exactly is and isn't guaranteed about referential integrity in this table?

## postgres-BR-03-zero-downtime-migrations-q07

```yaml
id: postgres-BR-03-zero-downtime-migrations-q07
format: what-breaks
difficulty: 5
tags: [backfill, xmin-horizon, replication-lag]
source: https://www.postgresql.org/docs/17/routine-vacuuming.html
last-verified: 2026-09-26
status: verified
```

### Stem

A migration backfills a new column: `UPDATE orders SET region = compute_region(address) ;` — one statement, 500M rows, expected to run ~3 hours. It is launched on a Friday afternoon on the primary of a replicated pair. What breaks while it runs?

### Scenario

Single-transaction 500M-row UPDATE on a live, replicated OLTP primary.

### Options

- A) Three compounding harms: the transaction pins the xmin horizon for hours so vacuum can't clean any table; 500M new row versions flood WAL and put replicas hours behind; and a failure at hour 2.9 rolls everything back, leaving the dead versions — batch with commits instead
- B) The statement fails upfront: single UPDATEs are capped at 100M rows
- C) PostgreSQL blocks all other writes to orders for the duration, since UPDATE takes a table-level exclusive lock
- D) Replicas ignore bulk updates until the transaction commits — WAL for an open transaction is held back on the primary — so nothing changes on them for three hours, and at hour 3 they receive the whole batch at once and apply it almost instantly, with no lag building beforehand

### Answer

A

### Why

One giant transaction is three failure modes in a trench coat. (1) Its snapshot holds the cluster-wide xmin horizon back for 3 hours, so dead tuples everywhere become unremovable and hot OLTP tables bloat. (2) Every row version it writes is WAL that replicas must replay; sustained bulk write rate outruns replay and the lag alarm fires — and synchronous standbys would slow the whole primary. (3) All-or-nothing at that scale means a crash at 99% wastes everything, leaving 500M dead tuples for vacuum either way. The batched shape — N-thousand rows per transaction, commit, sleep — bounds the horizon, gives vacuum and replicas air, and makes progress durable. Batch sizing (the probe) balances total duration against per-batch lag and bloat budgets.

### Why not

- B) No such row cap exists; PostgreSQL will run it to the bitter end.
- C) UPDATE takes ROW EXCLUSIVE (a weak table lock) plus per-row locks; concurrent writes to other rows continue — locking is not the primary damage here.
- D) Streaming replication ships WAL continuously as it is generated, not at commit; the lag builds throughout.

### Probe

You choose batches of 10,000 with a pause between. Name the two signals you'd watch to decide the pause length, and what each one protects.

## postgres-BR-03-zero-downtime-migrations-q08

```yaml
id: postgres-BR-03-zero-downtime-migrations-q08
format: debug-snippet
difficulty: 4
tags: [lock-timeout, ddl-retry, deploy-safety]
source: https://www.postgresql.org/docs/17/explicit-locking.html
last-verified: 2026-09-26
status: verified
```

### Stem

The team learned the lock-queue lesson and wrapped DDL in a lock timeout. Now the migration below fails with `canceling statement due to lock timeout` on four consecutive deploy attempts during business hours, and the on-call wants to "just remove the timeout so it goes through." Evaluate.

### Code

```sql
SET lock_timeout = '2s';
ALTER TABLE orders ADD COLUMN note text;
```

### Options

- A) Rewrite as ADD COLUMN CONCURRENTLY, the online variant that needs no strong lock
- B) Remove the timeout as proposed: ADD COLUMN is metadata-only, so waiting indefinitely is harmless
- C) Raise lock_timeout to 5 minutes so the ALTER has a fighting chance of reaching the front of the queue; a longer wait window is the standard fix when short timeouts keep firing, and the ALTER itself still finishes in milliseconds once it finally holds the lock
- D) The timeout is doing its job: a long transaction keeps holding a conflicting lock, and each failed attempt costs 2 seconds of queued traffic instead of an outage — keep the guard, retry automatically with backoff, or schedule past the long-transaction pattern

### Answer

D

### Why

Failing fast is the designed outcome, not the bug: while the ALTER waits for ACCESS EXCLUSIVE, every new query on `orders` queues behind it — so the guard converts a potential table blockade into a 2-second blip per attempt. Removing the timeout (B) reintroduces the blockade exactly during the contention that caused four failures. The durable fix is a retry loop (the standard migration-tool pattern) plus finding *why* conflicting locks are always held — often an "idle in transaction" session or a scheduled report — and threading between them. There is no ADD COLUMN CONCURRENTLY (A); CONCURRENTLY exists only on specific commands — CREATE/DROP INDEX, REINDEX, REFRESH MATERIALIZED VIEW, DETACH PARTITION — and a failed CREATE INDEX CONCURRENTLY leaves an INVALID index to clean up — adjacent knowledge the option preys on.

### Why not

- A) No such syntax exists for ADD COLUMN; CONCURRENTLY is an option of a few specific commands, not a general DDL modifier.
- B) "Metadata-only" describes the work after the lock is acquired; the waiting itself is what blockades the table.
- C) A 5-minute lock wait means up to 5 minutes of full-table queueing per attempt — strictly worse than 2 seconds, during business hours.

### Probe

Why is a *short* lock_timeout with many retries safer for overall site health than one attempt with a long timeout, even though both eventually succeed?

## postgres-BR-03-zero-downtime-migrations-q09

```yaml
id: postgres-BR-03-zero-downtime-migrations-q09
format: mcq
difficulty: 4
tags: [vacuum-full, pg-repack, bloat-reclaim]
source: https://www.postgresql.org/docs/17/sql-vacuum.html
last-verified: 2026-09-26
status: verified
```

### Stem

A 24/7 checkout table is 60% bloat after an incident; disk pressure makes reclaiming the space urgent. One engineer proposes `VACUUM FULL orders;` tonight; another proposes pg_repack. Under a hard "no write outage longer than a few seconds" constraint, which defense of pg_repack is correct?

### Options

- A) VACUUM FULL cannot reclaim more than 20% of a table; only pg_repack handles heavy bloat
- B) pg_repack is safer because it performs the whole rebuild inside a single transaction, so if anything goes wrong — disk fills, the session is killed, a trigger misfires — it rolls back cleanly at any point and leaves the original table untouched
- C) VACUUM FULL holds ACCESS EXCLUSIVE for the entire rewrite — a full outage for its duration — while pg_repack builds a fresh copy online, replays concurrent changes via a log table, and locks strongly only briefly at start and swap
- D) pg_repack reclaims space without rewriting anything, so it is simply faster at the same job

### Answer

C

### Why

The VACUUM docs say plain VACUUM "simply reclaims space and makes it available for re-use" and "can operate in parallel with normal reading and writing of the table, as an exclusive lock is not obtained", while FULL "can reclaim more space, but takes much longer and exclusively locks the table" and "also requires extra disk space, since it writes a new copy of the table". On a 24/7 table, holding ACCESS EXCLUSIVE for a multi-hour rewrite is precisely the forbidden outage. pg_repack (third-party) gets the same compact result online: copy the table, capture concurrent DML in a trigger-fed log, apply it, then swap under a brief exclusive lock. Its own honest costs — roughly 2x the table in transient disk, trigger overhead on writes during the run, and a hard requirement for a PK/unique key — are the probe's material. Note both approaches need the extra disk; that is not a differentiator.

### Why not

- A) VACUUM FULL reclaims all reclaimable space regardless of bloat fraction; its problem is the lock, not the effectiveness.
- B) pg_repack spans many transactions by design (that is how it stays online); mid-run failure requires its cleanup path, not an automatic rollback.
- D) pg_repack absolutely rewrites — a full online copy plus change replay; "no rewrite" misdescribes its whole mechanism.

### Probe

The table is written at 5k rows/s. What specifically should worry you about pg_repack's change-log-and-replay phase at that write rate?

## postgres-BR-03-zero-downtime-migrations-q10

```yaml
id: postgres-BR-03-zero-downtime-migrations-q10
format: what-breaks
difficulty: 4
tags: [rename-column, deploy-order, dual-read]
source: https://www.postgresql.org/docs/17/sql-altertable.html
last-verified: 2026-09-26
status: verified
```

### Stem

A column rename ships as one deploy: migration `ALTER TABLE users RENAME COLUMN username TO handle;` followed by a rolling restart of 30 app instances over 10 minutes. The rename itself is instant and metadata-only. What breaks anyway?

### Scenario

Rolling deploy: for ~10 minutes, old-code instances (querying `username`) and new-code instances (querying `handle`) run simultaneously against whichever schema state exists.

### Options

- A) Only writes break; reads on the old name are served from cached catalog entries during the window
- B) Nothing breaks: PostgreSQL keeps the old column name as an alias for the new one, so existing prepared statements and not-yet-restarted instances referencing `username` keep resolving it until they re-prepare, while restarted instances use `handle` directly — a rolling restart after a rename is safe by design
- C) Unsurvivable both ways: migrate first and not-yet-restarted instances error on the vanished `username`; migrate last and restarted instances error on the missing `handle` — no schema state suits both code versions, so decompose it (expand/contract or a compatibility view)
- D) The rename holds a long lock while 30 instances reconnect, and the lock is the outage

### Answer

C

### Why

This is the purest illustration of the zero-downtime golden rule: every deploy step must leave a state that *both* running code versions tolerate, and an in-place rename admits no such state. The decomposition: add `handle` (or a generated/duplicated column), dual-write both names in app code, backfill, switch reads, then drop `username` deploys later — or paper over with a compatibility view exposing both names while apps migrate (with the caveat that simple views on one table are auto-updatable, so writes keep working through the shim; that caveat is the probe). The ALTER itself is brief ACCESS EXCLUSIVE, honestly instant under lock_timeout discipline — the breakage is contract, not locking.

### Why not

- A) Reads fail identically — there is no catalog-cache grace period for dropped names.
- B) No aliasing exists; statements referencing `username` fail with undefined-column the moment the rename commits.
- D) A rename is a catalog update taking momentary ACCESS EXCLUSIVE; with a lock timeout it is not the outage mechanism here.

### Probe

You choose the compatibility-view route: `CREATE VIEW` exposing both `username` and `handle` over the renamed column. What conditions must the view meet for the old code's INSERTs and UPDATEs to keep working through it?
