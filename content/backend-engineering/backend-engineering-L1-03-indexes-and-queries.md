---
lesson: backend-engineering-L1-03-indexes-and-queries
title: Indexes & the queries they serve
skill: backend-engineering
track: performance
level: L1
status: verified
version-pin: "PostgreSQL 17.11 (code items); concepts unpinned"
question-count: 12
updated: 2026-09-28
---

## backend-engineering-L1-03-indexes-and-queries-q01

```yaml
id: backend-engineering-L1-03-indexes-and-queries-q01
format: mcq
difficulty: 2
tags: [composite-index, column-order, equality-then-range]
source: https://www.postgresql.org/docs/17/indexes-multicolumn.html
last-verified: 2026-09-28
status: verified
also: [postgres-L2-03-indexes-basics]
```

### Stem

The activity feed query below is the slowest on the primary, and the
`events` table has only its primary key. Which index do you add?

Constraints: 2 million rows across 200 tenants; the feed always filters one
tenant and the last 7 days, newest first, 50 rows; writes are 300 inserts/s.

```sql
SELECT id FROM events
 WHERE tenant_id = $1 AND created_at > now() - interval '7 days'
 ORDER BY created_at DESC LIMIT 50;
```

### Options

- A) `CREATE INDEX ON events (created_at)`
- B) `CREATE INDEX ON events (tenant_id)`
- C) `CREATE INDEX ON events (tenant_id, created_at)`
- D) `CREATE INDEX ON events (created_at, tenant_id)`

### Answer

C

### Why

The docs' rule for a multicolumn B-tree: "equality constraints on leading
columns, plus any inequality constraints on the first column that does not
have an equality constraint, will be used to limit the portion of the index
that is scanned." With `(tenant_id, created_at)` the scan starts at tenant
42's newest entry and walks backward, so 50 rows cost 53 buffer reads and no
sort. With the range column first, the tenant filter is "checked in the
index" but does not narrow the scan: 125 buffers for the same 50 rows.

### Tradeoffs

- A) wins when the feed spans all tenants — here it walked 10,777 entries of the last 7 days to find 50 of tenant 42's (`Rows Removed by Filter: 10727`).
- B) breaks at big tenants — every row of the tenant is fetched (10,009 entries, 8,126 heap blocks) and sorted before the top 50 are kept.
- C) fits — accept: one more index maintained on 300 inserts/s, sized for two columns instead of one.
- D) breaks at the leading range — the scan covers every tenant's entries in the 7-day window and filters `tenant_id` inside the index: 125 buffers against 53, and the gap grows with tenant count.

### Verified-output

```
== (created_at) only
 Limit (actual rows=50 loops=1)
   ->  Index Scan Backward using events_created_idx on events (actual rows=50 loops=1)
         Index Cond: (created_at > (now() - '7 days'::interval))
         Filter: (tenant_id = 42)
         Rows Removed by Filter: 10727
== (tenant_id) only
 Limit (actual rows=50 loops=1)
   ->  Sort (actual rows=50 loops=1)
         Sort Key: created_at DESC
         Sort Method: top-N heapsort  Memory: 28kB
         ->  Bitmap Heap Scan on events (actual rows=784 loops=1)
               Recheck Cond: (tenant_id = 42)
               Filter: (created_at > (now() - '7 days'::interval))
               Rows Removed by Filter: 9225
               Heap Blocks: exact=8126
               ->  Bitmap Index Scan on events_tenant_idx (actual rows=10009 loops=1)
== (created_at, tenant_id) only
 Limit (actual rows=50 loops=1)
   Buffers: shared hit=81 read=44
== (tenant_id, created_at) only
 Limit (actual rows=50 loops=1)
   Buffers: shared hit=50 read=3
```

docker postgres:17 (PostgreSQL 17.11); 2,000,000 rows, 200 tenants, 90 days
of timestamps; `EXPLAIN (ANALYZE, BUFFERS, COSTS OFF, TIMING OFF)`, each
index created alone.

