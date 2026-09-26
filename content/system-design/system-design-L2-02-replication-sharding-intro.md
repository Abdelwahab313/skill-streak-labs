---
lesson: system-design-L2-02-replication-sharding-intro
title: Replication & sharding intro
skill: system-design
track: data-storage
level: L2
status: verified
version-pin: none
question-count: 12
updated: 2026-09-26
---

## system-design-L2-02-replication-sharding-intro-q01

```yaml
id: system-design-L2-02-replication-sharding-intro-q01
format: mcq
difficulty: 2
tags: [replication, sharding, definitions]
source: https://dev.mysql.com/doc/refman/8.0/en/replication.html
last-verified: 2026-09-26
status: verified
```

### Stem

A product table has grown too large for one machine's disk, and the team
also wants to survive a machine dying. Which technique addresses which
problem?

### Options

- A) Replication splits the data; sharding copies it
- B) Sharding splits the data across machines to fit it; replication copies
  the same data to multiple machines to survive failure
- C) Both techniques split the dataset across machines to fit it; they
  differ only in how the shard key is chosen and how rebalancing is
  scheduled
- D) Both techniques copy the full dataset; they differ only in consistency

### Answer

B

### Why

The two techniques are orthogonal and usually combined: sharding
(partitioning) divides the dataset so each node holds a subset —
addressing capacity and write throughput — while replication keeps
multiple full copies of each subset so a node failure does not lose data
or availability. A production system typically shards the data and then
replicates each shard.

### Why not

- A) Exactly inverted — a common terminology mix-up in interviews.
- C) Replication does not split anything — each replica holds the same
  copy of its dataset.
- D) Sharding by definition does not put the full dataset on every node;
  that is the problem it exists to avoid.

## system-design-L2-02-replication-sharding-intro-q02

```yaml
id: system-design-L2-02-replication-sharding-intro-q02
format: mcq
difficulty: 2
tags: [leader-follower, write-path]
source: https://www.postgresql.org/docs/current/warm-standby.html
last-verified: 2026-09-26
status: verified
```

### Stem

In single-leader (primary/standby) replication, why must all writes go
through the leader?

### Options

- A) The leader serializes writes into one ordered log that followers
  replay, so every replica applies the same changes in the same order
- B) Followers lack the storage engine code needed to execute writes
- C) Network protocols only allow one writable endpoint per cluster, so the
  TCP stack itself rejects write traffic addressed to a follower
- D) The leader is the only node with a durable disk

### Answer

A

### Why

Single-leader replication gets its simplicity from a single ordered
stream of changes (e.g. the WAL in PostgreSQL streaming replication):
the leader decides the order once, followers replay it, and replicas
cannot diverge. Allowing writes on multiple nodes reintroduces concurrent
conflicting writes and the conflict-resolution machinery that
leader-based designs exist to avoid.

### Why not

- B) Followers run the same software; they are configured read-only, not
  incapable.
- C) Nothing in TCP/IP limits writable endpoints; multi-leader systems
  exist and accept writes on several nodes.
- D) All replicas have durable storage — durability is not the
  differentiator.

## system-design-L2-02-replication-sharding-intro-q03

```yaml
id: system-design-L2-02-replication-sharding-intro-q03
format: mcq
difficulty: 3
tags: [sync-replication, async-replication, durability]
source: https://www.postgresql.org/docs/current/warm-standby.html#SYNCHRONOUS-REPLICATION
last-verified: 2026-09-26
status: verified
```

### Stem

What does synchronous replication buy you over asynchronous replication,
and what does it cost?

### Options

- A) An acknowledged write is guaranteed on the standby too (no data loss
  on leader failure), at the cost of write latency and stalling when the
  standby is down or slow
- B) Guaranteed read-your-writes on every replica at no additional latency
  cost, because each standby applies the change in memory before the
  leader's commit acknowledgment reaches the client
- C) Faster writes, at the cost of slower reads
- D) Automatic failover, at the cost of manual conflict resolution

### Answer

A

### Why

With synchronous replication the leader waits for the standby to confirm
receipt (or flush) of the WAL before acknowledging the commit, so a
committed write survives the leader's disk melting. The price is that
every commit pays a network round trip, and if the synchronous standby
becomes unreachable, writes block — which is why PostgreSQL documents
running with a small set of candidate synchronous standbys rather than
one.

