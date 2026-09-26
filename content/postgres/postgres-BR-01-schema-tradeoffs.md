---
lesson: postgres-BR-01-schema-tradeoffs
title: "Schema design: tradeoffs"
skill: postgres
track: sql-queries
level: BR
status: verified
version-pin: "PostgreSQL 16/17"
question-count: 10
updated: 2026-09-26
---

## postgres-BR-01-schema-tradeoffs-q01

```yaml
id: postgres-BR-01-schema-tradeoffs-q01
format: what-breaks
difficulty: 4
tags: [uuid-pk, btree-locality, wal-amplification]
source: https://www.postgresql.org/docs/17/runtime-config-wal.html
last-verified: 2026-09-26
status: verified
```

### Stem

An ingest table takes 20k inserts/s and has grown to 500M rows. The primary key is a random UUIDv4. Write throughput has degraded steadily as the table grew, and WAL volume per insert keeps climbing. What is breaking?

### Scenario

`CREATE TABLE events (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), ...)` — sustained 20k inserts/s, PK index now far larger than shared_buffers.

### Options

- A) UUID comparison is slower than bigint comparison, and at 20k inserts/s the CPU spent in the uuid comparator during each B-tree descent has become the bottleneck
- B) The uuid type is TOASTed once the table passes a size threshold, adding a compress-and-detoast round trip to every insert and every index lookup
- C) Random key order scatters inserts across the whole B-tree: most pages hit are cold, and each first touch of a page after a checkpoint emits a full-page image into WAL
- D) gen_random_uuid() serializes concurrent inserts on an internal entropy-pool lock, so sessions queue behind one another waiting for fresh random bytes from the kernel's pool

### Answer

C

### Why

A bigint identity key appends to the rightmost leaf, so the working set is a handful of hot pages. Random UUIDs land uniformly across the index, so once the index exceeds cache, nearly every insert reads a cold page and dirties it — and with `full_page_writes` on (the default, needed for crash safety), the first modification of each page after a checkpoint writes the entire 8kB page image to WAL. That is the WAL amplification and the throughput slide. A time-ordered id (bigint identity, or UUIDv7-style) restores locality; that also answers the probe.

### Why not

- A) Comparator cost is real but tiny; this workload is I/O- and WAL-bound, not comparison-bound.
- B) uuid is a fixed 16-byte type; it is never TOASTed.
- D) gen_random_uuid() has no such serializing lock; generation is cheap relative to the page churn.

### Probe

The team proposes switching to time-ordered UUIDv7 instead of bigint. What does that fix, and what does it not fix?

## postgres-BR-01-schema-tradeoffs-q02

```yaml
id: postgres-BR-01-schema-tradeoffs-q02
format: mcq
difficulty: 4
tags: [jsonb, normalization, constraint-flip]
source: https://www.postgresql.org/docs/17/datatype-json.html
last-verified: 2026-09-26
status: verified
```

### Stem

Product metadata (5–40 vendor-specific attributes, schema varies per row) is stored in a `jsonb` column. It is written once at import, read only as a whole document, at 100:1 read/write. The team is happy. Which new requirement would most strongly flip the decision toward normalized attribute tables?

### Options

- A) A GIN index is needed for containment lookups
- B) Read volume doubles
- C) Documents grow from ~1kB to ~2kB
- D) Attribute values must reference rows in a controlled vocabulary table, with referential integrity enforced by the database

### Answer

D

### Why

jsonb's real limits are relational guarantees: PostgreSQL cannot enforce a foreign key from a value inside a document to another table, so integrity moves to application code — exactly the guarantee normalization buys. The docs frame json types as for data with no fixed schema; once individual attributes need DB-enforced integrity, typed columns, or per-attribute constraints, they have become relational data. Note also that any change to one attribute rewrites the whole row version (MVCC), which is the probe's angle.

### Why not

- A) GIN over jsonb containment is a native strength of the current design, not an argument against it.
- B) Whole-document reads scale fine; more of the same workload doesn't change the model.
- C) Around 2kB a row reaches the TOAST threshold, where the document is compressed or moved out of line transparently; the model does not change.

### Probe

Attributes now also need in-place updates 50 times a day per product. What cost appears that the write-once design never paid?

