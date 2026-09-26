---
lesson: algorithms-BR-03-worst-case-what-breaks
title: "Adversarial inputs: what breaks"
skill: algorithms
track: sorting-searching
level: BR
status: verified
version-pin: "none (timeless; snippets Python 3.12)"
question-count: 10
updated: 2026-09-26
---

## algorithms-BR-03-worst-case-what-breaks-q01

```yaml
id: algorithms-BR-03-worst-case-what-breaks-q01
format: what-breaks
difficulty: 4
tags: [quicksort, pivot-choice, sorted-input]
source: https://en.wikipedia.org/wiki/Quicksort
last-verified: 2026-09-26
status: verified
```

### Stem

A homegrown quicksort picks the *first* element as pivot. It has been fast
for years on ingest batches that arrive shuffled. A new upstream service
helpfully pre-sorts its batches before sending them. What breaks?

### Scenario

```
pivot = a[lo]                      # first element
input change: shuffled batches → already-sorted batches, n ≈ 10^6
```

### Options

- A) Sorted input makes partitioning skip its swap phase, silently leaving
  the output unsorted
- B) Sorted batches contain duplicate keys, which first-element pivots
  cannot partition
- C) Every partition splits n into (0, n−1): Θ(n²) time and Θ(n) depth, so
  10⁶ recursion frames may crash the process first
- D) The sort stays O(n log n) but loses stability, reordering equal keys
  from the upstream order that downstream consumers rely on

### Answer

C

### Why

First-element pivot on sorted input is the canonical degenerate case: each
call strips one element, giving the Θ(n²) recurrence T(n) = T(n−1) + Θ(n)
and linear stack depth — a crash risk (stack overflow) stapled to a
~5·10⁴× slowdown (n / log₂ n at n = 10⁶). The operational lesson is that
"worst case" is not a probability statement: a *benign* upstream change
walked the input distribution straight into it. Median-of-three,
randomized pivots, or introsort's depth guard all exist to break the
correlation between input structure and pivot quality.

### Why not

- A) Partitioning is correct on any input; performance, not correctness,
  is what degrades.
- B) Duplicates affect partition balance under *any* pivot rule and are
  handled (three-way partitioning helps); they are not the cliff here.
- D) This quicksort was never stable, and Θ(n log n) is precisely what it
  stops being.

### Probe

Why does switching to a *randomized* pivot defuse this permanently rather
than just moving the bad case — what would an adversary now need to know
to force Θ(n²)?

## algorithms-BR-03-worst-case-what-breaks-q02

```yaml
id: algorithms-BR-03-worst-case-what-breaks-q02
format: what-breaks
difficulty: 5
tags: [hash-flooding, dos, siphash]
source: https://www.aumasson.jp/siphash/siphash.pdf
last-verified: 2026-09-26
status: verified
```

### Stem

A web framework parses request parameters into a hash table keyed by a
fast, *unkeyed* public hash (think FNV). Keys are attacker-controlled.
What breaks under a deliberately crafted request?

### Scenario

```
POST body: ~10^5 parameter names, all precomputed offline to hash to the
same bucket; parser inserts each into a chained hash table
```

### Options

- A) The table rejects colliding keys, so the attacker can overwrite other
  users' parameters
- B) The table's load factor triggers repeated rehashing, which is where
  all the CPU goes
- C) The collisions exhaust the 32-bit hash space, corrupting unrelated
  buckets
- D) Every insert collides: the chain makes each insert O(chain length),
  so one request costs Θ(n²) server CPU — hash flooding, a remote DoS
  requiring only a POST body; keyed hashing (SipHash with a per-process
  secret) removes the attacker's ability to precompute collisions

### Answer

D

### Why