## backend-engineering-L1-03-indexes-and-queries-q02

```yaml
id: backend-engineering-L1-03-indexes-and-queries-q02
format: predict-output
difficulty: 2
tags: [explain, index-scan-backward, order-by-limit]
source: https://www.postgresql.org/docs/17/using-explain.html
last-verified: 2026-09-28
status: verified
```

### Stem

You created `events_tenant_created_idx ON events (tenant_id, created_at)`
for the feed query and want to confirm the plan before closing the ticket.
What plan shape does `EXPLAIN (ANALYZE, COSTS OFF, TIMING OFF)` show?

### Code

```sql
EXPLAIN (ANALYZE, COSTS OFF, TIMING OFF, SUMMARY OFF)
SELECT id FROM events
 WHERE tenant_id = 42 AND created_at > now() - interval '7 days'
 ORDER BY created_at DESC LIMIT 50;
```

### Options

- A) `Limit` over `Sort (top-N heapsort)` over `Seq Scan` with a `Rows Removed by Filter` line, since ORDER BY still needs a sort
- B) `Limit` over `Index Scan Backward using events_tenant_created_idx` with both conditions in `Index Cond` and no Sort node
- C) `Limit` over `Sort` over `Bitmap Heap Scan` that fetches all of tenant 42's rows and keeps the newest 50
- D) `Limit` over `Index Only Scan using events_tenant_created_idx`, answered from the index without touching the table

### Answer

B

### Why

A B-tree stores entries in key order, and for `(tenant_id, created_at)` the
entries for one tenant sit together sorted by time, so the planner reads
them backward from the newest and stops after 50: the ORDER BY is satisfied
by the index order and no Sort node appears, and the LIMIT ends the walk
after 50 entries instead of sorting a tenant's rows. `id` is not in the index, so each of the 50 entries still
visits the heap.

### Why not

- A) That is the plan with no usable index; with a matching index the sort disappears because the index already yields the requested order.
- C) The bitmap plan appears with an index on `tenant_id` alone, where the range and the order both have to be handled after fetching.
- D) An Index Only Scan needs every referenced column in the index; `id` is not in `(tenant_id, created_at)`, so heap visits remain.

### Verified-output

```
 Limit (actual rows=50 loops=1)
   ->  Index Scan Backward using events_tenant_created_idx on events (actual rows=50 loops=1)
         Index Cond: ((tenant_id = 42) AND (created_at > (now() - '7 days'::interval)))
(3 rows)
```

docker postgres:17 (PostgreSQL 17.11), 2,000,000-row `events` table from q01.

## backend-engineering-L1-03-indexes-and-queries-q03

```yaml
id: backend-engineering-L1-03-indexes-and-queries-q03
format: debug-snippet
difficulty: 2
tags: [selectivity, seq-scan, planner-choice]
source: https://www.postgresql.org/docs/17/using-explain.html
last-verified: 2026-09-28
status: verified
also: [postgres-L3-01-explain-analyze]
```

### Stem

A teammate added `accounts_status_idx ON accounts (status)` for the "active
accounts" export, but the plan below still shows a sequential scan and they
want to force the index. What do you tell them?

### Code

```sql
EXPLAIN (ANALYZE, COSTS OFF, TIMING OFF, SUMMARY OFF)
SELECT count(*) FROM accounts WHERE status = 'active';
```

```
 Finalize Aggregate (actual rows=1 loops=1)
   ->  Gather (actual rows=3 loops=1)
         Workers Planned: 2
         Workers Launched: 2
         ->  Partial Aggregate (actual rows=1 loops=3)
               ->  Parallel Seq Scan on accounts (actual rows=316771 loops=3)
                     Filter: (status = 'active'::text)
                     Rows Removed by Filter: 16562
```

### Options

