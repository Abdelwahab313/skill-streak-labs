# Index Structures and Their Costs
_Field Note · Databases, Fundamentals · ~26 min_

## Mental model

An index is a second, sorted copy of some columns plus a pointer back to the row. Sorting is what makes a lookup cheap: instead of reading every page of the table, the database walks a short tree to the first matching key and reads forward. The same sortedness is what makes writes expensive: every insert, and every update that touches an indexed column, has to find the right place in every index and put an entry there, splitting pages when they fill. So every index is a deal: faster reads on the queries whose shape matches its sort order, in exchange for slower writes, more disk, and more memory competing for cache.

```
                 [ root:  ..  M  ..  ]                 depth 3-4 for 10^7-10^9 rows
                /           |          \
     [ A .. F ]        [ G .. M ]        [ N .. Z ]     internal pages (keys + child ptrs)
      /  |  \            /  |  \           /  |  \
  [leaf]->[leaf]->[leaf]->[leaf]->[leaf]->[leaf]-> ...  leaves: sorted (key, TID), linked
     |       |                                          TID = (page, slot) in the heap
     v       v
  heap pages (table rows, unordered)
```

## Mechanics

1. **Page and fanout.** Postgres stores tables and indexes as fixed-size pages, usually 8 kB (verified: postgresql.org storage-page-layout, 2026-10-27). With ~16-byte keys plus pointers, an internal page holds a few hundred children, so 3–4 levels cover hundreds of millions of rows. A point lookup is therefore ~4 page reads, and the upper levels are almost always cached.
2. **Lookup.** Descend root → leaf comparing keys, land on the first matching leaf entry, then follow the leaf's sibling link for ranges. Each match yields a TID; the executor fetches the heap page to get the row and to check MVCC visibility.
3. **Index scan vs bitmap scan vs index-only scan.**
   - *Index scan*: walk the index, fetch heap rows in index order. Good for few rows or when you need the order (`ORDER BY ... LIMIT`).
   - *Bitmap heap scan*: collect all matching TIDs, sort them by page, read each heap page once. Good for medium selectivity; loses ordering.
   - *Index-only scan*: every column the query needs is in the index (key or `INCLUDE`), and the visibility map says the heap page is all-visible, so the heap is skipped. Tables that are heavily updated and not vacuumed lose this.
4. **Composite indexes follow the leftmost-prefix rule.** `(user_id, created_at)` is sorted by user, then time within user. It serves `user_id = ?`, `user_id = ? AND created_at > ?`, and `user_id = ? ORDER BY created_at DESC LIMIT 10` (a backwards range scan, no sort). It cannot efficiently serve `created_at > ?` alone. PostgreSQL 18 adds B-tree *skip scan*, which narrows this rule: when the leading column has few distinct values, as in `(status, created_at)`, the planner can probe each leading value and use the index for `created_at > ?`. With a high-cardinality leading column like `user_id` the old rule still holds. Rule of thumb: equality columns first, then the range or sort column.
5. **Writes.** An insert writes the heap tuple, then one entry per index. If the target leaf is full, it splits and a key moves up to the parent. Random keys (UUIDv4) land in random leaves, so the whole index must stay in cache and splits happen everywhere; monotonic keys (bigserial, UUIDv7) always land on the rightmost leaf.
6. **Updates and HOT.** Postgres MVCC writes a new tuple version for every update. If no indexed column changed and the new version fits on the same page, it is a heap-only tuple (HOT) and no index needs a new entry. Adding an index on a frequently-updated column (`updated_at`, `status`) disables HOT for those updates and multiplies write I/O.
7. **Planner choice.** The planner estimates the matching rows from statistics (`ANALYZE`, `pg_stats`) and costs random page reads against sequential reads. There is no fixed cut-over percentage. With the default `random_page_cost = 4` and `seq_page_cost = 1`, a plain index scan loses to a sequential scan once it would touch a sizeable share of the heap pages, which can be well under 10% of rows when matches are scattered and much more when the table is physically ordered by the indexed column (`pg_stats.correlation`). Bitmap scans cover the middle ground. Stale statistics, correlated columns, or parameter types that don't match the column type lead to bad plans.
8. **Index types beyond B-tree.**
   - Hash: equality only.
   - GIN: inverted index for arrays, `jsonb`, full text. Fast reads, expensive writes, because one row can add many keys. `fastupdate` (on by default) buffers new entries in a pending list, which makes inserts cheaper but slows searches, since every search also scans the unmerged list until vacuum, `gin_pending_list_limit` (4 MB by default) or `gin_clean_pending_list()` merges it.
   - GiST / SP-GiST: geometry, ranges, nearest neighbour.
   - BRIN: per-block-range min/max summaries. Tiny, great for huge append-only tables ordered by time.
