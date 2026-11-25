# Shield the pricing service with a cache: Go angle

Shared brief: [PROBLEM.md](PROBLEM.md)

## Files changed

- `pr/cache.go`: the new `CachedPricer`.
- `pr/client.go`: the pricing-service HTTP client (unchanged) plus `NewPricer`, which now wraps it in the cache.
- `pr/checkout.go`: existing checkout totals code (unchanged), which now gets the cached pricer through `NewPricer`.
- `pr/cache_test.go`: the author's tests.

## Run

Then write `pr/review_test.go` and run, from `skill_streak_labs/go/`:

```
go test -race ./01-review-room/19-pricing-service-cache-shield/...
```

## Stack context

The shared brief says this in neutral terms; here is the wording for this stack.

> pricing-service fell over during last month's flash sale: storefront sent it 40k req/s and it can handle about 4k. This puts a 60-second in-memory cache in front of it. `NewPricer` now wraps the HTTP client in `CachedPricer`, so the catalog, cart and checkout all benefit without code changes. Only three files are touched. Tests show repeated lookups hit the cache, the TTL expires correctly, and checkout totals are unchanged. The Black Friday sale starts at 09:00 on the 27th and we'd like this in before then.
- **Storefront:** 30 pods, each a Go process handling catalog, cart and checkout. Each pod serves around 1,500 req/s at sale peak, with about 25 concurrent requests per SKU on hot items.
- **Checkout:** `Checkout.Total` is the amount authorised on the customer's card. Consumer law in the EU and UK requires charging the price displayed at the time of order.
3. A test (name + setup + assertion) that fails on this code and would pass after your fix. Use a fake clock and a counting upstream; run with `-race`.