With a public, unkeyed hash the attacker computes collisions offline at
leisure; the server then does 1 + 2 + … + n chain comparisons — quadratic
work delivered in linear bytes. This is the attack class (the late-2011
hashDoS wave) that motivated SipHash: the paper targets "hash-table lookups
protected against hash-flooding denial-of-service attacks" with a keyed PRF
whose 128-bit secret key makes multicollisions uncomputable without key
recovery, and Python, Ruby and Rust now use SipHash in their hash tables. The BR point: worst
case stops being a tail event the moment inputs are adversarial — it
becomes the *expected* case under attack.

### Why not

- A) Hash tables resolve collisions; they never reject or overwrite
  distinct keys that merely share a bucket.
- B) Rehashing redistributes by the same public hash — the crafted keys
  still collide after every resize; resizing is why the attack *survives*
  growth, not the cost center.
- C) Colliding in one bucket touches one chain; other buckets are
  untouched — "corruption" misreads a performance attack as a memory
  bug.

### Probe

The team proposes keeping FNV but capping chain length at 100 and
rejecting requests that exceed it. What legitimate traffic breaks, and
why is per-process keyed hashing strictly better?

## algorithms-BR-03-worst-case-what-breaks-q03

```yaml
id: algorithms-BR-03-worst-case-what-breaks-q03
format: mcq
difficulty: 5
tags: [quicksort, adversary-argument, mcilroy]
source: https://www.cs.dartmouth.edu/~doug/mdmspe.pdf
last-verified: 2026-09-26
status: verified
```

### Stem

McIlroy's "killer adversary" drives a quicksort to quadratic time without
ever seeing its code — it only interposes on the comparison function.
Which property of a quicksort makes it vulnerable to this adversary?

### Options

- A) It uses Hoare partitioning, whose crossing pointers the adversary can
  desynchronize
- B) Pivot choice uses O(1) comparisons and partitioning compares only
  against the pivot, so lazily fixed values let the adversary make every
  split lopsided
- C) It compares elements by subtraction, which the adversary overflows to
  reverse comparison signs
- D) It recurses on the smaller side first, letting the adversary inflate
  the larger side unobserved until that deferred call finally runs on a
  skewed range

### Answer

B

### Why

McIlroy treats unseen values as "gas" whose mutual order is unknown,
answers each comparison so the pivot compares low against almost every
item not seen during pivot selection, and freezes concrete values only when
forced — a consistent input is produced *after* the run that makes this
exact execution quadratic. The paper's assumptions are mild (single thread,
O(1)-comparison pivot choice, partition comparisons that involve the pivot,
compare-and-copy only) and cover median-of-three and even random pivots:
the method works "even a randomizing one". Randomization changes the
payoff, not the attack — the input built during one run is bad for that
run only, so a precomputed input replayed later no longer forces Θ(n²).

### Why not

- A) The adversary never touches pointer mechanics; Lomuto partitioning
  falls identically.
- C) The technique needs no arithmetic tricks — it answers honest
  three-way comparisons consistently.
- D) Recursion order changes stack depth, not partition sizes; the
  adversary starves partitions either way.

### Probe

Your library exposes user-supplied comparators (as every generic sort
does). Does McIlroy's paper describe an attack you can fully prevent, or
a floor you can only mitigate — and what does introsort change about the
outcome?

## algorithms-BR-03-worst-case-what-breaks-q04

```yaml
id: algorithms-BR-03-worst-case-what-breaks-q04
format: what-breaks
difficulty: 5
tags: [regex, catastrophic-backtracking, redos]
source: https://swtch.com/~rsc/regexp/regexp1.html
last-verified: 2026-09-26
status: verified
```

### Stem

An input validator uses the regex `^(a+)+$` under a backtracking engine
(Python `re`, PCRE, Java). QA never had a problem. An attacker submits
`"a" * 40 + "X"`. What breaks?

### Scenario

```
pattern: ^(a+)+$        engine: backtracking
input:   "aaaa…a" (40 a's) + "X"    — almost matches, then can't
```

### Options

- A) Matching is slow only if the string also contains multibyte
  characters that defeat the engine's byte-level fast path, and plain ASCII like
  this payload stays on the fast path
