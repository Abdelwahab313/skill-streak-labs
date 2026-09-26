---
lesson: system-design-L3-02-database-sharding
title: Database sharding
skill: system-design
track: data-storage
level: L3
status: verified
version-pin: "none (MongoDB manual, verified 2026-09-18; version-specific claims name the version)"
question-count: 12
updated: 2026-09-26
---

## system-design-L3-02-database-sharding-q01

```yaml
id: system-design-L3-02-database-sharding-q01
format: mcq
difficulty: 3
tags: [sharding-strategy, range-vs-hash]
source: https://www.mongodb.com/docs/manual/core/hashed-sharding/
last-verified: 2026-09-26
status: verified
```

### Stem

An analytics service runs frequent queries like "all events for March
1–7". The team must choose between range sharding and hashed sharding on
the event timestamp. What is the core tradeoff?

### Options

- A) Hashed sharding is faster for both point and range queries because
  the hash spreads work across all shards in parallel; range sharding
  only helps queries that need sorted output
- B) Hashed sharding prevents rebalancing; range sharding allows it
- C) Range sharding requires more shards for the same data volume
- D) Range sharding keeps those queries on few shards but risks uneven
  data distribution; hashed sharding distributes evenly but turns range
  queries into cluster-wide broadcasts

### Answer

D

### Why

Range sharding preserves key locality, so shard-key range predicates
target specific shards; hashing destroys locality, so range queries must
scatter/gather across every shard. The price of range locality is skew
risk when the key distribution is uneven (MongoDB sharding manual).

### Why not

- A) Hashing sacrifices range-query targeting — that's its defining cost.
- B) Both strategies rebalance (chunk/slot migration); neither forbids it.
- C) Shard count is a capacity decision, orthogonal to the strategy.

## system-design-L3-02-database-sharding-q02

```yaml
id: system-design-L3-02-database-sharding-q02
format: what-breaks
difficulty: 3
tags: [monotonic-keys, hot-shard]
source: https://www.mongodb.com/docs/manual/core/sharding-choose-a-shard-key/
last-verified: 2026-09-26
status: verified
```

### Stem

A logging platform range-shards its collection on an auto-incrementing
insertion timestamp across 16 shards.

### Scenario

Write volume triples. What breaks?

### Options

- A) Writes spread evenly but reads become broadcasts
- B) Shard-key collisions become frequent at triple the write rate — two
  log entries in the same millisecond produce duplicate-key errors that
  the inserting clients must retry
- C) The timestamp index grows unbounded on all shards simultaneously
- D) Every insert lands on the shard owning the max-key range: one shard
  takes 100% of write load while 15 idle, then the balancer perpetually
  migrates fresh chunks off it

### Answer

D

### Why

A monotonically increasing shard key means every new document sorts after
all existing ones, so inserts always target the current last range — a
permanent hot shard, with the balancer trailing behind moving
just-written data (MongoDB docs call out monotonically changing keys as a
shard-key anti-pattern). Hashing the key, or prefixing with a
high-cardinality field, spreads inserts.

### Why not

- A) Inverts the failure — range sharding on the query key makes reads
  targeted; it's the writes that concentrate.
- B) Timestamps colliding produce ordinary duplicate values, not errors —
  shard keys need not be unique.
- C) Only the hot shard accumulates new data; the others receive it late
  via migration.

## system-design-L3-02-database-sharding-q03

```yaml
id: system-design-L3-02-database-sharding-q03
format: mcq
difficulty: 3
tags: [shard-key, cardinality]
source: https://www.mongodb.com/docs/manual/core/sharding-choose-a-shard-key/
last-verified: 2026-09-26
status: verified
```

### Stem

A 200M-row orders table will be sharded. Rank the candidate shard key
`order_status` (7 possible values). What property disqualifies it?

### Options

- A) Low cardinality: 7 distinct values means at most 7 meaningful
  partitions, so data cannot spread across more shards and huge groups
  are indivisible
- B) Status changes over time as orders progress, and shard-key values can
  never be updated once written — every status transition would require a
  delete-and-reinsert
- C) It is a string, and shard keys must be numeric
- D) Low write frequency on the column

### Answer

A

### Why

