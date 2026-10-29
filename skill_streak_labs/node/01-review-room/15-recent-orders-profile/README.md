# Show recent orders on the profile page

Practice brief: [PROBLEM.md](PROBLEM.md) · code: [pr/](pr/)

_Review Room · performance · 24 min · 3 issues_

## Scenario
Profile page shows the user's last 10 orders with line items and product info, wired up through the existing repositories.

## Issues planted in `pr/`
1. **N+1 queries, awaited one at a time** — 1 query for orders, then `await listByOrder` per order, then `await products.get` per line item inside nested `for…of` loops → 1 + 10 + ~50 = ~61 sequential round trips per view (~50 ms of pure DB latency at 0.8 ms each, before queueing on the 10-connection pool). At 900 views/s that's ~55k queries/s. Batch with `= ANY($1)` or a join. The same product is fetched again for every line item that references it, and the per-item lookup makes one missing product fatal: `PgProducts.get` throws `product N not found` for a deleted product, and the single `try` answers 500 for the whole card, so one discontinued item in an old order breaks that user's profile page.
2. **Sort and limit in JS, not SQL** — `listByUser` runs `SELECT * FROM orders WHERE user_id = $1` with no `ORDER BY`/`LIMIT`, then `orders.sort(...)` and `slice(0, 10)` in the handler: a reseller with 40k orders loads, materialises as JS objects and sorts all 40k rows on the event loop to show 10, blocking every other request on that process. Needs `ORDER BY created_at DESC LIMIT 10` plus a `(user_id, created_at DESC)` index (only `(user_id)` exists).
3. **Over-fetching** — `SELECT *` on orders and products, and the full `Product` (HTML description, specs JSON, image list) plus order PII fields (`shipping_address`, `gift_message`) are spread into the response (`{ ...o }`, `{ ...li, product }`) when the card needs name + thumbnail + qty; payload is ~100× what the page renders, on 3G.

## How to test it here
Write `pr/review.test.ts` with query-counting fakes (wrap each repo method and count calls; or fake `Db.query` and count SQL strings). Run `node --test "01-review-room/15-*/**/*.test.ts"`.
- `test('constant query count')` — user with 10 orders × 5 items — assert ≤ 3 repo/DB calls regardless of N (fails at 61).
- `test('limit pushed into SQL')` — fake `Db` records SQL — assert it contains `ORDER BY created_at DESC` and `LIMIT`; with 10k orders seeded, rows returned from the fake ≤ 10.
- `test('response shape is minimal')` — golden JSON: no `description`, `specs_json`, `shipping_address`, `gift_message`.
- `test('deleted product does not fail the card')` — a products fake that throws for id 999; one order with items for products 100 and 999 — status 200, with the missing product shown as unavailable (the PR returns 500).
- Against real Postgres (`docker run -e POSTGRES_PASSWORD=pw -p 5432:5432 postgres:18`): `EXPLAIN` the new query — expect an `Index Scan` on the composite index and no `Sort` node over the full set.
- Micro-benchmark: `performance.now()` around the handler with a 40k-order user, before and after.

## What a good fix looks like
- One query for orders (`ORDER BY created_at DESC LIMIT 10` in SQL), one batched query for items (`WHERE order_id = ANY($1)`), one for products (`WHERE id = ANY($1)`), or a single join + grouping in JS.
- Composite index `(user_id, created_at DESC)`.
- Select only needed columns; map to a response DTO instead of spreading DB rows.

## Review comment drafts
- **blocker**: This is N+1 — ~61 sequential queries per profile load. Batch items/products.
- **major**: Sort/limit in JS loads every order a reseller ever placed and sorts it on the event loop. Push into SQL + `(user_id, created_at DESC)` index.
- **minor**: Select only the columns the card renders; don't spread rows into the response (PII + payload).
- **minor**: one deleted product turns the whole card into a 500; render it as unavailable.

Verdict: request changes. Correct output, but it misses the 60 ms budget on day one and gets worse with every order a user places.

## Interview follow-ups
- How do you detect N+1 in prod? Query count per request in traces; APM spans.
- Why not just wrap the loops in `Promise.all`? It cuts latency but still fires ~61 queries, and 61 parallel queries per request exhaust a 10-connection pool, so other requests queue. Fewer queries beats parallel queries.
- Join vs batched queries? Join can duplicate order rows per item; batched `ANY` keeps payload small.
- Would you cache this? Maybe short TTL per user; fix queries first.
- What about very active users? LIMIT + index makes cost independent of history size.
