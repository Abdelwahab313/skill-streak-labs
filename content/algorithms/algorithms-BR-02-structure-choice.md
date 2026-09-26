---
lesson: algorithms-BR-02-structure-choice
title: Data-structure choice under constraints
skill: algorithms
track: linked-hash-structures
level: BR
status: verified
version-pin: "none (timeless; snippets Python 3.12)"
question-count: 10
updated: 2026-09-26
---

## algorithms-BR-02-structure-choice-q01

```yaml
id: algorithms-BR-02-structure-choice-q01
format: what-breaks
difficulty: 4
tags: [lru-cache, eviction, hash-plus-list]
source: https://docs.python.org/3/library/collections.html#collections.OrderedDict
last-verified: 2026-09-26
status: verified
```

### Stem

An LRU cache is built as a plain dict of key → (value, last_used_ts);
eviction scans all entries for the smallest timestamp. It passed review
("dict ops are O(1)") with 10³ entries. The cache is resized to 10⁷
entries under a 5 ms p99. What breaks?

### Scenario

```
get/put: dict access + timestamp update      → O(1)
evict (on every put at capacity): min() scan → O(n), n = 10^7
```

### Options

- A) Dicts cannot store 10⁷ entries without collisions degrading get to
  O(n)
- B) The dict's iteration order changes across resizes, so the scan
  returns nondeterministic victims that differ from run to run
- C) Timestamps collide at high write rates, evicting the wrong key and
  corrupting the cache
- D) Eviction is a Θ(n) scan on every at-capacity put: the O(1) story
  covered reads, not the 10⁷-entry write path

### Answer

D

### Why

At capacity, *every* put pays the min-scan — the expensive path becomes
the common path exactly when the cache is doing its job. The canonical fix
pairs the hash map with an ordering structure that makes "least recent"
O(1): a doubly linked list threaded through the entries, which is
precisely what OrderedDict provides (`popitem(last=False)`,
`move_to_end()` — the docs note this "makes it suitable for implementing
various kinds of LRU caches"). Structure choice
must cover every operation in the loop, not just the flattering ones.

### Why not

- A) A sane hash function keeps dict gets O(1) average at 10⁷ entries;
  scale alone doesn't break hashing.
- B) The scan takes a min over values; iteration order affects only
  tie-breaks, not correctness or cost.
- C) Ties evict *a* least-recent key rather than a wrong one — sloppier
  LRU, not corruption, and not the latency cliff.

### Probe

Strict LRU order is relaxed to "evict something from the oldest ~10%".
What cheaper designs does that unlock, and what do real caches (e.g.
CLOCK-style approximations) trade away?

## algorithms-BR-02-structure-choice-q02

```yaml
id: algorithms-BR-02-structure-choice-q02
format: mcq
difficulty: 4
tags: [heap-vs-bst, operation-mix]
source: https://docs.python.org/3/library/heapq.html
last-verified: 2026-09-26
status: verified
```

### Stem

A job scheduler needs exactly two operations at scale: insert a job with a
priority, and pop the minimum-priority job. A reviewer suggests a balanced
BST "because it's more general". Which argument best defends the binary
heap instead?

### Options

- A) The heap does both ops in O(log n) on a flat array with no pointers or
  rebalancing; unused generality is pure cost
- B) A balanced BST cannot return the minimum without an O(n) traversal
- C) The heap does insert and pop-min in O(1), strictly beating the tree's
  O(log n)
- D) Heaps keep all elements fully sorted, so future requirements like range
  scans or rank-order queries are covered for free

### Answer

A

### Why

Both structures meet the stated ops in O(log n); the tiebreak is constants
and fit: an implicit array heap (heapq's model) has no child pointers, no
rotations, and contiguous memory. The BST's extra powers — ordered
iteration, successor queries, range scans — are exactly the operations the
workload doesn't contain, and a panel expects the choice to be justified
by the *operation mix*, not by capability lists. If the mix later grows a
"cancel arbitrary job" op, the answer changes — that's the constraint
doing the choosing.

### Why not

- B) A BST's minimum is the leftmost node: O(log n), or O(1) with a min
  pointer.
- C) Heap insert and pop-min are O(log n) (only peek-min is O(1));
  overclaiming the bound is the fastest way to lose the defense.
- D) A heap maintains only the partial heap order — "fully sorted" is the
  most common heap misconception.

### Probe

