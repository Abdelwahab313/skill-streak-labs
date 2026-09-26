---
lesson: system-design-L1-04-caching-intro
title: Caching intro
skill: system-design
track: caching
level: L1
status: verified
version-pin: none
question-count: 12
updated: 2026-09-26
---

## system-design-L1-04-caching-intro-q01

```yaml
id: system-design-L1-04-caching-intro-q01
skill: system-design
level: L1
lesson: system-design-L1-04-caching-intro
format: mcq
difficulty: 1
tags: [cache-aside, lazy-loading, read-path]
source: https://docs.aws.amazon.com/AmazonElastiCache/latest/dg/Strategies.html
last-verified: 2026-09-26
status: verified
```

### Stem

In the cache-aside (lazy loading) pattern, what happens on a cache miss?

### Options

- A) The application reads from the database, writes the result into the
  cache, and returns it
- B) The application returns empty and retries later
- C) The cache itself notices the miss and fetches the value from the
  database transparently before answering
- D) The request fails until an operator warms the cache

### Answer

A

### Why

In cache-aside the *application* owns the flow: ask cache → null → query
database → populate cache → return. The cache is a passive key-value store;
this is why only data that is actually requested ever gets cached.

### Why not

- B) The database is right there; returning empty would turn every miss into
  a user-visible failure.
- C) A cache that fetches on its own is a read-through cache — a different
  pattern requiring cache-side loader logic.
- D) Lazy loading needs no warming; misses self-heal by populating.

## system-design-L1-04-caching-intro-q02

```yaml
id: system-design-L1-04-caching-intro-q02
skill: system-design
level: L1
lesson: system-design-L1-04-caching-intro
format: mcq
difficulty: 2
tags: [lazy-loading, staleness]
source: https://docs.aws.amazon.com/AmazonElastiCache/latest/dg/Strategies.html
last-verified: 2026-09-26
status: verified
```

### Stem

With pure lazy loading (no TTL, no write-through), what happens in the cache
when a row is updated in the database?

### Options

- A) The cache entry is deleted by the next read
- B) The cache entry is refreshed automatically — the database pushes the
  new value into the cache as part of committing the update
- C) The cache blocks reads of that key until it re-fetches
- D) Nothing — the cache keeps serving the old value until the key is
  evicted or explicitly invalidated

### Answer

D

### Why

Lazy loading only writes to the cache on a miss; database updates don't
touch it, so cached copies go stale silently. That's the pattern's
documented weakness, and why it's paired with TTLs or write-through — the
staleness window must be bounded deliberately.

### Why not

- A) A read that finds the key is a *hit* — it returns the stale value; hits
  never trigger re-fetch.
- B) There is no database→cache channel unless you build one (CDC,
  write-through).
- C) Caches don't know the underlying data changed, so they have no reason
  to block.

## system-design-L1-04-caching-intro-q03

```yaml
id: system-design-L1-04-caching-intro-q03
skill: system-design
level: L1
lesson: system-design-L1-04-caching-intro
format: mcq
difficulty: 2
tags: [write-through, cache-churn]
source: https://docs.aws.amazon.com/AmazonElastiCache/latest/dg/Strategies.html
last-verified: 2026-09-26
status: verified
```

### Stem

Write-through caching keeps the cache fresh by writing every database change
into the cache. What is its main storage-side drawback?

### Options

- A) The database stops being the source of truth
- B) The cache can no longer expire keys
- C) The cache fills with data that is written but never read
- D) Reads become slower than uncached reads

### Answer

C

### Why

Write-through mirrors *every* write into the cache, but most written data is
never read again — the ElastiCache guide calls this cache churn: wasted
memory holding cold entries. Adding a TTL is the documented mitigation, so
unread entries age out.

### Why not

- A) The database is still written on every change; the cache is a copy.
- B) TTLs work fine with write-through — they're the recommended companion.
- D) Reads still hit the cache at memory speed; the extra latency lands on
  the *write* path.

