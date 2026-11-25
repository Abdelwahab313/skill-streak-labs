# One Platform, Many Tenants: Go angle

Shared notes: [README.md](README.md)

## How to test the design here

- Postgres + Go prototype with RLS (a scratch module: `go mod init scratch && go get github.com/jackc/pgx/v5`). Set the tenant per transaction with `SELECT set_config('app.tenant_id', $1, true)`; a plain `SET` stays on the pooled connection and leaks the tenant to the next request that reuses it.
  - `TestRLSBlocksCrossTenantRead`: set `app.tenant_id=A` and query tenant B's row by ID; get zero rows.
  - `TestTenantNotLeakedAcrossPooledRequests`: run a request for tenant A, then one with no tenant on the same pooled connection; the second sees zero rows.
  - `TestRepositoryRequiresTenant`: calling a repository without tenant context returns an error (no silent unscoped query).
  - `TestCacheKeyIncludesTenant`: same resource ID for two tenants returns different cached values.
  - `TestWorkerPropagatesTenant`: enqueue a job under tenant A; the worker sets `app.tenant_id=A` before touching the DB.
  - `TestFairQueueNoStarvation`: tenant A enqueues 100 K jobs, tenant B 10; B's jobs complete within the bound.