9. **Expression and partial indexes.** `CREATE INDEX ON users (lower(email))` makes `WHERE lower(email) = ?` indexable. `CREATE INDEX ON jobs (run_at) WHERE status = 'pending'` indexes only the small hot subset.
10. **Building safely.** Plain `CREATE INDEX` blocks writes on the table for the whole build. `CREATE INDEX CONCURRENTLY` does two passes and waits for old transactions, so it does not block writes, takes longer, and can't run in a transaction block. If it fails, it leaves an `INVALID` index that you must drop and retry.

## Trade-offs

| Option | Read win | Write cost | Size | Best for |
|---|---|---|---|---|
| Single-column B-tree | Equality + range on one column | 1 entry per write | Medium | Selective lookups |
| Composite B-tree `(a, b)` | Prefix lookups + sort on `b` | 1 entry, bigger keys | Larger | Feed / list queries with `ORDER BY ... LIMIT` |
| Covering (`INCLUDE`) | Index-only scans | Wider entries, more splits | Larger | Hot read paths with few columns |
| Partial (`WHERE ...`) | Only hot subset | Only rows matching | Small | Queues, soft-delete, status filters |
| Expression | Function predicates | Function evaluated per write | Medium | `lower()`, date truncation |
| GIN | Containment / full text | Expensive updates | Large | `jsonb @>`, tags, search |
| BRIN | Coarse range pruning | Near zero | Tiny | Time-ordered append-only logs |
| No index | — | None | None | Small tables, write-heavy, low selectivity |

## Failure modes in production

- **Latency spike right after a deploy** → migration ran `CREATE INDEX` without `CONCURRENTLY`, writes queued behind the lock → use `CONCURRENTLY`, set `lock_timeout`, run outside peak.
- **Insert throughput drops as table grows** → UUIDv4 primary key; index no longer fits in memory, random leaf reads and splits → time-ordered IDs (UUIDv7 / bigserial), or accept and size memory.
- **Query ignores an obvious index** → function on the column, implicit cast (`varchar` vs `text` param, `bigint` vs `int`), or stale stats → expression index, fix types, `ANALYZE`, check `EXPLAIN (ANALYZE, BUFFERS)`.
- **Index-only scan reads the heap anyway** (`Heap Fetches` high) → visibility map not set because vacuum lags → tune autovacuum for that table.
- **Write amplification after adding "helpful" indexes** → HOT updates disabled, WAL volume up, replicas lag → audit with `pg_stat_user_indexes.idx_scan = 0`, drop unused indexes.
- **Deep `OFFSET` pagination gets slower each page** → the index still walks and discards N rows → keyset pagination on the index order (`WHERE (created_at, id) < (?, ?)`).

## Worked interview answer

*"The `/users/{id}/orders` endpoint is slow. What do you do?"*

"First I'd get the real plan, not guess: `EXPLAIN (ANALYZE, BUFFERS)` on the exact query with realistic parameters. The query is `WHERE user_id = $1 ORDER BY created_at DESC LIMIT 20`. If I see a sequential scan or a sort node over many rows, the fix is a composite B-tree on `(user_id, created_at)`. The equality column goes first so all of one user's rows are contiguous, and the sort column second so the database can read the last 20 entries backwards with no sort. If the response only needs a few columns, I'd consider `INCLUDE (status, total)` for an index-only scan, as long as the table is vacuumed well.

On a hot production table I'd build it with `CREATE INDEX CONCURRENTLY` and a `lock_timeout`, and check afterwards that it isn't `INVALID`.

Then the cost side. This table takes a write per order, so I'd check how many indexes it already has and whether any are unused in `pg_stat_user_indexes`. Each one adds write latency and WAL. If `created_at` were updated in place it would also break HOT updates, but it's immutable here, so that's fine.

Finally I'd check the app isn't doing N+1 lookups for line items. No index fixes 21 round trips. And if the UI pages deep, I'd switch from `OFFSET` to keyset pagination on `(created_at, id)`, which uses the same index."