The number of distinct shard-key values caps the number of chunks that
can ever be split, so a 7-value key jams millions of rows into
indivisible groups regardless of shard count — cardinality is the first
shard-key filter (MongoDB shard-key guidance).

### Why not

- B) Mutability is a real consideration, but MongoDB lets you update a
  document's shard-key value (unless the key is `_id`); it's not the
  disqualifier here.
- C) Shard keys can be strings; type is irrelevant to distribution.
- D) Frequency matters as *skew of values in the workload*; a rarely
  written column isn't inherently bad.

## system-design-L3-02-database-sharding-q04

```yaml
id: system-design-L3-02-database-sharding-q04
format: what-breaks
difficulty: 3
tags: [scatter-gather, query-routing]
source: https://www.mongodb.com/docs/manual/sharding/
last-verified: 2026-09-26
status: verified
```

### Stem

A user-profile collection is sharded on `user_id` across 32 shards. The
support dashboard adds a "search by email" feature.

### Scenario

The feature ships and support agents use it heavily. What breaks?

### Options

- A) Each email lookup broadcasts to all 32 shards and waits for the
  slowest one, so router throughput collapses and p99 latency tracks the
  worst shard
- B) Writes to user profiles block while scatter queries run
- C) The router's shard-mapping cache is poisoned by the unroutable email
  predicate and starts returning other users' profiles for unrelated
  lookups
- D) Email lookups fail because only the shard key is indexed

### Answer

A

### Why

Queries lacking the shard key can't be routed, so the router performs a
scatter/gather across every shard; latency becomes max-of-32 and total
cluster work is multiplied per query (MongoDB: broadcast operations).
Fixes: a lookup table mapping email→user_id, or a global secondary index.

### Why not

- B) Reads and writes proceed concurrently; contention isn't the
  mechanism, fan-out amplification is.
- C) Routing metadata doesn't corrupt because a predicate is missing —
  it's a fan-out, not a misroute.
- D) Non-shard-key fields can be indexed per shard; the query works, just
  everywhere at once.

## system-design-L3-02-database-sharding-q05

```yaml
id: system-design-L3-02-database-sharding-q05
format: cloze-config
difficulty: 3
tags: [hashed-sharding, mongodb]
source: https://www.mongodb.com/docs/manual/core/hashed-sharding/
last-verified: 2026-09-26
status: verified
```

### Stem

Fill the sharding strategy that distributes documents with a
monotonically increasing `createdAt` evenly across shards.

### Config

```javascript
sh.shardCollection("app.events", { createdAt: "____" })
```

### Answer

`hashed`

### Why

Hashed sharding applies a hash function to the key before partitioning,
so sequential timestamps scatter across chunks instead of stacking on the
max-range shard — the documented remedy for monotonically changing shard
keys (MongoDB sharding manual), at the cost of targeted range queries.

## system-design-L3-02-database-sharding-q06

```yaml
id: system-design-L3-02-database-sharding-q06
format: mcq
difficulty: 4
tags: [resharding, shard-key]
source: https://www.mongodb.com/docs/manual/sharding/
last-verified: 2026-09-26
status: verified
```

### Stem

A team chose a shard key that turned out to skew badly. In MongoDB 5.0+,
what is the supported path to a *different* shard key on the live
collection?

### Options

- A) Add the new key as a replica-set tag and let the balancer converge
- B) Reshard the collection: MongoDB rewrites data under the new key
  online, alongside the lighter option of refining the key by appending
  suffix fields
- C) Update each document's shard-key field; the balancer migrates rows
  as values change
- D) Drop and recreate the collection; shard keys are immutable

### Answer

B

### Why

Since MongoDB 5.0, `reshardCollection` changes the shard key of a live
collection, and `refineCollectionShardKey` adds suffix fields to break up
hot chunks without a full rewrite — the documented escape hatches for a
bad initial choice (MongoDB sharding manual, "reshard a collection").

### Why not

- A) Tags control zone placement for existing keys; they don't change the
  partitioning function.
- C) Updating values moves individual documents but cannot re-key the
  collection's partitioning scheme.
- D) True before 5.0 — the classic belief that a shard key is forever.

## system-design-L3-02-database-sharding-q07

