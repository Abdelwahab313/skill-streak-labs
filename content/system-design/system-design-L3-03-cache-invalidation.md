---
lesson: system-design-L3-03-cache-invalidation
title: Cache strategies & invalidation
skill: system-design
track: caching
level: L3
status: verified
version-pin: "none (Nishtala et al., NSDI'13; Redis eviction docs, 2026-09-18)"
question-count: 12
updated: 2026-09-26
---

## system-design-L3-03-cache-invalidation-q01

```yaml
id: system-design-L3-03-cache-invalidation-q01
format: mcq
difficulty: 3
tags: [cache-aside, invalidation]
source: https://www.usenix.org/system/files/conference/nsdi13/nsdi13-final170_update.pdf
last-verified: 2026-09-26
status: verified
```

### Stem

In a look-aside (cache-aside) architecture, Facebook's web servers
*delete* the memcache key after a database write instead of *setting* the
new value into the cache. What makes delete the safer invalidation
primitive?

### Options

- A) Deletes propagate through memcached to every replica of the key,
  while sets only reach the one server the client happens to contact
- B) Deletes are faster for memcached to execute than sets
- C) Sets would require the web server to hold the full object in memory
- D) Deletes are idempotent and order-independent; concurrent sets can
  interleave and leave the cache holding an older value forever

### Answer

D

### Why

Two racing set-after-write operations can apply out of order, persisting
the older value with no TTL rescue; a delete only removes, so repeating
or reordering deletes still converges to "next reader refills from the
database" (Scaling Memcache at Facebook, §2: demand-filled look-aside
cache with delete-on-write).

### Why not

- A) Memcached has no replica propagation; fan-out is the client's
  problem in both cases.
- B) Command cost is negligible either way; correctness, not speed,
  drives the choice.
- C) The writer just wrote the object — it has the value; size isn't the
  constraint.

## system-design-L3-03-cache-invalidation-q02

```yaml
id: system-design-L3-03-cache-invalidation-q02
format: what-breaks
difficulty: 3
tags: [thundering-herd, cache-miss]
source: https://www.usenix.org/system/files/conference/nsdi13/nsdi13-final170_update.pdf
last-verified: 2026-09-26
status: verified
```

### Stem

A product page's cache entry serves 20,000 reads/second. A price update
invalidates it. There is no request coalescing.

### Scenario

The instant after the invalidation, what happens to the database?

### Options

- A) The database receives exactly one refill query — the cache notices
  the concurrent misses and serializes the rest behind the first reader's
  fetch
- B) Reads fail fast with errors until the cache is repopulated
- C) Readers block inside the cache until one writer refills the entry
- D) Thousands of concurrent readers miss simultaneously and all issue
  the same expensive query — a thundering herd that can tip the database
  over

### Answer

D

### Why

A look-aside cache has no built-in coalescing: every miss independently
falls through to the backing store, so a hot key's entire read rate lands
on the database at once. Facebook's fix is leases — the server hands out
a refill token for a key at a limited rate and tells other clients to
retry shortly, so one request regenerates the value (NSDI'13 §3.2.1).

### Why not

- A) Serializing refills is exactly the *lease/single-flight* feature the
  scenario says is absent.
- B) Misses aren't errors; clients proceed to the database — that's the
  problem.
- C) Plain memcached has no blocking read-through semantics.

## system-design-L3-03-cache-invalidation-q03

```yaml
id: system-design-L3-03-cache-invalidation-q03
format: mcq
difficulty: 4
tags: [stale-set, race-conditions]
source: https://www.usenix.org/system/files/conference/nsdi13/nsdi13-final170_update.pdf
last-verified: 2026-09-26
status: verified
```

### Stem

Client A misses on key K, reads value v1 from the database. Meanwhile
client B writes v2 to the database and deletes K from the cache. Then A
sets K=v1. The key has no TTL. What state results, and how do memcache
leases prevent it?

### Options

- A) K holds v2 because sets always win over concurrent deletes
- B) K holds stale v1 indefinitely; with leases, B's delete invalidates
  the token A got at miss time, so A's set is refused
- C) K alternates between v1 and v2 until the next write
- D) K is empty, because A's set fails a version check by default —
  memcached compares the value's timestamp against the delete's

