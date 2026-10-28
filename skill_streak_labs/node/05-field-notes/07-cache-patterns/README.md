# Cache Patterns and Their Trade-offs

Full notes: [NOTES.md](NOTES.md)

_Field Note · Caching, Fundamentals · ~10 min_

## What it covers
Cache-aside, read-through and write-through, compared on who fills the cache, who invalidates it, and what happens when it is empty.

## Core ideas to own
- Cache-aside: app reads cache, on miss reads DB and fills. Most common; app owns invalidation.
- Read-through: the cache library loads on miss. Write-through: writes go to cache and DB synchronously. Write-behind: cache flushes later (risk of loss).
- Invalidate on write: delete the key after DB commit (don't set it), to avoid racing stale writes.
- Race: reader misses, reads old value, writer updates DB and deletes key, reader sets old value. Mitigate with short TTL, versioned values, or delete-twice.
- Cold cache / mass expiry → stampede on DB. Mitigate with single-flight, jittered TTL, early refresh.
- Cache key must include every input that changes the output (tenant, locale, user permissions, page params).
- Cache failure should degrade to DB, with timeouts, not take the service down.

## Classic traps interviewers probe
- Key missing a dimension (user id, tenant) → data leak across users.
- Caching errors or empty results forever.
- Setting cache before DB commit.
- No TTL, so a missed invalidation is permanent.

## How to test your understanding here
1. Self-quiz:
   1. Why delete rather than update the key on write?
   2. Describe the stale-set race in cache-aside.
   3. What is a cache stampede and two fixes?
   4. What should happen when Redis is down?
   5. When is write-behind acceptable?
   <details><summary>Answers</summary>

   1. Concurrent writers can set values out of order; delete forces a fresh read.
   2. Reader misses, reads old DB value; writer commits and deletes key; reader sets old value → stale until TTL.
   3. Many requests miss at once and hammer DB; single-flight/locking, jittered TTL, probabilistic early refresh, serve stale.
   4. Short timeout, fall through to DB (maybe with a limiter), alert.
   5. When losing recent writes is tolerable (counters, analytics), never for money.
   </details>
2. Hands-on: `node lab/stampede.ts` (in-memory, runs now; measured 500 DB hits without coalescing, 1 with), then docker Redis + Postgres + a small Node cache-aside service. (a) Expire a hot key and fire 500 concurrent requests: count DB queries (expect ~500); add in-flight promise coalescing — a `Map<key, Promise>` (expect 1). (b) Inject a sleep between the reader's DB read and cache set and run a concurrent update: observe stale value persisting until TTL.

## Links to practice items
- Put category listings behind Redis, Shield the pricing service with a cache (code review)
- Redis Caching Under Pressure, Caching at the Edge
