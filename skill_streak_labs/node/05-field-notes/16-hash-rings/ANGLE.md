# Hash Rings and Data Placement: Node.js angle

Shared notes: [NOTES.md](NOTES.md)

## Hands-on lab

Program: [`lab/ring.ts`](lab/ring.ts) — 1M keys onto 3 nodes, then add a 4th; compares `hash % N` with a ring of virtual nodes. Zero dependencies, uses `node:crypto`.

```bash
node lab/ring.ts              # SHA-256, 100 vnodes per node
node lab/ring.ts 1            # 1 vnode per node
node lab/ring.ts 100 fnv      # FNV-1a instead of SHA-256
```

Measured output (Node v22.22.3, 2026-10-27):

```
hash=sha256 vnodes=100
mod moved 75.0%, ring moved 25.1%
ring load stddev 9.0% of mean: { d: 250600, b: 213098, c: 265515, a: 270787 }
hash=sha256 vnodes=1
mod moved 75.0%, ring moved 7.8%
ring load stddev 78.3% of mean: { b: 415519, a: 472434, d: 78225, c: 33822 }
hash=fnv vnodes=100
mod moved 75.0%, ring moved 36.5%
ring load stddev 32.9% of mean: { c: 158889, d: 364709, a: 289876, b: 186526 }
```

Read it as: modulo reshuffles three quarters of all keys; the 100-vnode ring moves about the ideal quarter (the new node's share) with a 9% load spread. With 1 vnode the new node only takes its one random arc (7.8%) and load is wildly uneven (one node 3%, another 47%). FNV-1a on near-identical vnode names (`a#0`, `a#1`) clusters the points, so movement and skew both get worse: hash quality matters.

Node detail: `Math.imul(h, prime) >>> 0` is how you get 32-bit unsigned FNV arithmetic in JS; plain `*` overflows into floating point and silently breaks the hash.

## Node.js angle

- 32-bit hashing in JS needs `Math.imul(h, prime) >>> 0`; plain `*` silently goes floating point and the hash stops being FNV (see the lab).
- Redis Cluster is not a ring: it maps keys to 16,384 hash slots, and the client (ioredis `new Redis.Cluster([...])`) computes the slot and follows `MOVED`/`ASK` redirects. Use hash tags (`{user42}:cart`) so multi-key operations stay on one slot.
- Application-level shards need one pool per shard; the connection count multiplies, and a resharding job must move data before the routing function changes.
- Never derive placement from object/`Map` iteration order or `Math.random()` without a seed; both differ between processes.

## Classic traps interviewers probe

- Non-stable hash (JS object/Map iteration order used as a hash, language-specific `hashCode`, `Math.random` seeds, or 32-bit overflow bugs from `*` instead of `Math.imul`).

## How to test your understanding here

2. Hands-on: `node lab/ring.ts` hashes 1M keys onto 3 nodes via modulo and via a ring with 100 vnodes each, then adds a 4th node. Measured: modulo moves 75.0% of keys, ring 25.1%; load spread 9% with 100 vnodes vs 78% with 1 point per node (full output in NOTES.md).