The scheduler must now also cancel arbitrary jobs by id in O(log n).
What has to be bolted onto the heap to keep it, and at what point does
the tree (or an indexed heap) win outright?

## algorithms-BR-02-structure-choice-q03

```yaml
id: algorithms-BR-02-structure-choice-q03
format: what-breaks
difficulty: 4
tags: [queue, python-lists, deque]
source: https://docs.python.org/3/library/collections.html#collections.deque
last-verified: 2026-09-26
status: verified
```

### Stem

A message relay uses a Python list as its FIFO buffer: producers
`append()`, the consumer does `pop(0)`. Load testing at 10⁶ buffered
messages shows consumer throughput collapsing as the buffer grows. What
breaks?

### Scenario

```
buffer = []           # FIFO
producer: buffer.append(msg)
consumer: msg = buffer.pop(0)
```

### Options

- A) `append` starts reallocating on every call once the list passes 10⁵
  entries
- B) Python lists are thread-unsafe, so the GIL forces each pop to lock
  and copy the whole list, a cost that grows with every buffered message
- C) `pop(0)` shifts all remaining elements: Θ(n) per message, so the
  consumer slows exactly when backlog is worst; use deque.popleft()
- D) Lists store messages by value, and copying large messages on pop
  dominates at depth

### Answer

C

### Why

The failure is load-correlated, which makes it operationally vicious: the
deeper the backlog, the more the consumer pays per message, so backpressure
feeds on itself. The docs draw exactly this line — deques give "O(1)
performance in either direction", while lists "incur O(n) memory movement
costs" for pop(0). Choosing list-as-queue is fine at toy depth; the
constraint that kills it is sustained backlog, and the defense of any
buffer structure must be made at the *worst-case depth*, not the demo
depth.

### Why not

- A) Geometric over-allocation keeps append O(1) amortized at every size.
- B) The GIL serializes bytecode; it neither locks per-op nor copies the
  list.
- D) Lists hold references; pop moves pointers, and message size never
  enters the per-slot cost.

### Probe

Backlog occasionally exceeds RAM and must spill to disk. Which structure
family replaces the deque then, and which property of FIFO access makes
that spill cheap?

## algorithms-BR-02-structure-choice-q04

```yaml
id: algorithms-BR-02-structure-choice-q04
format: what-breaks
difficulty: 5
tags: [hash-set, prefix-queries, tries]
source: https://en.wikipedia.org/wiki/Hash_table
last-verified: 2026-09-26
status: verified
```

### Stem

An autocomplete backend stores 10⁷ product names in a hash set, defended
with "membership is O(1)". The feature spec changes from exact match to
prefix search ("show everything starting with the typed text"). What
breaks?

### Scenario

```
old query: name in product_set                 → O(1) average
new query: all names with prefix p, ≤10 results, <10 ms
```

### Options

- A) The hash set can answer prefixes by hashing the prefix and probing
  its bucket, but only for prefixes over 3 characters, which are selective enough
- B) The set must first be deduplicated, since prefix queries surface the
  duplicates hashing had hidden
- C) Prefix search works but returns results in hash order, requiring an
  extra O(k log k) sort
- D) Hashing scatters similar keys by design, so a prefix query can only
  scan all 10⁷ entries — the operation the structure was chosen for is gone

### Answer

D

### Why

A hash function's virtue — spreading "abc" and "abd" to unrelated buckets
— is exactly what makes it useless for range/prefix structure; a hash
table implements the dictionary operations (insert/search/delete) and
nothing order-based. Prefix workloads call for structures that *preserve*
key order or share key structure: a trie/radix tree (O(|p|) descent, then
enumerate), or a sorted array with two binary searches bracketing the
prefix range. The BR-grade instinct is recognizing that a spec change
silently swapped the required operation set out from under the structure.

### Why not

- A) A prefix's hash shares nothing with its extensions' hashes at any
  length — the 3-character carve-out is invented.
- B) Sets are duplicate-free by definition; duplication is a decoy.
- C) There is no "prefix result set" to sort; retrieval itself is the
  broken step.

### Probe

Names arrive and expire continuously (10³ updates/sec). Compare trie vs
sorted-array-with-bracketing under that churn — which bound degrades,
and why?

## algorithms-BR-02-structure-choice-q05

```yaml
id: algorithms-BR-02-structure-choice-q05
format: order-steps
difficulty: 4
tags: [structure-selection, methodology]
source: https://en.wikipedia.org/wiki/Hash_table
last-verified: 2026-09-26
status: verified
```

