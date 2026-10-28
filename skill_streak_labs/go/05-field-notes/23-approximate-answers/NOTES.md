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

1. Bloom FP rate vs fill (Go):

```bash
mkdir -p /tmp/bloomlab && cd /tmp/bloomlab && go mod init bloomlab && go get github.com/bits-and-blooms/bloom/v3
```

```go
package main

import (
	"fmt"
	"strconv"

	"github.com/bits-and-blooms/bloom/v3"
)

func fpRate(f *bloom.BloomFilter) float64 {
	fp := 0
	for i := 0; i < 1_000_000; i++ {
		if f.TestString("absent-" + strconv.Itoa(i)) {
			fp++
		}
	}
	return float64(fp) / 1_000_000
}

func main() {
	f := bloom.NewWithEstimates(1_000_000, 0.01)
	fmt.Println("m bits:", f.Cap(), "k:", f.K())
	for i := 0; i < 3_000_000; i++ {
		f.AddString("key-" + strconv.Itoa(i))
		if i+1 == 1_000_000 || i+1 == 2_000_000 || i+1 == 3_000_000 {
			fmt.Printf("n=%d fp=%.4f\n", i+1, fpRate(f))
		}
	}
}
```

Expected (verified by running this program 2026-10-27, Go 1.27.1, bloom/v3): `m bits: 9585059 k: 7`, then FP 0.0101 at 1M, 0.1576 at 2M and 0.4360 at 3M.

2. HyperLogLog in Redis:

```bash
docker run -d --name hll-redis -p 6381:6379 redis:8   # Bloom, Cuckoo, Count-min, Top-K and t-digest are built in since Redis 8
```

Go program: `PFADD uv` 10,000,000 random 16-byte ids in batches of 1,000 via a pipeline, keeping an exact count in a Go `map[string]struct{}`. Then:

```
PFCOUNT uv
MEMORY USAGE uv
```

Expected: the error is around 1% or less, and memory is ≤ ~12 KB versus hundreds of MB for the Go map. Check the map size with `runtime.ReadMemStats`.

3. Count-min heavy hitters: implement a 4 × 2048 sketch. Feed 1M Zipf-distributed keys (`rand.NewZipf`) and compare the top-10 estimates with exact counts. Expected: the top keys are found and estimates are ≥ the true counts.

## Further reading

- Burton Bloom, "Space/Time Trade-offs in Hash Coding with Allowable Errors" (CACM 1970)
- Flajolet et al., "HyperLogLog: the analysis of a near-optimal cardinality estimation algorithm" (2007)
- Cormode & Muthukrishnan, "An Improved Data Stream Summary: The Count-Min Sketch and its Applications" (2005)
- Fan et al., "Cuckoo Filter: Practically Better Than Bloom" (CoNEXT 2014)
- Redis docs, HyperLogLog: https://redis.io/docs/latest/develop/data-types/probabilistic/hyperloglogs/
