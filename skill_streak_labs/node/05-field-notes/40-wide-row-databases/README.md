# Partitioned Wide-Row Databases

Full notes: [NOTES.md](NOTES.md)

_Field Note · Databases, Distributed Systems · ~45 min_

## What it covers
Cassandra and DynamoDB handle scale differently from a relational database. You give up joins and ad-hoc queries and get linear write scaling and tunable consistency. The trade only makes sense once you understand the LSM tree and the partition key.

## Core ideas to own
- Partition key → node (Cassandra's token ring with vnodes; DynamoDB's internal partitions). The clustering/sort key orders rows within a partition.
- Design query-first: one table per access pattern, denormalized. DynamoDB single-table design adds GSIs for other access patterns.
- LSM write path: commit log + memtable → flush to immutable SSTables → compaction.
  - Size-tiered compaction suits writes; leveled suits reads.
  - A read merges the memtable and several SSTables, with per-SSTable Bloom filters to skip most.
- Cassandra tunable consistency: `R + W > RF` gives overlapping quorums (for example, QUORUM/QUORUM with RF=3). Use `LOCAL_QUORUM` for multi-DC.
- Repair mechanisms: hinted handoff, read repair, and full anti-entropy repair (Merkle trees).
- Deletes write tombstones, removed after `gc_grace_seconds`. If repair doesn't run within that window, deleted data can come back ("zombies"). Reads over many tombstones are slow.
- Conflict resolution is last-write-wins by timestamp, so clock skew drops writes. Lightweight transactions (Paxos) cost 4 round trips per write with the default `v1`, 2 with `v2` (Cassandra 4.1+), and serialize contended writers on a partition.
- DynamoDB:
  - Per-partition limits of 3,000 RCU / 1,000 WCU, softened by adaptive capacity.
  - Items up to 400 KB.
  - Strongly consistent reads only on the base table and LSIs, not GSIs.
- Bound your partitions: bucket time series by day or hour. Keep partitions well under about 100 MB.

## Classic traps interviewers probe
- Modelling relationally and then needing joins.
- `ALLOW FILTERING` in production.
- Using Cassandra as a queue (tombstone storm).
- An unbounded partition per user or sensor.
- Low-cardinality partition key, causing hot partitions.

## How to test your understanding here
1. Self-quiz
   1. Why are writes cheap and reads more expensive in an LSM store?
   2. RF=3: which read/write consistency levels make reads see the latest acknowledged write?
   3. What is a zombie row and how does it happen?
   4. How do you model "last 100 readings per sensor"?
   5. Why can't you read a GSI with strong consistency?
   <details><summary>Answers</summary>

   1. A write is a sequential log append plus a memory insert. A read may check several SSTables and merge versions.
   2. Any combination with R + W > 3, for example QUORUM/QUORUM or ONE/ALL.
   3. A replica misses a delete and keeps the old value. The tombstone gets GC'd after `gc_grace` before repair runs, so the old value spreads back.
   4. Partition `(sensor_id, day)`, clustering `ts DESC`, `LIMIT 100`.
   5. GSIs are updated asynchronously from the base table.
   </details>
2. Hands-on: 3-node Cassandra via Docker Compose.
   - Create `readings((sensor_id, day), ts)` with RF=3.
   - Stop one node. With `CONSISTENCY QUORUM`, reads and writes still succeed. Stop a second node: QUORUM fails and ONE succeeds.
   - Insert and delete 50k rows in one partition, then `TRACING ON; SELECT`. Expect tombstone counts and warnings.

## Links to practice items
- Blueprints: Telemetry Platform for Customer Fleets
- Field Notes: Copies vs Splits: Replication and Partitioning (09); Hash Rings and Data Placement (16); Log Before You Write: WAL and Crash Safety (19); Bloom Filters (23)
