---
lesson: system-design-L3-01-consistent-hashing
title: Consistent hashing
skill: system-design
track: data-storage
level: L3
status: verified
version-pin: "none (Dynamo SOSP'07; Redis Cluster docs, 2026-09-18)"
question-count: 12
updated: 2026-09-26
---

## system-design-L3-01-consistent-hashing-q01

```yaml
id: system-design-L3-01-consistent-hashing-q01
format: mcq
difficulty: 3
tags: [consistent-hashing, rebalancing]
source: https://www.allthingsdistributed.com/files/amazon-dynamo-sosp2007.pdf
last-verified: 2026-09-26
status: verified
```

### Stem

A cache tier maps keys to its 10 servers with `hash(key) mod 10`. One server
is added. Roughly what fraction of existing keys now map to a different
server, and what would consistent hashing reduce that to?

### Options

- A) ~91% remap; consistent hashing reduces it to ~1/11 of keys
- B) ~10% remap; consistent hashing reduces it to ~1%
- C) ~9% remap; consistent hashing keeps it at ~9% but rebalances faster
- D) ~50% remap; consistent hashing reduces it to ~25%

### Answer

A

### Why

With `mod N`, changing N from 10 to 11 changes the result for almost every
key (~10/11 ≈ 91% remap), invalidating nearly the whole cache at once. On a
consistent-hashing ring, a node's arrival only claims the arc between it and
its predecessor, so on average only K/N (~1/11) of keys move (Dynamo §4.2).

### Why not

- B) Reverses the numbers — assumes mod-N only disturbs the "new server's
  share", which is the consistent-hashing property, not mod-N's.
- C) The "mod-N is already minimal" misconception — the whole point of
  consistent hashing is that mod-N is nowhere near minimal.
- D) Treats remapping as a coin flip per key; hashing is deterministic, and
  mod-N redistribution is near-total, not half.

## system-design-L3-01-consistent-hashing-q02

```yaml
id: system-design-L3-01-consistent-hashing-q02
format: fill-blank
difficulty: 3
tags: [redis-cluster, hash-slots]
source: https://redis.io/docs/latest/operate/oss_and_stack/management/scaling/
last-verified: 2026-09-26
status: verified
```

### Stem

Complete the formula Redis Cluster uses to assign a key to one of its fixed
hash slots.

### Code

```
HASH_SLOT = CRC16(key) mod ____
```

### Answer

`16384` (accepted: `16,384`, `2^14`)

### Why

Redis Cluster pre-partitions the keyspace into exactly 16384 slots and
assigns slot ranges to nodes; resharding moves whole slots between nodes
rather than rehashing keys. This is the "fixed number of partitions"
variant of consistent hashing — the slot count never changes, only slot
ownership does.

## system-design-L3-01-consistent-hashing-q03

```yaml
id: system-design-L3-01-consistent-hashing-q03
format: mcq
difficulty: 3
tags: [virtual-nodes, load-balance]
source: https://www.allthingsdistributed.com/files/amazon-dynamo-sosp2007.pdf
last-verified: 2026-09-26
status: verified
```

### Stem

Dynamo places each physical node at many positions on the hash ring
("virtual nodes") instead of one. What problem does this primarily solve?

### Options

- A) It lets two physical nodes own the same key range simultaneously, so
  every key has a built-in redundant copy for failover
- B) Random single positions give some nodes much larger arcs, so load is
  uneven; many positions per node average the arcs out
- C) It removes the need to move any data when a node joins
- D) It makes the hash function cryptographically stronger

### Answer

B

### Why

With one random point per node, arc sizes vary wildly, so key/load
distribution is non-uniform; virtual nodes give each physical node many
small arcs whose total converges to an even share. Dynamo also notes vnodes
let a departing node's load scatter across many peers and let bigger
machines take proportionally more vnodes (§4.2).

### Why not

- A) Confuses vnodes with the replication preference list — replication is
  a separate mechanism of walking the ring to successors.
- C) Data still moves on join; vnodes make the moved share small and spread
  its source across many nodes, not zero.
- D) Vnodes change placement, not the hash function's properties.

## system-design-L3-01-consistent-hashing-q04

