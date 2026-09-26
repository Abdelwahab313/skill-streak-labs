---
lesson: data-intensive-L3-01-rebalancing-strategies
title: Rebalancing: fixed, dynamic, per-node partitions
skill: data-intensive
track: replication-sharding
level: L3
status: verified
version-pin: "DDIA 2nd ed. (O'Reilly, March 2026)"
question-count: 12
updated: 2026-09-26
---

## data-intensive-L3-01-rebalancing-strategies-q01

```yaml
id: data-intensive-L3-01-rebalancing-strategies-q01
format: mcq
difficulty: 3
tags: [fixed-partitions, vbuckets, rebalancing]
source: https://docs.couchbase.com/server/current/learn/buckets-memory-and-storage/vbuckets.html
last-verified: 2026-09-26
status: verified
```

### Stem

A Couchbase Server 8 bucket on Linux (Couchstore) is split into 1024 vBuckets
when it is created. A fifth Data Service node joins and the cluster rebalances.
What changes?

### Options

- A) Every key is rehashed against the new node count, so about four fifths of
  all keys land in a different vBucket and have to be copied
- B) The bucket is re-created with 1280 vBuckets so that each of the five
  nodes keeps exactly 256 of them after the rebalance finishes
- C) Whole vBuckets move to the new node; each key stays in the vBucket it
  hashed to, so only the vBucket-to-node assignment changes
- D) Only new writes go to the fifth node; existing keys stay where they are
  until their vBuckets are compacted during normal operation

### Answer

C

### Why

The docs: "When it creates the bucket, Couchbase Server breaks it into a fixed
number of vBuckets. Once created, the number of vBuckets in a bucket does not
change." The key-to-vBucket mapping is therefore stable; rebalance only moves
whole vBuckets between nodes, and "On rebalance, vBuckets are redistributed
evenly among currently available Data Service nodes."

### Why not

- A) That is `hash mod N` over nodes, the scheme fixed partitions exist to avoid.
- B) The vBucket count is fixed at bucket creation and never changes.
- D) Rebalance moves existing data; placement is not decided per write.

## data-intensive-L3-01-rebalancing-strategies-q02

```yaml
id: data-intensive-L3-01-rebalancing-strategies-q02
format: predict-output
difficulty: 3
tags: [fixed-partitions, data-movement, rebalancing]
source: https://docs.couchbase.com/server/current/learn/buckets-memory-and-storage/vbuckets.html
last-verified: 2026-09-26
status: verified
```

### Stem

A store has 1024 fixed partitions spread over 8 nodes. A ninth node joins and
steals partitions until it holds its fair share. What does this print?

### Code

```python
Q = 1024
owner = {p: p % 8 for p in range(Q)}   # 8 nodes, 128 partitions each
fair = Q // 9                          # node 8 joins
moved = 0
for p in range(0, Q, 9):               # steal from every old node
    if moved == fair:
        break
    owner[p] = 8
    moved += 1
print(moved, round(100 * moved / Q, 1))
```

### Answer

`113 11.0`

### Why

With fixed partitions, adding a node moves only the partitions it takes over:
about Q/(n+1), here 113 of 1024, or 11% of the data. The key-to-partition hash
never changes, so no other data moves. With `hash mod N` over nodes, going from 8
to 9 nodes would move about 8/9 of the keys.

### Verified-output

```text
113 11.0
```

docker python:3.12-slim (Python 3.12.14)

## data-intensive-L3-01-rebalancing-strategies-q03

```yaml
id: data-intensive-L3-01-rebalancing-strategies-q03
format: what-breaks
difficulty: 3
tags: [fixed-partitions, elasticsearch, shard-count]
source: https://www.elastic.co/guide/en/elasticsearch/reference/current/index-modules.html
last-verified: 2026-09-26
status: verified
trap: true
```

### Stem