## system-design-L1-04-caching-intro-q04

```yaml
id: system-design-L1-04-caching-intro-q04
skill: system-design
level: L1
lesson: system-design-L1-04-caching-intro
format: cloze-config
difficulty: 2
tags: [redis, eviction, lru]
source: https://redis.io/docs/latest/develop/reference/eviction/
last-verified: 2026-09-26
status: verified
```

### Stem

Complete the redis.conf line so that when memory is full, Redis evicts the
least recently used keys considering *all* keys, not just those with a TTL.

### Config

```conf
maxmemory 2gb
maxmemory-policy ____
```

### Answer

`allkeys-lru`

Accepted variants: none (exact policy name)

### Why

`allkeys-lru` applies LRU eviction across the whole keyspace; Redis's docs
recommend it as the default choice when a hot subset of keys is accessed far
more than the rest (the usual Pareto-shaped cache workload). The
`volatile-*` policies would restrict eviction to keys with expirations.

## system-design-L1-04-caching-intro-q05

```yaml
id: system-design-L1-04-caching-intro-q05
skill: system-design
level: L1
lesson: system-design-L1-04-caching-intro
format: mcq
difficulty: 2
tags: [redis, eviction, volatile-policies]
source: https://redis.io/docs/latest/develop/reference/eviction/
last-verified: 2026-09-26
status: verified
```

### Stem

Redis is configured with `maxmemory-policy volatile-lru`, but the
application never sets TTLs on any key. Memory fills up. What happens on the
next write?

### Options

- A) The write is rejected with an error, as if the policy were noeviction
- B) Redis falls back to allkeys-lru silently
- C) The write succeeds by spilling to disk
- D) Redis evicts the oldest key by insertion time

### Answer

A

### Why

The `volatile-*` policies only consider keys that have an expiration set; the
Redis docs state they "behave like `noeviction` if no keys have an associated
expiration". No TTLs means no eviction candidates, so writes that need memory
fail — a config that looks safe until the day memory fills.

### Why not

- B) Redis never switches policies on its own; the configured policy simply
  finds nothing to evict.
- C) Redis is an in-memory store; maxmemory pressure never spills to disk.
- D) Insertion-order eviction isn't any Redis policy, and volatile-lru
  couldn't use it anyway with an empty candidate set.

## system-design-L1-04-caching-intro-q06

```yaml
id: system-design-L1-04-caching-intro-q06
skill: system-design
level: L1
lesson: system-design-L1-04-caching-intro
format: what-breaks
difficulty: 2
tags: [cold-cache, thundering-herd, node-failure]
source: https://docs.aws.amazon.com/AmazonElastiCache/latest/dg/Strategies.html
last-verified: 2026-09-26
status: verified
```

### Stem

A cache node that absorbs 95% of reads is replaced by an empty one. What
breaks in the minutes that follow?

### Scenario

A product API serves 20,000 reads/s; 95% hit a cache in front of a database
sized for roughly 2,000 reads/s. The cache node fails and is replaced by a
new, empty node.

### Options

- A) The new node notices it is empty and restores the failed node's working
  set from the database automatically before accepting any traffic
- B) Nearly all reads miss and fall through to the database at ~10x its
  capacity — latency spikes and the database may fall over
- C) Nothing — caches are a pure optimization with no failure impact
- D) Reads fail outright, since the keys no longer exist anywhere

### Answer

B

### Why

With lazy loading, an empty node means every read is a miss until the
working set repopulates — and each miss is a database query. The database was
sized assuming the cache absorbs 95%, so a cold cache multiplies its load
~20x for the hot window. Sizing the database (or request-coalescing/warming
strategy) for the cold-cache case is part of the design, not an afterthought.

### Why not

- A) The cache doesn't know what was hot; repopulation happens miss by miss
  via the application.
- C) "Cache as pure optimization" is true only if the backend can survive
  the miss storm — here it can't.
