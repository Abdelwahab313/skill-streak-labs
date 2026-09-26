---
lesson: system-design-L4-03-hot-keys
title: Hot keys & skew mitigation
skill: system-design
track: caching
level: L4
status: verified
version-pin: none
question-count: 12
updated: 2026-09-26
---

## system-design-L4-03-hot-keys-q01

```yaml
id: system-design-L4-03-hot-keys-q01
format: mcq
difficulty: 4
tags: [hot-key, skew, celebrity-problem]
source: https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/bp-partition-key-design.html
last-verified: 2026-09-26
status: verified
```

### Stem

A well-sharded store distributes keys evenly, yet one shard runs at
100% while others idle. The shard count is doubled — nothing improves.
Why?

### Options

- A) The load is concentrated on a single key (or a few), and one key
  cannot be split by adding shards — key-level skew is invisible to
  key-*space* partitioning
- B) The hash function is biased toward that shard's range and needs
  replacing — once keys are rehashed with a better-distributed function,
  the hot shard's traffic spreads across the doubled fleet
- C) The idle shards are misconfigured
- D) Doubling shards requires doubling replicas first

### Answer

A

### Why

Sharding distributes *keys*; it is powerless when traffic concentrates
on one key — a celebrity's profile, a viral post, a global counter.
Whatever the shard count, that key hashes to exactly one place. This
is the diagnostic signature of a hot key: per-shard imbalance that
resharding cannot fix, requiring key-level techniques (replication of
the value, splitting the key, caching in front) instead of more
partitions.

### Why not

- B) A biased hash skews *many* keys' placement; the signature here —
  resistant to shard doubling — points at one key's traffic.
- C) Idle shards receiving few requests are behaving correctly given
  where the traffic is addressed.
- D) Replica count is orthogonal to shard-count changes.

## system-design-L4-03-hot-keys-q02

```yaml
id: system-design-L4-03-hot-keys-q02
format: mcq
difficulty: 4
tags: [zipf, skew-statistics]
source: https://www.usenix.org/system/files/conference/nsdi13/nsdi13-final170_update.pdf
last-verified: 2026-09-26
status: verified
```

### Stem

Why does real-world access skew (Zipf-like popularity distributions)
make small caches disproportionately effective — and hot keys
inevitable?

### Options

- A) Zipf distributions make all keys equally likely, favoring large
  caches
- B) In a Zipf-like distribution a tiny fraction of keys receives most
  accesses, so caching that head yields high hit ratios — and the same
  concentration guarantees some keys are orders of magnitude hotter
  than the median
- C) Zipf behavior means caches must be as large as the dataset — the
  long tail holds nearly all distinct keys, so any cache smaller than the
  full keyspace misses constantly and the popularity of the head never
  compensates for those misses
- D) Skew only appears in social networks, not other workloads

### Answer

B

### Why

Zipfian popularity (frequency ∝ 1/rank^s) is the empirically observed
shape of web, social, and CDN workloads — Facebook's memcache paper
analyzes exactly such skewed key popularity. The head/tail asymmetry
cuts both ways: a cache holding 1% of keys can absorb a majority of
reads, while the top-ranked keys individually exceed any single
server's capacity. Hot-key engineering is what happens where the head
of the curve meets per-node limits.

### Why not

- A) Uniform access is the *absence* of Zipf behavior.
- C) The opposite: skew is why small caches work at all.
- D) Search terms, product views, DNS names, and word frequencies all
  exhibit it — the pattern is near-universal.

## system-design-L4-03-hot-keys-q03

```yaml
id: system-design-L4-03-hot-keys-q03
format: what-breaks
difficulty: 4
tags: [write-sharding, counter-splitting, aggregation]
source: https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/bp-partition-key-sharding.html
last-verified: 2026-09-26
status: verified
```

### Stem

A live-video platform keeps one "viewer_count:stream123" counter that
every join/leave increments. A stream hits 5 million concurrent
viewers. What breaks, and what is the standard mitigation?

### Scenario

All increments target the single counter key, which lives on one
partition. The partition's write throughput ceiling is a small
fraction of the increment rate. The displayed count may lag by a few
seconds without harm.

