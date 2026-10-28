# Redis Caching Under Pressure

Full notes: [NOTES.md](NOTES.md)

_Field Note · Caching, Infrastructure · ~45 min_

## What it covers
A cache is a bet: keep a hot slice of data close and fast, and accept some staleness. The hard part is what breaks at scale: cold starts, stampedes, hot keys, and eviction under memory pressure.

## Core ideas to own
- Cache-aside race:
  1. Reader misses and loads the old value from the DB.
  2. Writer updates the DB and deletes the key.
  3. Reader then `SET`s the stale value, which stays until TTL.
  Mitigations: short TTL, delete after commit, versioned values or compare-and-set, delayed second delete, or memcache-style leases.
- Stampede (dogpile): a hot key expires and N requests hit the DB at once. Fixes:
  - `singleflight` inside each process.
  - A lease or lock across processes.
  - Probabilistic early refresh.
  - Serve stale while one request refreshes.
- Add TTL jitter so keys written together don't expire together.
- Hot key saturating one shard: in-process L1 cache with a short TTL, or replicate the key under suffixes and read a random one.
- Cold start (new cluster or flush): warm the cache, or shift traffic gradually. Rate-limit DB loads.
- Eviction:
  - `maxmemory-policy`: `allkeys-lru`/`lfu` vs `volatile-*` vs `noeviction`, which errors on writes.
  - Big keys block the server. Use `UNLINK` instead of `DEL`, and never `KEYS *`.
- Redis Cluster:
  - 16384 hash slots. Multi-key ops need the same slot, via `{hash tags}`.
  - Replication is async, so a failover can lose recent writes.
- Penetration (queries for keys that don't exist): cache negative results with a short TTL, or put a Bloom filter in front.
- In-process L1 invalidation: Redis 6+ `CLIENT TRACKING` pushes invalidations for keys a client read (or for prefixes in `BCAST` mode); flush the whole L1 if the tracking connection drops.
- Valkey (2024 Linux Foundation fork of Redis 7.2) is protocol-compatible; the same cache patterns apply.
- Redis is not the source of truth. Decide what happens when it's down: go to the DB, but behind a limiter.

## Classic traps interviewers probe
- No TTL anywhere.
- Caching error responses.
- Keys missing a dimension (tenant, locale, user).
- Serializing huge objects.
- Using Redis as a lock for correctness without fencing.

## How to test your understanding here
1. Self-quiz
   1. Walk through the cache-aside stale-write race.
   2. Three ways to prevent a stampede?
   3. One key gets 200k rps. What do you do?
   4. What happens to writes acked just before a Redis primary failover?
   5. How do you stop lookups for nonexistent IDs from reaching the DB?
   <details><summary>Answers</summary>

   1. Reader misses, reads the old value from the DB, pauses. Writer commits and deletes the key. Reader sets the old value. The cache stays stale until TTL.
   2. `singleflight` or a lock per key, early probabilistic refresh, serve stale while revalidating (plus TTL jitter).
   3. A local L1 cache in each app instance, or replicate the key N ways and read a random copy.
   4. They can be lost, because replication is asynchronous. `WAIT` reduces the risk but doesn't remove it.
   5. Negative caching with a short TTL, or a Bloom filter of existing IDs.
   </details>
2. Hands-on: `node lab/stampede.ts` (no Docker), then repeat against Redis plus Postgres in Docker with `ioredis` + `pg`:
   - 200 concurrent `get()` promises hit the same expired key. Count DB queries: 200 without coalescing, 1 with an in-flight `Map<key, Promise>`.
   - Recreate the stale-write race by adding a delay between the reader's DB read and its `SET`. Show the stale value persisting, then fix it with a versioned set-if-newer.

## Links to practice items
- Review Room: Put category listings behind Redis; Shield the pricing service with a cache
- Incident Drills: Someone Else's Receipt
- Field Notes: Cache Patterns and Their Trade-offs (07); Caching at the Edge (30); Approximate Answers: Bloom, HLL, Count-Min (23)