### Stem

You must pick the store for a rate-limiter's per-client counters
(10⁶ clients, hot path: lookup+increment; hourly job: dump all clients
sorted by usage). Order the selection procedure as you would defend it in
a design review.

### Steps

- A) Enumerate the operation mix with frequencies: ~10⁴/sec
  lookup+increment (hot), 1/hour full sorted dump (cold)
- B) Cost the candidates per operation: hash map O(1)/O(n log n) dump;
  balanced tree O(log n)/O(n) ordered walk
- C) Weigh costs by frequency: 10⁴/sec × the hot-path delta dominates;
  the hourly dump's O(n log n) sort (~2·10⁷ ops) is noise at that cadence
- D) Choose the hash map and record the losing constraint: if sorted
  dumps became frequent or incremental, the tree's ordered walk would
  flip the decision

### Answer

A, B, C, D

### Why

The procedure *is* the defense: operations → per-op costs → frequency-
weighted totals → decision plus the constraint that would reverse it.
Skipping the operation inventory is how "more general" structures win
reviews they should lose; skipping the recorded losing constraint is how
decisions fossilize after the workload shifts. Any structure question in a
bar-raiser loop is really asking for this loop.

### Probe

Product asks for a live "top-10 heaviest clients" widget refreshing every
second. Which step's numbers change, and does the decision flip or does a
hybrid (hash map + small heap) dominate?

## algorithms-BR-02-structure-choice-q06

```yaml
id: algorithms-BR-02-structure-choice-q06
format: what-breaks
difficulty: 5
tags: [linked-lists, cache-locality, middle-insertion]
source: https://en.wikipedia.org/wiki/Linked_list
last-verified: 2026-09-26
status: verified
```

### Stem

An editor's document model uses a doubly linked list of lines, defended
with "insertion in the middle is O(1), arrays are O(n)". Profiling on
large documents shows edits are slow anyway. What broke in the defense?

### Scenario

```
edit at line k: walk from head to node k, then splice in O(1)
document: 10^6 lines, edits uniformly distributed
```

### Options

- A) The list's prev-pointers make insertion O(log n), not O(1), on
  64-bit systems
- B) Doubly linked lists cannot represent empty lines, forcing sentinel
  nodes that double memory
- C) Splicing invalidates the list's iterators, so each edit rebuilds the
  traversal state at O(n log n) before the next edit can apply
- D) The O(1) splice needs the node *in hand*, and reaching it is an O(n)
  pointer walk with a cache miss per hop

### Answer

D

### Why

"Linked list gives O(1) insert" is true only *given a reference to the
position* — without random access, locating the node means iterating
through the list (Wikipedia, Linked list), and on modern hardware each hop is a dependent pointer chase (near-guaranteed cache
miss), while an array's O(n) memmove streams contiguously. So the honest
comparison at "edit line k" is O(n) slow hops vs O(n) fast moves — the
list often *loses* its own headline matchup. Structures that actually win
this workload index position: gap buffers, piece tables, ropes, or
order-statistic trees with O(log n) positional access.

### Why not

- A) Pointer width changes bytes per node, never the operation's
  asymptotics.
- B) Empty lines are nodes with empty payloads; sentinels are one node
  per list, not per line.
- C) Splices touch two neighbors; other references stay valid — that's a
  selling point of lists, not a cost.

### Probe

Edits turn out to cluster near the cursor rather than uniformly. Which of
the losing structures becomes defensible now, and what does the gap
buffer exploit about that access pattern?

## algorithms-BR-02-structure-choice-q07

```yaml
id: algorithms-BR-02-structure-choice-q07
format: mcq
difficulty: 5
tags: [bloom-filter, false-positives, memory-constraints]
source: https://en.wikipedia.org/wiki/Bloom_filter
last-verified: 2026-09-26
status: verified
```

### Stem

A crawler tracks ~10⁹ seen URLs with only ~2 GB of RAM for the check.
Duplicate fetches are expensive and must not happen; skipping a small,
bounded fraction (~1%) of newly discovered URLs is acceptable because the
frontier rediscovers them on later crawls. Which argument correctly
defends a Bloom filter here?

### Options

- A) A Bloom filter supports deleting URLs whose pages changed, keeping
  the set fresh without growth
- B) A Bloom filter stores compressed copies of each URL, so doubtful
  entries can be recovered and verified before skipping
