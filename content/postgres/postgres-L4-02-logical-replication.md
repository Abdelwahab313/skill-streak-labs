---
lesson: postgres-L4-02-logical-replication
title: Logical replication
skill: postgres
track: replication-ha
level: L4
status: verified
version-pin: "PostgreSQL 16/17"
question-count: 12
updated: 2026-09-26
---

## postgres-L4-02-logical-replication-q01

```yaml
id: postgres-L4-02-logical-replication-q01
format: cloze-config
difficulty: 4
tags: [wal-level, logical-decoding]
source: https://www.postgresql.org/docs/17/runtime-config-wal.html
last-verified: 2026-09-26
status: verified
```

### Stem

A publisher must be prepared for logical replication. Complete the `postgresql.conf` line (a restart is required for it to take effect).

### Config

```conf
wal_level = ____
```

### Answer

`logical`

### Why

Logical decoding needs WAL to carry enough information to reconstruct row changes, which only `wal_level = logical` provides; `replica` (the default) suffices for physical standbys but not for publications. Changing `wal_level` requires a server restart, which is why it belongs in provisioning, not incident response.

## postgres-L4-02-logical-replication-q02

```yaml
id: postgres-L4-02-logical-replication-q02
format: fill-blank
difficulty: 4
tags: [publication, publish-parameter]
source: https://www.postgresql.org/docs/17/sql-createpublication.html
last-verified: 2026-09-26
status: verified
```

### Stem

An audit-feed subscriber must receive only INSERTs — no updates, deletes, or truncates. Complete the publication definition.

### Code

```sql
CREATE PUBLICATION audit_feed FOR TABLE audit_log
  WITH (____ = 'insert');
```

### Answer

`publish`

### Why

The `publish` publication parameter lists which operations are sent (`insert`, `update`, `delete`, `truncate`; all four by default). Restricting it to `'insert'` turns the publication into an append-only feed regardless of what happens on the publisher.

## postgres-L4-02-logical-replication-q03

```yaml
id: postgres-L4-02-logical-replication-q03
format: what-breaks
difficulty: 4
tags: [replica-identity, update-delete]
source: https://www.postgresql.org/docs/17/logical-replication-publication.html
last-verified: 2026-09-26
status: verified
```

### Stem

A table with no primary key is added to a publication that publishes updates and deletes. What happens on the *publisher* the next time someone runs a DELETE on it?

### Scenario

`ALTER PUBLICATION mypub ADD TABLE events;` — `events` has no PK, replica identity is DEFAULT.

### Options

- A) The DELETE succeeds and the subscriber deletes rows matched by all columns
- B) The DELETE succeeds locally but is silently skipped on the subscriber
- C) The publication refuses to add a table without a primary key
- D) The DELETE fails with an error saying the table lacks a replica identity

### Answer

D

### Why

A published table needs a replica identity so UPDATE/DELETE WAL records can identify the affected rows. With replica identity DEFAULT and no primary key, there is no identity — and PostgreSQL enforces this on the publisher by *erroring on the UPDATE or DELETE itself* until you add a PK or set `REPLICA IDENTITY FULL`/`USING INDEX`. This is a production trap: publishing a PK-less table breaks writes to it.

### Why not

- A) Whole-row matching is `REPLICA IDENTITY FULL` behavior, which must be chosen explicitly.
- B) Silently skipping happens for rows *missing on the subscriber*, not for identity-less tables on the publisher.
- C) `ALTER PUBLICATION ... ADD TABLE` succeeds; the constraint bites at DML time, which is what makes it dangerous.

## postgres-L4-02-logical-replication-q04

```yaml
id: postgres-L4-02-logical-replication-q04
format: mcq
difficulty: 4
tags: [sequences, failover]
source: https://www.postgresql.org/docs/17/logical-replication-restrictions.html
last-verified: 2026-09-26
status: verified
```

### Stem

After promoting a logical-replication subscriber to be the new writable primary, the first inserts into tables with `bigserial` keys fail with duplicate-key errors. What is the root cause?

### Options

- A) The unique indexes were not replicated and had to be rebuilt
- B) The subscription copied rows without their key columns
- C) Logical replication reset the sequences back to 1 during the initial table sync, so the first inserts collide with rows copied near the bottom of the key range
- D) Sequence data is not replicated — serial columns' *values* arrived with the rows, but the sequences themselves still sit at their initial values

### Answer

D

### Why

The restrictions page is explicit: sequence *data* is not replicated; values stored in serial/identity columns replicate as table data, but the backing sequences on the subscriber remain at their start values. Before failing over onto a subscriber, sequences must be advanced manually (e.g. `setval()` from the publisher's values).

### Why not

- A) Indexes exist on the subscriber (its schema is created independently); they are enforcing correctly — that is why the inserts fail.
- B) Row data including keys replicates fine — the generator, not the data, is stale.
- C) Nothing resets them; they were simply never advanced past their creation state.

## postgres-L4-02-logical-replication-q05

```yaml
id: postgres-L4-02-logical-replication-q05
format: mcq
difficulty: 4
tags: [ddl, schema-changes]
source: https://www.postgresql.org/docs/17/logical-replication-restrictions.html
last-verified: 2026-09-26
status: verified
```

