# Show recent orders on the profile page

Practice brief: [PROBLEM.md](PROBLEM.md) · code: [pr/](pr/)

_Review Room · performance · 24 min · 3 issues_

## Scenario
Profile page shows the user's last 10 orders with line items and product info, wired up through the existing repositories.

## Issues planted in `pr/`
1. **N+1 queries, run one at a time** — `RecentOrders` calls `Orders.ListByUser` once, then `LineItems.ListByOrder` per order, then `Products.Get` per line item, all sequentially in nested loops: 1 + 10 + ~50 = ~61 round trips per view. At 0.8 ms each that is ~49 ms of pure DB latency, most of the card's 60 ms budget before any queueing. At 900 views/s it's ~55,000 queries/s through pgbouncer. The same product is fetched again for every line item that references it. The per-item lookup also makes one missing product fatal: `PGProducts.Get` returns `sql.ErrNoRows` for a deleted product, and the handler answers 500 for the whole card, so one discontinued item in one old order breaks the profile page for that user. "~15 ms locally" means a local DB with sub-0.1 ms round trips, tiny tables and a warm cache; production adds the round trips, pool contention and reseller-sized histories.
2. **Sort and limit in Go, not SQL** — `PGOrders.ListByUser` runs `SELECT * FROM orders WHERE user_id = $1` with no `ORDER BY` or `LIMIT`, and the handler then calls `sort.Slice` and slices to 10. A reseller with 40,000 orders reads, scans and allocates all 40,000 rows (with shipping addresses) on every profile view to show 10. Needs `ORDER BY created_at DESC LIMIT 10` and a `(user_id, created_at DESC)` index; only `(user_id)` exists, so even with the `LIMIT` Postgres would fetch and sort every one of the user's orders.
3. **Over-fetching and PII in the response** — `SELECT *` on orders and products, and the response embeds the whole `Order` (including `shipping_address` and `gift_message`) and the whole `Product` (HTML `description` 5–20 KB, `specs_json` 2–10 KB, image list). With ~50 items that's roughly 350 KB–1.5 MB per response, when the card needs name, thumbnail and quantity (~7 KB): 50–200× more bytes, on 3G for 40% of mobile users. `SELECT *` with positional `Scan` also breaks the day someone adds a column. (Separately, `PGProducts.Get` scans `image_urls` into a local and drops it, so `ImageURLs` is always empty.)

## How to test it here
Write `pr/review_test.go` in package `profile`. Wrap the author's in-memory repos (`memOrders`, `memItems`, `memProducts`) in counting fakes that record calls and rows returned. Run from `skill_streak_labs/go/`:

```
go test -race ./01-review-room/15-recent-orders-profile/...
```

- `TestConstantQueryCount` — 10 orders × 5 items — total repository calls ≤ 3, whatever N. Today: 61.
- `TestLimitPushedIntoRepository` — 10,000 orders for one user — the order repository returns ≤ 10 rows. Today: 10,000.
- `TestResponseShapeIsMinimal` — the body contains none of `description`, `specs_json`, `shipping_address`, `gift_message`. Today: all four, 1.4 MB for 10 orders in the test.
- `TestDeletedProductDoesNotFailCard` — a products fake that returns `sql.ErrNoRows` for id 999; one order with items for products 100 and 999 — status 200, with the missing product shown as unavailable. Today: 500.
- Against real Postgres (optional, `docker run -e POSTGRES_PASSWORD=pw -p 5432:5432 postgres:18`): `EXPLAIN` the new orders query and expect an `Index Scan` on `(user_id, created_at DESC)` with a `Limit` node and no `Sort` node.

## What a good fix looks like
Three queries, independent of history size (or one join plus grouping in Go):

```sql
CREATE INDEX CONCURRENTLY orders_user_created_idx ON orders (user_id, created_at DESC);

SELECT id, status, total_cents, currency, created_at
FROM orders WHERE user_id = $1
ORDER BY created_at DESC, id DESC LIMIT 10;

SELECT order_id, product_id, quantity
FROM line_items WHERE order_id = ANY($1);

SELECT id, name, thumbnail_url
FROM products WHERE id = ANY($1);   -- distinct product ids
```

- New repository methods (`ListRecentByUser(ctx, uid, limit)`, `ListByOrders(ctx, ids)`, `GetSummaries(ctx, ids)`) that select only those columns.
- A response DTO (`id`, `status`, `total`, `created_at`, items with `name`, `thumbnail_url`, `quantity`), not embedded DB structs.
- Cost after the fix: 3 queries ≈ 2.4 ms of round trips, ~2,700 queries/s at peak, ≤ 10 order rows and ~50 small item rows per view whatever the account's history.

## Review comment drafts
- **blocker**: N+1, ~61 sequential queries per profile load (~49 ms of the 60 ms budget, ~55k queries/s at peak). Batch items and products with `= ANY($1)`.
- **major**: sort and limit in Go load every order a reseller ever placed. Push `ORDER BY … LIMIT 10` into SQL and add `(user_id, created_at DESC)`.
- **major**: the response embeds full DB rows: 0.35–1.5 MB per view, plus shipping address and gift message. Return a DTO with the columns the card renders.
- **minor**: one deleted product turns the whole card into a 500; render it as unavailable.

Verdict: request changes. Correct output, but it misses the 60 ms budget on day one and gets worse with every order a user places.

## Interview follow-ups
- How do you detect N+1 in prod? Query count per request in traces; APM spans per DB call.
- Why not run the per-order queries concurrently with goroutines? It cuts latency but still fires ~61 queries per view and holds many pool connections per request; fewer queries beats parallel queries.
- Join vs batched queries? A join repeats order columns on every item row; batched `ANY` keeps each result small.
- Would you cache this? Maybe a short per-user TTL; fix the queries first.
- What about very active users? `LIMIT` + the composite index makes cost independent of history size.