- A) The planner is wrong here; set `enable_seqscan = off` for this session so the new index is used
- B) The planner is right: 95% of rows match, so a sequential read beats 950,000 index lookups; filter on the rare value instead
- C) The statistics are stale after the index build; run `ANALYZE accounts` and the plan will switch
- D) The index is invalid because it was built while the export was running; drop it and build it again with CONCURRENTLY

### Answer

B

### Why

Read the counts: 316,771 rows kept per worker against 16,562 removed, so the
predicate matches about 95% of the table. An index scan pays a heap fetch per
matching row in index order, which the docs describe as "much more expensive
than reading them sequentially"; forcing it here took 67 ms against 38 ms
for the sequential scan. The same index serves `status = 'suspended'` (5% of
rows) with an index scan, because there the index skips most of the table.

### Why not

- A) Forcing the index made the query slower (67 ms against 38 ms); the planner's estimate was correct, not a bug to override.
- C) The table was analyzed after loading; the row counts in the plan match reality, which stale statistics would not.
- D) An invalid index is a `CREATE INDEX CONCURRENTLY` failure mode; this build was a plain one and the same index is used for the rare value.

### Verified-output

```
== enable_seqscan = off
 Finalize Aggregate (actual time=66.544..66.985 rows=1 loops=1)
   ...
               ->  Parallel Bitmap Heap Scan on accounts (actual time=20.728..53.904 rows=316771 loops=3)
                     Recheck Cond: (status = 'active'::text)
                     Heap Blocks: exact=5536
                     ->  Bitmap Index Scan on accounts_status_idx (actual time=21.990..21.990 rows=950313 loops=1)
== default planner
 Finalize Aggregate (actual time=37.154..37.652 rows=1 loops=1)
   ...
               ->  Parallel Seq Scan on accounts (actual time=0.007..24.529 rows=316771 loops=3)
== status = 'suspended'
 Aggregate (actual rows=1 loops=1)
   ->  Index Only Scan using accounts_status_idx on accounts (actual rows=49687 loops=1)
         Index Cond: (status = 'suspended'::text)
```

docker postgres:17 (PostgreSQL 17.11); 1,000,000 accounts, 95% `active`,
analyzed after load.

## backend-engineering-L1-03-indexes-and-queries-q04

```yaml
id: backend-engineering-L1-03-indexes-and-queries-q04
format: what-breaks
difficulty: 2
tags: [write-amplification, index-maintenance, insert-throughput]
source: https://www.postgresql.org/docs/17/indexes-intro.html
last-verified: 2026-09-28
status: verified
```

### Stem

To speed up the analytics dashboard, a PR adds six single-column indexes to
`events`, which takes 5,000 inserts/s at peak, and the insert p99 tripled in
staging. Which change do you make?

Constraints: the dashboard runs two query shapes, both filtering `tenant_id`
plus one of `kind` or `created_at`; inserts must stay under the current p99;
ad hoc analysis can run on the replica.

### Scenario

```
staging load test, 200,000 inserts
  primary key only:                1,178 ms
  primary key + 6 indexes:         4,153 ms   (3.5x)
  table + indexes on disk:         25 MB -> 46 MB
```

### Options

- A) Replace the six with two composites the dashboard's queries use: `(tenant_id, kind)` and `(tenant_id, created_at)`
- B) Keep the six indexes and double the write connection pool so more inserts can run at the same time
- C) Drop every secondary index and point the dashboard at the replica, where sequential scans do not hurt the primary
- D) Keep the six indexes but build them with `CREATE INDEX CONCURRENTLY` so inserts are not blocked

### Answer

A

### Why

"After an index is created, the system has to keep it synchronized with the
table. This adds overhead to data manipulation operations", and the docs
conclude that "indexes that are seldom or never used in queries should be
removed". Every insert now writes seven structures instead of one; the load
test shows the cost (3.5x). Two composites cover both dashboard shapes with
their equality column leading (q01), so the write side pays for three
structures instead of seven.

### Tradeoffs

