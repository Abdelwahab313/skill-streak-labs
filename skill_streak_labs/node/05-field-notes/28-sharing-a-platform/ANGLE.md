# Sharing a Platform Between Customers: Node.js angle

Shared notes: [NOTES.md](NOTES.md)

## Node.js angle
- Carry the tenant in `AsyncLocalStorage` (`node:async_hooks`): it survives `await`s, so the data layer can read the tenant without threading it through every function.
- `pg.Pool` reuses connections exactly like PgBouncer does, so a session-level `SET app.tenant_id` leaks to the next request on that connection. Use `SELECT set_config('app.tenant_id', $1, true)` inside the transaction: it is transaction-scoped like `SET LOCAL` and takes a bind parameter, which `SET` cannot.
- One Node process serves many tenants on one event loop, so a tenant's CPU-heavy request (a big export, a regex) stalls everyone. Move heavy per-tenant work to queues or worker threads, with per-tenant concurrency caps.
- Apply rate limits and connection-pool quotas per tenant, not just per process.

## Hands-on lab
```bash
docker run -d --name mt-pg -e POSTGRES_PASSWORD=pw -p 5439:5432 postgres:18
docker exec -it mt-pg psql -U postgres
```

```sql
CREATE ROLE app LOGIN PASSWORD 'app';
CREATE TABLE orders (tenant_id int NOT NULL, id serial, note text, PRIMARY KEY (tenant_id, id));
INSERT INTO orders (tenant_id, note) VALUES (1,'acme-1'),(1,'acme-2'),(2,'globex-1');
GRANT SELECT, INSERT ON orders TO app;
GRANT USAGE ON SEQUENCE orders_id_seq TO app;
ALTER TABLE orders ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON orders
  USING (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::int)
  WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::int);

-- 1. as owner (postgres is superuser here, so it bypasses anyway): sees 3 rows
SELECT * FROM orders;
```

```bash
docker exec -it mt-pg psql -U app -d postgres
```

```sql
-- 2. as app role, no tenant set: expect 0 rows (setting is NULL)
SELECT * FROM orders;
-- 3. scoped: expect only acme rows
BEGIN; SET LOCAL app.tenant_id = '1'; SELECT * FROM orders; COMMIT;
-- 4. after commit the setting reverts to empty string (not NULL); NULLIF makes this 0 rows instead of an int-cast error (checked on Postgres 17.8)
SELECT * FROM orders;
-- 5. session SET leaks: expect tenant 2 rows to persist across transactions on this connection
SET app.tenant_id = '2'; BEGIN; SELECT * FROM orders; COMMIT; SELECT * FROM orders;
-- 6. WITH CHECK: expect ERROR new row violates row-level security policy
BEGIN; SET LOCAL app.tenant_id = '1'; INSERT INTO orders (tenant_id, note) VALUES (2, 'sneaky'); ROLLBACK;
```

Owner bypass: create a non-superuser owner role, `ALTER TABLE orders OWNER TO owner_role`, then connect as it and `SELECT`. Expect all rows. Run `ALTER TABLE orders FORCE ROW LEVEL SECURITY` and expect filtering to apply.

Node stretch: put PgBouncer (`edoburu/pgbouncer` image) in transaction mode in front of the database. Run 2 concurrent async loops through one `pg.Pool` (tenants 1 and 2) 1,000 times each, and count rows returned for the wrong tenant. Variant 1: a session-level `SET app.tenant_id` and then a `SELECT` as two separate statements (two transactions); expect a non-zero wrong-tenant count, because the setting stays on the server connection that the other loop picks up next. Variant 2: `BEGIN; SET LOCAL app.tenant_id = …; SELECT …; COMMIT` on one `pool.connect()` client; expect zero. `SET LOCAL` only applies inside its own transaction, so it must share that transaction with the `SELECT`.