### Why not

- B) Replicas other than the synchronous standby can still lag; and even
  the standby confirms receipt, not necessarily visibility to reads.
- C) Synchronous replication makes writes *slower*, not faster.
- D) Failover automation is a separate mechanism (external tooling); sync
  replication only changes the durability guarantee.

## system-design-L2-02-replication-sharding-intro-q04

```yaml
id: system-design-L2-02-replication-sharding-intro-q04
format: what-breaks
difficulty: 3
tags: [async-replication, failover, data-loss]
source: https://www.postgresql.org/docs/current/warm-standby.html
last-verified: 2026-09-26
status: verified
```

### Stem

A primary database with asynchronous replicas fails, and the most
up-to-date replica is promoted. What breaks?

### Scenario

The primary was acknowledging writes locally and streaming them to two
async replicas with typical lag of 100–800 ms. It crashes; automation
promotes the least-lagged replica within 30 seconds.

### Options

- A) The replicas swap roles indefinitely, causing a promotion loop
- B) Reads fail permanently until the old primary is repaired
- C) Nothing — promotion is transparent, because automation picked the
  least-lagged replica and lag that small is indistinguishable from zero
  in practice
- D) Writes the old primary acknowledged but had not yet streamed are
  lost — clients were told "committed" for data the new primary never saw

### Answer

D

### Why

Asynchronous replication acknowledges the client before the replica has
the data, so the replication lag at crash time is exactly the window of
acknowledged-but-lost writes. This is the fundamental durability gap of
async replication; systems mitigate it with semi-synchronous modes, or
accept it and reconcile (or discard) the old primary's divergent tail
when it comes back.

### Why not

- A) Promotion loops are a misconfiguration failure, not a consequence of
  async lag itself.
- B) Reads continue against the promoted replica; the problem is missing
  recent writes, not unavailability.
- C) "Least lagged" is not "zero lag" — some acknowledged writes were
  still in flight.

## system-design-L2-02-replication-sharding-intro-q05

```yaml
id: system-design-L2-02-replication-sharding-intro-q05
format: what-breaks
difficulty: 3
tags: [split-brain, failover, fencing]
source: https://martin.kleppmann.com/2016/02/08/how-to-do-distributed-locking.html
last-verified: 2026-09-26
status: verified
```

### Stem

Failover automation promotes a replica because the primary stopped
responding — but the primary was only frozen by a long GC pause, and it
resumes. What breaks?

### Scenario

Heartbeat timeout is 10 s. The primary's process pauses for 25 s, the
replica is promoted, and then the old primary resumes exactly where it
left off, still believing it is the leader. No fencing mechanism exists.

### Options

- A) The old primary automatically detects the new leader through its
  existing TCP connections and gracefully shuts itself down within one
  heartbeat interval
- B) Only read traffic is affected, since writes always pick the newer
  leader
- C) Split-brain: two nodes accept writes for the same data, and their
  histories diverge until something forcibly demotes one of them
- D) Clients refuse to connect to two leaders, so no damage occurs

### Answer

C

### Why

A paused process cannot know it was declared dead; without fencing (epoch
numbers, lease checks, or cutting the old leader's access to storage and
clients) it resumes accepting writes concurrently with the new leader.
This is why leader-election designs pair promotion with a fencing step —
"detecting failure" is easy, "making sure the failed node knows it" is
the hard half.

### Why not

- A) There is no built-in "notice a rival via TCP" mechanism; that is
  what fencing has to add explicitly.
- B) Writes are precisely what diverges; the routing layer has no
  "newer leader" oracle unless one is built.
- D) Clients with cached connections keep writing to the old primary —
  they have no reason to doubt it.

## system-design-L2-02-replication-sharding-intro-q06

```yaml
id: system-design-L2-02-replication-sharding-intro-q06
format: mcq
difficulty: 2
tags: [read-scaling, replica-reads]
source: https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/USER_ReadRepl.html
last-verified: 2026-09-26
status: verified
```

### Stem

A read-heavy application (95% reads) overloads its single database.
Which is the standard first scaling move, and what new problem does it
introduce?

### Options

- A) Add a second leader — introducing conflict-free reads
- B) Add read replicas and route reads to them — introducing replication
  lag, so reads may return stale data
