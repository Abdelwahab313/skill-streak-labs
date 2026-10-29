# Ship version two of the orders listing

Practice brief: [PROBLEM.md](PROBLEM.md) · code: [pr/](pr/)

_Review Room · api · 26 min · 7 issues_

## Scenario
v1's response shape was hard to evolve, so the team is locking in a v2 orders listing before adding features. Mirrors v1 behavior with cleaner field names; partner-facing.

## Issues planted in `pr/`
1. **Offset pagination on a changing list** — `ListV2` passes `(page-1)*perPage` as `OFFSET` over a newest-first list that gets 30 inserts/s. While a partner walks pages, new orders push old ones down, so the next page repeats orders they've already seen; deletes or status filters would skip them. Deep pages on the 9 M-order account make Postgres read and discard millions of rows per request. Use keyset pagination on `(created_at, id)`.
2. **Non-deterministic sort** — `listOrdersSQL` orders by `created_at DESC` with no tie-breaker. Bulk imports insert many rows with the same `created_at`, and Postgres may return ties in a different order on each query, so pages overlap and rows go missing.
3. **Unbounded page size** — `per_page` is never capped: `per_page=1000000` loads, encodes and sends a whole account in one response, and v2 has no rate limit (#6) to slow that partner down.
4. **Money and time representation, frozen once partners integrate**
   - `Amount: float64(o.AmountCents) / 100` is a float, and `amount_cents` is in the currency's minor unit, so it's wrong *today* for JPY (¥1,500 is sent as `15`) and KWD (three decimals: 1.500 KWD is sent as `15`). There is no `currency` field at all.
   - `CreatedAt.Local().Format("2006-01-02 15:04:05")` uses the pod's time zone with no offset. The same order shows a different time depending on which region's pod served it, and partners can't tell which zone it is.
5. **Not evolvable** — the response is a top-level JSON array, so there's nowhere to add `next_cursor` or metadata later. `status` is the raw internal `int16` (`0`–`4`); adding or renumbering a status breaks every partner. `orderId` changes from v1's number to a string.
6. **Middleware chain not mirrored** — `Routes` wraps v1 in `Auth(RateLimit(AuditLog(...)))` but v2 only in `Auth`. "Mirrors v1" is false: v2 skips the 600 req/min per-partner rate limit in the public docs and the contractual data-access audit trail.
7. **Field naming and nullability** — `orderId` is camelCase while `customer_email`, `created_at`, `shipped_at` are snake_case. `notes` is `null` when empty but `shipped_at` is omitted (`omitempty`). No contract tests between v1 and v2 data.

## How to test it here
Write `pr/review_test.go` in package `orders`, reusing `memStore` and `get` from the author's test. `memStore` sorts with `sort.Slice` on identical input, so it returns ties in the same order every time; to reproduce issue 2, add a fake store that shuffles rows with equal `created_at` on each call, as Postgres may. Run from `skill_streak_labs/go/`:

```
go test -race ./01-review-room/17-orders-listing-v2/...
```

- `TestInsertDuringPagingNoDuplicates` — fetch page 1 (`per_page=2`), append a newer order to the store, fetch page 2 — no order on both pages. Today `A-2` repeats.
- `TestSameTimestampRowsPageStably` — 50 rows with the same `created_at` in the tie-shuffling store, walk 5 pages of 10 — 50 distinct orders. Today ~30–40.
- `TestPageSizeCapped` — 150 rows, `per_page=100000` — ≤ 100 returned. Today 150.
- `TestMoneyIsMinorUnitsWithCurrency` — a JPY row with `AmountCents: 1500` — `amount == 1500` and `currency == "JPY"`. Today `amount: 15`, no currency.
- `TestTimestampsAreRFC3339UTC` — set `time.Local` to `Asia/Tokyo` for the test — `created_at == "2026-10-01T09:00:00Z"`. Today `"2026-10-01 18:00:00"`.
- `TestResponseIsObjectWithNextCursor` — the body decodes into `{data, next_cursor}`. Today it's an array.
- `TestV2HasSameMiddlewareAsV1` — call `Routes` with spy middlewares and serve `GET /v2/orders` — auth, rate limit and audit log all run. Today rate limit and audit log don't.
- `TestFieldNamesAreSnakeCase` — every key in an order object matches `^[a-z][a-z0-9_]*$`. Today `orderId` fails.

## What a good fix looks like
The v2 response worth committing to for years:

```json
{
  "data": [
    {
      "id": "ord_8f3k2",
      "number": "A-1042",
      "status": "paid",
      "amount": { "value": 1500, "currency": "JPY", "exponent": 0 },
      "customer_email": "ana@example.com",
      "notes": null,
      "created_at": "2026-10-01T09:00:00Z",
      "shipped_at": null
    }
  ],
  "next_cursor": "eyJjIjoiMjAyNi0xMC0wMVQwOTowMDowMFoiLCJpIjo0MTJ9"
}
```

- `SELECT … WHERE account_id = $1 AND (created_at, id) < ($2, $3) ORDER BY created_at DESC, id DESC LIMIT $4`, with the index changed to `(account_id, created_at DESC, id DESC)`. The cursor is opaque (base64 of the last row's `created_at` and `id`); `limit` defaults to 50 and is capped at 100.
- Integer minor units with ISO 4217 currency and its exponent (or a decimal string); RFC 3339 UTC timestamps (`.UTC().Format(time.RFC3339)`); string enums documented in the OpenAPI spec, with "clients must ignore unknown fields and enum values" in the contract.
- One casing (snake_case) and one null rule (always present, `null` when empty).
- The same middleware chain as v1, built by one shared function so they can't drift.
- An OpenAPI contract and contract tests before the newsletter goes out.

## Review comment drafts
- **blocker**: offset pagination on a list that changes underneath clients; partners syncing every few minutes will get duplicates and skips. Keyset cursor with an `id` tie-breaker.
- **blocker**: v2 is missing the rate-limit and audit-log middleware v1 has; the audit trail is contractual.
- **blocker**: `amount` is a float without currency, wrong today for JPY and KWD, and can't change once 140 partners integrate.
- **major**: top-level array locks us out of pagination metadata; raw `status` integers leak internals.
- **major**: local-time timestamps without an offset differ by region.
- **major**: `per_page` is uncapped.
- **minor**: pick one casing and one null convention.

Verdict: block. This is a contract 140 partners will build against for years; pagination, money and the missing middleware can't be fixed after the newsletter goes out.

## Interview follow-ups
- Versioning in URL vs header? URL is explicit and cache-friendly; a header keeps URLs stable.
- How do you deprecate v1? `Deprecation` and `Sunset` headers, per-partner usage metrics, a published timeline.
- Additive vs breaking changes? Adding fields is safe only if the contract says clients ignore unknown fields; document it from day one.
- Why opaque cursors? Freedom to change the sort key or storage without breaking clients.
- Why not send money as a float? Partners parse JSON numbers as doubles; decimal fractions don't round-trip, and the exponent differs per currency.