- B) The engine correctly rejects in linear time but raises a
  stack-overflow error from the capture group
- C) Nested quantifiers give exponentially many ways to split the a's
  between inner and outer +; on failure the engine tries them all — ~2⁴⁰
  backtracks (ReDoS)
- D) The regex silently accepts the input because backtracking gives up
  after a fixed attempt budget

### Answer

C

### Why

Russ Cox's article shows the same phenomenon on a pathological pattern:
the backtracking approach "requires O(2ⁿ) time", where a Thompson-NFA
simulation is linear. On CPython 3.12, `re.match(r'^(a+)+$', 'a'*n + 'X')`
took 0.005 s, 0.026 s and 0.083 s at n = 18, 20, 22 — roughly 4× per two
extra a's, so n = 40 runs for hours. The trap's anatomy: *matching* inputs are fast (first
decomposition works); only the near-miss explores the exponential split
space, which is why tests full of valid inputs never see it. Defenses:
rewrite to remove nested quantifiers (`^a+$` here), use a linear-time
engine (RE2, Go regexp, Rust regex), or budget the engine (timeouts,
.NET's backtracking limits).

### Why not

- A) The blowup is structural (quantifier nesting), indifferent to
  encoding details.
- B) Linear-time rejection is exactly what backtracking engines fail to
  guarantee — that's the linear-engine behavior.
- D) Classic backtracking engines have no default attempt budget; they
  grind to completion (some frameworks bolt on timeouts precisely because
  of this).

### Probe

Why does switching to RE2 forbid backreferences like `\1`, and what does
that tell you about where the exponential cost actually lives?

## algorithms-BR-03-worst-case-what-breaks-q05

```yaml
id: algorithms-BR-03-worst-case-what-breaks-q05
format: debug-snippet
difficulty: 4
tags: [bst, degenerate-tree, sorted-insert]
source: https://en.wikipedia.org/wiki/Binary_search_tree
last-verified: 2026-09-26
status: verified
```

### Stem

This index builder crashes with `RecursionError` in production when fed
an export file, though it handled random test data at the same size. Why?

### Code

```python
class Node:
    def __init__(self, key):
        self.key, self.left, self.right = key, None, None

def insert(root, key):
    if root is None:
        return Node(key)
    if key < root.key:
        root.left = insert(root.left, key)
    else:
        root.right = insert(root.right, key)
    return root

root = None
for key in load_keys("export.dat"):   # export happens to be sorted
    root = insert(root, key)
```

### Options

- A) Sorted keys send every insert right: the BST degenerates into an
  n-deep chain, so recursion depth hits n; random data stayed shallow by
  luck
- B) Duplicate keys in the export create cycles, so the recursion never
  reaches a None child and keeps descending through the same nodes until
  the limit trips
- C) `insert` loses subtrees because it reassigns `root.left`/`root.right`
  on every call instead of only at the leaf
- D) Python's recursion limit is 100 frames, too low even for a balanced
  tree of this size

### Answer

A

### Why

An unbalanced BST's shape is a function of insertion order — the
Θ(log n) average-case bounds assume a well-mixed order, and sorted keys
degrade the tree to a linked list of depth n. Sorted input is not exotic: exports, index scans, and
merged logs produce it constantly, so "the tests were random" is exactly
the false comfort. The fixes change the structure, not the data:
self-balancing trees (red-black/AVL), or shuffle before bulk-build, or
build balanced from sorted input directly (midpoint recursion) — plus
iterative insertion if deep recursion must be tolerated at all.

### Why not

- B) Duplicates go right and deepen the chain; reference cycles cannot
  form from fresh nodes.
- C) The reassignment pattern is the standard functional-style insert; it
  rebuilds the path but drops nothing.
- D) The default limit is 1000, ample for log₂(n) of any storable n —
  depth n is what breaches it.

### Probe

The same export is fed to a hash map with no incident. What property does
the BST buy that the hash map doesn't, and when is that worth the
balancing machinery?