- A) fits — accept: two indexes to maintain and the ad hoc shapes that hit `kind` alone get no index on the primary.
- B) breaks at the disk — the seven structures are written per insert whatever the pool size; more concurrent inserts contend for the same index pages.
- C) wins when no dashboard query needs interactive latency — here the replica still scans 2 million rows per widget, and a replica scan is not free either.
- D) breaks at the first insert after the build — CONCURRENTLY changes how the index is built, not what each later insert has to maintain.

### Verified-output

```
== 200000 inserts, primary key only
INSERT 0 200000
Time: 1177.691 ms (00:01.178)
== 200000 inserts, primary key + 6 single-column indexes
INSERT 0 200000
Time: 4153.068 ms (00:04.153)
 ev0_total | ev6_total 
-----------+-----------
 25 MB     | 46 MB
```

docker postgres:17 (PostgreSQL 17.11); two identical tables, one with six
extra single-column B-tree indexes; 4153 / 1178 = 3.5.

## backend-engineering-L1-03-indexes-and-queries-q05

```yaml
id: backend-engineering-L1-03-indexes-and-queries-q05
format: mcq
difficulty: 2
tags: [foreign-keys, referencing-index, delete-cost]
source: https://www.postgresql.org/docs/17/ddl-constraints.html#DDL-CONSTRAINTS-FK
last-verified: 2026-09-28
status: verified
also: [postgres-L1-05-constraints-keys]
```

### Stem

Deleting one customer in the admin tool takes a visible pause and other
writes queue behind it; `orders.customer_id REFERENCES customers(id)` and
`orders` has only its primary key. Which change do you make?

Constraints: 2 million orders; orders must be kept after a customer is
deleted (they are anonymized, not removed); deletes happen a few times an
hour.

### Options

- A) Raise `statement_timeout` for the admin role so the delete is not cut off
- B) Drop the foreign key so the delete no longer has to look at `orders`
- C) Change the constraint to `ON DELETE CASCADE` so PostgreSQL removes the customer's orders itself
- D) Create an index on `orders (customer_id)` so the delete's check becomes a lookup

### Answer

D

### Why

The docs spell out the mechanism: "a DELETE of a row from the referenced
table ... will require a scan of the referencing table for rows matching the
old value, it is often a good idea to index the referencing columns too",
and "the declaration of a foreign key constraint does not automatically
create an index on the referencing columns". Without one, each delete scans
all 2 million orders (67 ms here); with it, the check is an index lookup
(2.6 ms).

### Tradeoffs

- A) breaks at concurrency — the delete still scans 2 million rows on every run, and the row lock it holds keeps the other writes queued for as long.
- B) breaks at the first bug that writes an order for a deleted customer — nothing enforces the relationship any more, and the anonymization job has no guarantee to rely on.
- C) wins when the orders should go with the customer — here they must be kept, and cascade still needs the same scan to find them.
- D) fits — accept: one more index on a 2-million-row table, maintained on every order insert.

### Verified-output

```
== DELETE one customer, no index on orders.customer_id
DELETE 1
Time: 66.584 ms
== DELETE one customer, with index on orders.customer_id
DELETE 1
Time: 2.646 ms
```

docker postgres:17 (PostgreSQL 17.11); 50,000 customers, 2,000,000 orders.

## backend-engineering-L1-03-indexes-and-queries-q06

```yaml
id: backend-engineering-L1-03-indexes-and-queries-q06
format: order-steps
difficulty: 2
tags: [index-scan, heap-fetch, visibility]
source: https://www.postgresql.org/docs/17/indexes-index-only-scans.html
last-verified: 2026-09-28
status: verified
```

### Stem

A new teammate asks why an "index scan" still reads the table. Order what
PostgreSQL does for `SELECT * FROM orders WHERE id = 8871` when it uses the
primary key index.

### Steps

- A) Descend the B-tree from the root to the leaf entry for `id = 8871`
- B) Read the heap tuple pointer (TID) stored in that index entry
- C) Fetch the heap page at that TID and check that the row version is visible to this transaction
- D) Return the row's columns to the client
- E) Choose an Index Scan, because an equality on the primary key matches at most one row

