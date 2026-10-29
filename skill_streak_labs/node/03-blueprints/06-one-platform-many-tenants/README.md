# One Platform, Many Tenants

Practice brief: [PROBLEM.md](PROBLEM.md)

_Blueprint · distributed · senior · 7 parts · 60 min_

## Prompt
Tenancy layer of a B2B SaaS product serving thousands of small customers and a few hundred large enterprise customers from one platform.

## Requirements to pin down
Functional
- Self-serve onboarding: a small tenant is usable in under 1 minute.
- Strict data isolation: no tenant can read another tenant's data.
- Enterprise options: a dedicated data store and customer-managed encryption keys (required by 40 contracts), changes rolled out to them last.
- Data residency: each tenant picks EU, US, or AU, and its data stays there.
- Move a tenant between databases with under 5 minutes of write downtime.
- Per-tenant audit logs kept 1 year; tenant data deleted within 30 days of contract end, unless under legal hold.

Non-functional
- SLAs: 99.9% standard, 99.95% enterprise.
- Noisy-neighbour protection: one tenant's bulk export must never again cause an outage for everyone on a shared database.
- Infrastructure for a small tenant stays under $3/month.
- A 6-person platform/ops team runs it, so the number of distinct deployment shapes must stay small.

Questions to ask (each has an answer in the facts table)
- How many tenants of each class, and how big?
- How skewed is traffic? (One enterprise tenant can produce 30% of peak.)
- What isolation do contracts actually require?
- Residency regions, SLAs, migration downtime, cost target, team size?

## Back-of-envelope numbers
- Small tenants: 40,000 × 2 GB = 80 TB. Enterprise: 300 tenants up to 5 TB each, so up to 1.5 PB if all were at the maximum; ask for the real distribution before sizing the enterprise tier.
- Per region: the facts give no split; ask, because each of EU, US and AU needs its own capacity and its own pooled shards.
- Tenants per pooled database: with about 2 TB per shard, roughly 1,000 small tenants fit per shard, so about 40 pooled shards in total, spread across the three regions.
- Cost: $3/month × 40,000 small tenants = $120,000/month for the whole long tail. A shard (primary + replica) has to cost well under $3 × 1,000 = $3,000/month including compute, so the long tail must be pooled; a database per small tenant is out on cost alone.
- Traffic: 30,000 req/s at peak; one enterprise tenant at 30% is 9,000 req/s, enough to need its own capacity rather than a shared shard.
- Onboarding in under 1 minute rules out provisioning a database or cluster per small tenant at signup; a small tenant is a catalogue row plus rows in an existing pooled shard.

## API + data model sketch
- Tenant catalogue (global control plane, routing metadata only, no customer data): `tenants(id, tier: pooled|dedicated, region: eu|us|au, placement (cell, shard, database), status: active|migrating|frozen|offboarding|legal_hold, limits, kms_key_ref)`.
- Every request resolves `tenant_id` from auth (token claim or subdomain) at the edge; the router looks up the placement in the catalogue (cached) and forwards to the right regional cell.
- Pooled tables carry `tenant_id` as the leading column of every primary key and index, with Postgres row-level security:
  ```sql
  ALTER TABLE tasks ENABLE ROW LEVEL SECURITY;
  ALTER TABLE tasks FORCE ROW LEVEL SECURITY;
  CREATE POLICY tenant_isolation ON tasks
    USING (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid);
  ```
  `current_setting` returns text, so cast it to the column type (`::uuid` or `::bigint`). With `missing_ok = true` it returns NULL only on a session that has never set the variable; once a transaction has run `set_config(..., true)`, the setting reverts to an empty string at commit, and `''::uuid` raises an error on the next request that reuses the pooled connection. `NULLIF(..., '')` turns both cases into NULL, so a request with no tenant sees no rows. The application connects as a role that does not own the tables and has no `BYPASSRLS`.
- Set the tenant per transaction with `SELECT set_config('app.tenant_id', $1, true)` (the transaction-local form of `SET LOCAL`, which also accepts a bind parameter). A plain `SET` stays on the pooled connection and leaks the tenant into the next request that reuses it.

