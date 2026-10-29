# Put category listings behind Redis

Practice brief: [PROBLEM.md](PROBLEM.md) · code: [pr/](pr/)

_Review Room · performance · 12 min · 6 issues_

## Scenario
The category listing endpoint hits Postgres every request and tops the slow-query report. PR adds Redis in front, to be enabled for top category pages.

## Issues planted in `pr/`
1. **Incomplete cache key** — the key is `category:<id>`, but the response depends on `page`, `sort` and `X-Currency`. Whoever misses first fills the key for everyone: page 2 returns page 1, `sort=price_asc` returns `newest`, and a Swedish shopper sees EUR prices. When the key is fixed, normalise and whitelist `sort` and cap `page`, or arbitrary query strings become unbounded keys.
2. **No TTL and no invalidation** — `Set(ctx, key, body, 0)` never expires and nothing deletes or bumps the key on product writes. With 3,000 price and stock changes an hour, prices and "in stock" go stale forever, against merchandising's 1-minute expectation.
3. **A DB error is cached as an empty category** — on a repo error the handler logs, replaces the result with `[]`, caches it with no expiry and returns 200. One statement timeout on a busy primary empties a top-20 category until someone flushes Redis, and monitoring sees only successful responses.
4. **Redis failure is a listing outage** — any error other than a miss returns 500, and there is no timeout on the Redis call. Each ~30 s ElastiCache failover becomes 30 s of 500s for 6,000 req/s, about 1 % of the 99.9 % error budget (43 min/month) per failover, and failovers recur (patching, node replacement), on the busiest endpoint, for a cache that was meant to make things safer. A naive "fall back to Postgres" is not enough either: at 6,000 req/s and 340 ms per query that is about 2,000 queries in flight against a primary already at 70 % CPU. Fallback must be bounded: a short in-process cache or stale copy, a concurrency limit, and shedding.
5. **Stampede on cold or expired keys** — nothing coalesces misses. The flag flip starts with an empty cache, and after a failover or eviction every concurrent request on all 16 pods misses and runs the 340 ms query at once, exactly for the hottest categories. Coalesce per key in each pod (`singleflight`) and refresh hot keys early, with jittered TTLs.
6. **The slow query stays** — the N+1 over images is untouched, so every miss still costs 340 ms+, above the 250 ms p99 SLO, and the query won't leave the slow-query report: it still runs on every miss. There are no hit/miss metrics to tell whether the cache works.

## How to test it here
Write `pr/review_test.go` in package `catalog`, using `MemCache` (its `Now` field is the fake clock) and the author's `newMux`. Write your own repo fake with `atomic` counters, since the author's `countingRepo` increments `calls` without a lock; have it echo `page`, `sort` and `currency` into the product. Run `go test -race ./01-review-room/05-category-listings-redis/...` from `skill_streak_labs/go/`. Each test below fails on the PR as submitted.
- `TestListing_KeyIncludesPageSortAndCurrency` — page 1 then page 2 (EUR), then page 1 with `X-Currency: SEK` — the three bodies differ and the last one is in SEK.
- `TestListing_PriceChangeVisibleWithinAMinute` — fill the cache, change the repo's price, advance `MemCache.Now` by 61 s — the next response has the new price.
- `TestListing_DBErrorNotCached` — repo fails once — the first response is 5xx (or a stale copy), and the second request hits the repo and returns products. The PR returns 200 `[]` twice.
- `TestListing_RedisDown_FallsBackToDB` — a cache fake that returns `connection refused` from `Get` and `Set` — expect 200 from the repo. The PR returns 500.
- `TestListing_ColdKeyStampede_SingleDBQuery` — repo sleeps 50 ms; 200 goroutines wait on a start channel, then request the same cold key — expect 1 repo call. The PR makes 200.
- After the fix: `TestListing_EmitsHitMissMetrics` — counters for hit, miss and error move as expected.

## What a good fix looks like
- Key from the normalised request: `listing:v1:{category}:{page}:{sort}:{currency}`, with `sort` from a whitelist and `page` capped.
- TTL of about 60 s with jitter, plus invalidation on product writes: bump a per-category version key that is part of the cache key, so one write invalidates every page/sort/currency variant.
- Never cache errors; cache an empty list only when the category really is empty, and with a short TTL.
- Redis calls with a timeout in the tens of milliseconds; on error, serve from a small in-process LRU (or stale copy) and fall back to Postgres only through a concurrency limit, shedding the rest.
- `singleflight` per key in each pod, plus early refresh of hot keys so they never expire under load.
- Fix the query: batch the images (one query or a join), check `EXPLAIN` for a `(category_id, sort column)` index. Add hit/miss/error metrics.
- Enable for the top 20 categories? Not as-is: wrong pages and currencies on day one.

## Review comment drafts
- **blocker**: the key ignores `page`, `sort` and `X-Currency`: page 2 returns page 1 and shoppers see prices in another country's currency.
- **blocker**: a DB error caches `[]` forever and returns 200. One timeout empties a top category until a manual flush. Don't cache errors.
- **major**: no TTL or invalidation; with 3,000 changes an hour, prices go stale indefinitely against a 1-minute requirement.
- **major**: a Redis error returns 500, so each 30 s failover is a listing outage. Treat the cache as optional, with a timeout and a bounded fallback.
- **major**: no miss coalescing; the flag flip and every failover stampede Postgres with the hottest categories. Add `singleflight` and jittered TTLs.
- **minor**: the N+1 is still there, so misses stay over the SLO; add hit/miss metrics.

Verdict: request changes, and don't enable it for the top 20 until the key, the error caching and the Redis fallback are fixed.

## Interview follow-ups
- Cache-aside vs write-through here? Cache-aside; reads outnumber writes by far, and write-through couples every product write to Redis availability.
- How to handle hot keys? An in-process cache with a short TTL in front of Redis, read replicas, or splitting a key across several copies.
- How do you size the TTL? From the business's staleness tolerance (here 1 minute) and the change rate; invalidation on write lets you use a longer TTL safely.
- What happens when Redis comes back empty? Every key misses at once; coalescing, early refresh and a warm-up of the top keys keep that from hitting the DB in one burst.
- What did `EXPLAIN` show? Fix the query first; a cache multiplies a fast path, it doesn't fix a slow one.
