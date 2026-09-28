---
lesson: backend-engineering-BR-02-migration-strategy-defense
title: "Migration strategy: defend your choice"
skill: backend-engineering
track: data-changes
level: BR
status: verified
version-pin: "PostgreSQL 17.11, Node 22.22.3 (code items); concepts unpinned"
question-count: 10
updated: 2026-09-28
---

## backend-engineering-BR-02-migration-strategy-defense-q01

```yaml
id: backend-engineering-BR-02-migration-strategy-defense-q01
format: mcq
difficulty: 4
tags: [dual-write, logical-replication, defend-choice]
source: https://www.postgresql.org/docs/17/logical-replication.html
last-verified: 2026-09-28
status: verified
also: [postgres-L4-02-logical-replication]
```

### Stem

You chose application-level dual writes plus a backfill over logical
replication to move orders out of the monolith's database into the order
service's own. A reviewer says logical replication would have done it
without touching application code. Which argument best defends your
choice?

Constraints: the target stores each order as one denormalized row built
from `orders`, `order_lines` and `addresses`; both databases are
PostgreSQL 17; the three code paths that write these tables live in one
codebase; cutover in six weeks.

### Options

- A) Logical replication copies each table's rows as they are, and the target row is a join of three tables built in code, so the transform has to run where the write happens
- B) Logical replication needs `wal_level = logical` and a restart of the monolith's primary, whereas dual writes need no change on the source database at all
- C) Logical replication applies changes asynchronously, so the order service could read its store right after a write and miss rows the monolith just committed
- D) Dual writes stay reversible until cutover, because stopping the second write leaves the old store untouched, whereas a subscription cannot be undone once it has started copying

### Answer

A

### Why

Logical replication is "a method of replicating data objects and their
changes, based upon their replication identity", table by table; it can
carry rows, not a join of three of them into one document. When the target
shape is a function of several source rows, something has to compute it,
and with all three write paths in one codebase the request is the
cheapest place. The defense concedes its price openly: the two writes are
not atomic, so a reconciler is part of the design, and a straight table
copy would flip the decision back to replication, where the only
cutover chore is the sequence gap.

### Tradeoffs

- A) fits — accept: two non-atomic writes per request, a reconciler for the rows that diverge, and every write path found and changed. The transform runs once, where the data is.
- B) wins when the primary may not be restarted this quarter — here that is a one-off cost, not a reason; the reviewer will offer the restart window.
- C) wins when the new store serves reads while the monolith still takes writes, where lag breaks read-your-writes — here reads stay on the old store until cutover, and lag does not answer why a row copy cannot build the join.
- D) breaks at cutover — after it, writes land only in the new store unless the old one is fed back, and a subscription is dropped with one statement.

### Probe

The target schema changes to a straight copy of the three tables. Which
mechanism do you pick now, and what does the sequence gap at cutover cost
you?

## backend-engineering-BR-02-migration-strategy-defense-q02

```yaml
id: backend-engineering-BR-02-migration-strategy-defense-q02
format: predict-output
difficulty: 4
trap: true
tags: [backfill-gap, dual-write-order, missing-rows]
source: https://www.postgresql.org/docs/17/queries-union.html
last-verified: 2026-09-28
status: verified
```

### Stem

A teammate's runbook takes the backfill's upper bound first and deploys
the dual write afterwards; the script replays the runbook at small scale.
What does the final SELECT print?

Constraints: PostgreSQL 17; `orders_legacy` starts with 100 rows; the
backfill copies rows `id <= bound` with `ON CONFLICT DO NOTHING`.

### Code

