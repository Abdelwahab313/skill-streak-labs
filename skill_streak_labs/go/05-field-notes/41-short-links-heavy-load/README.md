# Short Links Under Heavy Load

Full notes: [NOTES.md](NOTES.md)

_Field Note · Distributed Systems, Caching · ~35 min_

## What it covers
The classic "design bit.ly" question. The baseline design is table stakes. The real substance is in the follow-ups: hot keys, cache invalidation, separating OLTP from analytics, and CAP trade-offs under write pressure.

## Core ideas to own
- Estimate first. Example: 100M new links a month is about 40 writes/s. At 100:1 read:write that's about 4k reads/s average, with 10× peaks. ~500 B per row means ~3 TB over 5 years (6B links) and ~6 TB over 10 years. Reads dominate, so caching is the design.
- Code generation:
  - Base62 of a counter: 7 chars gives 62⁷ ≈ 3.5 trillion codes. Left-pad to 7, or small ids come out shorter.
  - Avoid one global sequence. Each node leases ID ranges (for example, 1000 at a time).
  - Sequential codes are enumerable. Scramble them with a bijective permutation if that matters.
  - Hash or random codes need a unique constraint plus retry on collision.
- Redirect status:
  - Cache headers decide, not the code alone. `301`/`308` without `Cache-Control` are cached heuristically by browsers: cheap, but later clicks never reach you and the target can't change.
  - `301` or `302` with `no-store` sends every click to you; a short `private, max-age` trades a few repeat clicks for load. Real shorteners send 301 with headers (TinyURL `no-store`, Bitly `max-age=90`, checked 2026-10-28).
- Read path: CDN/edge plus Redis plus the DB. Link popularity is Zipf-like, so a small cache gets a high hit ratio. Cache negative lookups for unknown codes.
- Hot viral link: a local in-process L1 cache, or replicate the key, so one Redis shard doesn't melt.
- Analytics off the hot path: the redirect emits an event to a queue/stream, and aggregation lands in an OLAP store (ClickHouse etc.). Never `UPDATE clicks = clicks + 1` per redirect.
- Storage is a simple key-value lookup by code, which shards trivially by code.
- Custom aliases need uniqueness (strongly consistent on that key). Redirect reads can tolerate staleness.
- Deletes and expiry must invalidate caches (or use short TTLs). Abuse: scan target URLs for malware and phishing.

## Classic traps interviewers probe
- A single DB sequence as a bottleneck and single point of failure.
- Synchronous click counting in the redirect.
- Ignoring hash collisions.
- Picking 301 or 302 without discussing `Cache-Control` and analytics.
- Forgetting cache invalidation on delete.

## How to test your understanding here
1. Self-quiz
   1. How many 7-char base62 codes exist, and how long do they last at 40/s?
   2. How do several app nodes generate unique codes without coordinating per request?
   3. 301 or 302 for a product that sells analytics?
   4. A link goes viral at 500k rps. What breaks and how do you fix it?
   5. Where do click counts live?
   <details><summary>Answers</summary>

   1. About 3.5×10¹². At 40/s that's thousands of years.
   2. Range leasing: each node atomically takes a block of IDs from a central counter and hands them out locally.
   3. Either, as long as the response carries `Cache-Control: no-store` (or `private, max-age=0`), so every click comes back to you. A bare 301 is the wrong answer: browsers cache it heuristically and stop asking.
   4. The cache shard holding the key gets saturated. Add an in-process L1 cache with a short TTL, CDN caching of the redirect, or key replication.
   5. Redirect → async event → stream → OLAP aggregation. Never in the OLTP row.
   </details>
2. Hands-on: in Go and Postgres, create `id_ranges(name, next bigint)`.
   - 3 goroutine "nodes" each lease 1000 IDs with `UPDATE ... SET next = next + 1000 RETURNING next`.
   - Generate 1M base62 codes and assert no duplicates.
   - Simulate Zipf-distributed lookups (`rand.NewZipf`) against an LRU sized to 1% of the keys (stdlib `container/list` + map). Measured 2026-10-28 on go1.27.1 with seed 1 and 5M lookups: 60.4% at s=1.01, 75.6% at s=1.1, 98.9% at s=1.5.

## Links to practice items
- Blueprints: Short Links Service
- Review Room: Put category listings behind Redis
- Incident Drills: Vanishing Clicks
- Field Notes: Caching at Scale (37)
