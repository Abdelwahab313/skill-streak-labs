# Sharing a Platform Between Customers
_Field Note · Distributed Systems, SaaS · ~35 min_

## Mental model

Multi-tenancy means sharing infrastructure to save cost while keeping three promises to each customer:
1. **Isolation of data:** nobody sees my data.
2. **Isolation of performance:** nobody slows me down.
3. **Isolation of change:** nobody's upgrade or incident breaks me.

Every design sits on a spectrum from *pool* (everything shared, tenant id in every row) to *silo* (dedicated stack per tenant). Real platforms mix the two: pool small tenants for density and silo the few large or regulated ones. The hard engineering isn't choosing the model. It's making the tenant identity flow through every layer, so a single missing `WHERE tenant_id = ?` can't leak data.

```
              request (JWT: sub, tenant_id=acme)
                 │
  [gateway] ── per-tenant rate limit, route by tenant → cell
                 │
  [tenant directory]  acme → cell-2 (pool)   bigbank → cell-7 (silo, eu-central)
                 │
  cell-2: [app] ctx{tenant=acme} ─┬─ DB: BEGIN; SET LOCAL app.tenant_id='acme'; ... RLS filters
                                  ├─ cache key: t:acme:product:42
                                  ├─ queue msg: {tenant:acme, ...} → fair-share workers
                                  └─ logs/metrics: tenant=acme (bounded label set)
```

## Mechanics

1. **Isolation models.**
   - *Pool:* shared tables with a `tenant_id` column. Cheapest, easiest to operate (one migration), highest blast radius, noisy-neighbour risk.
   - *Bridge:* schema per tenant in a shared database. Moderate isolation; per-tenant backup/restore is easier. Migrations run N times, and the catalog bloats at thousands of tenants.
   - *Silo:* database or full stack per tenant. Strong isolation, per-tenant region/keys/maintenance windows. Expensive, and fleet management becomes the product.
2. **Tenant context.**
   - Establish it once at the edge from the authenticated token, never from a request parameter the client controls.
   - Carry it in the request context.
   - Every data access path must use it. Make the unscoped path impossible, or at least loud: repository methods that require a tenant, linters, tests.
3. **Row-Level Security (Postgres) as defence in depth.**
   - `ALTER TABLE orders ENABLE ROW LEVEL SECURITY; CREATE POLICY p ON orders USING (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid);`
   - `missing_ok = true` returns NULL instead of erroring when the setting was never set, and `NULLIF` covers a pooled connection where an earlier `SET LOCAL` has reverted it to `''`. Either way the policy matches zero rows rather than raising a cast error.
   - The app connects as a non-owner role and runs `SET LOCAL app.tenant_id = '...'` at the start of each transaction.
   - Postgres docs: superusers and roles with `BYPASSRLS` always bypass RLS, and table owners normally bypass it unless `ALTER TABLE ... FORCE ROW LEVEL SECURITY` is set (verified: postgresql.org ddl-rowsecurity, 2026-10-27). Migrations usually run as the owner, so test the policy as the app role.
4. **Connection pooling pitfall.**
   - With PgBouncer in transaction mode, a server connection is handed to a different client after each transaction.
   - A session-level `SET app.tenant_id` persists on that connection, so the next tenant's transaction inherits it.
   - `SET LOCAL` (or `set_config(..., true)`) is scoped to the transaction and is the safe form.
5. **Constraints and indexes.**
   - Uniqueness is usually per tenant: `UNIQUE (tenant_id, email)`.
   - Put `tenant_id` first in composite indexes so each tenant's rows are contiguous and queries stay selective.
   - Foreign keys should include `tenant_id`, e.g. `(tenant_id, customer_id)`, so a row can't reference another tenant's row.
6. **Everything outside the DB also needs the tenant.**
   - Cache keys.
   - Idempotency keys.
   - Search index documents and query filters.
   - Object storage prefixes, with IAM conditions on the prefix where possible.
   - Queue message payloads and background jobs (the worker must restore the context).
   - Logs and traces.
   - Metrics labels: but tenant id as a Prometheus label explodes cardinality at 10k tenants, so emit per-tenant usage to a metering pipeline instead.
7. **Noisy neighbours.**
   - Per-tenant rate limits and quotas at the gateway.
   - Per-tenant concurrency caps in workers.
   - Fair queuing: round-robin across tenant queues, or weighted fair queuing, instead of one FIFO where a 1M-row import blocks everyone.
   - Statement timeouts.
   - Separate pools or cells for whales.
   - Measure per-tenant resource usage to find them.
8. **Cells.**
   - Partition the fleet into independent cells, each a full stack serving a subset of tenants.
   - A small, highly available tenant→cell directory routes requests.
   - Blast radius is one cell. Deploy cell by cell.
   - Moving a tenant: copy a snapshot → stream changes (CDC or dual-write) → brief write freeze → verify counts and checksums → flip the directory entry → unfreeze → clean up the old copy.