```sql
SELECT max(id) AS bound FROM orders_legacy \gset             -- t0: backfill takes its bound
INSERT INTO orders_legacy (region) VALUES ('us'), ('us');    -- t1: traffic, no dual write yet
INSERT INTO orders_legacy (region) VALUES ('apac');          -- t2: dual write is live
INSERT INTO order_regions SELECT max(id), 'apac' FROM orders_legacy;
INSERT INTO order_regions                                    -- t3: backfill runs
  SELECT id, region FROM orders_legacy WHERE id <= :bound ON CONFLICT DO NOTHING;
SELECT (SELECT count(*) FROM orders_legacy) AS legacy_rows,
       (SELECT count(*) FROM order_regions)  AS new_rows,
       (SELECT string_agg(id::text, ',') FROM orders_legacy o
         WHERE NOT EXISTS (SELECT 1 FROM order_regions n WHERE n.order_id = o.id)) AS missing_ids;
```

### Options

- A) `103 | 103 | ` with an empty `missing_ids`, since the dual write and the backfill between them cover every row
- B) `103 | 101 | 101,102`, the two rows written after the bound was taken and before the dual write went live
- C) `103 | 100 | 101,102,103`, since the backfill stops at the bound and the dual-written row conflicts with nothing
- D) `103 | 102 | 103`, since the backfill copies rows up to and including the bound and the dual write only covers later ones

### Answer

B

### Why

Rows 101 and 102 fall into the gap the runbook created: the backfill's
bound excludes them and no dual write existed when they were inserted, so
neither path touches them. The order is what closes the gap, not the
bound: deploy the dual write first, then take the bound, and let the
backfill and the dual write overlap on rows written in between; `ON
CONFLICT DO NOTHING` makes that overlap harmless because the dual-written
row is the newer one and the backfill's copy is dropped. The `NOT EXISTS`
check is the per-row difference the parity job runs; `EXCEPT` on the id
sets is the equivalent set form.

### Why not

- A) Assumes the dual write reaches back to rows written before it was deployed; it sees only writes that pass through it.
- C) Row 103 was dual-written at t2, so it is present; only the rows in the gap are missing.
- D) The bound is 100, taken before any of the three inserts; rows 101 and 102 are above it, not covered by it.

### Verified-output

```
 legacy_rows | new_rows | missing_ids
-------------+----------+-------------
         103 |      101 | 101,102
```
docker postgres:17 (PostgreSQL 17.11), the script run with psql

### Probe

The dual write goes live first and the backfill then takes `max(id)`.
Which rows do both paths write, and why is `ON CONFLICT DO NOTHING` the
right rule for them rather than `DO UPDATE`?

## backend-engineering-BR-02-migration-strategy-defense-q03

```yaml
id: backend-engineering-BR-02-migration-strategy-defense-q03
format: cloze-config
difficulty: 4
tags: [logical-replication-cutover, sequences, setval]
source: https://www.postgresql.org/docs/17/logical-replication-restrictions.html
last-verified: 2026-09-28
status: verified
also: [postgres-L4-02-logical-replication]
```

### Stem

Your cutover runbook promotes a logical-replication subscriber to be the
new primary once writes on the publisher have stopped. Fill in the
function so the first insert on the new primary does not collide with a
replicated row.

Constraints: PostgreSQL 17 on both sides; `orders.id` is `bigserial`;
the step runs after the subscriber has applied the publisher's last
transaction.

### Config

```sql
-- on the subscriber, after the last publisher transaction has been applied
SELECT ____('orders_id_seq', (SELECT max(id) FROM orders));
```

### Answer

`setval`

### Why

The restrictions page is explicit: "Sequence data is not replicated. The
data in serial or identity columns backed by sequences will of course be
replicated as part of the table, but the sequence itself would still show
the start value on the subscriber." The rows arrive, the counter does not,
so the first `nextval` on the promoted side returns 1 and collides.
`setval` to the table's maximum closes the gap when writes have stopped;
if they cannot be stopped, `max(id)` is stale the moment it is read, and
the sequence must be set to a value the publisher can no longer reach, or
the new primary must draw ids from a disjoint range.

### Probe

Writes on the publisher cannot be fully stopped before this step. What
value do you set the sequence to, and why is `max(id)` no longer enough?

