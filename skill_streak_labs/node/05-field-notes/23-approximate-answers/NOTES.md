# Approximate Answers: Bloom, HLL, Count-Min
_Field Note · Fundamentals, Distributed Systems · ~20 min_

## Mental model

Some questions only need one of two answers: a guaranteed "no" or a cheap "probably". Probabilistic structures give up exactness to get fixed, tiny memory and O(1) operations, and they can be merged across machines.
- **Bloom filter**: answers "have I seen x?" with no false negatives and a tunable false-positive rate. It is a guard in front of something expensive (a disk read, a network call), not a source of truth.
- **HyperLogLog**: answers "how many distinct?" within about 1%.
- **Count-min sketch**: answers "how often?" and only ever overestimates.

```
  Bloom filter, m = 16 bits, k = 3 hashes

  add("alice"):  h1=2  h2=7  h3=11      add("bob"): h1=4  h2=7  h3=14
  bits: 0 0 1 0 1 0 0 1 0 0 0 1 0 0 1 0
            ^   ^     ^       ^     ^
  query("carol"): h1=2 h2=4 h3=14 -> all set -> "probably yes"  (FALSE POSITIVE)
  query("dave"):  h1=3 ...         -> bit 3 = 0 -> "definitely no"

  use:  key -> [bloom in RAM] --no--> return "not found" (skip disk)
                         \--maybe--> [SSTable / DB / network] -> exact answer
```

## Mechanics

1. **Bloom filter operations.**
   - Bit array of m bits and k independent hash functions. In practice, two hashes combined as h1 + i·h2 (Kirsch–Mitzenmacher double hashing).
   - Add sets k bits. Query checks k bits: any 0 means definitely absent; all 1s means probably present.
2. **False-positive rate.** After inserting n elements, FP ≈ (1 − e^(−kn/m))^k.
   - Optimal k = (m/n)·ln 2.
   - Required m = −n·ln p / (ln 2)².
   - Worked numbers (computed this session with the formulas above):
     - 1% FP needs ~9.6 bits per element with k ≈ 7. For 10M keys that's ~95.9M bits ≈ 12 MB.
     - 0.1% FP needs ~14.4 bits per element with k ≈ 10.
3. **Overfill degrades fast.** A filter sized for 1M at 1% with k = 7 reaches ~15.8% FP at 2M elements and ~43.6% at 3M (computed). Size for the expected maximum, or use scalable Bloom filters (chain new filters with tighter FP as the old one fills).
4. **No deletes.** Clearing a bit may remove other elements' bits and create false negatives.
   - Counting Bloom filter: 4-bit counters instead of bits, about 4× the memory, supports delete.
   - Cuckoo filter: stores small fingerprints in a cuckoo hash table, supports delete, often smaller than Bloom at low FP rates.
   - Rebuilding periodically from the source of truth is another option.
5. **Merging.** Bitwise OR of two filters with the same m, k and hashes gives the union. Useful for per-shard filters.
6. **Where Bloom filters live in real systems.**
   - LSM storage engines (RocksDB, Cassandra, HBase) keep a filter per SSTable, so a point lookup skips files that can't contain the key. Without them, a miss reads every level.
   - CDNs avoid caching "one-hit wonders" by only caching an object on its second request, using a filter to remember the first.
   - Crawlers check "seen URL?" before a heavier dedupe store.
   - Breached-password checks run client- or server-side without shipping the full list.
   - Distributed joins use a semi-join filter shipped to the other side.
7. **HyperLogLog.**
   - Hash each element and use the first b bits to pick one of 2^b registers.
   - Each register keeps the maximum count of leading zeros seen in the rest of the hash. Seeing a run of r zeros suggests about 2^r distinct values.
   - Combine the registers with a harmonic mean plus bias corrections.
   - Standard error ≈ 1.04/√(registers). With 16,384 registers that's 0.81%.
   - Redis's implementation uses up to 12 KB per key with 0.81% standard error (verified: redis.io HyperLogLog docs, 2026-10-27). `PFMERGE` unions sketches, so daily HLLs merge into weekly uniques without double counting.
8. **Count-min sketch.**
   - d rows of w counters, one hash per row. Increment one counter per row.
   - The estimate is the minimum across rows. Collisions only add, so it overestimates, never underestimates.
   - Error ≤ ε·N with probability 1 − δ, where w = ⌈e/ε⌉ and d = ⌈ln(1/δ)⌉.
   - Paired with a min-heap, it finds heavy hitters (hot keys, top talkers) in fixed memory.