## postgres-BR-01-schema-tradeoffs-q03

```yaml
id: postgres-BR-01-schema-tradeoffs-q03
format: what-breaks
difficulty: 4
tags: [enum, alter-type, lookup-table]
source: https://www.postgresql.org/docs/17/datatype-enum.html
last-verified: 2026-09-26
status: verified
```

### Stem

A `status` column uses a native enum type. Two years in, product wants to retire the value `'trial'` (no rows use it anymore) and rename `'active'` to `'live'`, with zero downtime. Which part of this is the wall?

### Scenario

`CREATE TYPE account_status AS ENUM ('trial', 'active', 'suspended');` — column used by a 400M-row table and three views.

### Options

- A) Both are simple catalog-only metadata changes; the only wall is that every view referencing the column must be dropped and recreated around them
- B) The rename: enum labels are frozen at creation, so turning `'active'` into `'live'` means building a new type and rewriting every row that currently holds the old label
- C) Removing `'trial'`: there is no `ALTER TYPE ... DROP VALUE`; retiring a value means migrating the column to a new type (or lookup table), a full rewrite
- D) Enum changes require dropping every index on the column first and rebuilding them afterward, which takes the table offline for the rebuild

### Answer

C

### Why

`ALTER TYPE ... RENAME VALUE 'active' TO 'live'` is a supported metadata-only change, and `ADD VALUE` exists too — but there is no DROP VALUE. Removing a label means creating a replacement type (or a lookup-table FK or text + CHECK), rewriting the 400M-row column with `ALTER COLUMN TYPE ... USING`, and touching everything that names the old type. This asymmetry — cheap to add, expensive to remove — is the standard argument for lookup tables or text + CHECK when the value set is expected to shrink or churn, which is what the probe asks you to weigh.

### Why not

- A) The removal side is nowhere near metadata-only; that is the trap this question tests.
- B) RENAME VALUE has existed since PostgreSQL 10; labels are renameable in place.
- D) No such requirement exists; indexes track the column through supported enum changes.

### Probe

Under what expected change pattern would you still pick a native enum over text + CHECK, accepting this removal cost?

## postgres-BR-01-schema-tradeoffs-q04

```yaml
id: postgres-BR-01-schema-tradeoffs-q04
format: order-steps
difficulty: 5
tags: [natural-key, surrogate-key, migration-order]
source: https://www.postgresql.org/docs/17/ddl-constraints.html
last-verified: 2026-09-26
status: verified
```

### Stem

`users.email` is the primary key and three child tables reference it by FK. Emails must become mutable, so the team is moving to a surrogate `bigint` key — zero downtime, writes never blocked for more than a moment. Put the steps in a safe order.

### Steps

- A) On `users`: add `id bigint` with no default (metadata-only), then `ALTER COLUMN id SET DEFAULT nextval('users_id_seq')` for new rows; backfill old rows in batches; build `CREATE UNIQUE INDEX CONCURRENTLY` on `id`
- B) Add a nullable `user_id bigint` column to each child table
- C) Deploy application code that writes both `email` and `user_id` on every child-table insert
- D) Backfill child `user_id` in batches by joining on email, then add FK constraints on `user_id` as `NOT VALID` and `VALIDATE CONSTRAINT`
- E) Prove `id` non-null with a validated `CHECK (id IS NOT NULL)` and `SET NOT NULL`, then in one short transaction drop the email-based FKs and the email primary key and run `ADD PRIMARY KEY USING INDEX`

### Answer

A, B, C, D, E

### Why

Every step is chosen so no statement holds a write-blocking lock for longer than a catalog change. The tempting shortcut for A — `ADD COLUMN id bigint GENERATED ALWAYS AS IDENTITY` — rewrites the whole table under ACCESS EXCLUSIVE (a new value per existing row, like any volatile default), whereas a plain `ADD COLUMN` plus `SET DEFAULT` is metadata-only (both measured on 16.15 and 17.11). Dual-write (C) goes before the child backfill (D) so no row inserted mid-backfill is left without a `user_id`. `NOT VALID` + `VALIDATE` avoids a long blocking scan, and a validated `CHECK (id IS NOT NULL)` lets `SET NOT NULL` skip its table scan, so the final key swap is catalog-only.

### Probe