## backend-engineering-BR-02-migration-strategy-defense-q04

```yaml
id: backend-engineering-BR-02-migration-strategy-defense-q04
format: what-breaks
difficulty: 4
tags: [cutover-strategy, tenant-cohorts, rollback]
source: https://sre.google/workbook/canarying-releases/
last-verified: 2026-09-28
status: verified
```

### Stem

Dual writes and the backfill are done and parity is green; you must move
reads and writes to the new order store. Pick the cutover.

Constraints: 24/7 SaaS with no write pause over 60 s; tenants are
isolated by `tenant_id` and per-tenant flags exist; the old store stays
the source of truth until the cutover is complete.

### Scenario

A bug in the new store's write path surfaces three hours after the
cutover starts.

### Options

- A) Big bang at 03:00: pause writes for ten minutes, run the final parity check, flip every tenant, resume writes
- B) Flip reads for every tenant to the new store first, keep dual writes, and flip writes for every tenant a day later
- C) Flip tenants in cohorts behind the flag (1%, 10%, 50%, 100%) with dual writes continuing, so a cohort can be flipped back
- D) Flip writes to the new store for every tenant first, and keep reads on the old store for a day to compare the two

### Answer

C

### Why

A store cutover is a release, and the workbook's reason for canarying
applies to it unchanged: "testing each change on a small portion of
traffic to gain confidence that it has no ill effects" before all of
production is affected. Tenants are the natural cohort here because their
data does not mix, so the three-hour bug reaches 1% of tenants, whose
flags flip back to an old store that dual writes have kept current. The
price is that both write paths and the flag check stay live for the whole
rollout.

### Tradeoffs

- A) wins when a maintenance window is allowed and the change cannot be split — here the write pause breaks the 60 s limit, and the three-hour bug lands on every tenant at once.
- B) wins when tenants cannot be separated (no tenant key) — here the write flip still lands on 100% of tenants in one step, which is where the bug lives.
- C) fits — accept: dual writes for the whole rollout, two live code paths, and a flag check on every request. A bad cohort is flipped back to a store that is still current.
- D) breaks at read-your-writes — a write that goes only to the new store is invisible to reads still served from the old one, for every tenant, for a day.

### Probe

Which constraint would make the big bang the right choice, and what
would you still keep from the cohort design?

## backend-engineering-BR-02-migration-strategy-defense-q05

```yaml
id: backend-engineering-BR-02-migration-strategy-defense-q05
format: order-steps
difficulty: 4
tags: [expand-contract, store-migration, decommission]
source: https://sre.google/workbook/canarying-releases/
last-verified: 2026-09-28
status: verified
```

### Stem

Order the migration of the order data from the monolith's database to the
order service's store, from the first deploy to the last.

Constraints: no read may return data the old store did not have; the old
store must be restorable as the source of truth at every step until the
last one.

### Steps

- A) Deploy dual writes: every write goes to the old store and, in the same request, to the new one, with a reconciler for divergence
- B) Backfill the new store from the old up to the id at which dual writes started, then run the parity check
- C) Move reads to the new store cohort by cohort behind the flag, keeping dual writes on
- D) Stop writing to the old store and keep it read-only for the rollback window
- E) Decommission the old store and remove the dual-write and flag code

### Answer

A, B, C, D, E

### Why

Dual writes must precede the backfill or the rows written in between
belong to neither path (q02). Reads move only after parity, and cohort by
cohort, so a bad cohort is flipped back to a store the dual writes have
kept current; a parity mismatch at step B stops the sequence there until
it is explained, since the read flip is what turns a mismatch into a
user-visible error. Stopping the old write is the first step that cannot
be undone by a flag, which is why it comes after every tenant reads from
the new store and keeps a rollback window before the code is removed.

### Probe

Parity at step B reports 0.01% of rows differing. Do you proceed to step
C, and what do you need to know about the 0.01% first?

