# Copies vs Splits: Replication and Partitioning

Full notes: [NOTES.md](NOTES.md)

_Field Note · Fundamentals, Sharding · ~12 min_

## What it covers
Replication (copies of the same data) and partitioning (different data on different machines) as two separate problems that most scaling stories combine.

## Core ideas to own
- Replication buys read scale, availability and locality; partitioning buys write and storage scale.
- Single-leader: simple, writes bottleneck on leader, replicas lag. Multi-leader: write locally, needs conflict resolution. Leaderless (Dynamo): quorum R + W > N.
- Sync replication = no loss on failover but higher write latency; async = fast, can lose the last writes.
- Replica lag anomalies: read-your-writes, monotonic reads; fix by reading from leader after a write or sticky replica.
- Partition by range (good scans, hot spots on sequential keys) or hash (even spread, no range scans).
- Partition key choice decides hot spots and which queries become scatter-gather.
- Rebalancing: fixed many-small-partitions or consistent hashing, not `hash % N`.

## Classic traps interviewers probe
- Reading from a replica right after a write and showing stale data.
- Sharding on timestamp → all writes on one shard.
- `hash(key) % N` with N changing.
- Cross-shard joins and unique constraints that now span shards.

## How to test your understanding here
1. Self-quiz:
   1. Which problem does a read replica not solve?
   2. N=3, W=2, R=2: why does a read see the latest write?
   3. Why is a monotonically increasing key a bad range-partition key?
   4. What can be lost on async-replication failover?
   5. How do you enforce a global unique email when users are sharded by user id?
   <details><summary>Answers</summary>

   1. Write throughput / storage size.
   2. R + W > N, so read and write quorums overlap on at least one node.
   3. All new writes hit the last partition (hot spot).
   4. Writes acknowledged by the old leader but not yet shipped.
   5. Separate lookup table sharded by email, or a uniqueness service; insert there first.
   </details>
2. Hands-on: docker compose Postgres primary + streaming replica (official `postgres:18`, replica cloned with `pg_basebackup -R`; files in NOTES.md). Insert on primary and immediately SELECT on replica in a loop; add `pg_sleep`-heavy load to widen lag. Expected: occasional "not found" on the replica; check `pg_stat_replication.replay_lag`.

## Links to practice items
- Spread posts across three database nodes (code review)
- Hash Rings and Data Placement, The Consistency Spectrum and CAP, Wide-Column Stores