### Answer

B

### Why

The set-after-delete interleaving is the canonical *stale set*: without
versioning the cache accepts A's outdated value, and with no TTL nothing
ever corrects it. A lease is a per-key 64-bit token issued on miss and
invalidated by any delete; the cache verifies the token on set, so A's
write is rejected — load-link/store-conditional semantics (NSDI'13
§3.2.1).

### Why not

- A) The delete happened *before* A's set; last operation wins, and the
  last operation is the stale set.
- C) Nothing re-executes; the state is stable and silently wrong, which
  is what makes stale sets dangerous.
- D) Plain memcached sets are unconditional — version checks exist only
  with leases/CAS.

## system-design-L3-03-cache-invalidation-q04

```yaml
id: system-design-L3-03-cache-invalidation-q04
format: fill-blank
difficulty: 3
tags: [hit-rate, metrics]
source: https://redis.io/docs/latest/develop/reference/eviction/
last-verified: 2026-09-26
status: verified
```

### Stem

Complete the cache hit-rate formula using the two counters Redis exposes
in `INFO stats`.

### Code

```
hit_rate_% = keyspace_hits / (keyspace_hits + ____) * 100
```

### Answer

`keyspace_misses`

### Why

Hit rate is hits over total lookups; Redis counts a successful key fetch
as `keyspace_hits` and a requested-but-absent key as `keyspace_misses`
(including `EXISTS` on a missing key). A falling hit rate with high
`evicted_keys` points at a wrong eviction policy or undersized cache —
the two counters are the entry point of that diagnosis.

## system-design-L3-03-cache-invalidation-q05

```yaml
id: system-design-L3-03-cache-invalidation-q05
format: cloze-config
difficulty: 3
tags: [eviction-policy, redis]
source: https://redis.io/docs/latest/develop/reference/eviction/
last-verified: 2026-09-26
status: verified
```

### Stem

A Redis instance is a pure cache (every key is re-creatable from the
database; keys are not given TTLs). Fill in the eviction policy that
evicts the least recently used key from the whole keyspace when
`maxmemory` is reached.

### Config

```
maxmemory 2gb
maxmemory-policy ____
```

### Answer

`allkeys-lru`

### Why

`allkeys-*` policies consider every key; `volatile-*` policies only
consider keys with a TTL, and with no TTLs set they degrade to
`noeviction`. For a hot-subset access pattern, the Redis docs recommend
`allkeys-lru` as the default choice; it also saves the per-key memory an
`expire` would cost.

## system-design-L3-03-cache-invalidation-q06

```yaml
id: system-design-L3-03-cache-invalidation-q06
format: what-breaks
difficulty: 4
tags: [eviction-policy, noeviction]
source: https://redis.io/docs/latest/develop/reference/eviction/
last-verified: 2026-09-26
status: verified
```

### Stem

A session cache runs with `maxmemory 4gb` and `maxmemory-policy
volatile-lru`. A refactor switches session writes from `SETEX` to plain
`SET`, dropping the TTL argument.

### Scenario

Weeks later, memory reaches 4 GB. What breaks?

### Options

- A) Redis falls back to evicting random keys across the keyspace
- B) Redis swaps cold keys to disk and slows down
- C) Redis evicts the oldest sessions by creation time
- D) Write commands start returning errors: with no TTL'd keys to evict,
  volatile-lru behaves like noeviction

### Answer

D

### Why

`volatile-*` policies can only evict keys that carry an expiration; the
docs state they "behave like noeviction if no keys have an associated
expiration", and noeviction rejects commands that add data once
`maxmemory` is hit. The failure is delayed and deployment-triggered —
the classic silent-config landmine.

### Why not

- A) Falling back to `allkeys-random` would be a different configured
  policy, not automatic behavior.
- B) OSS Redis doesn't page values to disk under maxmemory pressure.
- C) Creation-time eviction isn't a Redis policy at all (LRU/LFU/LRM/TTL
  variants only).

## system-design-L3-03-cache-invalidation-q07