## backend-engineering-BR-02-migration-strategy-defense-q06

```yaml
id: backend-engineering-BR-02-migration-strategy-defense-q06
format: mcq
difficulty: 4
tags: [rollback-window, dual-write-retention, defend-choice]
source: https://www.postgresql.org/docs/17/backup-dump.html
last-verified: 2026-09-28
status: verified
```

### Stem

After cutover you keep dual-writing to the old store for two weeks so
that rollback is a flag flip. A reviewer calls it waste: "if the new store
fails, we restore the old one from backup." Which argument best defends
your choice?

Constraints: 40,000 order writes an hour; nightly `pg_dump` of the old
store; a restore takes three hours; the old store is read-only to
everyone except the dual writer.

### Options

- A) A restore takes three hours of downtime, which the SLA does not allow, while flipping the flag back completes in seconds for every tenant
- B) Backups may be corrupt or untested, so a restore is a gamble on the day it is needed, whereas the dual write is exercised by every request
- C) Writing the old store keeps the reconciler comparing both stores after cutover, so a new-store bug that corrupts rows is detected within the hour, rather than merely survived
- D) The old store never received the writes made after cutover unless something wrote them; no backup of any age contains them, so only the dual write keeps rollback lossless

### Answer

D

### Why

A dump "represents a snapshot of the database at the time pg_dump began
running", and the old store's snapshot at any time after cutover lacks
every order written since, because those writes went to the new store;
at 40,000 an hour that is 960,000 orders a day that no restore can bring
back. The dual write is the only thing putting them into the old store,
which is the whole case for it. The window's length follows from what has
to be observed: it ends when every periodic workload (weekly jobs,
month-end runs) has exercised the new store once.

### Tradeoffs

- A) wins when the old store is kept current some other way (replication back from the new store), so that only speed separates the two — here nothing else feeds it.
- B) breaks at its own remedy — an untested backup is fixed by testing it, so the reviewer answers with a restore drill and the argument is gone.
- C) wins when the reviewer asks how you would detect a bad new store — here the objection is how you would roll back, and only the post-cutover writes missing from every backup answer that.
- D) fits — accept: two weeks of double write load, the reconciler running, and the old store kept consistent for a store nobody reads.

### Probe

Which constraint would shorten the two weeks to two days, and which
would stretch it to a quarter?

## backend-engineering-BR-02-migration-strategy-defense-q07

```yaml
id: backend-engineering-BR-02-migration-strategy-defense-q07
format: what-breaks
difficulty: 4
tags: [many-writers, logical-replication, copy-mechanism]
source: https://www.postgresql.org/docs/17/logical-replication-restrictions.html
last-verified: 2026-09-28
status: verified
also: [postgres-L4-02-logical-replication]
```

### Stem

You are moving 200 tables out of a shared PostgreSQL 17 database into a
new one owned by a single service; 40 services belonging to 12 teams
write to those tables today. Pick the copy mechanism for the migration
period.

Constraints: three engineers on the migration; the target is PostgreSQL
17 with identical table shapes; cutover within the quarter; the source
primary may be restarted once.

### Scenario

In week six, a team you have not spoken to ships a new write path to one
of the 200 tables.

### Options

- A) Logical replication from a publication on the source to a subscription on the target, with sequences set at cutover
- B) Dual writes added to each of the 40 services through a shared client library that writes both databases
- C) A nightly dump and restore of the 200 tables into the target, with a final dump during the cutover night
- D) A Debezium connector on the source streaming row changes into the target through a JDBC sink

### Answer

A

### Why

Replication captures every committed change to the published tables no
matter which service made it, so the week-six write path is copied
without anyone knowing it exists; that is the property 40 writers across
12 teams demand. Identical shapes on both sides make the native mechanism
sufficient, at the documented cost: "Sequence data is not replicated",
so the cutover sets every sequence, and a table without a replication
identity cannot publish updates and deletes until it gets a primary key
or `REPLICA IDENTITY FULL`.