- C) Its errors are one-sided in exactly the direction the constraints
  tolerate: a URL marked seen is never reported unseen (so duplicates
  cannot happen), false positives only skip new URLs at a rate you size
  for — and ~10 bits/key ≈ 1.2 GB fits where exact string storage
  (tens of GB) cannot
- D) A Bloom filter's false-positive rate is fixed at 1% regardless of
  sizing, which happens to equal the acceptable miss rate

### Answer

C

### Why

The defense maps the structure's error asymmetry onto the requirement
asymmetry. A Bloom filter sets bits and never clears them, so a seen URL
always tests positive — false negatives are structurally impossible, which
discharges the hard "no duplicate fetches" constraint. Its only error is
the false positive: a new URL testing "seen" and being skipped — precisely
the failure the spec prices at ~1% and the crawl loop self-heals. Memory
closes it: "fewer than 10 bits per element are required for a 1% false
positive probability" (Wikipedia, Bloom filter) — ~1.2 GB for 10⁹ URLs — while
any exact structure must store or hash-map 10⁹ variable-length strings.
Change either constraint (skips intolerable, or RAM plentiful) and the
answer changes with it.

### Why not

- A) Plain Bloom filters cannot delete (clearing shared bits corrupts
  other keys); freshness pressure would push toward counting filters at
  several × the memory — a different tradeoff, not a free feature.
- B) Bloom filters store no recoverable per-key data — membership bits
  only; "compressed copies" is the misconception the name invites, and
  relying on it would silently skip URLs it can't actually verify.
- D) FP rate is a design *output* of bits-per-key and hash count, tunable
  from 10% to 0.001%; treating it as a fixed constant means nobody sized
  the filter against the real miss budget.

### Probe

The spec hardens to "never skip a never-seen URL either". What layered
design (filter + authoritative store) satisfies both directions, and
which component now bounds tail latency?

## algorithms-BR-02-structure-choice-q08

```yaml
id: algorithms-BR-02-structure-choice-q08
format: debug-snippet
difficulty: 4
tags: [heapq, tuple-comparison, tie-breaking]
source: https://docs.python.org/3/library/heapq.html
last-verified: 2026-09-26
status: verified
```

### Stem

This priority queue of jobs works in tests but crashes in production with
`TypeError: '<' not supported between instances of 'dict' and 'dict'`.
What is wrong with the structure's use?

### Code

```python
import heapq

pq = []
heapq.heappush(pq, (2, {"job": "reindex"}))
heapq.heappush(pq, (1, {"job": "backup"}))
heapq.heappush(pq, (1, {"job": "compact"}))   # boom
```

### Options

- A) heapq requires unique priorities; duplicate keys corrupt the heap
  invariant
- B) Equal priorities make tuple comparison fall through to the unorderable
  dicts; add a tiebreaker: `(priority, seq, payload)`
- C) Dicts cannot be stored in heaps at all; payloads must be tuples or
  dataclasses
- D) The heap must be created with `heapq.heapify(pq)` before the first
  push, otherwise mixed types are compared unchecked on every push

### Answer

B

### Why

heapq compares whole entries with `<`; tuples compare element-wise, so a
priority tie moves comparison to the next field — here a dict, which
defines no ordering. The docs prescribe the exact fix: "store entries as
3-element list including the priority, an entry count, and the task" — the
monotonic count both restores comparability and makes the queue stable
(FIFO among ties). The test/prod split is the tell: ties never occurred in
the small test set — a structure-choice bug that only load can find.

### Why not

- A) Duplicate priorities are fine for the heap invariant; only the
  *comparison chain* beyond them is the problem.
- C) Any payload works if comparison never reaches it — that is the point
  of the tiebreaker field.
- D) heapify is for transforming an existing list; pushes onto `[]` build
  a valid heap without it.

### Probe

The seq counter is 64-bit and the service runs for years. Does wraparound
threaten the fix, and what does the counter's monotonicity actually
guarantee about ordering among equal priorities?

## algorithms-BR-02-structure-choice-q09

```yaml
id: algorithms-BR-02-structure-choice-q09
format: what-breaks
difficulty: 5
tags: [union-find, dynamic-connectivity, deletions]
source: https://en.wikipedia.org/wiki/Dynamic_connectivity
last-verified: 2026-09-26
status: verified
```

### Stem