A log index was created with the default shard count. It has grown to 900 GB on
its single primary shard, so the team sends an update-settings request that sets
`index.number_of_shards` to 12 on the live index. What happens?

### Scenario

```http
PUT /logs-2026/_settings
{ "index.number_of_shards": 12 }
```

### Options

- A) The request is rejected: the shard count is a static setting fixed at
  creation, so the team must split the index or reindex into a new one
- B) The request succeeds and new documents route over 12 shards, while the
  existing 900 GB stay on shard 0 until a later forcemerge moves them
- C) The request succeeds after the index is closed, and reopening the index
  rehashes every document across all 12 of the new primary shards
- D) The request succeeds at once and the cluster streams 11/12 of the data to
  new shards in the background while the index keeps serving reads

### Answer

A

### Why

The docs list `index.number_of_shards` under static settings: "This setting can
only be set at index creation time. It cannot be changed on a closed index."
The shard count is part of the routing function, so changing it in place would
misroute every existing document. The split API or a reindex builds a new index
with more shards.

### Why not

- B) Nothing routes over a shard count other than the one set at creation.
- C) The docs rule out the closed-index route explicitly.
- D) There is no in-place background reshard for this setting.

## data-intensive-L3-01-rebalancing-strategies-q04

```yaml
id: data-intensive-L3-01-rebalancing-strategies-q04
format: cloze-config
difficulty: 4
tags: [split-index, elasticsearch, routing-shards]
source: https://www.elastic.co/guide/en/elasticsearch/reference/current/indices-split-index.html
last-verified: 2026-09-26
status: verified
```

### Stem

The read-only source index has 5 primary shards and
`index.number_of_routing_shards: 30`. Fill in the smallest target shard count
above 5 that the split API accepts.

### Config

```http
POST /logs-2026/_split/logs-2026-split
{ "settings": { "index.number_of_shards": ____ } }
```

### Answer

`10`

### Why

The docs: "The number of primary shards in the target index must be a multiple of
the number of primary shards in the source index" and "must be a divisor of the
source index's index.number_of_routing_shards." Multiples of 5 that divide 30 are
10, 15 and 30. Splitting only subdivides existing shards, which is why it can
hard-link segments instead of rehashing documents.

## data-intensive-L3-01-rebalancing-strategies-q05

```yaml
id: data-intensive-L3-01-rebalancing-strategies-q05
format: mcq
difficulty: 3
tags: [dynamic-partitioning, pre-splitting, hot-spots]
source: https://research.google/pubs/bigtable-a-distributed-storage-system-for-structured-data/
last-verified: 2026-09-26
status: verified
```

### Stem

A new Bigtable-style table uses dynamic range partitioning and is bulk-loaded with
2 TB right after it is created. The load is slow, and one server is at 100% CPU
while the rest are idle. Why?

### Options

- A) Dynamic partitioning hashes each row key before choosing its range, so a
  bulk load of sequential keys collides onto a single tablet by design
- B) The master process assigns tablets only after a table has finished its
  first compaction, so every write waits on one master node until then
- C) Range splits happen only when the table is idle, so a sustained load
  keeps growing one tablet until the load finishes and the split can run
- D) The table starts as one tablet and splits only as data grows, so at first
  every write lands on the single server that holds that one tablet

### Answer

D

### Why

The Bigtable paper: "Initially, each table consists of just one tablet. As a table
grows, it is automatically split into multiple tablets, each approximately 100-200
MB in size by default." Until enough splits happen and tablets are moved, one
server takes all writes. Systems with dynamic partitioning let operators pre-split
an empty table on known key boundaries to avoid this.

### Why not

- A) Range partitioning keeps keys in sorted order; it does not hash them.
- B) The master is not on the write path; clients write to tablet servers.
- C) Splits are triggered by size while the table grows, not deferred to idle.

## data-intensive-L3-01-rebalancing-strategies-q06

