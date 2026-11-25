# Shield the pricing service with a cache: Node.js angle

Shared brief: [PROBLEM.md](PROBLEM.md)

## Files changed

- `pr/cache.ts`: the new `CachedPricer`.
- `pr/client.ts`: the pricing-service HTTP client (unchanged) plus `newPricer`, which now wraps it in the cache.
- `pr/checkout.ts`: existing checkout totals code (unchanged), which now gets the cached pricer through `newPricer`.
- `pr/cache.test.ts`: the author's tests.

## Run

Then write `pr/review.test.ts` and run from `skill_streak_labs/node/`:

```
node --test "01-review-room/19-*/**/*.test.ts"
```

## Stack context

The shared brief says this in neutral terms; here is the wording for this stack.

> pricing-service fell over during last month's flash sale: storefront sent it 40k req/s and it can handle about 4k. This puts a 60-second in-memory cache in front of it. `newPricer` now wraps the HTTP client in `CachedPricer`, so the catalog, cart and checkout all benefit without code changes. I cache the pending promise, so concurrent requests for the same SKU share one upstream call. Only three files are touched. Tests show repeated lookups hit the cache, the TTL expires correctly, and checkout totals are unchanged. The Black Friday sale starts at 09:00 on the 27th and we'd like this in before then.
- **Storefront:** 30 pods, each one Node 22 process handling catalog, cart and checkout. Each pod serves around 1,500 req/s at sale peak, with about 25 concurrent requests per SKU on hot items.
- **pricing-service:** owned by the pricing team. It handles about 4k req/s across all callers before p99 exceeds 2 s, and returns 503s when overloaded. Prices depend on SKU, currency (USD/EUR/GBP), region and segment (`retail`, `member`, `b2b`; members get about 15% off). Flash-sale prices switch on and off at exact times (09:00 start, 12:00 end, plus hourly "lightning deals").
- **Checkout:** `Checkout.total` is the amount authorised on the customer's card. Consumer law in the EU and UK requires charging the price displayed at the time of order.
3. A test (name + setup + assertion) that fails on this code and would pass after your fix. Use the injectable `now` and a counting upstream.
