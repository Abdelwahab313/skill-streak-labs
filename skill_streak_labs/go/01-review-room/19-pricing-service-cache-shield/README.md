# Shield the pricing service with a cache

Practice brief: [PROBLEM.md](PROBLEM.md) · code: [pr/](pr/)

_Review Room · distributed · 32 min · 4 issues_

## Scenario
Pricing service was overloaded during last month's flash sale. PR adds a 60-second TTL cache in front; the pricing client now sits behind a cache wrapper (three files).

## The first 120 seconds of the sale
Inputs from the brief: 30 pods, 1,500 req/s each (45k req/s total, close to last month's 40k), 5k hot SKUs first requested in 09:00:00–09:00:10, about 25 concurrent requests per hot SKU per pod, pricing-service capacity about 4k req/s. Prices vary by currency, region and segment: 9 combinations if currency follows region (USD/us, EUR/eu, GBP/uk × 3 segments), up to 27.

| Window | This PR (no dedupe, SKU-only key) | Per-pod singleflight, correct key (9 combos) | Shared tier or pushed price book |
|---|---|---|---|
| 09:00:00–10 cold start | up to 30 × 5k × 25 = 3.75 M calls ≈ 375k/s (~94× capacity) | 30 × 5k × 9 = 1.35 M ≈ 135k/s | 5k × 9 = 45k fills once, or 0 if the book is pushed before 09:00 |
| 09:00:10–60 | hits; misses from the 20% long tail (up to ~9k req/s across 395k SKUs) | same tail | tail served from the shared tier |
| 09:01:00–10 | every key set in the first 10 s expires in the same 10 s: the cold start repeats | repeats | spread by jitter / refresh-ahead |
| Average from then on | 30 × 5k / 60 ≈ 2.5k/s, but with wrong prices (see #2) | 30 × 5k × 9 / 60 ≈ 22.5k/s (67.5k/s with 27) | 5k × 9 / 60 ≈ 750/s |

So the PR doesn't prevent a repeat: pricing-service is overloaded again at 09:00 and every minute after, and once the key is corrected, even a perfect per-pod cache averages ~5× pricing's capacity, because 30 pods each refill every key every 60 s. While pricing is overloaded its p99 passes 2 s, the client's 2 s timeout fires, and issue 4 turns each timeout into a cached price of 0.

## Issues planted in `pr/`
1. **Stampede at start and at every expiry** — no request coalescing: all ~25 concurrent requests for a cold key call upstream. Every hot key is cached within the same 10 s and expires exactly 60 s later (`defaultTTL`, no jitter), so the cold start repeats at 09:01, 09:02, …. Lead with a shared tier, a bulk endpoint or a pushed price book (below); within each pod add `singleflight`, jittered TTL and refresh-ahead / stale-while-revalidate.
2. **Cache key is the SKU only** — `c.items[req.SKU]` ignores `Currency`, `Region` and `Segment`. The first caller's price is served to everyone for 60 s: a member's 15%-off price to retail shoppers, a USD amount labelled for an EUR shopper (the cached `Price.Currency` is the first caller's), a b2b price to consumers.
3. **Stale prices are charged, not just displayed** — `NewPricer` wires the same cache into checkout, so `Checkout.Total` authorises a price up to 60 s old. At 12:00 (sale end) and at each hourly lightning deal, carts are charged the old price for up to a minute, and it may differ from what the shopper was shown, which EU/UK consumer law forbids. Display may come from a cache; the charged price must be authoritative, or a signed quote of the displayed price.
4. **Concurrency, memory and error caching**
   - `items` is a plain `map` read and written from every request goroutine with no lock: a data race that `-race` reports, and the runtime can abort the whole pod with `fatal error: concurrent map writes`.
   - Expired entries are never deleted; the map only grows (400k SKUs × up to 27 combinations ≈ 10.8 M entries) in a process that lives for days with a 1 GiB limit.
   - On an upstream error, `c.items[req.SKU] = entry{price: p, …}` stores the zero `Price{}`. The first caller gets the error, but for the next 60 s every lookup returns `AmountMinor: 0` with a nil error, and checkout authorises 0 for that line.

## How to test it here
Write `pr/review_test.go` in package `pricing` with a fake clock (`c.now`) and an upstream fake that counts calls with `atomic.Int32`, can be made to fail, and can sleep to force overlap. Run from `skill_streak_labs/go/`:

```
go test -race ./01-review-room/19-pricing-service-cache-shield/...
```

- `TestConcurrentMissesMakeOneUpstreamCall` — upstream sleeps 20 ms; 25 goroutines ask for the same cold key — 1 upstream call. Today 25, and `-race` reports the map race.
- `TestKeyIncludesCurrencyRegionAndSegment` — retail then member for the same SKU — the member gets 2209, not the cached retail 2599.
- `TestUpstreamErrorIsNotCachedAsZeroPrice` — upstream fails once, then recovers — the next lookup within the TTL doesn't return price 0 with a nil error. Today it does.
- `TestExpiryIsJittered` — cache 1,000 keys at 09:00:00, advance to 60 s + 1 ms — fewer than 1,000 refetch. Today all 1,000.
- `TestCacheSizeIsBounded` — 100,000 distinct keys — entries stay under the cap (50,000 in the test). Today 100,000.
- `TestCheckoutChargesCurrentPrice` — an `httptest` pricing server; `NewPricer(srv.URL)` warmed at 1999, the price changes to 2599, `Checkout` built the way `main` builds it — total 2599. Today 1999.

## What a good fix looks like
- Ask the pricing team for the bigger levers first:
  - A **pushed price book**: pricing publishes the 09:00 sale prices (and every lightning deal) ahead of time with an effective-from timestamp; storefront pods pre-load it and switch at 09:00 with zero calls.
  - A **bulk endpoint**: price 500 SKUs × combinations per call, so warming 5k hot SKUs is ~90 calls, not 45,000.
  - A **shared tier** (Redis) in front of pricing so the fleet fills each key once: ~750/s average instead of ~22.5k/s.
  - Capacity and load shedding on pricing-service itself.
- In the pod: key on `sku|currency|region|segment`; a bounded LRU; `singleflight` per key; jittered TTL (e.g. 50–70 s) with refresh-ahead; serve stale on upstream error for a capped time and never cache errors or zero prices; `sync.Mutex` or a sharded map.
- Checkout: a separate, uncached pricer, or a signed price quote (price, currency, price book, expiry) issued when the price is displayed and validated at checkout, so the charge equals the displayed price.
- Metrics: hit ratio, upstream QPS per caller, coalesced waits, stale serves.

## Review comment drafts
- **blocker**: this doesn't prevent a repeat. Cold start is up to ~3.75 M upstream calls in the first 10 s, and the whole hot set expires together every 60 s. Even fixed, 30 per-pod caches refill at ~22.5k/s against 4k. Pre-warm from a pushed price book or a bulk endpoint, add a shared tier.
- **blocker**: the key is the SKU only; members, b2b and other currencies get the first caller's price.
- **blocker**: an upstream error caches a zero price; checkout then authorises 0.
- **blocker**: checkout charges cached prices; at sale end it charges a price that may not match what was displayed.
- **major**: unsynchronised map (data race, `fatal error: concurrent map writes`) that never evicts.

Verdict: block. It doesn't prevent a repeat of last month's overload, it charges prices from the wrong currency and segment, and the map race can crash the pod.

## Interview follow-ups
- Stale-while-revalidate? Serve the stale value, refresh in the background, cap how stale it may get.
- How do you make scheduled price changes instant? Versioned price books pushed ahead of time with effective-from timestamps, or push invalidation.
- Local vs distributed cache? Local is fastest, but N pods means N copies and N stampedes; combine with singleflight and a shared tier.
- Display vs charge? Display can be eventually consistent; the charge must be authoritative or a quote the customer saw.
- Is caching the right fix? Also capacity planning, autoscaling and load shedding on pricing-service.