```yaml
id: data-intensive-L3-01-rebalancing-strategies-q06
format: mcq
difficulty: 4
tags: [jumbo-chunks, dynamic-partitioning, hot-keys]
source: https://www.mongodb.com/docs/manual/core/sharding-data-partitioning/
last-verified: 2026-09-26
status: verified
```

### Stem

A MongoDB collection is sharded by range on `tenant_id`. One tenant's range keeps
growing past the 128 MB range size, but the balancer never splits or moves it.
What is going on?

### Options

- A) The balancer runs only inside a configured window, and ranges larger
  than 128 MB wait until that window opens before they can be split
- B) The range holds a single shard-key value, so no split point exists
  inside it; it becomes a jumbo chunk that cannot be divided
- C) Ranges are split only when they are read, and this tenant's documents
  are written far more often than they are ever queried by the app
- D) The range already sits on the shard with the least data, so moving it
  would make the cluster less even, and the balancer keeps it in place

### Answer

B

### Why

The docs: "Chunks that grow beyond the specified chunk size but cannot be split
are called jumbo chunks. The most common cause is when a chunk represents a single
shard key value." A range split needs a key boundary inside the range; all
documents with one `tenant_id` value must stay together. Refining the shard key
(for example adding a suffix field) creates new split points.

### Why not

- A) A balancer window delays migrations; it does not make a range unsplittable.
- C) Splitting is driven by range size, not by reads.
- D) Size-based splitting happens regardless of which shard holds the range.

## data-intensive-L3-01-rebalancing-strategies-q07

```yaml
id: data-intensive-L3-01-rebalancing-strategies-q07
format: predict-output
difficulty: 3
tags: [vnodes, per-node-partitions, cassandra]
source: https://cassandra.apache.org/doc/5.0/cassandra/managing/configuration/cass_yaml_file.html
last-verified: 2026-09-26
status: verified
```

### Stem

A simulation of a Cassandra-style ring gives each of 8 nodes 16 random tokens
(`num_tokens: 16`, the Cassandra 5.0 default) and then adds a ninth node with 16
new random tokens. Where do the keys that change owner go?

### Code

```python
km = sum(1 for k in keys if own(r8, h(k)) != own(r9, h(k)))
print("keys moved = %.1f%%" % (100 * km / len(keys)),
      all(own(r9, h(k)) == 8 for k in keys
          if own(r8, h(k)) != own(r9, h(k))))
```

### Options

- A) About 89% of keys move, spread over all nine nodes, because every
  token range boundary on the ring shifts when 16 new tokens are added
- B) About 11% of keys move, split evenly between the new node and the
  eight old ones, since each old node also absorbs part of a split range
- C) About 11% of keys move, and all of them go to the new node, because
  each new token only splits one existing range and takes part of it
- D) No keys move until an operator runs `nodetool cleanup`, which is the
  step that hands the new node its token ranges and starts streaming

### Answer

C

### Why

A new token splits one existing range and takes over the part before it, so data
only flows from old nodes to the new node. In the run 10.6% of keys moved, all to
node 8, close to the ideal 1/9. The number of partitions grows with the number of
nodes (16 per node), which is why Cassandra's scheme is called partitioning
proportional to nodes. Random tokens make the shares uneven: 4.4% to 13.8% per
node in the same run.

### Why not

- A) That is what `hash mod N` does; a ring only moves the ranges new tokens split.
- B) Old nodes never gain ranges from a join; they only give some up.
- D) Cleanup deletes data a node no longer owns, after the join; bootstrap
  already streamed the ranges.

### Verified-output

```text
keys moved = 10.6% True
```

docker python:3.12-slim (Python 3.12.14), 200,000 keys, MD5-based 64-bit hash, seed 7

## data-intensive-L3-01-rebalancing-strategies-q08

```yaml
id: data-intensive-L3-01-rebalancing-strategies-q08
format: mcq
difficulty: 4
tags: [dynamo, fixed-partitions, bootstrap]
source: https://www.allthingsdistributed.com/files/amazon-dynamo-sosp2007.pdf
last-verified: 2026-09-26
status: verified
```

