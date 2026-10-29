# Short Links Service

Practice brief: [PROBLEM.md](PROBLEM.md)

_Blueprint · generic · mid · 7 parts · 60 min_

## Prompt
Service like bit.ly: take a long URL, return a short code, redirect the code back to the long URL.

## Requirements to pin down
Functional
- Create a short link: anonymous (rate-limited), logged-in accounts, and a REST API for marketing teams.
- Custom aliases for accounts only: 4–30 characters, globally unique, first come first served.
- Redirect `GET /{code}` to the long URL; honour expiry (5 years by default, earlier if the account sets it).
- Accounts can change a link's destination at any time; anonymous links never change.
- Per-link click counts, visible within 1 minute, accurate to about ±1%. No raw per-click export in v1.
- Trust & Safety can disable a link everywhere within 5 minutes.

Non-functional
- Redirect p99 under 50 ms measured at the user's nearest region, so redirects are served in-region worldwide (about 60% of users are in North America and Europe).
- Availability: redirects 99.99% (about 53 minutes of downtime a year), creates 99.9% (about 8.8 hours a year). Creates can degrade first.
- Create p99 under 300 ms.
- Codes are unique and never reassigned while a link is live.

Out of scope for v1: raw click export, link-in-bio pages, QR codes, and editing anonymous links.

Questions to ask (each has an answer in the facts table)
- Who creates links, and how many per month?
- How skewed is redirect traffic?
- Can a destination change after creation, and how fast must a takedown apply? (Both decide 301 vs 302.)
- How accurate and how fresh must click counts be?
- Same long URL twice: same code or a new one?

## Back-of-envelope numbers
- Creates: 100M a month ≈ 39/s average. The facts give no peak; assume 10× for API bulk jobs, about 400/s.
- Redirects: 100 per create ≈ 3.9K/s average and about 40K/s at a 10× peak. The celebrity curveball (1M/s on one link) is the real design load for the hot path.
- Links stored: 100M × 12 × 5 years = 6B. URLs average 500 B, so about 3 TB of URL bytes, and about 3.6 TB with roughly 100 B of metadata per row (before replicas and indexes).
- Code space: base62 with 7 characters gives 62^7 ≈ 3.5 × 10^12 codes; 6B live links fill about 0.17%. Left-pad to a fixed 7 characters, because 62^6 ≈ 5.7 × 10^10 values encode to 6 characters or fewer.
- Hot set: the top 1% of links take about 50% of redirects. 1% of 6B is 60M entries × ~600 B ≈ 36 GB per region, which is a small Redis cluster or a few large nodes. A per-instance in-process cache for the top few thousand codes plus the edge absorbs the very top.

## API + data model sketch
```
POST /v1/links {long_url, alias?, expires_at?}   (anonymous: IP rate limit; accounts: API key/OAuth)
     -> 201 {code, short_url} | 409 alias taken | 422 invalid URL | 429
PATCH /v1/links/{code} {long_url}                 (owner only; anonymous links -> 403)
GET  /{code} -> 302 Location: long_url, Cache-Control: private, max-age=0
             | 404 unknown | 410 expired or disabled
GET  /v1/links/{code}/stats?from=&to=&granularity=minute|day  (owner only)
```
```
links(code PK, long_url, owner_id NULL, created_at, expires_at, disabled_at NULL, version)
aliases share the same table; a reserved-words list blocks routes like "api" or "admin".
click_counts(code, minute, count)   -- written by the stream job, not by redirects
```
- Redirect read path: in-process cache → regional Redis → regional read replica of `links` (key-value or Postgres partitioned by code). Negative results (404) are cached briefly so code scans don't reach the DB.
- Same long URL twice: issue a new code per create. Owners, expiry and analytics differ per creator, and dedup would need an extra index on a URL hash for no product benefit.