A teammate wants to swap steps C and D, backfilling before the app dual-writes. What gap does that open, and what would the backfill have to do to close it?

## postgres-BR-01-schema-tradeoffs-q05

```yaml
id: postgres-BR-01-schema-tradeoffs-q05
format: mcq
difficulty: 4
tags: [timestamptz, timestamp, time-semantics]
source: https://www.postgresql.org/docs/17/datatype-datetime.html
last-verified: 2026-09-26
status: verified
```

### Stem

A scheduling product stores two kinds of times: (1) audit events emitted by servers in three regions, and (2) recurring meetings users define as "every Monday 09:00 in Europe/Berlin", to be honored across future DST shifts. Which storage split is defensible?

### Options

- A) Events as `timestamptz`; meetings as local wall-clock `timestamp` plus a text time-zone-name column
- B) Both as `timestamp`, normalizing to UTC in application code
- C) Both as `timestamptz` — it is the universally recommended type
- D) Events as `timestamp` in server-local time; meetings as `timestamptz`

### Answer

A

### Why

`timestamptz` stores an absolute instant (normalized to UTC) — exactly right for "this happened", regardless of region. But a future recurring meeting is not an instant: "09:00 Europe/Berlin next March" maps to a different UTC offset after the DST transition, and the correct UTC instant cannot be known until the zone's rules are applied at materialization time. Storing wall-clock time plus the IANA zone name preserves the user's intent; converting eagerly to `timestamptz` freezes today's offset and drifts by an hour at the DST boundary — the probe's scenario.

### Why not

- B) Hand-rolled UTC normalization re-implements `timestamptz` badly and still loses zone intent for meetings.
- C) Right default, wrong universally: it destroys wall-clock intent for future-scheduled times.
- D) Server-local `timestamp` for events makes three regions' logs mutually unorderable without out-of-band zone data.

### Probe

Germany abolishes DST next year and Europe/Berlin's rules change. Which of the two storage choices self-corrects, and through what mechanism?

## postgres-BR-01-schema-tradeoffs-q06

```yaml
id: postgres-BR-01-schema-tradeoffs-q06
format: what-breaks
difficulty: 4
tags: [counter-column, row-lock, hot-update]
source: https://www.postgresql.org/docs/17/explicit-locking.html
last-verified: 2026-09-26
status: verified
```

### Stem

To avoid `COUNT(*)` on 10M rows, likes are kept as a denormalized `likes_count` on the post row, incremented in the same transaction as the like insert. A post goes viral: 300 likes/s. Latency on liking that post explodes while the rest of the site is fine. What is breaking?

### Scenario

`UPDATE posts SET likes_count = likes_count + 1 WHERE id = $1;` inside each like transaction, one very hot `id`.

### Options

- A) The int column is overflowing at viral volume, and PostgreSQL silently retries each failed increment internally with backoff, so every like on that post waits through several retry cycles before it lands
- B) The planner switches the counter update to a sequential scan on posts once that row's update frequency passes an internal threshold, so each like now scans all 10M rows
- C) COUNT(*) queries elsewhere on the site are taking shared locks on the post row while they run, and every increment has to wait for those readers to finish first
- D) Every increment takes the row lock on the same post row; writers queue serially behind whichever transaction holds it, so per-post throughput is capped by transaction duration

### Answer

D

### Why

Row-level locks serialize concurrent writers of the same row: each `UPDATE` must wait for the previous like's transaction to commit, so one hot row becomes a queue whose service time is the full transaction latency (including the like insert and commit). MVCC adds insult: every increment writes a new row version, and at 300/s the page fills, HOT chains break, and vacuum has a hot spot. Fixes preserve the denormalization but shard the contention — N counter rows summed on read, or batched aggregation from the likes table — which is what the probe pushes on.

### Why not

- A) Overflow raises an error; there is no silent internal retry behavior.
- B) Plan choice for a single-row PK update is unaffected by write frequency.
- C) Plain SELECTs never take row locks that block UPDATE; readers and writers don't block each other under MVCC.

### Probe

Design the sharded-counter fix: how many shards, how do you pick one per increment, and what does the read path cost?

## postgres-BR-01-schema-tradeoffs-q07

