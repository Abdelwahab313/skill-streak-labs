# One Platform, Many Tenants: Node.js angle

Shared notes: [README.md](README.md)

## How to test the design here

- Node note: JavaScript in one process runs on one thread, so "concurrent" tests interleave only at `await` points. Put a random `await setTimeout(Math.random() * 3)` between every read and write to surface races (import it from `node:timers/promises`; the global `setTimeout` needs a callback and can't be awaited), fire callers with `Promise.all`, and use `worker_threads` or several processes against the shared store (Redis/Postgres) for real parallelism. Run with `node --test`; the `TestXxx` names below are labels, written as `test('RLS blocks a cross-tenant read', ...)` titles in `node:test`.
- Postgres + Node (`pg`) prototype with RLS; tenant context carried in `AsyncLocalStorage` and applied per transaction with `SELECT set_config('app.tenant_id', $1, true)`, the transaction-local form of `SET LOCAL` that accepts a bind parameter (a plain `SET` leaks to the next request that reuses the pooled connection).
  - `TestRLSBlocksCrossTenantRead`: set `app.tenant_id=A` and query tenant B's row by ID; get zero rows.
  - `TestTenantNotLeakedAcrossPooledRequests`: run a request for tenant A, then one with no tenant on the same pooled connection; the second sees zero rows.
  - `TestRepositoryRequiresTenant`: calling a repository with no tenant in `AsyncLocalStorage` throws (no silent unscoped query).
  - `TestCacheKeyIncludesTenant`: same resource ID for two tenants returns different cached values.
  - `TestWorkerPropagatesTenant`: enqueue a job under tenant A; the worker sets `app.tenant_id=A` before touching the DB.
  - `TestFairQueueNoStarvation`: tenant A enqueues 100 K jobs, tenant B 10; B's jobs complete within the bound.