## algorithms-BR-03-worst-case-what-breaks-q06

```yaml
id: algorithms-BR-03-worst-case-what-breaks-q06
format: what-breaks
difficulty: 4
tags: [binary-search, trusted-invariants, silent-wrongness]
source: https://cp-algorithms.com/num_methods/binary_search.html
last-verified: 2026-09-26
status: verified
```

### Stem

A lookup service binary-searches arrays uploaded by partners, whose API
contract says "sorted ascending". Nothing validates this. One partner
ships an almost-sorted array. What breaks — and why is it worse than a
crash?

### Scenario

```
partner upload: [10, 20, 90, 40, 50, 70]   # one element misplaced
service: binary search per query, contract-trusted, no validation
```

### Options

- A) The first query on the bad array raises IndexError, paging the
  on-call immediately
- B) The search degrades to a linear scan, tripping latency alerts while
  answers stay correct, so the on-call engineer sees the regression within
  minutes
- C) All queries fail uniformly, which monitoring detects within one
  scrape interval
- D) Probes crossing the misplaced region silently miss present values
  while other queries succeed: intermittent wrong answers, no error signal

### Answer

D

### Why

Binary search's discards are proofs *conditional on sortedness*: probing
90 "proves" 40 lies left, so the real 40 is discarded unexamined — some
keys vanish while most queries work. Broken invariants in trusted inputs
produce the worst operational failure class: partial, silent, and
attributable to the wrong component (the service "loses" data the partner
corrupted). The defense menu is a cost line, not free: O(n) validation at
ingest (once per upload — cheap relative to queries), checksums/contracts
enforced at the boundary, or tolerating and detecting via shadow linear
checks on a sample of queries.

### Why not

- A) Indices stay in bounds; the pointers converge normally on wrong
  regions — nothing throws.
- B) There is no fallback scan in binary search; latency stays excellent,
  which is part of the camouflage.
- C) Uniform failure would be a gift; unaffected probe paths keep
  succeeding, defeating naive monitoring.

### Probe

Validation at ingest is O(n) once; a partner uploads hourly and serves
10⁶ queries/hour. Frame the check as an amortized cost per query — is
there any remaining argument against it?

## algorithms-BR-03-worst-case-what-breaks-q07

```yaml
id: algorithms-BR-03-worst-case-what-breaks-q07
format: order-steps
difficulty: 4
tags: [incident-response, algorithmic-dos, mitigation]
source: https://swtch.com/~rsc/regexp/regexp1.html
last-verified: 2026-09-26
status: verified
```

### Stem

CPU on an API fleet pins at 100% whenever a specific client sends
traffic; requests are small and well-formed. You suspect an algorithmic-
complexity attack (deliberate or accidental). Order the response.

### Steps

- A) Profile a stuck worker (sample stacks / py-spy) to find where time
  goes — confirm a specific quadratic-or-worse code path (regex engine,
  hash inserts, sort) rather than volume
- B) Reproduce the blowup offline: extract the triggering payload, run it
  against the suspect path, measure growth on scaled-down variants to
  confirm super-linear behavior
- C) Mitigate now, cheaply: rate-limit or block the payload shape, cap
  input sizes, add timeouts around the hot path — stop the bleeding
  without an algorithm change
- D) Fix the class, not the instance: swap in the worst-case-safe
  alternative (linear-time regex engine, keyed hash, introsort/guarded
  recursion) and add a regression test with the adversarial payload

### Answer

A, B, C, D

### Why

Diagnose → confirm super-linearity → stop the bleeding → remove the
class. Profiling and offline reproduction distinguish "algorithmic worst
case" from "just load" — the two have opposite fixes (better algorithm vs
more capacity), and scaled-down growth measurement is the cheap, decisive
test. Mitigation comes before the fix because caps and timeouts deploy in
minutes while algorithm swaps need review; the class fix matters because
payload-specific blocks are whack-a-mole — Cox's point is structural: some engines/structures
simply cannot be driven super-linear, and moving to one retires the whole
attack class.

