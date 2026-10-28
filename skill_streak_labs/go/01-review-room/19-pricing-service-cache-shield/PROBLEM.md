# Shield the pricing service with a cache

_Review Room · distributed · 32 min · 4 issues_

## The PR

**Cache pricing-service responses for 60s (#4467)**

> pricing-service fell over during last month's flash sale: storefront sent it 40k req/s and it can handle about 4k. This puts a 60-second in-memory cache in front of it. `NewPricer` now wraps the HTTP client in `CachedPricer`, so the catalog, cart and checkout all benefit without code changes. Only three files are touched. Tests show repeated lookups hit the cache, the TTL expires correctly, and checkout totals are unchanged. The Black Friday sale starts at 09:00 on the 27th and we'd like this in before then.

## System context

- **Storefront:** 30 pods, each a Go process handling catalog, cart and checkout. Each pod serves around 1,500 req/s at sale peak, with about 25 concurrent requests per SKU on hot items.
- **Catalog:** 400k SKUs. During a sale, 5k "hot" SKUs get 80% of traffic, and almost all of them are first requested in the first 10 seconds after 09:00.
- **pricing-service:** owned by the pricing team. It handles about 4k req/s across all callers before p99 exceeds 2 s. Prices depend on SKU, currency (USD/EUR/GBP), region and segment (`retail`, `member`, `b2b`; members get about 15% off). Flash-sale prices switch on and off at exact times (09:00 start, 12:00 end, plus hourly "lightning deals").
- **Checkout:** `Checkout.Total` is the amount authorised on the customer's card. Consumer law in the EU and UK requires charging the price displayed at the time of order.
- **Pods:** 1 GiB memory limit. The process is long-lived between deploys (days).

## Files changed

- `pr/cache.go`: the new `CachedPricer`.
- `pr/client.go`: the pricing-service HTTP client (unchanged) plus `NewPricer`, which now wraps it in the cache.
- `pr/checkout.go`: existing checkout totals code (unchanged), which now gets the cached pricer through `NewPricer`.
- `pr/cache_test.go`: the author's tests.

## Your task

Timebox: **32 minutes**. Leave review comments on the PR. For each one, give:

1. Severity (`blocker` / `major` / `minor` / `nit`).
2. The concrete failure scenario with timeline and numbers, e.g. "at 09:01:00 …", "a member in the EU sees …", "the pod after 3 days …".
3. A test (name + setup + assertion) that fails on this code and would pass after your fix. Use a fake clock and a counting upstream; run with `-race`.

Then write `pr/review_test.go` and run, from `skill_streak_labs/go/`:

```
go test -race ./01-review-room/19-pricing-service-cache-shield/...
```

Confirm your tests fail on the code as submitted.

## Rules of the round

- Ask whether this actually prevents a repeat of last month's outage. Model the first 120 seconds of the sale.
- Separate prices that are *displayed* from prices that are *charged*.
- Caching is not the only lever; name what else you would ask the pricing team for.
- Answers and notes are in [README.md](README.md). Open it only after you've written your review.
