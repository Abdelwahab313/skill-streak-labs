# Transactions, Isolation and Indexes: Node.js angle

Shared notes: [NOTES.md](NOTES.md)

## Hands-on lab

```bash
docker run -d --name pg101 -e POSTGRES_PASSWORD=x -p 5433:5432 postgres:18
export PGPASSWORD=x; p() { psql -h localhost -p 5433 -U postgres "$@"; }   # a function works in bash and zsh
p -c "CREATE TABLE acct(id int primary key, bal int); INSERT INTO acct VALUES (1,100);"
```

(a) Lost update. Session 1 and session 2 (two terminals, each running `psql -h localhost -p 5433 -U postgres`):

```sql
-- S1                                   -- S2
BEGIN; SELECT bal FROM acct WHERE id=1; -- 100
                                        BEGIN; SELECT bal FROM acct WHERE id=1; -- 100
UPDATE acct SET bal=70 WHERE id=1;
                                        UPDATE acct SET bal=70 WHERE id=1;  -- blocks
COMMIT;
                                        -- unblocks
                                        COMMIT;
SELECT bal FROM acct;  -- 70, expected 40
```

(b) Same with `BEGIN ISOLATION LEVEL REPEATABLE READ;` in both. Expected on S2's UPDATE after S1 commits: `ERROR: could not serialize access due to concurrent update`.

(c) Index:

```sql
CREATE TABLE t AS SELECT g id, md5(g::text) v FROM generate_series(1,1000000) g;
ANALYZE t;
EXPLAIN ANALYZE SELECT * FROM t WHERE v = md5('777');   -- Seq Scan (parallel), tens of ms
CREATE INDEX ON t(v);
EXPLAIN ANALYZE SELECT * FROM t WHERE v = md5('777');   -- Index Scan, well under 1 ms
```

(d) Leftmost prefix and skip scan (PostgreSQL 18+):

```sql
CREATE TABLE s AS SELECT g % 4 AS a, g AS b FROM generate_series(1,1000000) g;
CREATE INDEX ON s(a, b); ANALYZE s;
EXPLAIN ANALYZE SELECT * FROM s WHERE b = 777;   -- Index Only Scan using s_a_b_idx, Index Searches: 5, ~0.04 ms
UPDATE s SET a = b; VACUUM ANALYZE s;           -- now a has 1M distinct values
EXPLAIN ANALYZE SELECT * FROM s WHERE b = 777;   -- Parallel Seq Scan, ~9 ms
```

Measured on PostgreSQL 18.0 (2026-10-28). On 17 the first query is already a parallel sequential scan: the index is useless for `b` alone.

## Node.js angle

- A transaction in node-postgres must run on one checked-out client: `const c = await pool.connect()`, then `BEGIN`…`COMMIT` on `c`, then `c.release()`. Calling `pool.query('BEGIN')` and `pool.query('UPDATE ...')` can land on different connections, so there is no transaction at all; the node-postgres transactions guide says the same.
- Forgetting `release()` (or releasing twice) leaks pool slots; with `connectionTimeoutMillis` defaulting to 0 (no timeout — verified, node-postgres docs, 2026-10-27), later requests wait forever instead of failing.
- Serializable isolation needs a retry loop on SQLSTATE `40001` (and `40P01` deadlock): wrap the transaction function and retry with jitter.
- Money and 64-bit ids: `pg` returns `int8`/`numeric` as strings by default (its type parser only converts types that fit a JS number), which is correct — converting them to JS `number` loses precision above 2^53 and floats corrupt cents.
