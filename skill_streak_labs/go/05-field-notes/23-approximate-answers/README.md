# Approximate Answers: Bloom, HLL, Count-Min

Full notes: [NOTES.md](NOTES.md)

_Field Note · Fundamentals, Distributed Systems · ~20 min_

## What it covers
Questions that only need a fast "definitely not": a Bloom filter trades a small tunable false-positive rate for O(1) membership checks that never touch disk. HyperLogLog and count-min sketch extend the idea to counting.

## Core ideas to own
- Bloom filter: bit array of m bits, k hash functions. Add sets k bits; query checks k bits. No false negatives; false positives ≈ (1 - e^(-kn/m))^k.
- Sizing: ~10 bits per element with k≈7 gives ~1% FP. Optimal k = (m/n) ln 2.
- No deletes in a plain Bloom filter; counting Bloom or cuckoo filters support deletes.
- Uses: LSM-tree SSTable lookups (skip files), CDN "one-hit wonder" filtering, crawler URL dedupe, weak password check.
- HyperLogLog: distinct count in ~12 KB with ~0.8% error (Redis PFADD/PFCOUNT); mergeable across shards.
- Count-min sketch: frequency estimates, overestimates only; heavy hitters / hot key detection.
- Quantile sketches (t-digest, KLL): mergeable p99/p99.9 across hosts. Averaging per-host p99s is wrong; merge the sketches or histograms instead.
- All are mergeable, fixed-memory, approximate; choose only where an approximate answer is acceptable.

## Classic traps interviewers probe
- Using a Bloom filter where false positives are unacceptable without a fallback check.
- Not resizing as n grows (FP rate climbs).
- Expecting deletes to work.
- Exact unique counts at billions scale with a set.

## How to test your understanding here
1. Self-quiz:
   1. Which error can a Bloom filter make?
   2. Bits needed for 1% FP with 10M items?
   3. Why do LSM databases use Bloom filters?
   4. How does HLL estimate cardinality?
   5. What does count-min sketch over- or under-estimate?
   <details><summary>Answers</summary>

   1. False positive only.
   2. ~96M bits ≈ 12 MB.
   3. Skip reading SSTables that definitely don't contain the key.
   4. Tracks the max number of leading zeros of hashes per register; harmonic mean across registers.
   5. Overestimates (collisions add), never underestimates.
   </details>
2. Hands-on: Go program using `github.com/bits-and-blooms/bloom/v3`: insert 1M keys sized for 1% FP, query 1M absent keys, measure FP rate (expect ~1%). Then insert 3M into the same filter and re-measure (expect much higher). Docker Redis: `PFADD` 10M random ids, compare `PFCOUNT` with the exact count and check memory with `MEMORY USAGE`.

## Links to practice items
- Crawling the Web Politely, Partitioned Wide-Row Databases
- Short Links Service (design it)