### Stem

A new nullable column must be added to a table that is logically replicated. In which order do you alter the two databases to avoid apply errors?

### Options

- A) Publisher first — DDL replicates downstream automatically
- B) Subscriber first, then publisher — additive schema changes applied to the subscriber first avoid intermittent apply failures
- C) Both simultaneously inside a two-phase commit
- D) Order is irrelevant because the apply worker ignores unknown columns

### Answer

B

### Why

DDL is not replicated. When the publisher's schema gets ahead and replicated data no longer fits the subscriber's table, replication errors until the subscriber catches up — so the documented practice is to apply additive changes to the subscriber first, then the publisher.

### Why not

- A) The core restriction: logical replication carries row changes only, never DDL.
- C) No cross-cluster DDL transaction mechanism exists in core PostgreSQL.
- D) Extra columns *on the subscriber* are tolerated; missing ones are not — which is exactly why subscriber-first works.

## postgres-L4-02-logical-replication-q06

```yaml
id: postgres-L4-02-logical-replication-q06
format: order-steps
difficulty: 4
tags: [setup, publication, subscription]
source: https://www.postgresql.org/docs/17/logical-replication.html
last-verified: 2026-09-26
status: verified
```

### Stem

Order the steps to stand up logical replication of one table from cluster A to cluster B.

### Steps

- A) Set `wal_level = logical` on cluster A and restart it
- B) Create the table's schema on cluster B (e.g. restore `pg_dump --schema-only`)
- C) `CREATE PUBLICATION` for the table on cluster A
- D) `CREATE SUBSCRIPTION` on cluster B pointing at cluster A's publication

### Answer

A, B, C, D

### Why

The publisher must be able to decode logically before anything else (`wal_level`, restart). The subscriber needs the schema in place because DDL never replicates and initial sync copies only data. The publication must exist before a subscription can attach to it; creating the subscription is what triggers slot creation and initial table sync.

## postgres-L4-02-logical-replication-q07

```yaml
id: postgres-L4-02-logical-replication-q07
format: mcq
difficulty: 4
tags: [replica-identity, full]
source: https://www.postgresql.org/docs/17/logical-replication-publication.html
last-verified: 2026-09-26
status: verified
```

### Stem

For UPDATE and DELETE replication, what does replica identity DEFAULT write into WAL to identify the old row, and what does FULL write instead?

### Options

- A) DEFAULT logs nothing; FULL logs the primary key
- B) Both log the whole row; FULL additionally logs TOAST values
- C) DEFAULT logs the primary-key values of the old row; FULL logs all of the old row's columns
- D) DEFAULT logs the ctid; FULL logs the primary key

### Answer

C

### Why

Replica identity controls the "old row" image in WAL for logical decoding: DEFAULT records the primary key's old values, `USING INDEX` records a chosen unique index's columns, and FULL records the entire old row — enabling identity for PK-less tables at the cost of much larger WAL for updates and deletes.

### Why not

- A) DEFAULT is not "nothing" — it is the primary key (nothing only when no PK exists).
- B) DEFAULT logs only key columns; whole-row logging is exactly what distinguishes FULL.
- D) ctid is a physical locator meaningless on another cluster; it is never a replica identity.

## postgres-L4-02-logical-replication-q08

```yaml
id: postgres-L4-02-logical-replication-q08
format: command-recall
difficulty: 5
tags: [conflicts, skip-lsn]
source: https://www.postgresql.org/docs/17/sql-altersubscription.html
last-verified: 2026-09-26
status: verified
```

### Stem

A subscription's apply worker is stuck in an error loop on a conflicting transaction whose finish LSN (from the logs) is `0/14C0378`. Which command makes the subscription skip that whole transaction?

### Answer

`ALTER SUBSCRIPTION mysub SKIP (lsn = '0/14C0378');` (subscription name as appropriate; alternative: disable the subscription and call `pg_replication_origin_advance()`)

### Why

`ALTER SUBSCRIPTION ... SKIP (lsn = ...)` (added in PG15) tells the apply worker to skip all changes of the transaction finishing at that LSN — the surgical way out of a conflict loop. It discards the publisher's transaction on this subscriber, so it trades consistency for liveness; the alternative `pg_replication_origin_advance()` does the same at a lower level.

## postgres-L4-02-logical-replication-q09

```yaml
id: postgres-L4-02-logical-replication-q09
format: what-breaks
difficulty: 5
tags: [replication-slots, wal-retention]
source: https://www.postgresql.org/docs/17/logical-replication-subscription.html
last-verified: 2026-09-26
status: verified
```

### Stem

A subscriber VM is powered off "temporarily" and forgotten for two weeks. What failure develops on the *publisher*?

### Scenario

One subscription, its replication slot still present on the publisher; subscriber unreachable for 14 days.

### Options

- A) The slot pins WAL: the publisher retains every WAL segment since the subscriber last confirmed, until `pg_wal` fills the disk (or `max_slot_wal_keep_size` invalidates the slot)
- B) Nothing — the publisher drops the slot after `wal_sender_timeout`
- C) The publication is automatically dropped and must be recreated
- D) The publisher blocks new write transactions until the subscriber reconnects, since every pending change must be acknowledged downstream before the WAL that carries it can be recycled