### Stem

The Dynamo paper describes moving from random token ranges (strategy 1) to Q
equal-sized fixed partitions with Q/S tokens per node (strategy 3). Which
operational gain did it report?

### Options

- A) A partition could be moved as a unit by copying its file, which made
  bootstrapping, recovery and archiving of the key space simpler
- B) Nodes no longer needed to gossip membership, because each node could
  compute the placement of every fixed partition from its own id alone
- C) Changing node membership no longer needed coordination, because the
  fixed partitions could be claimed by any node that had spare capacity
- D) Hinted handoff was no longer needed, because the fixed partitions let
  a replacement node take over a failed node's ranges within seconds

### Answer

A

### Why

The paper: "Since partition ranges are fixed, they can be stored in separate files,
meaning a partition can be relocated as a unit by simply transferring the file
(avoiding random accesses needed to locate specific items)." Under strategy 2 a
joining node's donors had to scan their stores, and bootstrapping "has taken almost
a day to complete."

### Why not

- B) Strategy 3 shrank membership state "by three orders of magnitude"; nodes
  still gossip it.
- C) The paper names the opposite as the drawback: "changing the node membership
  requires coordination."
- D) Hinted handoff handles temporary failures and is unrelated to the change.

## data-intensive-L3-01-rebalancing-strategies-q09

```yaml
id: data-intensive-L3-01-rebalancing-strategies-q09
format: order-steps
difficulty: 3
tags: [cassandra, bootstrap, cleanup]
source: https://cassandra.apache.org/doc/5.0/cassandra/managing/operating/topo_changes.html
last-verified: 2026-09-26
status: verified
```

### Stem

Order the steps of adding a node to a Cassandra 5.0 cluster, through to the old
nodes reclaiming disk.

### Steps

- A) The new node picks `num_tokens` tokens that define its token ranges
- B) Run `nodetool cleanup` on the nodes that lost ranges to the new node
- C) The new node streams the data for its ranges from existing replicas
- D) Set `num_tokens` and the seeds in the new node's `cassandra.yaml` and start it
- E) Confirm the new node is up and serving its ranges

### Answer

D, A, C, E, B

### Why

The docs: bootstrap assigns "num_tokens" tokens that "define the sections of the
ring (token ranges) the node will become responsible for," and the node then
streams those ranges from replicas. Cassandra "does not automatically remove data
from nodes that 'lose' part of their token range," so cleanup runs last, "when you
are satisfied the new node is up and working."

## data-intensive-L3-01-rebalancing-strategies-q10

```yaml
id: data-intensive-L3-01-rebalancing-strategies-q10
format: what-breaks
difficulty: 3
tags: [cassandra, cleanup, disk-usage]
source: https://cassandra.apache.org/doc/5.0/cassandra/managing/operating/topo_changes.html
last-verified: 2026-09-26
status: verified
trap: true
```

### Stem

Disks on a 6-node Cassandra 5.0 cluster are 85% full, so the team adds 3 nodes.
The bootstraps complete and the new nodes serve traffic. A week later the six old
nodes are still at 85%. Why?

### Scenario

```text
nodetool status: 9 nodes UN, ownership ~11% each
old nodes: disk 85%   new nodes: disk 38%
nodetool cleanup: never run
```

### Options

- A) The new nodes are still in joining state, so reads keep going to the old
  replicas, and their data cannot be freed until the join completes
- B) Streaming copies the ranges rather than moving them, but the old nodes
  delete their copies only at the next major compaction, which is weekly
- C) The new nodes took 16 tokens each, which is too few to take over any
  real share of the ring, so most of the data still sits on the old nodes
- D) The old nodes still hold the data for the ranges they gave away,
  because Cassandra removes it only when `nodetool cleanup` is run

