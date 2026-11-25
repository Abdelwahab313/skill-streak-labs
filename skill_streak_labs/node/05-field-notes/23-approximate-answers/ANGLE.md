# Approximate Answers: Bloom, HLL, Count-Min: Node.js angle

Shared notes: [NOTES.md](NOTES.md)

## Hands-on lab

1. Bloom FP rate vs fill, zero deps: `node lab/bloom.ts`.
   - Sizes the filter like the usual estimate formulas: `m = ceil(-n ln p / (ln 2)^2)`, `k = ceil(ln 2 * m / n)` for n = 1M, p = 1%.
   - Hashes each key once with MD5 and derives the k indexes by double hashing, `(h1 + i * h2) mod m`, over a `Uint8Array` bitset.
   - Inserts 3M keys and measures the FP rate on 1M absent keys after 1M, 2M and 3M inserts.

Output (Node 22.22.3, macOS, 2026-10-27; about 4 s):

```
m bits: 9585059 k: 7 (1.14 MiB)
n=1000000 fp=0.0102
n=2000000 fp=0.1579
n=3000000 fp=0.4360
```

These match the Go `bits-and-blooms/bloom/v3` run (0.0101, 0.1576, 0.4360). A first version of this lab measured 0.0012, impossibly better than theory: `readUInt32LE(4) | 1` returns a *signed* int32, so half the keys produced negative indexes, which typed arrays silently ignore on write and read as `undefined`. `>>> 0` fixed it.

2. HyperLogLog in Redis:

```bash
docker run -d --name hll-redis -p 6381:6379 redis:8   # Bloom, Cuckoo, Count-min, Top-K and t-digest are built in since Redis 8
```

Generate the load with `node lab/hll-resp.ts 10000000 | docker exec -i hll-redis redis-cli --pipe`. It sends `PFADD uv` with random 16-byte ids in batches of 1,000 and reports the exact count, kept in a JS `Set`, on stderr. Then:

```
PFCOUNT uv
MEMORY USAGE uv
```

Expected: the error is around 1% or less, and memory is ≤ ~12 KB. The exact `Set` measured ~86 MB of heap per 1M ids (`process.memoryUsage().heapUsed`, 2026-10-27), so ~860 MB at 10M; raise `--max-old-space-size` if Node runs out of heap.

3. Count-min heavy hitters: `node lab/countmin.ts` builds a 4 x 2048 sketch (32 KiB), feeds 1M Zipf-distributed keys (s = 1.1 over 100k keys, seeded PRNG) and compares the top-10 estimates with exact counts.

Output (Node 22.22.3, macOS, 2026-10-27):

```
sketch 4x2048 = 32 KiB; exact map holds 64645 keys
key      true    est   over
k1      135299 135501    202
k2       62978  63198    220
k3       40529  40744    215
k4       29387  29613    226
k5       22786  23005    219
k6       18616  18837    221
k7       15715  15947    232
k8       13615  13758    143
k9       11951  12096    145
k10      10805  10894     89
all estimates >= true counts: true
```

Every estimate is an overcount, never an undercount, and the error (~200) is small relative to the heavy hitters but would swamp a key seen 50 times.

## Node.js angle

- Use typed arrays (`Uint8Array`, `Uint32Array`) for bitsets and counters: fixed memory, no per-element objects for the GC to trace.
- Bitwise operators in JS work on signed 32-bit ints. Mask with `>>> 0` before using a hash as an index; the lab's first run hit exactly this bug.
- A JS `Set` of 1M 32-char strings cost ~86 MB of heap in the lab. That is the number to quote when someone proposes exact distinct counts in process memory.
- Redis 8 includes the probabilistic commands (`BF.ADD`, `BF.EXISTS`, `CMS.INCRBY`, `TDIGEST.ADD`); Redis 7 needs the RedisBloom module or Redis Stack, and managed Redis-compatible services may not have them at all. From ioredis call them with `redis.call('BF.ADD', key, item)`.

## How to test your understanding here

2. Hands-on: `node lab/bloom.ts` (zero-dep Bloom filter): insert 1M keys sized for 1% FP, query 1M absent keys, measure FP rate (expect ~1%). Then insert 3M into the same filter and re-measure (expect much higher). Docker Redis: `PFADD` 10M random ids, compare `PFCOUNT` with the exact count and check memory with `MEMORY USAGE`.
