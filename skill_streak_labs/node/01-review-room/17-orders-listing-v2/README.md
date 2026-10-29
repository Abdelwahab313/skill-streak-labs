# Ship version two of the orders listing

Practice brief: [PROBLEM.md](PROBLEM.md) · code: [pr/](pr/)

_Review Room · api · 26 min · 7 issues_

## Scenario
v1's response shape was hard to evolve, so the team is locking in a v2 orders listing before adding features. Mirrors v1 behavior with cleaner field names; partner-facing.

## Issues planted in `pr/`
1. **Offset pagination on a changing list** — `OFFSET (page-1)*per_page` over a list that gets 30 inserts/s: a partner walking pages sees the same orders again on the next page (new rows push old ones down), and deep pages on a 9 M-order account scan and discard millions of rows. Use keyset pagination on `(created_at, id)`.
2. **Non-deterministic sort** — `ORDER BY created_at DESC` without a tie-breaker; bulk-imported rows with the same `created_at` shuffle between queries, so pages overlap or skip rows.
3. **Unbounded page size** — `per_page` is never capped; `per_page=1000000` pulls a whole account into one Node process, serialises it with a single blocking `JSON.stringify`, and stalls every other request on that process.
4. **Money / time representation** — `amount: amount_cents / 100` is a float (`4.35 * 100` is `434.99999999999994` in a double-based client) and is wrong for JPY (×100 too small) and KWD (three decimals); no `currency` field at all. Timestamps are formatted with local getters (`getHours()` etc.) and no offset, so the same order shows different times depending on which region's pod served it.
5. **Not evolvable** — top-level JSON array (can't add `next_cursor`/metadata later), `status` is the raw internal smallint, `orderId` silently changes type from v1's numeric `id` to a string, no documented contract for unknown fields.
6. **Middleware chain not mirrored** — v1 is wrapped in `auth(rateLimit(auditLog(...)))`; v2 gets only `auth`, so v2 has no per-partner rate limit (with uncapped `per_page`) and skips the contractual data-access audit log.
7. **Field naming / nullability inconsistencies** — mixed `orderId` (camelCase) and `customer_email`/`created_at` (snake_case); `notes` is `null` when empty but `shipped_at` is omitted (`undefined` is dropped by `JSON.stringify`); no contract tests between v1 and v2 data.

## How to test it here
Write `pr/review.test.ts`, copying the `MemStore` from `v2.test.ts` (it exports nothing, and importing a test file would also run its tests); for SQL-level checks run against Postgres in Docker. Run `node --test "01-review-room/17-*/**/*.test.ts"`. For the time-zone test, run with `TZ=Asia/Tokyo node --test ...` vs `TZ=UTC`.
- `test('insert during paging gives no duplicates and no skips')` — fetch page 1, add newer rows to the store, fetch page 2 — union equals the expected set, no repeats.
- `test('same timestamp rows page stably')` — 50 rows with the same `created_at` — pages disjoint and complete.
- `test('page size is capped')` — `per_page=100000` — ≤ 100 returned.
- `test('money is integer minor units with currency')` — golden JSON for USD, JPY and KWD rows.
- `test('timestamps are RFC 3339 UTC')` — `created_at` matches `/Z$/` and is identical under `TZ=Asia/Tokyo` and `TZ=UTC`.
- `test('response is an object with next_cursor')`.
- `test('v2 has the same middleware chain as v1')` — `registerRoutes` with spy middlewares — rateLimit and auditLog called for `GET /v2/orders`.
- `test('field naming and nullability are consistent')` — every key is snake_case; absent values are consistently `null` (or consistently omitted).

## What a good fix looks like
- Envelope `{ "data": [...], "next_cursor": "..." }`, opaque base64 cursor over `(created_at, id)`, `ORDER BY created_at DESC, id DESC`, capped `limit`.
- Integer minor units + ISO 4217 currency (+ exponent, or a string decimal); RFC 3339 UTC timestamps (`toISOString()`); documented string enums (`"paid"`).
- Same middleware stack as v1; OpenAPI contract + contract tests.

## Review comment drafts
- **blocker**: Offset pagination on a list that changes underneath clients — partners will get duplicates and skips. Keyset cursors + `id` tie-breaker.
- **blocker**: v2 route is missing the rate-limit and audit-log middleware v1 has.
- **blocker**: `amount` is a float without currency, wrong for JPY/KWD; once partners integrate we can't change it.
- **major**: Top-level array locks us out of adding pagination metadata.
- **major**: Local-time timestamps without offset differ by region.
- **minor**: Pick one casing and one null convention.

Verdict: block. This is a contract 140 partners will build against for years; pagination, money and the missing middleware can't be fixed after the newsletter goes out.

## Interview follow-ups
- Versioning in URL vs header? URL is explicit and cache-friendly; header keeps URLs stable.
- How do you deprecate v1? Sunset headers, usage metrics per partner, timeline.
- Additive vs breaking changes? Adding fields is fine if clients ignore unknowns — document it.
- Why opaque cursors? Freedom to change internals without breaking clients.
- Why does a huge page hurt more in Node? `JSON.stringify` of a giant array is synchronous; the event loop is blocked for every request on that process.