- D) The database still holds everything; availability isn't lost, headroom
  is.

## system-design-L1-04-caching-intro-q07

```yaml
id: system-design-L1-04-caching-intro-q07
skill: system-design
level: L1
lesson: system-design-L1-04-caching-intro
format: what-breaks
difficulty: 2
tags: [ttl, staleness, invalidation]
source: https://docs.aws.amazon.com/AmazonElastiCache/latest/dg/Strategies.html
last-verified: 2026-09-26
status: verified
```

### Stem

Prices are cached with a 24-hour TTL and no invalidation on update. A
mispriced item is corrected in the database. What breaks?

### Scenario

An e-commerce site caches product prices (cache-aside, TTL 24h). Support
fixes a product listed at $5 instead of $50 directly in the database at
09:00.

### Options

- A) The cache detects the conflicting value and serves both
- B) The fix propagates within seconds, because a database write resets the
  TTL on the corresponding cache entry and forces a refresh
- C) Only logged-in users see the stale price
- D) Customers can keep buying at $5 for up to 24 hours — the cached price
  survives until its TTL expires

### Answer

D

### Why

TTL bounds staleness — it doesn't eliminate it. An entry cached at 08:59
serves the old price until ~08:59 next day unless something deletes it.
Data whose staleness costs money needs explicit invalidation (or
write-through) on update, with TTL as the backstop; TTL-only is fine for
data that merely *prefers* freshness.

### Why not

- A) Caches store one value per key; there's no conflict detection.
- B) A database write doesn't touch the cache in cache-aside; nothing resets
  the TTL.
- C) Cache entries are shared; authentication doesn't partition them (unless
  keys include the user).

## system-design-L1-04-caching-intro-q08

```yaml
id: system-design-L1-04-caching-intro-q08
skill: system-design
level: L1
lesson: system-design-L1-04-caching-intro
format: mcq
difficulty: 1
tags: [hit-rate, metrics, redis]
source: https://redis.io/docs/latest/develop/reference/eviction/
last-verified: 2026-09-26
status: verified
```

### Stem

Redis `INFO stats` shows `keyspace_hits: 900000` and
`keyspace_misses: 100000`. What is the cache hit rate?

### Options

- A) 900%
- B) 90%
- C) 10%
- D) It cannot be computed from these two numbers

### Answer

B

### Why

Hit rate = hits / (hits + misses) = 900,000 / 1,000,000 = 90%. It's the
first number to check when a cache "isn't helping": a low rate points at the
wrong eviction policy, too-small memory, too-short TTLs, or uncacheable
access patterns.

### Why not

- A) Forgetting to add misses to the denominator produces nonsense ratios.
- C) 10% is the *miss* rate — swapping them inverts every conclusion drawn
  from it.
- D) These two counters are exactly the standard formula's inputs (per the
  Redis docs).

## system-design-L1-04-caching-intro-q09

```yaml
id: system-design-L1-04-caching-intro-q09
skill: system-design
level: L1
lesson: system-design-L1-04-caching-intro
format: order-steps
difficulty: 1
tags: [cache-aside, read-path]
source: https://docs.aws.amazon.com/AmazonElastiCache/latest/dg/Strategies.html
last-verified: 2026-09-26
status: verified
```

### Stem

Order the steps of a cache-aside read that misses.

### Steps

- A) Application queries the database
- B) Application requests the key from the cache
- C) Application writes the fetched value into the cache
- D) Cache returns null (miss)
- E) Application returns the value to the caller

### Answer

B, D, A, C, E

### Why

Cache first, database on miss, then *populate before returning* so the next
reader hits. Skipping step C is a classic bug: everything works, but the hit
rate stays at zero and nobody notices until the database load graph does.

## system-design-L1-04-caching-intro-q10

