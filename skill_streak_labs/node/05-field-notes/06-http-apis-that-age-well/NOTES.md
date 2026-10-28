# HTTP APIs That Age Well

_Field Note · Fundamentals, Microservices · ~10 min_

## Mental model

An API is a contract that outlives the code behind it: once a client ships, you can add things but you can rarely change or remove them. Good API design is mostly about the *unhappy* paths: which calls a client may safely retry, how a list behaves while it changes underneath the reader, how errors are reported, and how the contract evolves without breaking existing callers. Resources, verbs and status codes are the easy, visible layer; retry safety, pagination stability, and versioning are where seniority shows.

```
              safe?  idempotent?   retry on timeout?
GET            yes      yes          yes
HEAD/OPTIONS   yes      yes          yes
PUT            no       yes          yes (full replace)
DELETE         no       yes          yes (second call → 404 or 204)
PATCH          no       not by spec  only with idempotency key / precondition
POST           no       no           only with Idempotency-Key

offset paging:  page1 = rows[0..20)   insert at top   page2 = rows[20..40) → shows row 20 again
cursor paging:  page1 ... last=(created_at,id)        page2 = WHERE (created_at,id) < last → stable
```

## Mechanics

**Resources and verbs.** Model nouns (`/orders/{id}`, `/orders/{id}/refunds`), and use HTTP methods for the action. Actions that don't fit CRUD become either a sub-resource (`POST /orders/{id}/cancellation`) or an explicit action endpoint, consistently.

**Status codes that matter.** `200` OK; `201` Created plus `Location`; `202` Accepted (async, return a status URL); `204` No Content; `400` malformed; `401` not authenticated; `403` authenticated but not allowed; `404` not found (also used to hide existence across tenants); `409` conflict (a state or version clash is not retryable as is; an idempotency key still in progress is, after `Retry-After`); `412` precondition failed (`If-Match` mismatch); `422` semantically invalid; `429` rate-limited plus `Retry-After`; `5xx` server fault (retryable for idempotent requests). Use one error body shape everywhere, e.g. RFC 9457 Problem Details: `type`, `title`, `status`, `detail`, plus your own `code`.

**Idempotency.** "Idempotent" means the *effect* of N identical calls equals one call; the response may differ. POST is not idempotent by default, so for money-moving or create calls accept an `Idempotency-Key` header (Stripe-style; the IETF httpapi draft that standardises it is still an Internet-Draft, not an RFC). The server stores (scope, key) → request fingerprint + final response, and replays it on retry. Scope keys per tenant, reject a missing key with 400 where it is required, a reused key with a different body with 422, and return 409 while the first call is still in progress. Those three codes are what the draft recommends.

**Concurrency control.** Lost updates between two editors: return an `ETag` (version), require `If-Match` on PUT/PATCH, and reply `412` when it's stale.

**Partial updates.** PATCH with JSON Merge Patch (RFC 7396: present fields replace, `null` deletes) or JSON Patch (RFC 6902: explicit ops). Always map the input onto an *allow-list* of updatable fields. Binding the body straight onto the DB model is mass assignment (`{"role":"admin"}`).

**Pagination.**
- *Offset/limit:* simple, allows jumping to page N, but `OFFSET 100000` scans and discards 100k rows, and inserts or deletes during paging cause duplicates or skips.
- *Cursor/keyset:* `WHERE (created_at, id) < ($1, $2) ORDER BY created_at DESC, id DESC LIMIT 20`. Stable under inserts, O(log n) per page with a matching index. Return an opaque, encoded cursor (`next_cursor`) so you can change the internals. The sort key must be unique, so add `id` as a tie-breaker.
- Cap `limit` on the server (e.g. max 100).