A network-partition monitor models "is host A connected to host B?" with
union-find, chosen for its near-O(1) unions and finds. It works until the
first *link failure* must be processed. What breaks?

### Scenario

```
link up   → union(a, b)          # supported, ~O(α(n))
link down → ???                  # remove the edge a–b
query     → find(a) == find(b)
```

### Options

- A) Union-find only merges — components can never split. Path
  compression deliberately forgets *which edges* formed a component, so
  an edge deletion cannot be undone; deletions need a different tool
  (rebuild, offline processing, or link-cut/HDT dynamic connectivity)
- B) The DSU handles deletion if every union is recorded, by re-running
  `union` for all edges except the deleted one — still O(α(n)) per delete
- C) Deletion works via union by rank in reverse, but costs O(log n)
  instead of O(α(n))
- D) find() returns stale roots after a deletion until the next union
  triggers recompression

### Answer

A

### Why

DSU's speed comes from destroying information: compression rewires parent
pointers straight to the root precisely so the merge history is
unrecoverable, and DSU solves connectivity only when edges are never
deleted (Wikipedia, Dynamic connectivity). The monitor's real requirement is *fully dynamic* connectivity
(inserts and deletes), which is a different, much heavier problem —
practical answers are periodic rebuilds from the live edge set (O(E α)
per rebuild), offline divide-and-conquer over the query timeline, or
Holm–de Lichtenberg–Thorup structures at O(log² n) amortized. Choosing
DSU was right until the operation set grew; the failure is in not
re-choosing.

### Why not

- B) Re-running unions is a full rebuild: O(E α(n)) per deletion dressed
  up as O(α(n)) — off by the whole edge count.
- C) "Union in reverse" has no meaning — rank tracks tree shape, not edge
  membership; there is nothing to reverse.
- D) There is no staleness state: the structure simply has no deletion
  operation to be stale *from*.

### Probe

Link failures turn out to be 100× rarer than link-ups and queries. Does
"rebuild the DSU on every deletion" become a defensible design, and what
inequality between rates justifies it?

## algorithms-BR-02-structure-choice-q10

```yaml
id: algorithms-BR-02-structure-choice-q10
format: what-breaks
difficulty: 5
tags: [memory-overhead, python-objects, arrays]
source: https://docs.python.org/3/library/array.html
last-verified: 2026-09-26
status: verified
```

### Stem

A feature-flag service loads 2·10⁸ 32-bit user IDs into a Python
`list[int]` on a 8 GB pod, reasoning "200M × 4 bytes = 800 MB, plenty of
room". The pod OOMs during load. What broke in the estimate?

### Scenario

```
data: 2·10^8 user IDs, each fits in 4 bytes
estimate: 800 MB          actual: pod exceeds 8 GB and dies
```

### Options

- A) Each list element is interned and cached by CPython, doubling every
  ID's storage
- B) A list holds pointers to full int *objects* (~28 bytes each plus an
  8-byte slot): ~7+ GB — the estimate priced the data, not the structure
- C) The list's geometric over-allocation reserves 4× capacity up front,
  turning 800 MB into 3.2 GB
- D) Python ints are 64-bit minimum, so the true size is 1.6 GB — double
  the estimate but within budget, meaning the OOM must be a leak
  elsewhere in the loader

### Answer

B

### Why

The estimate used the *information-theoretic* size while the structure
charges the *representation* size: every element of a list is an 8-byte
pointer to a heap-allocated `int` object with header and digits (28 bytes
below 2³⁰, 32 bytes above on CPython 3.12), so the multiplier over raw
data is ~9×, not ~1×. The stdlib's own escape hatch is the point of the
question: `array` "can compactly represent an array of basic values" — `array('I')` lands at
~800 MB, and numpy/bitsets/sorted bytes go lower. Memory is a first-class
constraint in structure choice, and it is lost by default in
pointer-per-element containers.

### Why not

- A) CPython interns only ints in [−5, 256]; 200M distinct IDs are each
  distinct objects — caching is the opposite of the problem.
- C) Over-allocation is a modest fraction (~12.5% headroom), never 4×.
- D) Small CPython ints are 28 bytes of object, found via an 8-byte slot
  — "64-bit values" understates the overhead by ~4×.

### Probe

The service only ever asks "is this ID in the set?" — never iterates.
Bits-per-key: compare array('I') + binary search, a hash set, and a Bloom
filter at 1% FP, and name the constraint that picks among them.