### Probe

Your fix caps request-body size at 64 KB. The hash-flooding and ReDoS
payloads in this lesson both fit in a few KB. What does that say about
input-size caps as a primary defense?

## algorithms-BR-03-worst-case-what-breaks-q08

```yaml
id: algorithms-BR-03-worst-case-what-breaks-q08
format: mcq
difficulty: 5
tags: [introsort, worst-case-guarantee, hybrid-sorts]
source: https://en.wikipedia.org/wiki/Introsort
last-verified: 2026-09-26
status: verified
```

### Stem

Introsort (used by C++ std::sort implementations) runs quicksort but
switches to heapsort once recursion depth exceeds ~2·log₂ n. Which
argument best defends this design against "just use heapsort everywhere —
it's O(n log n) worst-case anyway"?

### Options

- A) Heapsort is O(n²) on nearly-sorted inputs, so it cannot be used as
  the primary algorithm
- B) Common inputs keep quicksort's faster, cache-friendly partitioning;
  only adversarial ones pay heapsort's constants, still O(n log n) worst
  case
- C) Pure heapsort is unstable, while the introsort hybrid preserves the
  input order of equal keys
- D) The depth guard exists to bound stack memory on adversarially deep
  recursions, and any performance effects of switching to heapsort there
  are purely incidental

### Answer

B

### Why

Musser's design converts quicksort's worst case from Θ(n²) to O(n log n)
while leaving the fast path untouched: the guard fires only when
partitioning has already gone pathological (libstdc++ and libc++ use a
maximum depth of 2×log₂ n), so
adversaries — including McIlroy-style comparison adversaries — get
bounded damage, and ordinary inputs never pay heapsort's poorer cache
behavior (heap siblings are far apart; partitioning streams
sequentially). It is the template answer for "defend a hybrid": worst
case owned by one algorithm, constants owned by another, with a cheap
trigger deciding which regime you're in.

### Why not

- A) Heapsort is O(n log n) on *all* inputs — misstating an alternative's
  weakness is the fastest way to lose the defense; its real cost is
  constants, not asymptotics.
- C) Neither std::sort nor introsort is stable; stability is a decoy
  (that's std::stable_sort's job).
- D) Stack depth can be bounded separately (recurse on the smaller side,
  loop on the larger); the depth guard is about *time* blowup.

### Probe

Why 2·log₂ n rather than triggering heapsort on the first unbalanced
partition — what would the eager trigger cost on realistic inputs?

## algorithms-BR-03-worst-case-what-breaks-q09

```yaml
id: algorithms-BR-03-worst-case-what-breaks-q09
format: what-breaks
difficulty: 5
tags: [hash-collisions, structural-defense, treeified-buckets]
source: https://openjdk.org/jeps/180
last-verified: 2026-09-26
status: verified
```

### Stem

After the hashDoS advisories, one platform adopted a keyed hash (SipHash,
secret per process); another kept its fast public hash but converts any
bucket exceeding a threshold from a chain into a balanced tree. An
attacker with full knowledge of each platform's code sends crafted keys.
What breaks, where?

### Scenario

```
platform 1: keyed SipHash, chained buckets
platform 2: public fast hash, buckets treeify past 8 entries (O(log k) per op)
attack: offline-precomputed colliding key sets, sent in bulk
```

### Options

- A) Platform 2's trees rebalance on every insert, making the attack
  *worse* than with chains
- B) Platform 1: precomputation fails — collisions depend on a secret the
  attacker lacks, so the attack never starts. Platform 2: the attacker
  still lands everything in one bucket, but per-op cost is capped at
  O(log n) — degraded (log-factor slowdown, ordering requirements on
  keys) yet no longer quadratic. Both survive; they pay differently.
- C) Platform 1 is vulnerable because SipHash is slower, giving the
  attacker more CPU per request; platform 2 is immune