### Options

- A) The counter overflows its integer type
- B) The single key's partition saturates and increments
  throttle/queue — fixed by write sharding: split the counter into N
  sub-keys (`viewer_count:stream123:{0..N-1}`), increment one at
  random, and sum the N sub-keys on read
- C) Increments must be moved into a single serialized writer process that
  owns the counter — funneling every join/leave event for the stream
  through one ordered queue removes contention on the key and keeps the
  displayed count exact
- D) The mitigation is a longer TTL on the counter

### Answer

B

### Why

A counter is the purest hot key: contention is on one item, so the fix
is to *make it many items* — DynamoDB's write-sharding guidance
formalizes the suffix-and-scatter pattern. Reads pay a small
aggregation cost (N gets, or a periodically materialized sum), which
the "few seconds of lag is fine" requirement explicitly permits. The
general principle: trade read-time aggregation for write-time
parallelism when writes are the bottleneck and reads tolerate
approximation.

### Why not

- A) 5M fits comfortably in any 64-bit (or 32-bit) counter; the
  ceiling is partition throughput, not arithmetic.
- C) A single serialized writer is the bottleneck restated as
  architecture.
- D) TTLs govern expiry, irrelevant to write contention.

## system-design-L4-03-hot-keys-q04

```yaml
id: system-design-L4-03-hot-keys-q04
format: mcq
difficulty: 5
tags: [memcache-lease, thundering-herd, stale-sets]
source: https://www.usenix.org/system/files/conference/nsdi13/nsdi13-final170_update.pdf
last-verified: 2026-09-26
status: verified
```

### Stem

Facebook's memcache paper (NSDI 2013) introduces *leases*. Which two
problems does the lease mechanism address?

### Options

- A) Cache server crashes and cold restarts
- B) Memory fragmentation and eviction storms
- C) Thundering herds (only the lease-holding client regenerates a
  missing hot value while others wait or use stale data) and stale
  sets (the lease token lets the cache reject writes that were
  computed from outdated data after an invalidation)
- D) Network partitions between cache clusters (the lease records which
  cluster owns a key during a split) and slow warmup of new clusters
  (lease holders pre-fetch hot keys from a warm peer cluster before the
  new one accepts any production traffic)

### Answer

C

### Why

On a miss, memcache hands the client a lease token; other clients
missing the same key soon after are told to wait briefly instead of
all stampeding the database — collapsing the herd to one regeneration.
The same token is validated on set: if an invalidation arrived after
the lease was issued, the set is refused, preventing a stale value
(computed from pre-invalidation data) from being installed. One
mechanism, two classic cache races — the paper reports the peak database
query rate falling from 17K/s to 1.3K/s with leases.

### Why not

- A) Crash recovery is handled by separate machinery (gutter pools) in
  the paper.
- B) Memory management is slab-allocator territory, unrelated.
- D) Cross-cluster consistency uses invalidation pipelines (McSqueal),
  not leases.

## system-design-L4-03-hot-keys-q05

```yaml
id: system-design-L4-03-hot-keys-q05
format: what-breaks
difficulty: 4
tags: [cache-stampede, expiry, request-coalescing]
source: https://www.usenix.org/system/files/conference/nsdi13/nsdi13-final170_update.pdf
last-verified: 2026-09-26
status: verified
```

### Stem

A cached homepage fragment for a huge site expires every 60 seconds.
Regenerating it takes 800 ms of heavy database work. What breaks at
each expiry under 10,000 requests/second?

### Scenario

Cache clients use plain get-on-miss-then-set. Between expiry and the
first completed regeneration (~800 ms), every request misses.

### Options

- A) Requests fail with errors until the new value is cached
- B) Only the first request after expiry is slow; the rest wait
  automatically
- C) ~8,000 concurrent requests all miss and independently run the
  800 ms regeneration against the database — a self-inflicted
  thundering herd every minute; fixes include request coalescing/locks
  (one regenerator), serving stale while revalidating, or probabilistic
  early refresh
- D) The cache server crashes from too many sets

### Answer

C

### Why