```yaml
id: system-design-L1-04-caching-intro-q10
skill: system-design
level: L1
lesson: system-design-L1-04-caching-intro
format: what-breaks
difficulty: 2
tags: [maxmemory, noeviction, write-failures]
source: https://redis.io/docs/latest/develop/reference/eviction/
last-verified: 2026-09-26
status: verified
```

### Stem

A Redis cache runs with the `noeviction` policy. Traffic grows and memory
reaches `maxmemory`. What breaks?

### Scenario

Redis (`maxmemory 4gb`, `maxmemory-policy noeviction`) backs a session and
cache layer. The dataset grows past 4 GB during a marketing campaign.

### Options

- A) Writes are queued in an in-memory buffer and applied in arrival order
  whenever expiring keys free up enough space below `maxmemory`
- B) Redis crashes and loses all keys
- C) Commands that add data start returning errors; reads keep working —
  session creation and cache fills fail app-wide
- D) Redis silently drops the oldest keys

### Answer

C

### Why

Under `noeviction`, Redis refuses commands that would grow the dataset once
`maxmemory` is hit while read commands continue to work. For a cache/session
store that means every new login or cache fill errors — an outage shaped
like "reads fine, writes failing". Caches should run an eviction policy;
`noeviction` is for datasets you can't afford to lose implicitly.

### Why not

- A) There's no write queue; the memory ceiling is enforced immediately.
- B) Redis stays up and serves existing data; failure is per-command.
- D) Dropping old keys is what eviction policies do — noeviction is the
  explicit opt-out.

## system-design-L1-04-caching-intro-q11

```yaml
id: system-design-L1-04-caching-intro-q11
skill: system-design
level: L1
lesson: system-design-L1-04-caching-intro
format: order-steps
difficulty: 2
tags: [write-through, write-path]
source: https://docs.aws.amazon.com/AmazonElastiCache/latest/dg/Strategies.html
last-verified: 2026-09-26
status: verified
```

### Stem

Order the steps of an update in a write-through cache, followed by the read
that benefits from it.

### Steps

- A) Application writes the new value to the database
- B) A later read requests the key from the cache
- C) Application writes the same value into the cache
- D) Cache returns the fresh value — a hit, no database trip
- E) Application acknowledges the update to the caller

### Answer

A, C, E, B, D

### Why

Write-through pays two writes up front (database, then cache — per the
ElastiCache pseudocode) so subsequent reads are fresh hits. The
acknowledgment comes after both writes, which is exactly where the pattern's
extra write latency lives.

## system-design-L1-04-caching-intro-q12

```yaml
id: system-design-L1-04-caching-intro-q12
skill: system-design
level: L1
lesson: system-design-L1-04-caching-intro
format: what-breaks
difficulty: 2
tags: [shared-cache, private-data, cache-keys]
source: https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Cache-Control
last-verified: 2026-09-26
status: verified
```

### Stem

Personalized responses are stored in a cache shared by all users, keyed only
by URL. What breaks?

### Scenario

`GET /api/me/dashboard` returns user-specific data. A caching layer shared
across users stores responses keyed by path alone, and the response headers
mark it cacheable for everyone (`Cache-Control: public, max-age=300`).

### Options

- A) Each user gets a private copy automatically because they authenticate
- B) The cache refuses to store authenticated responses in all cases
- C) User A's dashboard is served to user B — a data leak, not just a bug
- D) Responses are cached but always expire instantly

### Answer

C

### Why

A shared cache keyed by URL cannot distinguish users; the first user's
response becomes everyone's response for 5 minutes. Per-user responses must
either be marked `private` (only the browser may store them) or the cache
key must include the user identity. This class of bug ships quietly and
surfaces as a security incident.

### Why not

- A) Authentication protects the origin request; it does not partition a
  cache that ignores it in its key.
- B) Shared caches must not store responses to requests that carry
  `Authorization` by default, but `public` explicitly lifts that restriction
  — which is the trap here.
- D) `max-age=300` keeps entries fresh for 5 minutes; nothing forces expiry.