### Tradeoffs

- A) fits — accept: `wal_level = logical` and the one restart, a slot whose WAL retention must be monitored, sequence setting at cutover, and a replica identity on every table.
- B) breaks at week six — the new write path never adopts the library, and three engineers cannot audit 40 services on 12 teams' schedules.
- C) wins when a cutover window long enough for the final restore is allowed — here rows written between the last dump and the restore are lost unless writes stop for hours.
- D) wins when the target is not PostgreSQL or the shapes differ — here it adds Kafka Connect and a sink to reproduce what the native subscription does.

### Probe

Table 137 has no primary key. What happens to its updates and deletes
under your choice, and what do you do about it before the subscription
starts?

## backend-engineering-BR-02-migration-strategy-defense-q08

```yaml
id: backend-engineering-BR-02-migration-strategy-defense-q08
format: debug-snippet
difficulty: 4
tags: [dual-write-ordering, background-writes, reconciler]
source: https://www.postgresql.org/docs/17/functions-datetime.html
last-verified: 2026-09-28
status: verified
```

### Stem

The reconciler reports 1,204 orders where the new store holds an older
version than the old store, and every one of them was updated twice
within a second. The dual-write code and the reconciler log are below;
what is the defect?

Constraints: the old store is written in the request; the new-store
write was moved to a background queue to keep request latency flat.

### Code

```js
await oldStore.update(order)                     // in the request
queue.push(() => newStore.update(order))         // background, completion order not guaranteed
```

```
reconciler: order 8812 old.version=7 new.version=6 old.status=shipped new.status=packed
reconciler: 1,204 orders differ; every one has new.version < old.version
```

### Options

- A) The reconciler ran before the background queue had drained; re-running it a minute later, once pending writes land, would show the stores agreeing
- B) Two background writes for one order finish out of order, so the older version lands last; write both stores in the request, or have the new store reject a lower version
- C) The two stores stamp `updated_at` from their own server clocks, so clock drift skews the reconciler's comparison and the rows turn out to agree once the clocks are normalized
- D) The new store's update statement omits the `version` column, so every row there keeps the version from its insert and lags the old store after any update

### Answer

B

### Why

The background queue starts writes in order but does not finish them in
order: a slow shard delays version 6 past version 7, and the last write
wins (reproduced below). Every divergence being a double update within a
second is the signature. Either both writes happen in the request, so the
second update cannot start before the first finished, or the new-store
write carries the version and refuses to overwrite a newer row. The
reconciler compares versions, not timestamps, which is why clock
differences are not the story; `current_timestamp` is per transaction and
per server, so a timestamp compare would have been the wrong tool anyway.

### Why not

- A) A drained queue still ends with version 6 written last; time does not reorder completed writes.
- C) The log compares `version`, a counter the application sets, not a server clock.
- D) A dropped column would leave every row one version behind at all times, not only the double-updated ones.

### Verified-output

```
reconciler: order 8812 old.version=7 new.version=6 old.status=shipped new.status=packed
```
Node v22.22.3; two updates of order 8812 five milliseconds apart, the version-6 write to the new store delayed 120 ms and the version-7 write 10 ms

### Probe

You add the version check to the new-store write. Which divergence can
the reconciler still find, and in which direction does it repair it?

## backend-engineering-BR-02-migration-strategy-defense-q09

```yaml
id: backend-engineering-BR-02-migration-strategy-defense-q09
format: what-breaks
difficulty: 4
tags: [parity-check, canonical-diff, verification]
source: https://www.postgresql.org/docs/17/queries-union.html
last-verified: 2026-09-28
status: verified
```

### Stem

Both stores are dual-written and backfilled; before moving reads you must
show that they agree. Pick the verification.

Constraints: 500 million orders; the new store holds each order as a JSON
document, so its bytes differ from the old rows; three days until the
read flip; drift must be found before the flip, not after.

