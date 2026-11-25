# Sharing a Platform Between Customers

Full notes: [NOTES.md](NOTES.md)

_Field Note · Distributed Systems, SaaS · ~35 min_

## What it covers
One system serves many customers, and each one has to feel like the only one. The questions: whose data can a bug leak, whose traffic can slow a neighbour, and whose upgrade can break someone else.

## Core ideas to own
- Isolation models:
  - Silo: a stack or database per tenant.
  - Bridge: a schema per tenant.
  - Pool: shared tables with `tenant_id`.
  - They trade cost against blast radius, migration effort and noisy-neighbour risk. Mixing them is normal: pool for small tenants, silo for enterprise.
- Enforce isolation in more than one layer:
  - `tenant_id` in every key, index prefix and unique constraint.
  - Postgres Row-Level Security driven by `SET LOCAL app.tenant_id` inside the transaction.
- Tenant context must flow everywhere: auth token → request context → DB session → cache keys → queue messages → background jobs → logs and metric labels.
- Noisy neighbour controls: per-tenant rate limits and quotas, fair queuing in workers, dedicated pools for whales.
- Cell architecture: a tenant→cell directory. Moving a tenant between cells is copy, catch-up, cutover.
- Rollouts: release rings by tenant cohort, per-tenant feature flags.
- Enterprise asks: data residency, customer-managed keys, dedicated infra, audit logs.
- Per-tenant metering feeds billing.

## Classic traps interviewers probe
- Cache keys or idempotency keys missing the tenant, causing a cross-tenant leak.
- RLS silently bypassed:
  - The table owner bypasses RLS unless `FORCE ROW LEVEL SECURITY` is set.
  - Superusers and roles with `BYPASSRLS` bypass it too.
- A session-level `SET` leaking across tenants through a transaction-pooling proxy. Use `SET LOCAL`.
- Schema-per-tenant at 10k tenants: migrations take hours and the catalog bloats.
- Globally unique columns such as email that should be unique per tenant.

## How to test your understanding here
1. Self-quiz
   1. When do you pick silo over pool?
   2. Why `SET LOCAL` rather than `SET` with PgBouncer?
   3. Name three places a tenant ID is commonly forgotten.
   4. How do you stop one tenant's bulk import from slowing everyone?
   5. How do you move a large tenant to its own cell with minimal downtime?
   <details><summary>Answers</summary>

   1. Compliance, data residency, a huge tenant, or a contractual isolation requirement. Also when blast radius matters more than cost.
   2. In transaction pooling, the next transaction on that server connection may belong to another tenant. `SET LOCAL` resets at commit.
   3. Cache keys, background job payloads, log and metric labels, search indexes, idempotency keys.
   4. Per-tenant queues or fair scheduling, concurrency caps per tenant, a separate worker pool for bulk work.
   5. Copy a snapshot, stream changes via CDC, briefly freeze writes, verify, flip the routing directory entry, unfreeze.
   </details>
2. Hands-on: run `docker run -e POSTGRES_PASSWORD=pw -p 5432:5432 postgres:18`.
   - Create `orders(tenant_id, id, ...)` and enable RLS with policy `tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::int`. The `true` (missing_ok) and `NULLIF` matter: with a bare `current_setting('app.tenant_id')::int`, a connection that never set the tenant gets `ERROR: unrecognized configuration parameter`, and after a `SET LOCAL` transaction commits the setting reads as `''` and the cast fails. With them, both cases return 0 rows (checked on PostgreSQL 18.0).
   - As a non-owner app role, `BEGIN; SET LOCAL app.tenant_id=1; SELECT ...`. Expect only tenant 1's rows.
   - As the table owner, expect every row until you run `ALTER TABLE orders FORCE ROW LEVEL SECURITY`.

## Links to practice items
- Blueprints: One Platform, Many Tenants
- Incident Drills: Someone Else's Receipt; Promote Yourself to Admin
- Review Room: Serve per-user daily activity totals