```yaml
id: system-design-L3-02-database-sharding-q07
format: order-steps
difficulty: 4
tags: [migration, dual-write]
source: https://stripe.com/blog/online-migrations
last-verified: 2026-09-26
status: verified
```

### Stem

Order the steps of a live migration from one monolithic SQL database to a
sharded fleet, minimizing downtime and data loss.

### Steps

- A) Choose the shard key and provision the target shards
- B) Bulk-backfill existing rows into the shards while the monolith keeps
  serving
- C) Enable dual-writes (or CDC replication) so new writes land in both
  systems
- D) Run read-verification comparing shard reads against monolith reads
- E) Cut reads over to the shards, then stop writing to the monolith

### Answer

A, C, B, D, E

### Why

Dual-writing must start *before* the backfill (Stripe's online-migration
pattern: "start duplicating new information so that it's written to both
stores", then "backfill missing data"), otherwise rows written mid-backfill
exist in neither copy — the classic migration data-loss window. Verification precedes cutover so
divergence is caught while the monolith is still the source of truth, and
reads flip before writes so rollback stays cheap.

## system-design-L3-02-database-sharding-q08

```yaml
id: system-design-L3-02-database-sharding-q08
format: what-breaks
difficulty: 4
tags: [cross-shard-joins, transactions]
source: https://www.mongodb.com/docs/manual/sharding/
last-verified: 2026-09-26
status: verified
```

### Stem

An e-commerce monolith shards `users` by `user_id` and `orders` by
`order_id` (different keys). Previously, checkout ran one ACID
transaction touching both tables, and reporting joined them freely.

### Scenario

The sharded system goes live. What breaks first under real traffic?

### Options

- A) The users table becomes read-only during any order write
- B) Referential integrity checks silently drop rows on insert — a foreign
  key that cannot find its parent on the local shard discards the child
  row instead of erroring
- C) Checkout now spans shards: single-shard transactions become
  distributed ones (or lose atomicity), and user–order joins become
  fan-out merges in the application
- D) Order IDs collide across shards, corrupting the orders table

### Answer

C

### Why

Sharding on unrelated keys destroys co-location: operations that were one
local transaction now need cross-shard coordination (2PC-style, slower
and fallible) or must tolerate partial failure, and joins must be
reassembled above the database. Sharding `orders` by `user_id` instead
would keep a user's orders co-located — key choice is a transaction-
boundary decision, not just a distribution one.

### Why not

- A) Nothing locks a whole table across shards — no such coupling exists.
- B) Foreign keys don't silently drop data; typically they simply can't
  be *enforced* across shards anymore, which is a different failure.
- D) ID generation is orthogonal; shards don't create collisions by
  existing.

## system-design-L3-02-database-sharding-q09

```yaml
id: system-design-L3-02-database-sharding-q09
format: mcq
difficulty: 4
tags: [multi-tenant, skew]
source: https://www.mongodb.com/docs/manual/core/sharding-choose-a-shard-key/
last-verified: 2026-09-26
status: verified
```

### Stem

A B2B SaaS shards by `tenant_id`. Two of 5,000 tenants generate 45% of
all traffic and no single shard can hold either one. Which shard-key
revision fixes this while keeping most tenant queries single-shard?

### Options

- A) Move the two big tenants to the largest shard permanently
- B) Shard by `user_id` alone for uniform distribution
- C) Hash the tenant_id so the two big tenants' rows spread evenly across
  the cluster instead of concentrating on the shards their raw ids
  currently map to
- D) A compound key `(tenant_id, user_id)`: small tenants stay
  co-located, while the giant tenants' data can split across chunks and
  shards by the suffix

### Answer

D

### Why

The compound key keeps `tenant_id` as the chunk prefix — tenant-scoped
queries still target contiguous chunks — while high-cardinality suffix
fields make a single tenant's data divisible past one chunk/shard
(MongoDB's refine-shard-key rationale). High *frequency* of a single key
value is fixed by adding cardinality, not by rehashing it.

### Why not

- A) Restates the problem — the premise is no single shard can hold them.
- B) Uniform, but every tenant-wide query becomes a scatter/gather across
  all shards.