```yaml
id: postgres-BR-01-schema-tradeoffs-q07
format: what-breaks
difficulty: 4
tags: [soft-delete, partitioning, bloat]
source: https://www.postgresql.org/docs/17/ddl-partitioning.html
last-verified: 2026-09-26
status: verified
```

### Stem

A 2TB events table must drop everything older than 180 days. The team ships a monthly job: `DELETE FROM events WHERE created_at < now() - interval '180 days'` — removing ~90% of the table each run. What breaks on the first run?

### Scenario

Unpartitioned table, monthly bulk DELETE of ~1.8TB of rows, 24/7 write traffic continues.

### Options

- A) A DELETE touching most of the table escalates to an ACCESS EXCLUSIVE lock, so the whole events table is unreadable and unwritable for the hours the job runs, stalling ingest and every dashboard
- B) The DELETE marks ~90% of tuples dead but returns no disk space: the table stays 2TB, WAL and replicas absorb every deleted row, and only a rewrite reclaims the space
- C) The rows vanish from the heap but their index entries survive permanently, because vacuum never revisits indexes after a bulk delete, so future index scans return phantom matches
- D) PostgreSQL refuses bulk deletes above an internal row-count threshold, aborting the job with an error and forcing it to be rewritten as many small batched deletes

### Answer

B

### Why

DELETE is an MVCC operation: it stamps tuples dead and writes per-row WAL — deleting 1.8TB generates a WAL flood that lags every replica — then vacuum spends days marking space reusable, and the file itself shrinks only if trailing pages happen to empty. The table stays 2TB of mostly-bloat. This is the canonical case where the docs recommend partitioning: partition by month, and retention becomes `DETACH PARTITION` + `DROP TABLE` — instant, metadata-plus-unlink, near-zero WAL. Since PG14, `DETACH PARTITION CONCURRENTLY` avoids even the brief blocking of concurrent queries, which the probe asks about.

### Why not

- A) DELETE takes ROW EXCLUSIVE; reads and unrelated writes continue — the damage is bloat and WAL, not locking.
- C) Vacuum removes dead index entries; "permanent corruption" is not the failure mode.
- D) No such threshold exists; PostgreSQL will happily let you do this to yourself.

### Probe

What does `ALTER TABLE ... DETACH PARTITION CONCURRENTLY` do differently from the plain form, and what restriction does it impose on the command?

## postgres-BR-01-schema-tradeoffs-q08

```yaml
id: postgres-BR-01-schema-tradeoffs-q08
format: debug-snippet
difficulty: 5
tags: [constraint-placement, race-condition, read-committed]
source: https://www.postgresql.org/docs/17/transaction-iso.html
last-verified: 2026-09-26
status: verified
```

### Stem

To keep "business rules in the app", uniqueness of active subscriptions is checked in application code instead of a constraint. Duplicates keep appearing in production, but only under load, and the code "clearly checks first". Diagnose it.

### Code

```sql
BEGIN;
SELECT count(*) FROM subscriptions
  WHERE user_id = $1 AND status = 'active';
-- app: if count == 0, proceed
INSERT INTO subscriptions (user_id, status) VALUES ($1, 'active');
COMMIT;
```

### Options

- A) The count query just needs `FOR UPDATE` appended: that locks the user's matching subscription rows, so a second concurrent check waits for the first insert to commit, and that alone makes the pattern safe
- B) Check-then-insert races under READ COMMITTED: two transactions both see count 0 and both insert; the fix is a partial unique index `ON subscriptions (user_id) WHERE status = 'active'`
- C) Under load the concurrent check-and-insert transactions are deadlocking against each other, and PostgreSQL resolves each deadlock by silently dropping one of the inserts instead of raising an error
- D) READ COMMITTED allows dirty reads of the other transaction's uncommitted insert, so a check can see a row that is later rolled back and let a duplicate through, inverting the check's result

### Answer

B

### Why

Under READ COMMITTED each statement sees a snapshot of committed data: transaction B's count runs before A commits, sees zero, and both inserts succeed. No amount of same-pattern app code fixes a time-of-check/time-of-use race with concurrent writers — only a database-enforced constraint (here a partial unique index, since uniqueness applies only to active rows) closes it, turning the race into a unique-violation error one side handles. SERIALIZABLE would also detect the anomaly, but as a 40001 serialization failure that still demands retry logic — so the constraint remains the cheaper, sharper tool; that comparison is the probe.