- D) Both platforms remain fully vulnerable: collisions are inevitable by
  the pigeonhole principle regardless of keying or bucket shape

### Answer

B

### Why

These are the two defense archetypes and a panel expects you to price
both. Keying (SipHash's target: "hash-table lookups protected against
hash-flooding denial-of-service attacks") removes the attacker's *knowledge*: without the 128-bit
key, crafted multicollisions reduce to guessing. Structural hardening
(treeified buckets — JEP 180 switches a HashMap bucket from a linked list
to a balanced tree past a threshold, 8 entries in OpenJDK) removes the
*quadratic amplification* instead: the worst bucket costs O(log n), so
the attack degrades service by a log factor rather than seizing it. The
tradeoffs differ — keying needs key secrecy and slightly slower hashing;
treeification needs comparable keys and more complex buckets — which is
why some systems deploy both.

### Why not

- A) Balanced-tree insertion is O(log k) including rebalancing — strictly
  better than the O(k) chain the attack relies on.
- C) SipHash's per-key cost is a few ns on short keys; handing the
  attacker "more CPU per request" is not a vulnerability model.
- D) Pigeonhole guarantees collisions *exist*, not that an attacker can
  *find* them cheaply (keyed) or *profit* from them (treeified) — the
  inevitability argument ignores both defense mechanisms.

### Probe

Platform 2's treeification requires keys to be mutually comparable. Your
key type has no total order (arbitrary bytes with a custom equality).
Which defense remains available, and what does that decide for you?

## algorithms-BR-03-worst-case-what-breaks-q10

```yaml
id: algorithms-BR-03-worst-case-what-breaks-q10
format: what-breaks
difficulty: 5
tags: [quickselect, adversarial-inputs, median-of-medians]
source: https://en.wikipedia.org/wiki/Quickselect
last-verified: 2026-09-26
status: verified
```

### Stem

A metrics service computes p99 latency with quickselect ("expected O(n),
beats sorting") over arrays that include client-reported timing values.
An abusive client learns the pivot rule is deterministic. What breaks?

### Scenario

```
quickselect: deterministic pivot (median-of-three on fixed positions)
input: partially attacker-controlled arrays, n ≈ 10^6, computed per scrape
```

### Options

- A) Crafted values make each partition shave O(1) elements: "expected
  O(n)" becomes Θ(n²) on demand, since the fixed pivot has no randomness
- B) Adversarial values make quickselect return the wrong order statistic,
  corrupting the p99 metric silently while every scrape still completes on
  time
- C) The attack only works if the client controls more than half the
  array's values
- D) Quickselect allocates O(n) extra memory under skewed partitions,
  OOMing the scraper

### Answer

A

### Why

"Expected O(n)" is a theorem about the algorithm's *own* randomness (or
about non-adversarial inputs); a deterministic pivot converts it into a
promise the adversary can void at will — same trap as deterministic
quicksort, and McIlroy's adversary construction applies here too. The
escape routes have different prices: randomized pivots restore expected
O(n) against any fixed input (attacker must predict the RNG); median-of-
medians guarantees worst-case O(n) but its pivot overhead is high enough
that it is "generally not used in practice" (Wikipedia, Quickselect);
introselect-style hybrids fall back to it only when partitions go bad. For partially untrusted input feeding a hot loop, "expected"
without owned randomness is not a bound at all.

### Why not

- B) Quickselect returns the exact k-th statistic on any input —
  correctness is unconditional; only running time is at stake.
- C) The adversary needs enough influence to shape partitions, but
  "more than half" is an invented threshold — even a minority of crafted
  values placed against a known pivot rule degrades the split badly.
- D) In-place partitioning uses O(1) auxiliary space regardless of
  balance; memory is not the failure axis.

### Probe

You switch to randomized pivots. The abusive client now times requests to
estimate your RNG state. What property of the RNG (and of per-request
reseeding) determines whether that's a real threat or noise?