```yaml
id: system-design-L3-01-consistent-hashing-q04
format: what-breaks
difficulty: 4
tags: [virtual-nodes, failure-modes]
source: https://www.allthingsdistributed.com/files/amazon-dynamo-sosp2007.pdf
last-verified: 2026-09-26
status: verified
```

### Stem

A team builds a consistent-hashing ring with exactly one position per
physical node (no virtual nodes), 12 nodes, no replication.

### Scenario

One node crashes and is removed from the ring. What breaks first?

### Options

- A) The ring can no longer route requests until the node is replaced
- B) All keys in the cluster remap, causing a full cache stampede
- C) The crashed node's entire key range lands on its single clockwise
  successor, roughly doubling that one node's load
- D) Keys owned by the crashed node are split evenly across the 11
  surviving nodes, each absorbing about a twelfth of the orphaned range

### Answer

C

### Why

Without vnodes, a node's whole arc transfers to exactly one successor —
the load doubles on that node, which can then fail and cascade the doubled
range onward. Virtual nodes exist precisely so a failure disperses across
many peers (Dynamo §4.2).

### Why not

- A) Ring routing degrades gracefully — lookups still resolve to the
  successor; nothing blocks.
- B) Full remap is the mod-N failure mode; consistent hashing localizes
  movement to the failed arc.
- D) Even spreading is what vnodes buy you; the scenario removed them.

## system-design-L3-01-consistent-hashing-q05

```yaml
id: system-design-L3-01-consistent-hashing-q05
format: order-steps
difficulty: 3
tags: [ring-lookup, replication]
source: https://www.allthingsdistributed.com/files/amazon-dynamo-sosp2007.pdf
last-verified: 2026-09-26
status: verified
```

### Stem

Order the steps a Dynamo-style store performs to determine the N=3 replica
set (preference list) for a key.

### Steps

- A) Hash the key to a position on the ring
- B) Walk clockwise to the first node at or after that position — the
  coordinator
- C) Continue clockwise collecting successor nodes
- D) Skip positions that belong to a physical node already in the list
- E) Stop when 3 distinct physical nodes are collected

### Answer

A, B, C, D, E

### Why

The key's position determines its coordinator (first clockwise node); the
remaining replicas are subsequent successors, skipping virtual nodes of
already-chosen machines so the preference list holds N *distinct physical*
nodes (Dynamo §4.3) — otherwise two "replicas" could share one machine and
one power cord.

## system-design-L3-01-consistent-hashing-q06

```yaml
id: system-design-L3-01-consistent-hashing-q06
format: mcq
difficulty: 3
tags: [redis-cluster, hash-tags, multi-key]
source: https://redis.io/docs/latest/operate/oss_and_stack/management/scaling/
last-verified: 2026-09-26
status: verified
```

### Stem

In Redis Cluster, `SUNION user:1000:foo user:1000:bar` fails with a
cross-slot error. How do you make this multi-key operation work?

### Options

- A) Route the command through any master node; the cluster bus fans the
  operation out to the slots' owners and merges the results automatically
- B) Increase the slot count so both keys land together
- C) Enable cluster-wide transactions in redis.conf
- D) Rename the keys to `{user:1000}.foo` and `{user:1000}.bar` so only the
  hash-tag substring is hashed, forcing both into the same slot

### Answer

D

### Why

With hash tags, only the substring between `{` and `}` is hashed, so keys
sharing a tag are guaranteed to occupy the same slot, where multi-key
operations and Lua scripts are permitted (Redis Cluster docs). This is a
deliberate data-modeling decision: you choose co-location.

### Why not

- A) Masters serve only their own slots; there is no cross-node fan-out for
  multi-key commands.
- B) The slot count is fixed at 16384 and changing it wouldn't co-locate
  two independently-hashed keys anyway.
- C) No such setting — Redis Cluster deliberately does not coordinate
  multi-slot transactions.

## system-design-L3-01-consistent-hashing-q07

```yaml
id: system-design-L3-01-consistent-hashing-q07
format: what-breaks
difficulty: 4
tags: [hot-keys, skew]
source: https://www.allthingsdistributed.com/files/amazon-dynamo-sosp2007.pdf
last-verified: 2026-09-26
status: verified
```

### Stem