### Answer

E, A, B, C, D

### Why

The index holds keys and pointers, not rows: "All indexes in PostgreSQL are
secondary indexes, meaning that each index is stored separately from the
table's main data area", so "in an ordinary index scan, each row retrieval
requires fetching data from both the index and the heap", and the heap
visit is also where visibility is checked, because index entries carry no
MVCC visibility information. An
index-only scan can skip step C only when every needed column is in the
index and the page's all-visible bit is set.

## backend-engineering-L1-03-indexes-and-queries-q07

```yaml
id: backend-engineering-L1-03-indexes-and-queries-q07
format: mcq
difficulty: 2
tags: [composite-index, leading-column, index-combination]
source: https://www.postgresql.org/docs/17/indexes-bitmap-scans.html
last-verified: 2026-09-28
status: verified
```

### Stem

The tickets API runs two queries, `WHERE org_id = $1 AND status = $2` and
`WHERE org_id = $1`, and you have budget for the write cost of one index on
a 1-million-row table. Which do you create?

Constraints: 1,000 orgs, the biggest with 400,000 tickets; three status
values; no query filters on `status` alone.

### Options

- A) `CREATE INDEX ON tickets (status, org_id)`, the rarer column first
- B) Two indexes, `(org_id)` and `(status)`, combined by the planner as needed
- C) `CREATE INDEX ON tickets (org_id, status)`, the shared column first
- D) `CREATE INDEX ON tickets (org_id)`, the column both queries share

### Answer

C

### Why

A multicolumn B-tree serves any query that constrains its leading column, so
`(org_id, status)` answers both shapes: the org-only query uses the first
column and the two-column query uses both as `Index Cond`. The docs weigh
exactly this choice: a multicolumn index "would typically be more efficient
than index combination for queries involving both columns", while an index
whose leading column is not constrained would need "the entire index" to be
scanned.

### Tradeoffs

- A) breaks at the org-only query — `org_id` is not the leading column, so that query cannot narrow the scan and falls back to reading the whole table.
- B) wins when queries mix the columns unpredictably, sometimes only `status` — here no query filters `status` alone, so the second index only costs writes, and the two-column query needs a bitmap AND that C answers directly.
- C) fits — accept: an index one column wider than `(org_id)`, for the status-only query that nobody runs.
- D) breaks at the biggest orgs — for `org_id = $1 AND status = $2` all 400,000 of an org's rows are fetched and filtered on `status` in the heap.

### Verified-output

```
== WHERE org_id = 7 AND status = 'open'
 Aggregate (actual rows=1 loops=1)
   ->  Bitmap Heap Scan on tickets (actual rows=271 loops=1)
         Recheck Cond: ((org_id = 7) AND (status = 'open'::text))
         ->  Bitmap Index Scan on tickets_org_status_idx (actual rows=271 loops=1)
               Index Cond: ((org_id = 7) AND (status = 'open'::text))
== WHERE org_id = 7
 Aggregate (actual rows=1 loops=1)
   ->  Bitmap Heap Scan on tickets (actual rows=978 loops=1)
         Recheck Cond: (org_id = 7)
         ->  Bitmap Index Scan on tickets_org_status_idx (actual rows=978 loops=1)
               Index Cond: (org_id = 7)
== WHERE status = 'escalated'
               ->  Parallel Seq Scan on tickets (actual rows=18539 loops=3)
                     Filter: (status = 'escalated'::text)
                     Rows Removed by Filter: 314795
```

docker postgres:17 (PostgreSQL 17.11); 1,000,000 tickets, index
`tickets_org_status_idx ON tickets (org_id, status)` only.

## backend-engineering-L1-03-indexes-and-queries-q08

```yaml
id: backend-engineering-L1-03-indexes-and-queries-q08
format: predict-output
difficulty: 2
tags: [hot-updates, indexed-columns, update-cost]
source: https://www.postgresql.org/docs/17/storage-hot.html
last-verified: 2026-09-28
status: verified
```