9. **Change isolation.** Release rings: internal tenants, then a canary cohort, then general availability, with per-tenant feature flags. Schema migrations must be backward compatible (expand/contract) because cells and tenants upgrade at different times.
10. **Enterprise requirements.**
    - Data residency (pin the tenant to a regional cell).
    - Customer-managed encryption keys (per-tenant KEK wrapping data keys; revoking the key crypto-shreds the data).
    - Audit logs.
    - SSO/SCIM.
    - Dedicated capacity.
    - Per-tenant backup and restore, which is easy in silo and painful in pool (restore one tenant from a shared backup means filtering by tenant id into a scratch DB).
11. **Metering and billing.** Usage events with tenant id go to an aggregator, then the billing system. They must be idempotent and auditable.

## Trade-offs

| Model | Cost / tenant | Data isolation | Noisy-neighbour risk | Ops for 10k tenants | Per-tenant restore / residency |
|---|---|---|---|---|---|
| Pool (shared tables + RLS) | Lowest | Logical (app + RLS) | High without controls | Easy (1 schema) | Hard |
| Bridge (schema per tenant) | Low-mid | Schema boundary | Medium | Painful (N migrations, catalog bloat) | Medium |
| Silo (DB per tenant) | High | Strong | Low | Fleet automation required | Easy |
| Cells (pool inside cells) | Low-mid | Logical in cell, physical across cells | Contained per cell | Moderate | Pin tenant to a cell/region |
| Hybrid (pool small, silo enterprise) | Mixed | Tiered | Tiered | Two code paths to test | Enterprise only |

## Failure modes in production

- **Customer B sees customer A's invoice** → cache key `invoice:42` without the tenant, or a query missing the filter → tenant in every key; RLS as a backstop; cross-tenant tests in CI.
- **RLS "enabled" but every row visible** → app connects as table owner or a superuser → dedicated non-owner role, `FORCE ROW LEVEL SECURITY`, test as the app role.
- **Intermittent wrong-tenant data under load** → session `SET` with PgBouncer transaction pooling → `SET LOCAL` inside every transaction.
- **Everyone's jobs delayed for hours** → one tenant enqueued 2M jobs into a shared FIFO → per-tenant queues / fair scheduling, per-tenant concurrency caps.
- **Migration takes 9 hours** → schema-per-tenant × 8,000 schemas → batch migrations with tooling, or move to pool / cells.
- **Prometheus falls over** → `tenant_id` label on high-volume metrics → per-tenant usage via logs or metering pipeline; keep metric labels bounded.
- **Background job writes to the wrong tenant** → job payload lacked the tenant; worker used a default → tenant mandatory in job envelope; worker sets context before any data access.

## Worked interview answer

*"Design the tenancy layer for a B2B SaaS with 5,000 small customers and 200 enterprises."*

"I'd start pooled with cells.

Small tenants share tables with a `tenant_id` column, spread across several cells, each cell a full stack with its own database. A tenant directory maps tenant to cell, and the gateway routes on it. That gives density and a bounded blast radius: a bad deploy or a hot tenant hurts one cell, not everyone.

Data isolation in layers:
- tenant id comes only from the auth token and goes into the request context;
- repositories require it;
- Postgres RLS is the backstop, with the app connecting as a non-owner role and `SET LOCAL app.tenant_id` per transaction, which matters because we'll use PgBouncer in transaction mode;
- cache keys, idempotency keys, search docs and job payloads all carry the tenant;
- CI has a test that creates two tenants and asserts every endpoint is isolated.

Noisy neighbours: per-tenant rate limits at the gateway, per-tenant fair queues in workers, statement timeouts. I'd also meter per-tenant usage so we can see who's heavy.

Enterprises that need residency, dedicated capacity or their own keys get dedicated cells in their region, with the same code path, just a cell of one. Moving a tenant between cells is snapshot plus CDC catch-up plus a short write freeze and a directory flip.

Rollouts go cell by cell in release rings, with migrations kept backward compatible. The cost is operating many cells, so cell provisioning must be fully automated from day one."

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

## Node.js angle

- Carry the tenant in `AsyncLocalStorage` (`node:async_hooks`): it survives `await`s, so the data layer can read the tenant without threading it through every function.
- `pg.Pool` reuses connections exactly like PgBouncer does, so a session-level `SET app.tenant_id` leaks to the next request on that connection. Use `SELECT set_config('app.tenant_id', $1, true)` inside the transaction: it is transaction-scoped like `SET LOCAL` and takes a bind parameter, which `SET` cannot.
- One Node process serves many tenants on one event loop, so a tenant's CPU-heavy request (a big export, a regex) stalls everyone. Move heavy per-tenant work to queues or worker threads, with per-tenant concurrency caps.
- Apply rate limits and connection-pool quotas per tenant, not just per process.

## Further reading

- PostgreSQL docs, Row Security Policies: https://www.postgresql.org/docs/current/ddl-rowsecurity.html
- AWS whitepaper, "SaaS Tenant Isolation Strategies"
- AWS Well-Architected, "Reducing the Scope of Impact with Cell-Based Architecture"
- PgBouncer docs, pooling modes and feature compatibility: https://www.pgbouncer.org/features.html
- Slack engineering blog on cellular architecture (2023)