Naive get-or-regenerate turns a hot key's expiry into a synchronized
stampede: the miss window (regeneration latency) times the request
rate gives the herd size, and 8,000 copies of a heavy query can take
the database down — making regeneration slower, widening the window,
recursively. The mitigations all collapse the herd to one worker:
per-key locks/leases, stale-while-revalidate semantics, or jittered
early recomputation so hot keys never expire "in public".

### Why not

- A) Requests succeed slowly (each regenerating); errors only start
  when the database buckles.
- B) "The rest wait" is precisely the coalescing behavior that must be
  *built* — plain caches don't do it.
- D) Thousands of sets of one value are trivial for the cache; the
  database absorbs the damage.

## system-design-L4-03-hot-keys-q06

```yaml
id: system-design-L4-03-hot-keys-q06
format: mcq
difficulty: 4
tags: [read-replication, hot-value-copies, local-cache]
source: https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/bp-partition-key-design.html
last-verified: 2026-09-26
status: verified
```

### Stem

A read-side hot key (a celebrity profile read 500k times/s, updated
rarely) overwhelms its cache shard. Which mitigation matches this
read-heavy, rarely-written profile?

### Options

- A) Replicate the value — client-local/in-process caches with short
  TTLs, or copies under N derived keys read at random — trading a
  bounded staleness window and N-fold invalidation for N-fold read
  capacity
- B) Moving the key to a bigger single server indefinitely
- C) Write sharding with read-time summation: split the profile into N
  sub-keys spread across cache shards, write each update to one of them
  at random, and assemble the full value by combining all N sub-keys on
  every read
- D) Disabling caching for that key so the database serves it

### Answer

A

### Why

Read-hot and write-hot keys take opposite cures. A rarely-written,
massively-read value is the ideal replication candidate: every extra
copy (a random-suffix cache key, a local in-process cache, an edge
cache) multiplies read capacity, and the rare writes make the
staleness/invalidation cost negligible. The knobs are TTL (staleness
bound) and copy count (capacity multiplier).

### Why not

- B) Vertical scaling buys one hardware generation of headroom and
  leaves a single point of failure — the viral ceiling remains.
- C) Sub-key summation is the *write*-contention fix (counters); this
  key's writes are rare.
- D) The database has strictly less read capacity than the cache tier
  being overwhelmed.

## system-design-L4-03-hot-keys-q07

```yaml
id: system-design-L4-03-hot-keys-q07
format: what-breaks
difficulty: 5
tags: [adaptive-capacity, dynamodb, throughput-limits]
source: https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/burst-adaptive-capacity.html
last-verified: 2026-09-26
status: verified
```

### Stem

A team reads that DynamoDB's adaptive capacity "automatically handles
hot partitions" and designs a table where one tenant id receives 40%
of all traffic. What still breaks?

### Scenario

DynamoDB adaptive capacity boosts a hot partition's share of the
table's provisioned throughput and can isolate frequently accessed
items. Hard per-partition ceilings still exist: 3,000 RCU and 1,000
WCU per partition (documented limits, checked 2026-09-19).

### Options

- A) Adaptive capacity works only on tables created before 2019
- B) The other tenants throttle because the hot one steals their
  capacity — adaptive capacity drains the table-level budget into the hot
  partition, so well-behaved tenants on other partitions see their
  provisioned throughput shrink and start receiving throttling errors
- C) Nothing — adaptive capacity removes all skew concerns
- D) The hot tenant's single partition key is still bounded by the
  per-partition maximums — adaptive capacity reallocates budget toward
  the hot partition but cannot push one key past the physical
  per-partition ceiling, so the tenant throttles at scale regardless

### Answer

D

### Why

Adaptive capacity solves *budget allocation* skew (a hot partition no
longer throttles while table-level capacity sits unused elsewhere),
but a single partition key maps to one partition's physical limits —
1,000 WCU / 3,000 RCU — and no reallocation exceeds them. Skew beyond
that needs schema-level fixes: sharded keys, item collections split
across partition keys, or a cache absorbing the reads. The general
lesson: platform auto-remediation raises the threshold where skew
hurts; it never repeals the per-key ceiling.