### Stem

Your app touches `users.last_seen_at` on every request, and a teammate wants
an index on that column for an "online now" widget. This script updates every
row of two copies of the table, one indexed on `last_seen_at`, and reads the
statistics collector: what does the last query print for the two tables?

### Code

```sql
CREATE TABLE users_a (id bigserial PRIMARY KEY, email text, last_seen_at timestamptz) WITH (fillfactor = 70);
CREATE TABLE users_b (LIKE users_a INCLUDING ALL);
INSERT INTO users_a (email, last_seen_at) SELECT g || '@x.io', now() FROM generate_series(1, 10000) g;
INSERT INTO users_b (email, last_seen_at) SELECT g || '@x.io', now() FROM generate_series(1, 10000) g;
CREATE INDEX users_b_last_seen_idx ON users_b (last_seen_at);

UPDATE users_a SET last_seen_at = now();
UPDATE users_b SET last_seen_at = now();
SELECT pg_sleep(1);
SELECT relname, n_tup_upd, n_tup_hot_upd
  FROM pg_stat_user_tables WHERE relname IN ('users_a', 'users_b') ORDER BY relname;
```

### Options

- A) `users_a` shows thousands of HOT updates and `users_b` shows 0, because its indexed column changed
- B) Both show 0: a changed timestamp is a new row version, so no update of it can be HOT
- C) Both show about 10,000: HOT depends on free space in the page, not on which indexes exist
- D) `users_a` shows 0 and `users_b` thousands: the index lets the new row version be found in place

### Answer

A

### Why

Heap-only tuples apply only when "the update does not modify any columns
referenced by the table's indexes" and there is room on the page; then "new
index entries are not needed to represent updated rows". Indexing
`last_seen_at` turns every request's update into a non-HOT one: a new entry
in the new index and in every other index on the table. The widget's index
therefore costs the hottest write path in the app; a small `presence` table
or a cache is the usual answer.

### Why not

- B) Timestamps are not special; `users_a` gets HOT updates for the rows whose page had free space (fillfactor 70).
- C) Free space is the second condition; the first is that no indexed column changed, which `users_b` fails on every row.
- D) An index never makes an update cheaper to apply; it is one more structure that must receive the new version.

### Verified-output

```
 relname | n_tup_upd | n_tup_hot_upd 
---------+-----------+---------------
 users_a |     10000 |          4323
 users_b |     10000 |             0
(2 rows)
```

docker postgres:17 (PostgreSQL 17.11); both tables `fillfactor = 70`, 10,000
rows each, statistics read 1 s after the updates.

## backend-engineering-L1-03-indexes-and-queries-q09

```yaml
id: backend-engineering-L1-03-indexes-and-queries-q09
format: mcq
difficulty: 2
tags: [substring-search, trigram, gin]
source: https://www.postgresql.org/docs/17/pgtrgm.html
last-verified: 2026-09-28
status: verified
```

### Stem

The catalog search box runs `WHERE name LIKE '%' || $1 || '%'` over 2
million product names, and the existing B-tree on `name` does nothing for
it. Which index do you add?

Constraints: users type fragments from the middle of names and codes
(`2210` finds `red lamp XR-2210`); the search must return in under 50 ms;
`pg_trgm` may be installed.

### Options

- A) Rebuild the B-tree on `name` with a larger fillfactor so the scan reads fewer pages
- B) `CREATE INDEX ON products USING gin (name gin_trgm_ops)`, a trigram index over the names
- C) `CREATE INDEX ON products (name text_pattern_ops)`, a B-tree tuned for LIKE patterns
- D) A full-text index: `CREATE INDEX ON products USING gin (to_tsvector('simple', name))`, matching words

### Answer

B

### Why