## High-level design
- Control plane (global): catalogue, placement, migration orchestration, billing, feature flags, region bootstrap. Data plane: identical regional cells (app + database + cache), each holding many pooled tenants or one dedicated tenant.
- Isolation tiers, deliberately only two:
  - Pooled: shared tables with `tenant_id` and RLS, for all 40,000 small tenants.
  - Dedicated: a cell with its own database for the 40 contracts that require it, with customer-managed keys (envelope encryption: data keys wrapped by the customer's KMS key; revoking the key makes the data unreadable). Other enterprises start pooled on less crowded shards and move to dedicated when traffic or contract requires it.
- Residency: separate data planes in EU, US and AU; the catalogue holds only tenant ID, region and placement, so it can be global.
- Noisy neighbours: per-tenant rate limits and concurrency limits at the gateway; per-tenant fair queues for background jobs; bulk exports run against replicas with `statement_timeout` and an I/O budget; heavy tenants are moved off shared shards before they hurt others.
- Tenant move (under 5 minutes of write downtime): logical replication of that tenant's rows to the target (publication row filters by `tenant_id`, Postgres 15+), wait for the lag to reach near zero, set the tenant to `frozen` in the catalogue (writes rejected with a retryable error), wait for the final changes, verify row counts and checksums, flip the placement, unfreeze. The downtime is the drain plus the final catch-up, typically seconds.
- Releases: daily deploys roll out by cell in rings (internal, pooled cells, then dedicated enterprise cells last), with per-tenant feature flags to hold back behaviour changes.
- Compliance: append-only audit log partitioned by tenant and month, kept 1 year. Offboarding deletes pooled rows in batches and drops dedicated databases; backups age out within the 30-day window, or per-tenant keys are destroyed (crypto-shredding). A legal hold sets `legal_hold` in the catalogue, which blocks the deletion job until the hold is lifted.

## Hard parts / where it breaks
- A missing `tenant_id` filter in a query: RLS catches it, and tenant-scoped repository methods plus cross-tenant tests catch it earlier.
- Cache keys without the tenant prefix return another tenant's data.
- Background jobs losing tenant context (no request context in the worker); the job payload carries `tenant_id` and the worker sets it before touching the database.
- A small tenant grows to 20,000 users in a month: per-tenant usage metrics alert the platform team; the tenant is moved to a less crowded shard or to dedicated before neighbours notice.
- Schema migrations across 40 pooled shards and 40 dedicated databases: expand/contract migrations, backfills in batches, rolled out by cell; a 6-hour migration on the biggest tenant runs online, never in a release window.
- EU tenant acquired and moved to AU: the same tenant-move flow across regions, with contract and residency approval first.
- An enterprise asks for a region you don't run: say what it costs, offer the nearest region, and only build it with regional bootstrap automation if the business case is real.

## How to test the design here
- Node note: JavaScript in one process runs on one thread, so "concurrent" tests interleave only at `await` points. Put a random `await setTimeout(Math.random() * 3)` between every read and write to surface races (import it from `node:timers/promises`; the global `setTimeout` needs a callback and can't be awaited), fire callers with `Promise.all`, and use `worker_threads` or several processes against the shared store (Redis/Postgres) for real parallelism. Run with `node --test`; the `TestXxx` names below are labels, written as `test('RLS blocks a cross-tenant read', ...)` titles in `node:test`.
- Postgres + Node (`pg`) prototype with RLS; tenant context carried in `AsyncLocalStorage` and applied per transaction with `SELECT set_config('app.tenant_id', $1, true)`, the transaction-local form of `SET LOCAL` that accepts a bind parameter (a plain `SET` leaks to the next request that reuses the pooled connection).
  - `TestRLSBlocksCrossTenantRead`: set `app.tenant_id=A` and query tenant B's row by ID; get zero rows.
  - `TestTenantNotLeakedAcrossPooledRequests`: run a request for tenant A, then one with no tenant on the same pooled connection; the second sees zero rows.
  - `TestRepositoryRequiresTenant`: calling a repository with no tenant in `AsyncLocalStorage` throws (no silent unscoped query).
  - `TestCacheKeyIncludesTenant`: same resource ID for two tenants returns different cached values.
  - `TestWorkerPropagatesTenant`: enqueue a job under tenant A; the worker sets `app.tenant_id=A` before touching the DB.
  - `TestFairQueueNoStarvation`: tenant A enqueues 100 K jobs, tenant B 10; B's jobs complete within the bound.
- Static check: lint/grep for queries on tenant tables without `tenant_id` (or rely on RLS with a non-owner DB role and verify the app role cannot bypass RLS).
- Load: one tenant floods; measure p99 for the others with and without per-tenant limits.

## Interview follow-ups
- Pooled vs silo? Pooled is cheap and needs careful isolation; silo is expensive and simple; tier by customer and keep the tiers few.
- How to move a tenant to its own database? Filtered logical replication, catch up, brief write freeze, flip the catalogue.
- How to restore one tenant? Hard in pooled mode; restore the shard to a point in time into a scratch database and copy that tenant's rows back.
- How do you know isolation works? Automated cross-tenant tests, RLS with a non-owner role, and audits of unscoped queries.
- What would you not offer? Database-per-tenant for small tenants, custom regions on request, and per-tenant schema customisation.