### Why not

- A) "Adaptive capacity is enabled automatically for every DynamoDB
  table" — the inverse of this claim.
- B) Isolation works the other way: adaptive capacity uses *unused*
  budget and can move the hot item to its own partition; well-behaved
  tenants are largely shielded.
- C) Vendor "handles hot partitions" claims are scoped to allocation,
  not physics — the limits page says so explicitly.

## system-design-L4-03-hot-keys-q08

```yaml
id: system-design-L4-03-hot-keys-q08
format: what-breaks
difficulty: 4
tags: [stream-processing, partition-skew, consumer-lag]
source: https://kafka.apache.org/43/design/design/
last-verified: 2026-09-26
status: verified
```

### Stem

A Kafka topic is partitioned by `user_id` so each user's events stay
ordered. One bot account produces 30% of all events. What breaks in
the consumer group?

### Scenario

The topic has 64 partitions and 64 consumers, one per partition.
Partition assignment is by hash of the key. Consumer processing is
CPU-bound per event.

### Options

- A) The producers block until the hot consumer catches up
- B) Kafka rebalances the hot partition's data across consumers
  automatically
- C) The bot's partition (and its one consumer) receives 30% of total
  volume while the other 63 share the rest — that consumer lags
  unboundedly, and because partition order must be preserved, no other
  consumer can help; per-key ordering has bound the hot key to a
  single processor
- D) The broker splits the hot partition into 20 new ones transparently

### Answer

C

### Why

Keyed partitioning is an ordering *contract*: all of a key's events go
to one partition, consumed by one group member at a time — so a hot
key serializes behind a single consumer no matter the fleet size.
Escapes all relax something: re-key on a finer grain (user+session),
special-case the known-hot key onto its own path, or drop per-key
ordering where the domain allows. Skew in the key distribution
translates directly into consumer lag skew — a thing to measure before
choosing the partition key.

### Why not

- A) Producers and consumers are decoupled by the log; producers
  happily deepen the lag.
- B) Rebalancing reassigns whole partitions; it cannot split one
  partition's stream among consumers.
- D) Increasing partition count is a manual, key-remapping operation —
  and the hot *key* still hashes to exactly one of them.

## system-design-L4-03-hot-keys-q09

```yaml
id: system-design-L4-03-hot-keys-q09
format: mcq
difficulty: 4
tags: [detection, monitoring, per-key-metrics]
source: https://redis.io/docs/latest/develop/tools/cli/
last-verified: 2026-09-26
status: verified
```

### Stem

Aggregate metrics for a cache fleet look healthy (p50 latency, total
QPS, hit ratio all normal), yet one application team reports
timeouts. Which measurement strategy exposes a hot-key problem?

### Options

- A) Raising the fleet-wide average QPS alarm threshold
- B) Synthetic probes that read a random sample of keys from every node
  each minute, alerting whenever a probe's latency exceeds the fleet-wide
  p50 by a wide margin
- C) Measuring hit ratio more frequently
- D) Per-node and per-key breakdowns: single-node CPU/latency
  outliers, and a hot-key sampler or traffic capture ranking keys by
  request share on the suspect node

### Answer

D

### Why

Skew hides in aggregates by construction: one saturated node among
fifty barely moves fleet averages, and the hot key's own requests may
even be cache *hits*. Detection requires slicing by node (find the
outlier) then by key (`redis-cli --hotkeys` samples for hot keys, though
only when `maxmemory-policy` is an LFU policy; Memcached deployments
sample traffic).
The meta-lesson generalizes: any "fleet is fine, one tenant suffers"
report is a distribution problem, and distribution problems require
distribution-preserving telemetry.

### Why not

- A) Adjusting aggregate alarms further blinds you to outliers.
- B) Random-key probes almost surely miss the one hot key — sampling
  uniformly from a Zipf distribution lands in the tail.
- C) The aggregate hit ratio isn't where the signal lives, at any
  frequency.

## system-design-L4-03-hot-keys-q10

```yaml
id: system-design-L4-03-hot-keys-q10
format: fill-blank
difficulty: 4
tags: [key-salting, write-sharding, read-cost]
source: https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/bp-partition-key-sharding.html
last-verified: 2026-09-26
status: verified
```