### Why not

- A) `FOR UPDATE` locks rows that exist; when the count is zero there is no row to lock, so two zero-count transactions still both proceed.
- C) Deadlocks abort loudly with an error; they never silently drop an insert.
- D) PostgreSQL never permits dirty reads at any isolation level; the race involves only committed-invisible, not uncommitted-visible, data.

### Probe

Why does running this exact code under SERIALIZABLE still not match the partial-unique-index fix operationally?

## postgres-BR-01-schema-tradeoffs-q09

```yaml
id: postgres-BR-01-schema-tradeoffs-q09
format: what-breaks
difficulty: 4
tags: [wide-table, mvcc, update-amplification]
source: https://www.postgresql.org/docs/17/storage-hot.html
last-verified: 2026-09-26
status: verified
```

### Stem

A `devices` table has 120 columns: 8 small "hot" columns updated ~50 times/s per device (status, last_seen, counters) and 112 cold columns including several large text blobs. Storage grows relentlessly and autovacuum never rests. What is the schema doing wrong?

### Scenario

Single wide row per device; every telemetry tick runs `UPDATE devices SET last_seen = ..., status = ... WHERE id = ...`.

### Options

- A) MVCC copies the entire row per update — every tick re-stores all 120 columns, fat rows rarely fit for HOT, and dead wide tuples bloat in proportion to row width, not to the 8 changed columns
- B) A table with more than 100 columns has HOT updates disabled categorically, so every one of the ~50 updates per second per device writes new entries into every index and leaves a dead tuple behind
- C) PostgreSQL takes a separate lock on each of the 120 columns for every update, and the shared lock table that tracks those column locks is what keeps growing along with storage
- D) The text blobs are re-TOASTed on every update even when untouched, so each tick writes fresh out-of-line copies of every large value and leaves the old TOAST chunks behind as dead tuples

### Answer

A

### Why

An UPDATE writes a complete new row version regardless of how few columns changed, so update cost and dead-tuple size scale with row width. HOT (which avoids new index entries) requires the new version to fit on the same page — fat rows mean few fit per page, so HOT chances collapse and every index gets churned too. Vertical split is the fix: a narrow hot table (8 columns, many versions cheaply) joined 1:1 to a wide cold table that almost never updates. One genuine mitigation already in place: unchanged TOASTed values are not rewritten — the new row version just points to the same TOAST data — which is also why D is false and why the split's biggest win is the inline columns.

### Why not

- B) No column-count cliff exists; HOT eligibility is about same-page fit and no indexed-column changes.
- C) Row-level locking is per-row, never per-column; lock memory is not the growth vector.
- D) Unchanged out-of-line TOAST values are shared by the new version, not re-written — the real cost is the inline row copy.

### Probe

After the vertical split, which of the two tables would you consider setting a lower fillfactor on, and what does that trade?

## postgres-BR-01-schema-tradeoffs-q10

```yaml
id: postgres-BR-01-schema-tradeoffs-q10
format: fill-blank
difficulty: 4
tags: [soft-delete, partial-unique-index]
source: https://www.postgresql.org/docs/17/indexes-partial.html
last-verified: 2026-09-26
status: verified
```

### Stem

The team chose soft deletes (`deleted_at timestamptz`, NULL = live). Emails must be unique among live users, but a deleted user's email must be reusable. Complete the index so the database enforces exactly that.

### Code

```sql
CREATE UNIQUE INDEX users_email_live_uniq
  ON users (email) WHERE ____;
```

### Answer

`deleted_at IS NULL` (accepted: `deleted_at is null`)

### Why

A partial unique index enforces uniqueness only over rows matching its predicate: live rows (deleted_at IS NULL) collide, soft-deleted rows are simply absent from the index and free to repeat. A full unique index on email would make soft delete block re-registration forever — the classic soft-delete uniqueness bug. This is the pattern the partial-index docs describe: enforce a constraint over a subset that plain UNIQUE cannot express.

### Probe

The team later moves hard-deleted rows to an archive table instead. What guarantee does this index silently stop providing across the two tables, and does anything in PostgreSQL restore it?