- C) Shard the database by user id — introducing cross-shard joins
- D) Move all reads to the leader — introducing write contention

### Answer

B

### Why

Read replicas are the cheapest lever for read-heavy load: no data-model
change, near-linear read scaling. The tax is asynchronous lag — the RDS
documentation states that it copies updates to the read replica
asynchronously — so the application must decide which reads tolerate staleness and which
must go to the writer.

### Why not

- A) Multi-leader setups add write conflicts and are the opposite of a
  first move for a read-scaling problem.
- C) Sharding is the answer to *write* throughput or dataset-size limits;
  it is far more invasive than the workload requires here.
- D) Reads already go to the only node; this is the problem, not the fix.

## system-design-L2-02-replication-sharding-intro-q07

```yaml
id: system-design-L2-02-replication-sharding-intro-q07
format: mcq
difficulty: 3
tags: [shard-key, partitioning]
source: https://www.mongodb.com/docs/manual/core/sharding-choose-a-shard-key/
last-verified: 2026-09-26
status: verified
```

### Stem

What makes a good shard key for a hash-partitioned store?

### Options

- A) Any unique value — uniqueness alone guarantees even distribution of
  load
- B) A monotonically increasing value, so new data lands on one shard for
  locality
- C) Low cardinality, so each shard's key range stays small
- D) High cardinality and even access distribution, and it appears in the
  queries you need to be fast

### Answer

D

### Why

A shard key must spread both data and traffic (high cardinality, no hot
values) and must be present in the dominant queries — otherwise every
query fans out to all shards (scatter-gather) and sharding stops buying
throughput. MongoDB's shard-key documentation lists cardinality,
frequency, and monotonicity as the three things to check.

### Why not

- A) Unique but skew-accessed keys (one celebrity user id) still
  concentrate *traffic* on one shard; uniqueness balances storage, not
  load.
- B) Monotonic keys concentrate all inserts on the "latest" shard — a
  classic write hot spot.
- C) Low cardinality caps the number of usable shards and creates jumbo
  hot shards.

## system-design-L2-02-replication-sharding-intro-q08

```yaml
id: system-design-L2-02-replication-sharding-intro-q08
format: what-breaks
difficulty: 3
tags: [shard-key, hot-shard, monotonic-keys]
source: https://www.mongodb.com/docs/manual/core/sharding-choose-a-shard-key/
last-verified: 2026-09-26
status: verified
```

### Stem

A team range-shards an events table on `created_at` timestamp. Load is
fine in testing. In production, what breaks?

### Scenario

Events are sharded into ranges by creation timestamp across 8 shards.
Nearly all writes are new events; the dashboard mostly queries the last
hour of data.

### Options

- A) Writes are spread evenly across all eight ranges, but reads randomly
  miss recent events that have not been indexed on their shard yet
- B) One shard takes essentially all writes and most reads — the range
  containing "now" — while the other seven sit idle
- C) The shards reject timestamp keys because ranges must be numeric
- D) Cross-shard transactions deadlock immediately

### Answer

B

### Why

Range-sharding a monotonically increasing key routes every insert to the
tail range, and time-windowed reads follow it there: the cluster degrades
to the throughput of one shard plus routing overhead. Fixes include
hashing the key, compound keys (e.g. tenant + time), or pre-splitting by
a dimension that spreads "now" across shards.

### Why not

- A) Writes are the opposite of evenly spread — that is the core failure.
- C) Range partitioning handles timestamps fine mechanically; the problem
  is load placement, not types.
- D) Nothing here requires cross-shard transactions; the workload is
  single-key appends.

## system-design-L2-02-replication-sharding-intro-q09

```yaml
id: system-design-L2-02-replication-sharding-intro-q09
format: what-breaks
difficulty: 3
tags: [scatter-gather, cross-shard-queries]
source: https://vitess.io/docs/reference/features/vindexes/
last-verified: 2026-09-26
status: verified
```

### Stem

An orders table is sharded by `customer_id`. The support team ships a
new lookup: find an order by `order_number` alone. What breaks or
degrades?

### Scenario

256 shards, keyed by hash of `customer_id`. The new endpoint receives an
`order_number` with no customer context and needs the matching row.

### Options