### Stem

Complete the cost statement for write-sharding a hot key across N
random suffixes.

### Code

```
Writes scale ~N-fold across partitions, but a full read of the value
now requires querying ____ and combining the results.
```

### Answer

`all N sub-keys` (accepted: `all N suffixes`, `N keys`, `every shard
of the key`)

### Why

Suffix sharding is a conservation law, not a free lunch: contention
removed from the write path reappears on the read path as fan-out and
aggregation. It therefore fits write-heavy/read-tolerant shapes
(counters, event accumulation, rate trackers) and inverts badly for
read-heavy keys — which get the mirror treatment (replicate copies,
read one at random, pay on write). Choosing the direction of the
trade *is* the hot-key design decision.

## system-design-L4-03-hot-keys-q11

```yaml
id: system-design-L4-03-hot-keys-q11
format: order-steps
difficulty: 4
tags: [incident-response, viral-traffic, mitigation-ladder]
source: https://www.usenix.org/system/files/conference/nsdi13/nsdi13-final170_update.pdf
last-verified: 2026-09-26
status: verified
```

### Stem

A post goes viral and its key begins saturating one cache shard;
database load for that key is climbing. Order an incident-response
mitigation ladder from fastest-to-apply to most structural.

### Steps

- A) Confirm the hot key: per-node metrics plus a hot-key sample on
  the saturated shard
- B) Lengthen the hot key's TTL and enable serve-stale to cut
  regeneration traffic immediately
- C) Turn on request coalescing (single-flight locks/leases) for the
  key's regeneration path
- D) Deploy value replication: short-TTL in-process caches or
  N-suffix copies for that key pattern
- E) Ship the durable fix: automatic hot-key detection with a
  replication/promotion policy for future viral keys

### Answer

A, B, C, D, E

### Why

The ladder orders interventions by deploy cost and blast radius:
config-level relief first (TTL/stale-serving buys minutes), a code
path toggle second (coalescing collapses the herd), a targeted
architecture change third (replication multiplies capacity), and the
systemic investment last — because this *will* recur, and NSDI-grade
infrastructures (Facebook's leases, promotion to dedicated pools)
treat hot keys as a permanent workload class, not an incident.
Diagnosis stays first: every later step misfires if aimed at the
wrong key.

## system-design-L4-03-hot-keys-q12

```yaml
id: system-design-L4-03-hot-keys-q12
format: order-steps
difficulty: 4
tags: [shuffle-sharding, blast-radius, tenant-isolation]
source: https://aws.amazon.com/builders-library/workload-isolation-using-shuffle-sharding/
last-verified: 2026-09-26
status: verified
```

### Stem

Order the reasoning by which shuffle sharding limits the blast radius
of one abusive (hot) tenant in a shared fleet.

### Steps

- A) Plain sharding assigns each tenant to one shard — a hot tenant
  takes down its whole shard and every co-located tenant on it
- B) Shuffle sharding instead assigns each tenant a random *subset* of
  nodes (e.g. 2 of 8)
- C) The hot tenant can only saturate its own subset of nodes
- D) Other tenants' random subsets rarely coincide fully with the hot
  tenant's — most share at most one node with it and retain a healthy
  node
- E) The fraction of fully-affected tenants shrinks combinatorially
  with subset choices, approaching per-tenant isolation without
  per-tenant fleets

### Answer

A, B, C, D, E

### Why

Shuffle sharding (AWS Builders' Library) attacks the *blast radius*
of heat rather than the heat itself: with 8 nodes choose 2, only 1/28
of tenants share both nodes with the abuser; scale the numbers and
full-overlap probability becomes negligible. Combined with
fail-fast clients that route around a degraded node, a hot tenant
degrades mostly itself. It composes with — rather than replaces — the
per-key mitigations earlier in this lesson: shuffle sharding contains
the damage while replication/sharding fixes the key. The Builders'
Library's own numbers: "With eight workers, there are 28 unique
combinations of two workers", so the scope of impact is "just 1/28th".