A session store uses consistent hashing with virtual nodes across 20 cache
servers. A celebrity account's session key starts receiving 40% of all
cluster traffic.

### Scenario

Which failure appears, despite the ring being perfectly balanced by key
count?

### Options

- A) The key remaps on every request, defeating cache locality
- B) The ring detects the imbalance and splits the key across nodes
- C) All 20 servers slow down equally, because the ring continuously
  redistributes the celebrity account's traffic across every node
- D) The single server owning that key saturates — consistent hashing
  balances key placement, not per-key request skew

### Answer

D

### Why

Consistent hashing is deterministic: one key maps to one owner (plus
replicas), so a single hot key concentrates its full load on one node no
matter how uniform the ring is. Mitigations live outside the ring —
client-side caching, key splitting with a random suffix, or read replicas.

### Why not

- A) Determinism is the property that *prevents* remapping; the key stays
  put — that's the problem.
- B) Rings have no traffic-aware splitting; a key is atomic to placement.
- C) Assumes load spreads by magic; determinism is precisely why it can't.

## system-design-L3-01-consistent-hashing-q08

```yaml
id: system-design-L3-01-consistent-hashing-q08
format: mcq
difficulty: 4
tags: [quorum, replication]
source: https://www.allthingsdistributed.com/files/amazon-dynamo-sosp2007.pdf
last-verified: 2026-09-26
status: verified
```

### Stem

A Dynamo-style store is configured with N=3, W=2, R=2. What consistency
property does this configuration buy, and by what mechanism?

### Options

- A) Strong consistency only during failures, eventual otherwise
- B) Linearizability: the majority quorum totally orders all reads and
  writes, so every client observes operations in one global real-time
  sequence
- C) Causal consistency: vector clocks order the quorum responses
- D) Read-your-writes-style consistency: R+W > N forces read and write
  quorums to overlap in at least one replica holding the latest write

### Answer

D

### Why

When R+W > N, any read quorum intersects any write quorum, so at least one
contacted replica has the newest acknowledged version (Dynamo §4.5).
Overlap alone doesn't give linearizability — concurrent writes and sloppy
quorums can still surface stale or conflicting versions to reconcile.

### Why not

- A) Reverses reality — sloppy quorum during failures *weakens* the
  guarantee, not strengthens it.
- B) Quorum overlap without consensus ordering is weaker than
  linearizability; Dynamo explicitly targets eventual consistency.
- C) Vector clocks detect conflicts; they don't make the quorum overlap
  property, and they can't order truly concurrent writes.

## system-design-L3-01-consistent-hashing-q09

```yaml
id: system-design-L3-01-consistent-hashing-q09
format: what-breaks
difficulty: 4
tags: [sloppy-quorum, hinted-handoff]
source: https://www.allthingsdistributed.com/files/amazon-dynamo-sosp2007.pdf
last-verified: 2026-09-26
status: verified
```

### Stem

A Dynamo-style store (N=3, W=2, R=2) uses sloppy quorum with hinted
handoff: during failures, writes go to the next healthy nodes on the ring
instead of the designated replicas.

### Scenario

Two of a key's three home replicas are partitioned away. A client writes
successfully (W=2 via substitute nodes). The partition heals and another
client immediately reads with R=2 from the home replicas. What breaks?

### Options

- A) The read blocks until hinted handoff completes
- B) The store returns a quorum-loss error to the reader
- C) The read misses the write: R+W > N overlap only holds against the
  *home* replica set, and the write is parked on substitutes until handoff
- D) The write is rolled back, because the home replicas rejected it on
  their return and the substitutes discard their hinted copies to stay
  consistent

### Answer

C

### Why

Sloppy quorum deliberately trades consistency for availability: the write
quorum was met by stand-in nodes holding hints, so a post-heal read against
home replicas can return stale data until handoff delivers the parked
writes (Dynamo §4.6). "R+W > N" arithmetic silently stops applying the
moment membership gets sloppy.

### Why not

- A) Nothing coordinates reads with pending hints; reads proceed and
  return what home replicas have.
- B) The home replicas are healthy post-heal; a quorum forms fine — it's
  just stale.
- D) Hinted writes are durable and later delivered — never rolled back for
  this reason.

## system-design-L3-01-consistent-hashing-q10