### Answer

D

### Why

The docs: "As a safety measure, Cassandra does not automatically remove data from
nodes that 'lose' part of their token range due to a range movement operation...
If you do not do this the old data will still be counted against the load on that
node." Ownership moved to the new nodes, but the bytes stay until cleanup runs on
each old node.

### Why not

- A) `UN` means up and normal; the joins have completed.
- B) There is no automatic deletion at compaction; cleanup is a separate step.
- C) Status shows each node owns about 11%, so the new nodes took their share.

## data-intensive-L3-01-rebalancing-strategies-q11

```yaml
id: data-intensive-L3-01-rebalancing-strategies-q11
format: mcq
difficulty: 3
tags: [request-routing, cluster-map, couchbase]
source: https://docs.couchbase.com/server/current/learn/clusters-and-availability/rebalance.html
last-verified: 2026-09-26
status: verified
```

### Stem

Couchbase SDK clients send each operation straight to the node that holds the key's
active vBucket. After a rebalance moves vBuckets, how do clients find the new
locations?

### Options

- A) Every node proxies operations for vBuckets it no longer holds, so the
  clients' old routing stays valid for as long as those clients keep running
- B) The cluster manager updates the cluster map and distributes it to the
  clients, which then route operations to the vBuckets' new locations
- C) Clients re-hash each key against the new node count on every operation,
  so no routing state is needed and the rebalance is invisible to them
- D) Clients must be restarted after a rebalance, since the vBucket map is
  read from the configuration only once, at the time the client connects

### Answer

B

### Why

The docs: after rebalance, "The cluster map is correspondingly updated and
distributed to clients," and "After rebalance, operations are directed to active
vBuckets in their updated locations." This is the partition-aware client approach
to request routing; the alternatives are a routing tier or any-node forwarding.

### Why not

- A) Relying on forwarding forever would add a hop to every moved key.
- C) Clients hash keys to vBuckets, whose count is fixed; the vBucket-to-node
  mapping still has to be learned.
- D) "Rebalance does not interrupt applications' data-access."

## data-intensive-L3-01-rebalancing-strategies-q12

```yaml
id: data-intensive-L3-01-rebalancing-strategies-q12
format: debug-snippet
difficulty: 3
tags: [routing, hash-functions, fixed-partitions]
source: https://docs.python.org/3.12/reference/datamodel.html#object.__hash__
last-verified: 2026-09-26
status: verified
trap: true
```

### Stem

A Python routing service maps keys to 1024 fixed partitions. Every restart, and
across its replicas, the same key goes to different partitions. Which change fixes
it?

### Code

```python
def partition_for(key: str) -> int:
    return hash(key) % 1024
```

### Options

- A) Replace `hash()` with a stable hash of the key's bytes, such as the first
  8 bytes of an MD5 or a Murmur3 digest, taken modulo 1024
- B) Take the modulus over the current node count instead of 1024 so that the
  result names a node directly and the partition table is no longer used
- C) Cache each key's partition in a process-local dictionary the first time
  it is seen, so that later lookups for the key return the same answer
- D) Round 1024 up to the next prime, 1031, so that Python's `hash()` values
  spread evenly over the partitions and repeated keys stay on one of them

### Answer

A

### Why

Python's docs: "By default, the __hash__() values of str and bytes objects are
'salted' with an unpredictable random value. Although they remain constant within
an individual Python process, they are not predictable between repeated invocations
of Python." Three runs of `hash("user:42") % 1024` printed 50, 424 and 615.
Partitioning needs a hash that every process computes identically.

### Why not

- B) Modulo the node count moves most keys on every membership change.
- C) A per-process cache still disagrees across replicas and restarts.
- D) The modulus is not the problem; the salted input changes per process.

### Verified-output

```text
50
424
615
```

docker python:3.12-slim (Python 3.12.14), `print(hash("user:42") % 1024)` in three separate processes