### Scenario

The backfill silently skipped 0.01% of the rows, and the dual write drops
a rarely used field.

### Options

- A) Compare row counts per day of `created_at` between the two stores, and flip once every day's count matches on both sides
- B) Compute a checksum over each store's rows ordered by id, and flip once the two checksums come out equal over the whole table
- C) Canonicalize each order from both stores into one form and diff all of them by id, re-running on rows written since the last pass
- D) Shadow-read in production: serve from the old store, read the new one alongside it, and log canonical differences until the read flip

### Answer

C

### Why

Only a per-row comparison finds both defects: 50,000 missing rows show
up as ids present on one side only, the set difference `EXCEPT` computes,
and a dropped field shows up as a row present on both sides whose
canonical forms differ. Canonicalization is the price of comparing a
document to a row, and reading a billion rows in three days is the price
of a full pass; an incremental re-run on rows written since the last pass
keeps it current until the flip. Shadow reads then guard the flip itself
on the rows users touch.

### Tradeoffs

- A) breaks at compensating errors — a skipped row and a duplicated row cancel in a count, and a dropped field changes no count at all.
- B) wins when both stores hold the same bytes — here a JSON document and a row never checksum equal, so the check can only fail.
- C) fits — accept: a job that reads a billion rows and code that canonicalizes two representations, re-run incrementally until the flip.
- D) wins when only rows users touch matter, as a guard after the full pass — here the 50,000 skipped rows are cold and are never read before the flip.

### Probe

The diff reports 3,000 rows differing only in the precision of a
timestamp. Bug in the dual write, or bug in the canonicalization, and how
do you decide?

## backend-engineering-BR-02-migration-strategy-defense-q10

```yaml
id: backend-engineering-BR-02-migration-strategy-defense-q10
format: what-breaks
difficulty: 5
tags: [source-of-truth, reconciliation-rule, clock-skew]
source: https://www.postgresql.org/docs/17/functions-datetime.html
last-verified: 2026-09-28
status: verified
```

### Stem

During dual writing the reconciler finds 1,200 orders on which the two
stores disagree. Pick the rule it applies.

Constraints: the old store serves every read; the new-store write can
fail after the old-store write succeeded; each store stamps `updated_at`
from its own server's clock; cutover is in three weeks.

### Scenario

For 400 of the 1,200 orders the new store carries a later `updated_at`
than the old store.

### Options

- A) Newest `updated_at` wins: copy the row from whichever store carries the later timestamp over the row held by the other store, both ways
- B) The new store wins, since it is the target of the migration and its schema is the one that survives after the cutover
- C) Hold the 1,200 orders for manual review by the migration team, and copy nothing in either direction until each is signed off
- D) The old store wins until cutover: copy its rows over the new store's, and treat the 400 later timestamps as a write-path bug to find

### Answer

D

### Why

Truth during dual writing is whichever store serves reads, because that
is the state users have seen and acted on; a write that reached only the
new store was never observed by anyone and is safe to discard. The
timestamps cannot arbitrate: `current_timestamp` is the "start of current
transaction" on the server that ran it, so a retried new-store write
carries a later stamp than the old-store write it mirrors, and two
servers' clocks need not agree. After cutover the rule inverts, and the
reconciler runs until the old store is decommissioned.

### Tradeoffs

- A) breaks at the retried write — a new-store write that failed and was retried carries a later stamp than the old-store write it copies, and clock skew adds noise on top.
- B) wins when the new store already serves reads, as it will after cutover — here every read comes from the old store, so overwriting it from the new one changes what users see three weeks early.
- C) wins when divergences are a handful — here 1,200 and growing, and every hour of review is an hour the stores drift further.
- D) fits — accept: any write that reached only the new store is discarded, and 400 anomalies to explain before cutover. Users never see a row they did not already see.

### Probe

Cutover is done and reads come from the new store. What does the
reconciler do with a divergence now, and when do you switch it off?