```yaml
id: system-design-L3-01-consistent-hashing-q10
format: what-breaks
difficulty: 3
tags: [rebalancing, cache-stampede]
source: https://www.allthingsdistributed.com/files/amazon-dynamo-sosp2007.pdf
last-verified: 2026-09-26
status: verified
```

### Stem

An engineer proposes replacing a memcached ring's consistent hashing with
simple `mod N` "because it's easier to reason about". The tier serves 95%
of reads; the database handles the remaining 5%.

### Scenario

Under mod-N, a routine scale-out from 8 to 10 cache nodes ships. What
breaks in the minutes after the deploy?

### Options

- A) Cache miss storm: ~80% of keys remap, and the database absorbs
  roughly 16x its normal read load
- B) Memcached rejects writes until all keys are rehashed
- C) Reads return values for the wrong keys due to hash collisions
- D) The two new nodes stay empty because existing keys keep their old
  mapping

### Answer

A

### Why

`hash mod 10` disagrees with `hash mod 8` for 80% of keys (they agree only
on 8 of every 40 hash values), so most of the working set evaporates: the
database goes from 5% of reads to 5% + 0.8 × 95% ≈ 81%, about 16x its
normal load — a self-inflicted thundering herd. On a consistent-hashing
ring the same scale-out moves only the new nodes' share, ~2/10 of keys;
that blast-radius asymmetry is the operational argument for consistent
hashing.

### Why not

- B) Memcached has no rehash coordination; it happily serves misses.
- C) Remapping changes *where* a key lives, not *what* a lookup returns
  for a stored key.
- D) Inverts the failure: old keys *lose* their mapping; new nodes fill up
  while everything misses.

## system-design-L3-01-consistent-hashing-q11

```yaml
id: system-design-L3-01-consistent-hashing-q11
format: mcq
difficulty: 3
tags: [virtual-nodes, heterogeneous-nodes]
source: https://www.allthingsdistributed.com/files/amazon-dynamo-sosp2007.pdf
last-verified: 2026-09-26
status: verified
```

### Stem

A ring mixes old servers and new servers with double the RAM and CPU. How
does a virtual-node design assign the new servers a proportionally larger
share of the keyspace?

### Options

- A) Assign new servers the slots of the two most-loaded old servers
- B) Give each new server roughly twice as many virtual-node positions
- C) Hash new servers' names with a wider hash function
- D) Route overflow from old servers to new ones at request time

### Answer

B

### Why

Expected keyspace share is proportional to a node's number of ring
positions, so capacity-weighted vnode counts let heterogeneous hardware
carry proportional load — Dynamo lists exactly this as a vnode advantage
(§4.2).

### Why not

- A) Stealing whole slot ranges rebalances crudely once; it doesn't encode
  capacity into the placement scheme.
- C) Hash width affects distribution quality, not a node's share.
- D) Request-time overflow routing abandons deterministic placement, which
  breaks cache locality and lookups.

## system-design-L3-01-consistent-hashing-q12

```yaml
id: system-design-L3-01-consistent-hashing-q12
format: order-steps
difficulty: 4
tags: [redis-cluster, resharding]
source: https://redis.io/docs/latest/operate/oss_and_stack/management/scaling/
last-verified: 2026-09-26
status: verified
```

### Stem

Order the steps to expand a live Redis Cluster with a new master node so it
serves traffic, without downtime.

### Steps

- A) Start the new redis instance in cluster mode and join it to the
  cluster (`--cluster add-node`)
- B) Confirm the new node is known cluster-wide but owns zero slots
- C) Reshard: move a chosen number of slots (with their keys) from
  existing masters to the new node
- D) Verify slot coverage is complete (all 16384 slots assigned)
- E) Add a replica for the new master so its slots survive a failure

### Answer

A, B, C, D, E

### Why

A freshly joined node participates in the cluster bus but serves no data
until slots are migrated to it, so join and reshard are distinct steps;
coverage must be re-verified because, with the default
`cluster-require-full-coverage yes`, the cluster stops accepting writes
when part of the key space is not covered; and an unreplicated master is a
single-point-of-failure for every slot it just received (Redis Cluster
tutorial: add-node, reshard, replica flow).