**Versioning and evolution.** Additive changes are non-breaking *if* clients ignore unknown fields (tell them to). Breaking: renaming or removing a field, changing a type or meaning, tightening validation, changing defaults or the error format. Options: URL version (`/v2/`), header/media-type version, or date-based versions pinned per client (Stripe's model). Run old and new side by side, measure usage per version, announce deprecation with the `Deprecation` header (RFC 9745, a structured date such as `Deprecation: @1688169599`) plus `Sunset` (RFC 8594, an HTTP date no earlier than the deprecation), and remove only after traffic is gone.

**Other senior concerns.** Timeouts and deadlines propagate (`grpc-timeout`, or a request deadline header). Rate limits are surfaced via `429` and headers. Avoid chatty APIs (N+1 calls from the client); offer embedding (`?expand=customer`) or batch endpoints. Keep response size bounded.

## Trade-offs

| Pagination | Deep pages | Stability under writes | Jump to page N | Total count |
|---|---|---|---|---|
| Offset | O(offset), slow | Duplicates or skips | Yes | Easy but costly |
| Keyset cursor | O(log n) | Stable | No | Separate (estimated) query |
| Snapshot token (cursor + as-of time) | O(log n) | Fully stable | No | Possible |

| Versioning | Discoverability | Cache-friendly | Granularity | Ops cost |
|---|---|---|---|---|
| URL `/v2` | High | Yes | Whole API | Duplicate routes |
| Header / media type | Low | Needs `Vary` | Per resource | Harder to debug |
| Date-pinned per account | Medium | Yes | Per change | Needs version transforms |

## Failure modes in production

- **Symptom:** customers report the same order on pages 1 and 2. **Cause:** offset pagination with new inserts, or a non-unique sort key. **Fix:** keyset cursor with an `id` tie-breaker; a test that inserts between page fetches.
- **Symptom:** a regular user becomes admin. **Cause:** PATCH binds the whole body onto the model (mass assignment). **Fix:** an explicit DTO / allow-list; a test sending `role`, `id`, `tenant_id`.
- **Symptom:** double charges after mobile retries. **Cause:** non-idempotent POST with client retries on timeout. **Fix:** an Idempotency-Key with an atomic reserve and response replay.
- **Symptom:** a partner integration breaks after a "harmless" release. **Cause:** a field renamed, or an enum value added that their strict parser rejects. **Fix:** contract tests (consumer-driven), document "ignore unknown fields and enum values", additive-only policy within a version.
- **Symptom:** the DB melts when one client requests `?limit=100000`. **Cause:** no server-side cap. **Fix:** clamp the limit; enforce a response size budget.

## Worked interview answer

*Prompt: "Design the API for listing a customer's orders, and for creating an order."*

"Listing: `GET /v1/customers/{id}/orders?limit=20&cursor=...`. I'd use keyset pagination ordered by `(created_at desc, id desc)`. Offset breaks when new orders arrive while someone pages, and it gets slow deep in the list. The cursor is opaque, a base64 of the last `(created_at, id)`, so I can change it later. `limit` is clamped to 100. The response is `{data: [...], next_cursor}`, with `next_cursor` null at the end. A composite index on `(customer_id, created_at desc, id desc)` makes every page an index range scan.

Authorization: the path's customer id must match the caller's tenant, and if not I return 404 rather than 403 so I don't leak existence.

Creating: `POST /v1/orders`, which returns 201 plus `Location`. Because mobile clients retry on timeouts, I require an `Idempotency-Key`. The server stores the tenant-scoped key, a hash of the body, and the final response. A retry replays the stored response; the same key with a different body is 422; a concurrent duplicate gets 409 with Retry-After.

Validation errors are 422 in Problem Details format with a field-level error list. For updates I'd use PATCH with an allow-list of fields and ETag/If-Match to stop lost updates.

Evolution: additive changes only within v1, clients told to ignore unknown fields, and breaking changes go to v2 run in parallel with deprecation headers and usage metrics before removal."

## Hands-on lab

**Part A — runnable now, zero dependencies:** [`lab/pagination.ts`](lab/pagination.ts) pages through 100 orders, inserts 5 newer ones between page 1 and page 2, and compares offset with keyset pagination; it also applies an allowlisted PATCH.

```bash
node lab/pagination.ts
```

Measured output (Node v22.22.3, 2026-10-27):

```
offset: page 2 repeats 5 rows from page 1
cursor: page 2 repeats 0 rows from page 1
cursor token is opaque: eyJjcmVhdGVkQXQiOjE2OTk5OTk5ODAwMDAsImlkIjo4MX0
patch: name=x bio=null role=user
```

The cursor is base64url JSON of `(createdAt, id)`: opaque to clients, not secret (sign it with `node:crypto` HMAC if clients must not forge one). The PATCH copies only allowlisted keys and uses `Object.hasOwn(body, k)` to tell "sent as null" (clear it) from "not sent" (leave it), which is the TypeScript answer to the null-vs-absent problem.

**Part B — against Postgres (needs Docker; not run here).**

```sql
-- docker run -d --name apipg -e POSTGRES_PASSWORD=x -p 5435:5432 postgres:18
CREATE TABLE orders(id bigserial primary key, customer_id int, created_at timestamptz default now(), total int);
CREATE INDEX ON orders(customer_id, created_at DESC, id DESC);
INSERT INTO orders(customer_id, created_at, total)
  SELECT 1, now() - (g || ' seconds')::interval, g FROM generate_series(1,100) g;
```

```ts
// offset vs cursor — the two queries the handlers run (pg placeholders)
const offsetQ = `SELECT id FROM orders WHERE customer_id=$1 ORDER BY created_at DESC, id DESC LIMIT $2 OFFSET $3`;
const cursorQ = `SELECT id, created_at FROM orders WHERE customer_id=$1 AND (created_at, id) < ($2, $3)
                 ORDER BY created_at DESC, id DESC LIMIT $4`;
```

Test (`node --test`): fetch page 1 (20 rows), then `INSERT` 5 new orders with `created_at = now()`, then fetch page 2.
- Offset: page 2 contains 5 ids already seen on page 1. Assert overlap === 5.
- Cursor: overlap === 0.

Gotcha for Node: `pg` parses `timestamptz` into a JS `Date` (verified, node-postgres type docs, 2026-10-27), which has millisecond precision, while Postgres stores microseconds. Put the raw text (`created_at::text`) or epoch microseconds in the cursor, not `Date#toISOString()`, or rows inside the same millisecond get skipped or repeated.

Add `patch ignores role`: PATCH `/users/me` with `{"name":"x","role":"admin"}` and assert the role is unchanged in the DB.

Run `EXPLAIN ANALYZE` on `OFFSET 90` vs the cursor query: both are tiny here; repeat with 1M rows and `OFFSET 900000` to see the offset query read about 900k index entries.

## Node.js angle

- Validate at the boundary with a schema (zod, valibot, TypeBox) and copy allowlisted fields; never `Object.assign(model, req.body)` or spread it into an ORM `update` (mass assignment).
- `JSON.parse` turns int64 ids above 2^53 into wrong numbers silently; send ids and money amounts as strings in JSON.
- Absent vs `null` in PATCH: check `Object.hasOwn(body, key)`; schemas must keep `.optional()` and `.nullable()` distinct.
- Keyset cursors over `timestamptz`: `pg` gives you a millisecond `Date` (verified, node-postgres type docs, 2026-10-27) while Postgres stores microseconds; encode the raw value, not `toISOString()`.

## Further reading

- RFC 9110 (HTTP Semantics): method safety and idempotency, status codes.
- RFC 9457 (Problem Details for HTTP APIs).
- RFC 7396 (JSON Merge Patch) and RFC 6902 (JSON Patch).
- Stripe API docs, "Idempotent requests" and "Versioning": https://docs.stripe.com/api/idempotent_requests
- Markus Winand, "Use The Index, Luke", chapter on pagination ("We need tool support for keyset pagination").