### Answer

A

### Why

Each subscription holds a replication slot on the publisher, and a slot guarantees WAL retention from its `restart_lsn` forward. A dead subscriber means unbounded WAL accumulation — the classic logical-replication disk-full outage. The guards are monitoring slot lag and setting `max_slot_wal_keep_size`, which sacrifices the slot (forcing subscriber resync) to save the publisher.

### Why not

- B) `wal_sender_timeout` kills idle *connections*; the slot — and its WAL pin — persists until explicitly dropped or invalidated.
- C) Publications and slots are never auto-dropped; cleanup is always an operator action.
- D) Writes never block on logical subscribers; the damage is silent disk growth, which is why it goes unnoticed.

## postgres-L4-02-logical-replication-q10

```yaml
id: postgres-L4-02-logical-replication-q10
format: fill-blank
difficulty: 4
tags: [row-filter, publication]
source: https://www.postgresql.org/docs/17/logical-replication-row-filter.html
last-verified: 2026-09-26
status: verified
```

### Stem

Only EU rows may leave the region. Complete the publication so the publisher sends only rows matching the predicate (supported since PostgreSQL 15).

### Code

```sql
CREATE PUBLICATION eu_orders FOR TABLE orders ____ (region = 'eu');
```

### Answer

`WHERE` (accepted: `where`)

### Why

Publication row filters (`FOR TABLE ... WHERE (...)`) evaluate the expression per row on the publisher; non-matching rows are simply not published. For UPDATE/DELETE filtering, the filter columns must be covered by the table's replica identity.

## postgres-L4-02-logical-replication-q11

```yaml
id: postgres-L4-02-logical-replication-q11
format: mcq
difficulty: 5
tags: [pg-createsubscriber, initial-sync]
source: https://www.postgresql.org/docs/17/app-pgcreatesubscriber.html
last-verified: 2026-09-26
status: verified
```

### Stem

A 4TB database needs to become a logical subscriber, but `CREATE SUBSCRIPTION`'s initial table sync would take days. What does PostgreSQL 17's `pg_createsubscriber` do instead?

### Options

- A) Converts an existing physical standby into a logical subscriber in place, creating publications/subscriptions per database and skipping the initial data copy
- B) Runs the initial copy with parallel workers to make it faster
- C) Snapshots the publisher to S3-compatible storage and restores it on the subscriber
- D) Creates a subscription that starts streaming from the publisher's current LSN and silently skips all historical data, trading the days-long copy for a gap in old rows

### Answer

A

### Why

`pg_createsubscriber` (new in PG17; run on the target server) turns a physical standby — which already has all the data via streaming replication — into a logical replica, creating a publication/subscription pair per database and setting the subscription's start point to match. The expensive per-table COPY phase disappears because the data is already there.

### Why not

- B) Parallel initial sync is tuned via `max_sync_workers_per_subscription`; it is not what this tool is.
- C) No object-storage snapshotting exists in core tooling; the mechanism is the existing physical replica.
- D) `copy_data = false` does that — with silent divergence for pre-existing rows; `pg_createsubscriber` avoids the gap by starting from a consistent standby.

## postgres-L4-02-logical-replication-q12

```yaml
id: postgres-L4-02-logical-replication-q12
format: debug-snippet
difficulty: 5
tags: [bidirectional, origin]
source: https://www.postgresql.org/docs/17/sql-createsubscription.html
last-verified: 2026-09-26
status: verified
```

### Stem

Two PG16 clusters each publish `accounts` and subscribe to the other. Rows inserted on node A reappear as conflicts and duplicate applies bounce between the nodes. What is wrong with the setup below, and what fixes it?

### Code

```sql
-- on node B (and symmetrically on node A)
CREATE SUBSCRIPTION sub_from_a
  CONNECTION 'host=node-a dbname=app'
  PUBLICATION accounts_pub;
```

### Options

- A) Two clusters can never subscribe to each other's publications of the same table; bidirectional setups require a third arbiter node that owns the table and decides, row by row, which side's changes win
- B) Changes applied by replication are re-published to the other node, looping forever; create both subscriptions with `WITH (origin = none)` so each node applies only locally-originated changes
- C) The subscriptions must share one replication slot to deduplicate changes
- D) `synchronous_commit` must be enabled on both subscriptions to serialize the loop

### Answer

B

### Why

By default a subscription applies changes regardless of origin, and the publisher publishes every change in the table — including ones the apply worker just wrote — so an N-way setup echoes rows back and forth. `origin = none` (PG16+) requests only changes with no replication origin, i.e. locally-originated ones, which is the documented building block for bidirectional replication. On PG15 and earlier this option does not exist — a real 16/17-vs-earlier difference.

### Why not

- A) Bidirectional logical replication is supported (with care around conflicts); no arbiter is required.
- C) Slots are strictly per-subscription; sharing one is impossible and deduplication is not a slot function.
- D) `synchronous_commit` affects durability/latency of apply, not change filtering — the loop remains.