## High-level design
- Stateless create API in a home region, behind a load balancer. Code generation: a counter with ID ranges leased per instance (a DB sequence hands out ranges of 10K), passed through a keyed bijective shuffle before base62 so codes aren't enumerable. The unique constraint on `code` is the final arbiter. Random 7-character codes plus insert-if-absent and retry are an equally good answer at 0.17% fill.
- Links replicate to every region (async). Redirects are served in-region from the cache tiers above; a region can serve redirects even if the home region is down.
- 301 vs 302 follows from the facts: accounts can change destinations, Trust & Safety must disable a link within 5 minutes, and every click must be counted. A 301 with no cache headers is cached by browsers with no expiry, which breaks all three. Answer with 302 (or 307) and `Cache-Control: private, max-age=0`. Whether a response is cached is decided by `Cache-Control`, not the status code, so a 301 plus `no-store` would also work; 302 is the clearer default.
- Takedown within 5 minutes: setting `disabled_at` publishes an invalidation event to every region; caches drop the entry, and every cache tier has a TTL of at most 60 seconds as the backstop.
- Analytics: each redirect emits a click event asynchronously (local buffer → Kafka). A stream job aggregates per (code, minute) and writes `click_counts`. Exactly-once processing in the stream job (or dedup by event ID) keeps counts within ±1%; dropping a small fraction of events under overload is acceptable within that bound. Redirects never write to a database.

## Hard parts / where it breaks
- Uniqueness under concurrent creates and custom aliases: rely on the unique constraint, not on a check before insert.
- Counter-based codes are enumerable without the shuffle.
- Hot link: one code at 1M/s overloads one Redis shard. Serve it from the in-process cache and the edge; coalesce misses (singleflight) so an expiry doesn't stampede the DB.
- Stale copies after a takedown or destination change: every tier needs a TTL bound plus an invalidation path; the 20-minute curveball means some tier had a long TTL or missed the event.
- Analytics store down for an hour: redirects are unaffected; events wait in Kafka (retention well above an hour) and counts catch up when the consumer resumes.
- Region offline: DNS or anycast steers users to the next region, which already holds every link; creates fail over or degrade.
- Abuse: rate-limit anonymous creates, scan destinations against blocklists at create time, and keep the 5-minute takedown path tested.

## How to test the design here
- Node note: JavaScript in one process runs on one thread, so "concurrent" tests interleave only at `await` points. Put a random `await setTimeout(Math.random() * 3)` between every read and write to surface races (import it from `node:timers/promises`; the global `setTimeout` needs a callback and can't be awaited), fire callers with `Promise.all`, and use `worker_threads` or several processes against the shared store (Redis/Postgres) for real parallelism. Run with `node --test`; the `TestXxx` names below are labels, written as `test('no duplicate codes', ...)` titles in `node:test`.
- TypeScript prototype: `codegen.ts` module with range-leased counter + base62.
  - `TestNoDuplicateCodes`: 50 concurrent creators (`Promise.all`, random awaits between leasing a range and using it) × 10 K creates, assert all codes unique; repeat with 4 `worker_threads` sharing one lease store.
  - `TestRandomCodeCollisionRetry`: inject a forced collision and assert the retry path is taken and the insert succeeds.
- Postgres check: two concurrent `INSERT ... ON CONFLICT DO NOTHING` on the same alias; exactly one wins.
- Load: `vegeta attack -rate=5000/s` on `GET /{code}` with a Zipf code distribution. Measure p99 with the cache warm vs cold.
- Stampede drill: expire one hot key under 2 K rps; count DB queries for that key (should be 1 per process with in-flight promise coalescing — a `Map<code, Promise>` — not hundreds).
- Chaos: kill Redis and verify redirects still serve from the DB within the latency budget, or shed load.

## Interview follow-ups
- Custom aliases? Same table with the unique constraint; reserve words; check before insert for a friendly error and rely on the constraint for correctness.
- Why not hash the URL? Truncated hashes collide, and the same URL from two users needs separate owners, expiry and analytics.
- Multi-region creates? Region-prefixed ID ranges (or random codes), then replicate links everywhere for reads.
- Delete or disable a link already cached at a CDN? Keep CDN TTLs at most 60 seconds or use the purge API; the 5-minute takedown target allows that.
- Analytics at 40K/s, or 1M/s during a spike? Async events to Kafka, aggregated in a stream job, never row updates per click.
