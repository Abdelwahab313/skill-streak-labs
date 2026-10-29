# Shield the pricing service with a cache

Practice brief: [PROBLEM.md](PROBLEM.md) · code: [pr/](pr/)

_Review Room · distributed · 32 min · 4 issues_

## Scenario
Pricing service was overloaded during last month's flash sale. PR adds a 60-second TTL cache in front; the pricing client now sits behind a cache wrapper (three files).

## The first 120 seconds of the sale
Inputs from the brief: 30 pods, 1,500 req/s each (45k req/s total, close to last month's 40k), 5k hot SKUs first requested in 09:00:00–09:00:10, pricing-service capacity about 4k req/s. Prices vary by currency, region and segment: 9 combinations if currency follows region (USD/us, EUR/eu, GBP/uk × 3 segments), up to 27. The cached promise already coalesces concurrent misses within a pod.

| Window | This PR (per-pod dedupe, SKU-only key) | Same, correct key (9 combos) | Shared tier or pushed price book |
|---|---|---|---|
| 09:00:00–10 cold start | 30 × 5k = 150k calls ≈ 15k/s (~3.75× capacity) | 30 × 5k × 9 = 1.35 M ≈ 135k/s | 5k × 9 = 45k fills once, or 0 if the book is pushed before 09:00 |
| 09:00:10–60 | hits; misses from the 20% long tail (up to ~9k req/s across 395k SKUs) | same tail | tail served from the shared tier |
| 09:01:00–10 | every key set in the first 10 s expires in the same 10 s: the cold start repeats | repeats | spread by jitter / refresh-ahead |
| Average from then on | 30 × 5k / 60 ≈ 2.5k/s, but with wrong prices (see #3) | 30 × 5k × 9 / 60 ≈ 22.5k/s (67.5k/s with 27) | 5k × 9 / 60 ≈ 750/s |

So the PR doesn't prevent a repeat: pricing-service is overloaded at 09:00 and every minute after, and once the key is corrected even a perfect per-pod cache averages ~5× pricing's capacity, because 30 pods each refill every key every 60 s. With issue 4, each 503 during that overload is cached for 60 s.

## Issues planted in `pr/`
1. **Stampede at start and at every expiry** — caching the pending promise dedupes concurrent misses *within one pod*, but every hot key is first fetched in 09:00:00–09:00:10 with a flat 60 s TTL, so all 5k hot keys expire together at 09:01:00–09:01:10 (and every minute after): 30 pods × 5k keys = 150k upstream calls in ~10 s ≈ 15k/s against a 4k/s service, the same outage once a minute. Per-pod fixes (jittered TTL, stale-while-revalidate) only smooth it; lead with a shared tier, a bulk endpoint or a pushed price book (see the table).
2. **Stale prices charged** — flash-sale price changes (09:00 start, 12:00 end, lightning deals) take up to 60 s to apply, and `Checkout.total` authorises the cached price: customers are charged a price different from the one currently displayed, or the sale price lingers after 12:00. Checkout must re-price authoritatively (or honour a signed price quote).
3. **Cache key incomplete** — keyed by `sku` only, ignoring currency, region and segment; the first caller's price is served to everyone: a member's 15%-off EUR price is shown and charged to a US retail customer in "USD".
4. **Error caching and memory** — the rejected promise is cached like a success: one 503 from pricing-service makes every lookup of that SKU (every currency/segment, see 3) reject for the next 60 s, so checkout fails for hot items exactly when pricing is struggling. Entries are never evicted, only overwritten on the next miss — the `Map` grows with every SKU ever priced over a multi-day process lifetime (and ×27 once the key is fixed).

## How to test it here
Write `pr/review.test.ts`, copying the `CountingPricer` from `cache.test.ts` (it exports nothing, and importing a test file would also run its tests), and use the injectable `c.now`. Run `node --test "01-review-room/19-*/**/*.test.ts"`.
- `test('expiry is jittered')` — populate 1,000 keys at t=0, advance to t=60 s, count upstream calls — fewer than N at that single instant (today: all 1,000).
- `test('refreshes before expiry without blocking callers')` — stale-while-revalidate: at t=55 s a lookup returns the cached price immediately and triggers one background refresh.
- `test('key includes currency, region and segment')` — USD/retail then EUR/member for the same SKU — two upstream calls, different prices.
- `test('upstream error is not cached')` — upstream rejects once, then succeeds — second lookup resolves (today: rejects for 60 s).
- `test('serves stale on upstream error')` — cached price, advance past TTL, upstream rejects — returns the stale price (bounded staleness).
- `test('size is bounded')` — 100k distinct SKUs — `items.size` ≤ cap (LRU).
- `test('checkout reprices authoritatively')` — cached price differs from upstream — `Checkout.total` uses the upstream price.

## What a good fix looks like
- Ask the pricing team for the bigger levers first:
  - A **pushed price book**: pricing publishes the 09:00 sale prices (and every lightning deal) ahead of time with an effective-from timestamp; storefront pods pre-load it and switch at 09:00 with zero calls.
  - A **bulk endpoint**: price 500 SKUs × combinations per call, so warming 5k hot SKUs is ~90 calls, not 45,000.
  - A **shared tier** (Redis) in front of pricing so the fleet fills each key once: ~750/s average instead of ~22.5k/s.
  - Capacity and load shedding (429) on pricing-service itself.
- Bounded LRU keyed by `sku:currency:region:segment`; keep the in-flight promise dedupe but delete the entry on rejection.
- Jittered TTL + stale-while-revalidate + serve-stale-on-error with a max staleness.
- Display from cache; charge from the authoritative price at checkout (or a signed price-quote token with expiry).
- Event-driven invalidation for scheduled price changes; metrics for hit rate, upstream QPS, coalesced waits and stale serves.

## Review comment drafts
- **blocker**: This doesn't prevent a repeat. The cold start is ~15k/s, the whole hot set expires together every 60 s, and with the key fixed 30 per-pod caches refill at ~22.5k/s against 4k. Pre-warm from a pushed price book or a bulk endpoint, and add a shared tier.
- **blocker**: Key misses currency/region/segment; wrong prices served and charged.
- **major**: A rejected promise is cached for 60 s — one 503 takes checkout down for that SKU.
- **major**: Checkout must not charge a cached price.
- **minor**: Unbounded `Map` in a long-lived process; add an LRU cap.

Verdict: block. It doesn't prevent a repeat of last month's overload, and it charges customers prices from the wrong currency and segment.

## Interview follow-ups
- Is caching the promise a good idea? Yes for in-flight dedupe (Node's version of singleflight), but evict on rejection and don't let one promise outlive the TTL of its result.
- Stale-while-revalidate? Serve stale, refresh in background, cap staleness.
- How do you make scheduled price changes instant? Push invalidation or versioned price books.
- Local vs distributed cache? Local is fastest, but N copies and N stampedes; combine with jitter or a shared tier.
- Is caching the right fix? Also capacity plan, autoscale, and load-shed the pricing service.