```yaml
id: system-design-L3-03-cache-invalidation-q07
format: mcq
difficulty: 3
tags: [write-strategies, durability]
source: https://www.usenix.org/system/files/conference/nsdi13/nsdi13-final170_update.pdf
last-verified: 2026-09-26
status: verified
```

### Stem

A team considers write-back (write-behind) caching — acknowledge writes
after updating only the cache, flushing to the database asynchronously —
to cut write latency. What is the specific risk they accept?

### Options

- A) Acknowledged writes are lost if the cache node dies before its dirty
  entries are flushed to the database
- B) Cache hit rate drops because dirty entries cannot be read
- C) The database sees higher write amplification than direct writes
- D) Reads become slower because they must check both cache and database

### Answer

A

### Why

In write-back, the cache is temporarily the only holder of acknowledged
data; its loss window equals the flush lag. That's why look-aside
deployments like Facebook's keep the database authoritative and treat
the cache as demand-filled and disposable — cache node death costs hit
rate, not data (NSDI'13 §2).

### Why not

- B) Dirty entries are readable; that's a non-existent limitation.
- C) Batching flushes usually *reduces* database write load — the
  opposite direction.
- D) Reads in write-back hit the cache first as usual; no double-check is
  implied.

## system-design-L3-03-cache-invalidation-q08

```yaml
id: system-design-L3-03-cache-invalidation-q08
format: what-breaks
difficulty: 3
tags: [ttl-expiry, synchronized-expiry]
source: https://www.usenix.org/system/files/conference/nsdi13/nsdi13-final170_update.pdf
last-verified: 2026-09-26
status: verified
```

### Stem

A nightly job at 03:00 warms a catalog cache by writing 2 million keys,
each with exactly `TTL=86400`.

### Scenario

What does the database experience at 03:00 the next day?

### Options

- A) A synchronized expiry wave: the whole working set misses within the
  same seconds, sending a coordinated miss storm at the database
- B) Hit rate degrades linearly through the following day
- C) Nothing unusual — expirations are processed lazily one key at a time
  as each is touched, so the misses trickle out over the whole day
- D) The cache refuses new writes while it purges expired keys

### Answer

A

### Why

Identical TTLs written in one batch expire in one instant, converting the
day's cache hit rate into a single burst of misses — a self-scheduled
thundering herd. Standard fix: add random jitter to TTLs (e.g., 86400 ±
a few thousand seconds) so expiry decorrelates, and coalesce refills for
keys hot enough to herd (cf. NSDI'13 leases for herd suppression).

### Why not

- B) The degradation is a step function at the synchronized instant, not
  a gradual slope.
- C) Expiry *processing* may be lazy, but reads after the deadline all
  miss regardless of purge mechanics.
- D) Purging doesn't block writes in any mainstream cache.

## system-design-L3-03-cache-invalidation-q09

```yaml
id: system-design-L3-03-cache-invalidation-q09
format: order-steps
difficulty: 3
tags: [cache-aside, write-path]
source: https://www.usenix.org/system/files/conference/nsdi13/nsdi13-final170_update.pdf
last-verified: 2026-09-26
status: verified
```

### Stem

Order the steps of a correct look-aside write path (the memcache
pattern) for updating a user's display name.

### Steps

- A) Receive the write request at the application server
- B) Commit the update to the authoritative database
- C) Delete (invalidate) the corresponding cache key
- D) A later reader misses on the key
- E) That reader fetches fresh data from the database and populates the
  cache

### Answer

A, B, C, D, E

### Why

Invalidation follows the database commit — deleting first opens a window
where a concurrent reader re-caches the *old* value after your delete
but before your commit, resurrecting stale data. Demand-fill by the next
reader (rather than writer-populates) keeps the cache holding only data
somebody actually reads (NSDI'13 §2, look-aside with delete-after-write).

## system-design-L3-03-cache-invalidation-q10

```yaml
id: system-design-L3-03-cache-invalidation-q10
format: mcq
difficulty: 4
tags: [lru-approximation, eviction-policy]
source: https://redis.io/docs/latest/develop/reference/eviction/
last-verified: 2026-09-26
status: verified
```

### Stem

Redis implements LRU by sampling a handful of keys (`maxmemory-samples`,
default 5) and evicting the least-recently-used among the sample, rather
than maintaining exact global LRU order. What motivates this design?

### Options

- A) The sampling exists to spread evictions evenly across the keyspace,
  so no single hash slot loses a disproportionate share of its keys
  during sustained memory pressure
