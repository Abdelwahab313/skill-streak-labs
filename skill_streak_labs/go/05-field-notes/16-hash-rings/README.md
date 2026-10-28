# Hash Rings and Data Placement

Full notes: [NOTES.md](NOTES.md)

_Field Note · Distributed Systems, Sharding · ~45 min_

## What it covers
Splitting data across machines. Modulo hashing reshuffles nearly every key when a node joins or leaves; consistent hashing moves only the keys that must move.

## Core ideas to own
- `hash(k) % N`: changing N to N+1 moves ~N/(N+1) of keys.
- Ring: nodes and keys hashed onto a circle; a key belongs to the next node clockwise. Adding a node moves ~1/N of keys.
- Virtual nodes (many points per physical node) smooth load and let weights reflect capacity.
- Alternatives: rendezvous (HRW) hashing; fixed number of logical partitions (e.g. 1024) mapped to nodes (Kafka partitions, Redis Cluster's 16,384 slots). Cassandra is a token ring with vnodes (`num_tokens: 16` by default since 4.0).
- Shard key choice: high cardinality, even access, and matches the main query's filter.
- Hot keys aren't solved by hashing; split the key, replicate it, or cache it.
- Resharding: dual-write or copy + catch-up + cutover; routing table versioned.
- Cross-shard queries become scatter-gather; cross-shard txns need sagas/2PC.

## Classic traps interviewers probe
- Modulo hashing on a cluster that will grow.
- Non-stable hash (Go map iteration order, language-specific `hashCode`).
- Choosing a low-cardinality shard key (country).
- Forgetting a celebrity/hot key.

## How to test your understanding here
1. Self-quiz:
   1. Fraction of keys moved going 3 → 4 nodes with modulo vs ring?
   2. Why virtual nodes?
   3. What doesn't consistent hashing fix?
   4. How does Redis Cluster shard?
   5. How do you migrate a shard live?
   <details><summary>Answers</summary>

   1. Modulo ~75%; ring ~25%.
   2. Even out load distribution and allow capacity weighting; spread a leaving node's load across many nodes.
   3. Hot keys and skewed access.
   4. CRC16(key) mod 16384 slots, slots assigned to nodes.
   5. Copy data, dual-write or tail changes, verify, flip routing, drain old.
   </details>
2. Hands-on: the Go program in NOTES.md hashes 1M keys with SHA-256 onto 3 nodes via modulo and via a ring with 100 vnodes each, then adds a 4th node. Measured: modulo moves 75.0% of keys, ring 25.1%; load spread 9.0% of the mean with 100 vnodes vs 78.3% with 1 point per node. Swapping in FNV-1a degrades the ring to 36.5% moved, because FNV clusters near-identical vnode names.

## Links to practice items
- Spread posts across three database nodes (code review)
- Copies vs Splits: Replication and Partitioning, Partitioned Wide-Row Databases
- Short Links Service, Gateway Throttling Service (design it)