The pg_trgm docs: its GiST and GIN opclasses "support index searches for
LIKE and ILIKE", where "the index search works by extracting trigrams from
the search string and then looking these up in the index", and "unlike
B-tree based searches, the search string need not be left-anchored". A
B-tree can only follow a known prefix, which a leading `%` removes, so the
plain index left the query as a 2-million-row sequential scan; the trigram
index turned it into a bitmap scan over 195 candidate rows.

### Tradeoffs

- A) breaks at the leading `%` — a B-tree locates entries by prefix, and with no prefix the whole table is read whatever the page layout.
- B) fits — accept: a GIN index several times the size of the B-tree and slower to update, and searches of fewer than three characters that yield few trigrams to look up.
- C) wins when patterns are anchored (`'XR-22%'`) under a non-C locale — here the fragment sits mid-string and `text_pattern_ops` still needs a prefix.
- D) wins when users search whole words with stemming ("lamps" finds "lamp") — here `2210` is a fragment of the token `XR-2210`, which a word index does not match.

### Verified-output

```
== B-tree on name
               ->  Parallel Seq Scan on products (actual rows=65 loops=3)
                     Filter: (name ~~ '%2210%'::text)
                     Rows Removed by Filter: 666602
== GIN (name gin_trgm_ops)
 Aggregate (actual rows=1 loops=1)
   ->  Bitmap Heap Scan on products (actual rows=195 loops=1)
         Recheck Cond: (name ~~ '%2210%'::text)
         Heap Blocks: exact=195
         ->  Bitmap Index Scan on products_name_trgm_idx (actual rows=195 loops=1)
               Index Cond: (name ~~ '%2210%'::text)
```

docker postgres:17 (PostgreSQL 17.11); 2,000,000 product names,
`CREATE EXTENSION pg_trgm`.

## backend-engineering-L1-03-indexes-and-queries-q10

```yaml
id: backend-engineering-L1-03-indexes-and-queries-q10
format: mcq
difficulty: 1
tags: [small-tables, seq-scan, index-cost]
source: https://www.postgresql.org/docs/17/using-explain.html
last-verified: 2026-09-28
status: verified
```

### Stem

A PR adds three indexes to `plan_limits`, a 40-row table read on every
request by `code`, "so lookups stop scanning". What do you do with the PR?

Constraints: `code` already has a UNIQUE constraint; ops edit the rows a
few times a week and a change must apply on the next request; the table is
8 KB on disk.

### Options

- A) Merge it; three indexes on 40 rows cost nothing to maintain
- B) Merge only the index on `code`, since that is the column every request filters on
- C) Replace the table with a map loaded into each API process at startup
- D) Decline it; a 40-row table is one page, and the planner reads that page directly

### Answer

D

### Why

The docs, on a small table: "The planner thinks (quite correctly) that this
sample table is too small to bother with an index scan, so we have a plain
sequential scan". Here the whole table is a single 8 KB block; walking an
index root and then fetching that same block cannot beat reading it once, so
even the UNIQUE index on `code` goes unused, and `EXPLAIN` shows
`Seq Scan on plan_limits` with `Rows Removed by Filter: 39` for the lookup.

### Tradeoffs

- A) wins when the table is expected to grow past a few thousand rows, where the page count makes an index pay — here it is one page and stays one page.
- B) breaks at the duplicate — `code` is UNIQUE, so it already has an index, which the plan ignores for the same one-page reason.
- C) wins when the rows never change at runtime — here ops edits must apply on the next request, and a startup map needs a restart or a reload path.
- D) fits — accept: every lookup is a one-page sequential scan of 40 rows, to be revisited if the table ever grows.

### Verified-output

```
 Seq Scan on plan_limits (actual rows=1 loops=1)
   Filter: (code = 'plan-7'::text)
   Rows Removed by Filter: 39
 table_bytes | block_size 
-------------+------------
        8192 | 8192
```

docker postgres:17 (PostgreSQL 17.11); 40 rows, `code UNIQUE`, plus an index
on `updated_at`, analyzed.

## backend-engineering-L1-03-indexes-and-queries-q11

