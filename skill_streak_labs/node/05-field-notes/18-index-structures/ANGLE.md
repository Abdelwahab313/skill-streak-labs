# Index Structures and Their Costs: Node.js angle

Shared notes: [NOTES.md](NOTES.md)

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