9. **Quantile sketches (t-digest, KLL).** You can't average p99s: the mean of 20 hosts' p99s is not the fleet's p99, and a p99 can't be recomputed from other p99s. Keep a mergeable summary per host and merge those instead.
   - *t-digest* clusters values into centroids that are small near the tails, so p99 and p99.9 are accurate in a few KB; merged digests stay accurate but are not bit-identical to one built from all the data.
   - *KLL* gives a provable rank-error bound (e.g. ±1% of rank) across the whole distribution in a small, mergeable sketch (Apache DataSketches).
   - *Fixed-bucket histograms* (Prometheus, HdrHistogram) merge by adding counts; accuracy is set by the bucket layout.
   - Redis 8 ships t-digest as `TDIGEST.CREATE` / `TDIGEST.ADD` / `TDIGEST.QUANTILE` / `TDIGEST.MERGE`.
10. **When not to use them:** when a false positive would be a correctness bug (fraud allow-lists, permissions) without an exact fallback check; when n is small enough for an exact set; when you need to enumerate members.

## Trade-offs

| Structure | Question | Error type | Memory | Delete | Merge |
|---|---|---|---|---|---|
| Hash set | Membership | None | O(n · key size) | Yes | Yes |
| Bloom filter | Membership | False positives only | ~9.6 bits/elem at 1% | No | OR |
| Counting Bloom | Membership | False positives only | ~4× Bloom | Yes | Add counters |
| Cuckoo filter | Membership | False positives only | Similar to or less than Bloom at low FP | Yes | Hard |
| HyperLogLog | Distinct count | ±~0.8% (Redis) | ≤ 12 KB (Redis) | No | Register max |
| Count-min sketch | Frequency | Overestimate only | w × d counters | Only with care | Add counters |
| t-digest / KLL | Quantiles (p99) | Value (t-digest, best at tails) or rank (KLL) error | A few KB | No | Merge sketches |
| Exact `COUNT(DISTINCT)` | Distinct count | None | O(n) | Yes | Needs raw data |

## Failure modes in production

- **Read latency on the LSM store creeps up over months** → filters sized for the original key count; the FP rate climbed, so lookups now hit disk → resize or tune bits-per-key, monitor "filter useful" vs "filter false positive" counters.
- **Legitimate users blocked** → a Bloom filter of banned IDs used as the final decision; false positives hit real users → treat "maybe" as "go check the exact store".
- **Item deleted but filter still says present** → plain Bloom has no deletes, so stale positives accumulate → counting / cuckoo filter, or periodic rebuild.
- **Unique-visitor numbers differ between dashboards by ~1%** → HLL vs exact counts compared directly → document the error bar; use exact counts for billing.
- **Shard filters can't be merged** → different m, k or hash seeds per node → fix parameters globally, version them.

## Worked interview answer

*"How would you check whether a username is already taken, at 1 billion usernames, with low latency?"*

"The source of truth stays a database with a unique index on the normalised username, because only that can guarantee uniqueness under concurrent signups. The question is how to avoid hitting it for every keystroke of the availability check.

I'd put a Bloom filter in front. At 1 billion names and a 1% false-positive rate it needs about 9.6 bits per name, roughly 1.2 GB with k = 7. That fits in memory on each API node, or it can be sharded by hash prefix.
- If the filter says no, the name is definitely free, and we answer instantly. That's the common case while typing.
- If it says maybe, we check the database. That covers real collisions plus about 1% of free names.

On signup we insert into the database first and then add to the filter. Usernames are rarely deleted, so no deletes are needed; a nightly rebuild from the DB clears freed names and resizes as we grow, since overfilling a filter raises the FP rate quickly.

The final signup still relies on the unique constraint, because two users can both see 'available' at the same moment."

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

## Further reading

- Burton Bloom, "Space/Time Trade-offs in Hash Coding with Allowable Errors" (CACM 1970)
- Flajolet et al., "HyperLogLog: the analysis of a near-optimal cardinality estimation algorithm" (2007)
- Cormode & Muthukrishnan, "An Improved Data Stream Summary: The Count-Min Sketch and its Applications" (2005)
- Fan et al., "Cuckoo Filter: Practically Better Than Bloom" (CoNEXT 2014)
- Redis docs, HyperLogLog: https://redis.io/docs/latest/develop/data-types/probabilistic/hyperloglogs/