- C) Hashing a value doesn't split it: every row of a tenant still has
  the same hash, landing on the same shard.

## system-design-L3-02-database-sharding-q10

```yaml
id: system-design-L3-02-database-sharding-q10
format: fill-blank
difficulty: 3
tags: [query-routing, scatter-gather]
source: https://www.mongodb.com/docs/manual/sharding/
last-verified: 2026-09-26
status: verified
```

### Stem

Complete the routing rule (MongoDB terminology, general to sharded
stores).

### Code

```
Query includes the shard key      -> routed to the owning shard(s): "targeted"
Query omits the shard key         -> sent to every shard: a "____" operation
```

### Answer

`broadcast` (accepted: `scatter/gather`, `scatter-gather`)

### Why

Without the shard key, the router cannot compute which partition holds
matching documents, so it must query all shards and merge results —
MongoDB's docs name these broadcast (scatter/gather) operations and warn
they can be long-running. Routing efficiency is a property of the query,
not the cluster.

## system-design-L3-02-database-sharding-q11

```yaml
id: system-design-L3-02-database-sharding-q11
format: what-breaks
difficulty: 4
tags: [global-uniqueness, constraints]
source: https://www.mongodb.com/docs/manual/core/index-unique/
last-verified: 2026-09-26
status: verified
```

### Stem

A team shards `accounts` by `user_id`. The old schema enforced `UNIQUE
(email)` at the database level. Each shard keeps the unique index on its
own data.

### Scenario

Two signup requests with the same email hit the system concurrently and
hash to different shards. What happens?

### Options

- A) The router serializes the two inserts and rejects the second
- B) A cross-shard lock on the email value blocks one request
- C) Both inserts succeed: per-shard unique indexes cannot see each
  other, so global uniqueness silently stops being enforced
- D) The second insert fails with a duplicate-key error as before

### Answer

C

### Why

A unique index is local to the data a node holds; once rows with the same
email can live on different shards, no single index observes both, and
the constraint degrades to per-shard scope. MongoDB makes the rule
explicit: on a ranged sharded collection only the shard-key index (or a
compound index prefixed by it) can be unique, and a non-shard-key `_id`
index "only enforces the uniqueness constraint per shard". Anything else
needs an external reservation table or a uniqueness service.

### Why not

- A) Routers route; they hold no constraint state and don't serialize
  writes across shards.
- B) No distributed lock manager exists here unless you build one — which
  is the fix, not the default.
- D) Assumes the index is still global — the exact illusion that causes
  this bug in production.

## system-design-L3-02-database-sharding-q12

```yaml
id: system-design-L3-02-database-sharding-q12
format: what-breaks
difficulty: 4
tags: [rebalancing, chunk-migration]
source: https://www.mongodb.com/docs/manual/tutorial/manage-sharded-cluster-balancer/
last-verified: 2026-09-26
status: verified
```

### Stem

After doubling shard count, an ops team lets the balancer migrate chunks
continuously with no window restrictions. The cluster serves latency-
sensitive traffic around the clock.

### Scenario

During the rebalance, p99 latency alarms fire even though CPU looks
moderate. What is the mechanism?

### Options

- A) Migrated chunks are unreadable until the whole rebalance finishes
- B) Chunk migration consumes disk and network I/O on both donor and
  recipient shards and invalidates routing caches, so foreground queries
  contend with migration traffic and take stale-route retries
- C) The balancer pauses all writes cluster-wide for the duration of each
  chunk migration, so every insert and update stalls until the moving
  chunk reaches its recipient shard and the routers confirm the handoff
- D) The router queues all queries behind the migration queue

### Answer

B

### Why

Migrations are live: donors keep serving while streaming chunk data, so
foreground reads/writes compete for I/O; after a chunk moves, routers
holding stale placement metadata take an extra round trip to refresh.
The standard mitigation is scheduling balancing windows in off-peak
hours. CPU staying moderate is the tell — the contention is I/O and
routing, not compute.

### Why not

- A) Chunks serve reads throughout migration; availability is preserved.
- C) Migrations block writes only briefly for the final catch-up handoff
  on the moving chunk, not cluster-wide.
- D) There is no global query-behind-migration queue; interference is
  resource-level, not scheduler-level.