## Hands-on lab

```bash
docker run -d --name idx-pg -e POSTGRES_PASSWORD=pw -p 5433:5432 postgres:18
docker exec -it idx-pg psql -U postgres
```

```sql
CREATE TABLE orders (
  id bigserial PRIMARY KEY,
  user_id int NOT NULL,
  created_at timestamptz NOT NULL,
  status text NOT NULL,
  total_cents int NOT NULL
);
INSERT INTO orders (user_id, created_at, status, total_cents)
SELECT (random()*100000)::int,
       now() - (random() * interval '365 days'),
       (ARRAY['paid','pending','refunded'])[1 + (random()*2)::int],
       (random()*10000)::int
FROM generate_series(1, 5000000);
ANALYZE orders;

-- 1. no index: expect Parallel Seq Scan + top-N sort, thousands of buffers
EXPLAIN (ANALYZE, BUFFERS)
SELECT * FROM orders WHERE user_id = 42 ORDER BY created_at DESC LIMIT 10;

-- 2. wrong column order: expect it walks created_at backwards, filtering many rows
CREATE INDEX o_created_user ON orders (created_at, user_id);
EXPLAIN (ANALYZE, BUFFERS)
SELECT * FROM orders WHERE user_id = 42 ORDER BY created_at DESC LIMIT 10;

-- 3. right order: expect Index Scan Backward, ~10-20 buffers, sub-millisecond
CREATE INDEX CONCURRENTLY o_user_created ON orders (user_id, created_at);
EXPLAIN (ANALYZE, BUFFERS)
SELECT * FROM orders WHERE user_id = 42 ORDER BY created_at DESC LIMIT 10;

-- 4. write cost: time 1M inserts into a table with no indexes, then with 5 indexes
--    (LIKE ... INCLUDING DEFAULTS copies columns and defaults, not the primary key or indexes)
\timing on
CREATE TABLE w (LIKE orders INCLUDING DEFAULTS);
INSERT INTO w (user_id, created_at, status, total_cents)
SELECT user_id, created_at, status, total_cents FROM orders LIMIT 1000000;
TRUNCATE w;
CREATE INDEX ON w (user_id); CREATE INDEX ON w (created_at); CREATE INDEX ON w (status);
CREATE INDEX ON w (total_cents); CREATE INDEX ON w (user_id, created_at);
INSERT INTO w (user_id, created_at, status, total_cents)
SELECT user_id, created_at, status, total_cents FROM orders LIMIT 1000000;
```

Expected: step 3 reads a handful of buffers vs thousands in step 1. Step 4's second insert takes several times longer than the first. Write down the actual ratio; don't trust a remembered number.

Cleanup: `docker rm -f idx-pg`.

## Node.js angle

- ORMs (Prisma, TypeORM, Sequelize) hide the SQL. Log the generated queries and run `EXPLAIN (ANALYZE, BUFFERS)` on them; a missing index on a foreign key and N+1 loops are the usual Node-side causes of slow endpoints.
- Paginate list endpoints with keyset pagination (`WHERE (created_at, id) < ($1, $2) ORDER BY created_at DESC, id DESC LIMIT 50`) backed by a composite index, not `OFFSET`, which scans and discards rows.
- `CREATE INDEX CONCURRENTLY` cannot run inside a transaction block, and many Node migration tools (knex, node-pg-migrate) wrap each migration in one by default. Turn that off for the index migration (knex: `exports.config = { transaction: false }` in that migration file; node-pg-migrate: call `pgm.noTransaction()`).
- Parameterised queries from node-postgres can be planned generically once they become named prepared statements; with skewed data a generic plan can ignore a selective index. Check with `EXPLAIN (GENERIC_PLAN)` on Postgres 16+.

## Further reading

- PostgreSQL documentation, "Indexes" chapter (index types, multicolumn, index-only scans, partial, expression): https://www.postgresql.org/docs/current/indexes.html
- PostgreSQL documentation, "Using EXPLAIN": https://www.postgresql.org/docs/current/using-explain.html
- Markus Winand, *SQL Performance Explained* (use-the-index-luke.com)
- Alex Petrov, *Database Internals*, chapters on B-trees
- Martin Kleppmann, *Designing Data-Intensive Applications*, ch. 3