```yaml
id: backend-engineering-L1-03-indexes-and-queries-q11
format: cloze-config
difficulty: 2
tags: [unused-indexes, pg-stat-user-indexes, monitoring]
source: https://www.postgresql.org/docs/17/monitoring-stats.html#MONITORING-PG-STAT-ALL-INDEXES-VIEW
last-verified: 2026-09-28
status: verified
```

### Stem

Inserts on `events` are slower every month and nobody knows which of its 11
indexes any query still uses. Fill in the column that counts how many times
each index has been used to answer a query.

### Config

```sql
SELECT indexrelname, ____, pg_size_pretty(pg_relation_size(indexrelid)) AS size
  FROM pg_stat_user_indexes
 WHERE relname = 'events'
 ORDER BY 2 ASC;
```

### Answer

`idx_scan`

### Why

`pg_stat_user_indexes.idx_scan` is the "number of index scans initiated on
this index"; an index at 0 after a representative period has answered no
query and only costs writes (q04). Read it together with `stats_reset` or
the age of the statistics, and keep unique indexes whatever their count
(q12). `idx_tup_read` and `idx_tup_fetch` count entries and rows returned,
which tells you how much an index did per scan, not whether it is used.

### Verified-output

```
 indexrelname | idx_scan 
--------------+----------
 big_pkey     |        0
 big_v_idx    |        0
(2 rows)
```

docker postgres:17 (PostgreSQL 17.11); read right after building `big_v_idx`
on a 5,000,000-row table and running one equality query that the planner
answered with a sequential scan, so both counters are still 0.

## backend-engineering-L1-03-indexes-and-queries-q12

```yaml
id: backend-engineering-L1-03-indexes-and-queries-q12
format: what-breaks
difficulty: 2
tags: [dropping-indexes, unique-constraints, stats-reset]
source: https://www.postgresql.org/docs/17/sql-createindex.html
last-verified: 2026-09-28
status: verified
```

### Stem

The q11 query lists nine indexes on `events` with `idx_scan = 0`, and on-call
proposes dropping all nine tonight to bring insert latency back. Which
cleanup do you run?

Constraints: statistics were reset 3 days ago after an upgrade; two of the
nine are UNIQUE indexes; the month-end report runs on the 1st, in 12 days;
the replica has its own statistics.

### Scenario

```
indexrelname              | idx_scan | size
events_dedupe_key_uniq    |        0 | 410 MB
events_import_ref_uniq    |        0 | 380 MB
events_kind_idx           |        0 | 290 MB
...six more...            |        0 |
stats_reset: 2026-09-25 02:10
```

### Options

- A) Drop all nine tonight; a zero scan count over three days means nothing depends on them
- B) Wait for a month of statistics on primary and replica, then drop the non-unique indexes still at 0
- C) Keep all nine and move the table to faster storage so the write cost stops showing
- D) Drop all nine tonight and recreate any index that turns out to be needed once a query slows down or fails

### Answer

B

### Why

`idx_scan` counts scans since `stats_reset`, so three days of counts miss
the month-end report, and a UNIQUE index is a constraint whether or not any
query scans it: UNIQUE "causes the system to check for duplicate values in
the table when the index is created ... and each time data is added". Dropping `events_dedupe_key_uniq` would let
duplicates in from the first insert, and the report's indexes would show
their first scans on the 1st. One full cycle of the workload, on the replica
too, is what makes a zero trustworthy.

### Tradeoffs

- A) breaks at the first duplicate insert and on the 1st — the unique indexes stop rejecting duplicates tonight, and the report's indexes were never scanned in a 3-day window that excludes it.
- B) fits — accept: 12 more days of the current insert latency, and a second query against the replica's `pg_stat_user_indexes`.
- C) wins when the write cost is I/O-bound and the budget exists — here every insert still maintains eleven structures, and the two unused 300 MB indexes keep growing.
- D) breaks at the duplicates that arrive while a unique index is absent — the index cannot be recreated until every duplicate is found and cleaned up by hand.