- B) Exact LRU needs extra memory per key plus a maintained global
  ordering; sampling approximates it closely for power-law access
  patterns at a fraction of the cost
- C) Sampling produces strictly better hit rates than exact LRU
- D) Exact LRU is impossible in a single-threaded server

### Answer

B

### Why

The Redis docs state true LRU "costs more memory" while the sampled
approximation is "virtually equivalent" for realistic workloads; raising
`maxmemory-samples` to 10 approaches true LRU at some CPU cost. It's a
classic accuracy-for-overhead trade in cache metadata.

### Why not

- A) Eviction fairness isn't a goal; recency estimation is.
- C) The approximation is at best equivalent — docs claim near-parity,
  not superiority.
- D) Single-threaded execution makes exact LRU *easier* (no
  synchronization), not impossible.

## system-design-L3-03-cache-invalidation-q11

```yaml
id: system-design-L3-03-cache-invalidation-q11
format: what-breaks
difficulty: 4
tags: [replication-lag, stale-refill]
source: https://www.usenix.org/system/files/conference/nsdi13/nsdi13-final170_update.pdf
last-verified: 2026-09-26
status: verified
```

### Stem

A read-heavy service invalidates cache keys immediately after writing to
the database primary. Cache refills, however, read from asynchronous
read replicas that lag the primary by up to 2 seconds.

### Scenario

A user updates their profile, the key is invalidated, and the same user
reloads the page 100 ms later. What breaks?

### Options

- A) The refill blocks until the replica catches up to the primary
- B) The reload fails with a consistency error
- C) The refill reads the *old* profile from a lagging replica and
  re-caches stale data — the invalidation is undone by its own refill
- D) The cache rejects the refill, because it timestamps the delete and
  refuses any set whose value was read before the invalidation happened

### Answer

C

### Why

Invalidation only removes the entry; the refill's freshness depends on
where it reads from, and an async replica can serve the pre-write value,
re-installing staleness that may outlive the lag by hours if the key
isn't written again. Facebook's remote-marker mechanism exists for this
exact shape: a marker set at invalidation time redirects the next read
to the authoritative region until replication catches up (NSDI'13 §5).

### Why not

- A) Replicas don't block reads on catch-up; serving stale data is their
  contract.
- B) No component detects the inconsistency — it's silent, which is the
  point.
- D) Plain caches don't version values against deletes (that's what
  leases/markers add).

## system-design-L3-03-cache-invalidation-q12

```yaml
id: system-design-L3-03-cache-invalidation-q12
format: mcq
difficulty: 4
tags: [leases, request-coalescing]
source: https://www.usenix.org/system/files/conference/nsdi13/nsdi13-final170_update.pdf
last-verified: 2026-09-26
status: verified
```

### Stem

With memcache leases in herd-suppression mode, a hot key is invalidated
while thousands of gets per second arrive for it. Describe the traffic
that reaches the database.

### Options

- A) One query per application server, since lease tokens are granted per
  server — each web tier host independently earns the right to refill and
  issues its own database read for the key
- B) A steady 10 queries/second until the key is set
- C) Roughly one query: the first miss gets a lease token (issued at a
  limited per-key rate, ~once per 10 s); other clients are told to retry
  shortly and typically hit the refilled cache
- D) Zero queries: the lease holder serves the old value to everyone

### Answer

C

### Why

Memcached rate-limits lease-token issuance per key; non-holders receive a
back-off notification instead of a token, and since the holder usually
sets the value within milliseconds, retries land as cache hits (NSDI'13
§3.2.1 — leases cut peak DB query rate dramatically in Facebook's
reported results). For latency-tolerant callers there's a variant:
serve slightly stale data instead of waiting.

### Why not

- A) Tokens are issued per key by the memcached server, not per client
  host.
- B) Confuses the token-rate window (one per ~10 s) with a sustained
  query stream.
- D) The old value was just invalidated; someone must regenerate it —
  exactly one someone.