- A) Orders become invisible until re-sharded by order number
- B) The router caches the shard location of each order number after the
  first call, so only the first query per order is slow and steady-state
  cost is a single lookup
- C) The query cannot be routed to one shard — it fans out to all 256
  (scatter-gather), so its latency tracks the slowest shard and its cost
  is 256 lookups per request
- D) The query fails outright — sharded stores can only query by shard
  key

### Answer

C

### Why

Routing needs the shard key; without it the router must ask every shard.
Scatter-gather latency is a max over shards, not an average, and it burns
capacity linearly in shard count. Real systems handle this with a lookup
(mapping) table or a secondary index service that maps `order_number` to
`customer_id` — Vitess formalizes exactly this as a lookup vindex.

### Why not

- A) The data is present and reachable; visibility is not the issue,
  routing efficiency is.
- B) Caching one order's location does nothing for the next distinct
  order number.
- D) The query works — expensively. Sharded stores answer non-key
  queries by fan-out.

## system-design-L2-02-replication-sharding-intro-q10

```yaml
id: system-design-L2-02-replication-sharding-intro-q10
format: fill-blank
difficulty: 2
tags: [redis-cluster, hash-slots, resharding]
source: https://redis.io/docs/latest/operate/oss_and_stack/management/scaling/
last-verified: 2026-09-26
status: verified
```

### Stem

Complete the description of how Redis Cluster spreads keys, which lets it
reshard by moving slot ownership instead of rehashing every key.

### Code

```
Keys are mapped to one of 16384 hash slots; slots are assigned to nodes.
Adding a node means moving ____ (not individual re-hashed keys) to it.
```

### Answer

`hash slots` (accepted: `slots`, `slot ranges`)

### Why

Redis Cluster fixes the partition count at 16384 slots and shards by
assigning slot ranges to nodes; scaling in or out migrates whole slots
between nodes while the key-to-slot mapping (CRC16 mod 16384) never
changes. This "fixed partitions, movable ownership" scheme is the common
alternative to hashing directly onto nodes, which would reshuffle almost
everything on membership change.

## system-design-L2-02-replication-sharding-intro-q11

```yaml
id: system-design-L2-02-replication-sharding-intro-q11
format: order-steps
difficulty: 3
tags: [resharding, migration, dual-writes]
source: https://vitess.io/docs/reference/vreplication/reshard/
last-verified: 2026-09-26
status: verified
```

### Stem

A team must split one overloaded shard into two without downtime. Order
the standard live-resharding steps.

### Steps

- A) Copy the shard's existing rows into the two new shards
- B) Start capturing and applying ongoing changes to the new shards so
  they stay in sync
- C) Verify the new shards match the source (checksums/row counts) while
  traffic still hits the old shard
- D) Cut reads, then writes, over to the new shards
- E) Retire the old shard after a rollback-safe observation window

### Answer

A, B, C, D, E

### Why

Live resharding is bulk copy → continuous change replication to close the
gap → verification while the old side still serves → traffic cutover
(reads first, writes last, so rollback stays cheap) → retire. Vitess's
Reshard workflow runs this sequence as copy, VDiff, `SwitchTraffic` (which
can move replica reads before primary writes) and `complete`; skipping
verification
or cutting writes before replication has caught up converts a migration
into data loss.

## system-design-L2-02-replication-sharding-intro-q12

```yaml
id: system-design-L2-02-replication-sharding-intro-q12
format: order-steps
difficulty: 2
tags: [replication, write-path, wal]
source: https://www.postgresql.org/docs/current/warm-standby.html
last-verified: 2026-09-26
status: verified
```

### Stem

Order the path of a single write through a PostgreSQL primary with one
streaming replica (asynchronous), from client to replica visibility.

### Steps

- A) The primary writes the change to its write-ahead log and commits
- B) A client sends the write to the primary
- C) The WAL records are streamed to the standby
- D) The standby replays the WAL, making the change visible to its reads
- E) The client receives the commit acknowledgment

### Answer

B, A, E, C, D

### Why

Asynchronous streaming replication acknowledges the client as soon as the
primary has committed locally (B → A → E); shipping WAL to the standby
and replaying it there happen after, which is exactly why a
just-acknowledged write can be missing from a replica read. Under
synchronous replication, E would move after C — that reordering *is* the
difference between the two modes.
