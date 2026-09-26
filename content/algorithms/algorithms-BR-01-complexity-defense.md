---
lesson: algorithms-BR-01-complexity-defense
title: "Complexity tradeoffs: defend it"
skill: algorithms
track: complexity-analysis
level: BR
status: verified
version-pin: "none (timeless; snippets Python 3.12)"
question-count: 10
updated: 2026-09-26
---

## algorithms-BR-01-complexity-defense-q01

```yaml
id: algorithms-BR-01-complexity-defense-q01
format: what-breaks
difficulty: 4
tags: [counting-sort, space-complexity, tradeoffs]
source: https://en.wikipedia.org/wiki/Counting_sort
last-verified: 2026-09-26
status: verified
```

### Stem

A teammate proposes replacing your O(n log n) comparison sort with
counting sort ("it's O(n + k), strictly better") for sorting n = 10⁶
records by their 64-bit account ID. What breaks?

### Scenario

```
current: sort 10^6 records by uint64 key, comparison sort, ~40 MB working set
proposal: counting sort keyed directly on the uint64 value
```

### Options

- A) Counting sort cannot handle duplicate keys, and account IDs repeat
- B) k = 2⁶⁴ possible keys: the count array needs far more memory than
  exists — O(n + k) loses to O(n log n) when k ≫ n
- C) The count array must be sorted first, reintroducing the O(n log n)
  comparison cost before any record can be placed in order
- D) Counting sort is not stable, so records with equal IDs get reordered

### Answer

B

### Why

The hidden variable in O(n + k) is the key-range k, and for raw 64-bit
keys k = 2⁶⁴ dwarfs any n — counting sort "is only suitable for direct use
in situations where the variation in keys is not significantly greater than
the number of items" (Wikipedia, Counting sort), and that assumption is the
entire defense. The
comparison sort's O(n log n) is the right choice until the key universe is
narrowed (bucket by high bits, radix sort on digits, or remap IDs to a
dense range). Complexity comparisons are only meaningful with every
parameter's realistic magnitude on the table.

### Why not

- A) Duplicates are exactly what the counts handle; multiplicity is free.
- C) The count array is indexed, never sorted; the cost is its *size*, not
  ordering it.
- D) Counting sort done in the standard reverse pass is stable — stability
  is one of its selling points, not a failure.

### Probe

The IDs turn out to live in a dense range 0..2·10⁶. Does the answer flip,
and what does that say about when O(n + k) claims are honest?

## algorithms-BR-01-complexity-defense-q02

```yaml
id: algorithms-BR-01-complexity-defense-q02
format: mcq
difficulty: 4
tags: [constant-factors, insertion-sort, hybrid-sorts]
source: https://en.wikipedia.org/wiki/Insertion_sort
last-verified: 2026-09-26
status: verified
```

### Stem

Your production sort library switches from merge sort to insertion sort
for runs shorter than ~32 elements. A reviewer objects: "insertion sort is
O(n²) — remove it." Which argument best defends the hybrid?

### Options

- A) Below ~32 elements, insertion sort's tiny constants (in-place,
  cache-resident) beat merge sort's recursion and copying; asymptotics win
  only at larger n
- B) Merge sort is incorrect below 32 elements because its base case
  cannot split odd-length runs
- C) Insertion sort is O(n log n) on average, so the worst case is
  irrelevant at any size
- D) The O(n²) bound applies only to reverse-sorted input, which never
  occurs inside merge sort's recursion, since merge sort only ever hands it
  short runs that are already mostly in order

### Answer

A

### Why

Big-O discards constants; for n ≤ 32, n² with a small constant is a
handful of nanoseconds and fewer than the overhead of allocating and
merging sublists — which is why real libraries do this (CPython's Timsort
boosts short runs to minrun with binary insertion sort; Go 1.27's
`slices.Sort` switches to insertion sort at 12 elements or fewer).
Asymptotic superiority is a statement about *sufficiently large* n. The defense is quantitative, not aesthetic:
name the crossover.

### Why not

- B) Merge sort handles any length; correctness was never the issue.
- C) Insertion sort is Θ(n²) on average over random permutations — this
  "defense" is simply false and would collapse at the first probe.
- D) Adversarial and descending runs absolutely occur inside subarrays;
  the hybrid tolerates them because 32² is small, not because they can't
  happen.

### Probe

At what data shape would you *remove* the insertion-sort path — what
measurement would tell you the threshold is mis-set?

## algorithms-BR-01-complexity-defense-q03

```yaml
id: algorithms-BR-01-complexity-defense-q03
format: what-breaks
difficulty: 5
tags: [hash-vs-tree, tail-latency, rehashing]
source: https://en.wikipedia.org/wiki/Hash_table
last-verified: 2026-09-26
status: verified
```

### Stem

You defended a hash map (O(1) average) over a balanced BST (O(log n)
worst-case) for a session store. The service now has a p99 latency SLO of
1 ms and holds 50M entries. What breaks in your defense?

### Scenario

```
structure: open-addressing hash map, load-factor-triggered full rehash
SLO: p99 < 1 ms per lookup/insert; n ≈ 5·10^7, steady insert traffic
```

### Options

- A) Hash maps cannot hold 50M entries because collisions make lookups
  O(n) at that scale
- B) The BST would actually be O(1) here because session keys arrive in
  sorted order
- C) Hashing 50M keys exhausts the 32-bit hash space, so the map must be
  rebuilt as a tree anyway
- D) The occasional full rehash is a multi-hundred-millisecond stop-the-
  world event: O(1) *amortized/average* says nothing about the p99 spike,
  while the tree's O(log n) ≈ 26 steps is a smooth worst-case bound

### Answer

D

### Why

Tail-latency SLOs are per-operation worst-case constraints, and the hash
map's cost distribution is bimodal: nearly-free lookups plus rare Θ(n)
rehashes that land squarely in the p99/p999 when traffic is steady. The
tree pays log n on *every* operation — worse average, better ceiling.
Defenses that keep the hash map must name a mechanism: incremental
rehashing, pre-sizing to final capacity, or sharding so each rehash moves
n/shards. Constraint flips the choice; that is the point of the question.

### Why not

- A) Average O(1) survives at any n with a sane load factor; scale alone
  doesn't break hashing.
- B) Sorted arrival is the BST's *pathological* case (it degenerates
  without self-balancing) — this option inverts the facts.
- C) 64-bit hashing is standard; hash-space exhaustion at 5·10⁷ keys is
  off by ten orders of magnitude.

### Probe

The team proposes incremental rehashing (move a few buckets per
operation). What new invariant must every read now maintain, and what does
it cost?

## algorithms-BR-01-complexity-defense-q04

```yaml
id: algorithms-BR-01-complexity-defense-q04
format: what-breaks
difficulty: 5
tags: [memoization, state-space, dp]
source: https://ocw.mit.edu/courses/6-006-introduction-to-algorithms-spring-2020/resources/mit6_006s20_lec15/
last-verified: 2026-09-26
status: verified
```

### Stem

A slow recursive optimizer explores subsets of n = 40 features. A teammate
adds `@functools.cache` — "memoization made fibonacci linear, it will fix
this too." What breaks?

### Scenario

```
def best(remaining: frozenset, budget: float) -> float:
    # recurses on (remaining - {f}, budget - cost[f]) for each f
```

### Options

- A) The cache makes the recursion iterative, which Python's recursion
  limit forbids at depth 40
- B) `functools.cache` cannot hash frozensets, so every call misses and
  the cache adds pure overhead
- C) The state space itself is exponential (2⁴⁰ distinct frozensets, times
  distinct float budgets): caching only collapses *repeated* states, and
  here it mostly stores each state once — memory explodes with no speedup
- D) Memoization changes the recursion's answers because floating-point
  budgets compare unequal across branches

### Answer

C

### Why

Memoization's speedup equals the collapse factor between calls and
*distinct* states — MIT 6.006's SRT BOT framing: time = Σ work over
subproblems, i.e. #subproblems × work per subproblem. Fibonacci collapses 2ⁿ calls onto n states; this problem
has ~2⁴⁰ genuine states (worse: the continuous `budget` argument splits
them further), so the cache is a multi-terabyte way to compute the same
thing. The defense of "add DP" must start by *counting the state space*;
when it's exponential, you need a different state formulation, pruning
(branch-and-bound), or an approximation — not a cache.

### Why not

- A) Memoization keeps the recursion recursive; depth here is at most 40
  either way.
- B) frozenset is hashable by design; the cache functions, which is
  exactly why memory blows up.
- D) Caching returns previously computed values for equal keys — it never
  alters an answer; float equality quirks change hit *rates*, not
  correctness.

### Probe

Budget values turn out to always be integer cents up to 10⁴, and only
subsets along a fixed feature ordering are reachable. How does the honest
state count change?

## algorithms-BR-01-complexity-defense-q05

```yaml
id: algorithms-BR-01-complexity-defense-q05
format: order-steps
difficulty: 4
tags: [estimation, feasibility, ops-budget]
source: https://ocw.mit.edu/courses/6-006-introduction-to-algorithms-spring-2020/resources/mit6_006s20_lec1/
last-verified: 2026-09-26
status: verified
```

### Stem

An endpoint must, per request, compare every pair among a user's n items;
worst-case n = 10⁵, budget 200 ms, and your runtime does very roughly 10⁸
simple ops/sec. Order the feasibility argument you'd give in the design
review.

### Steps

- A) State the budget in operations: 200 ms at ~10⁸ ops/sec ≈ 2·10⁷ ops
  per request
- B) Cost the proposed algorithm at the worst case: all-pairs is n² =
  (10⁵)² = 10¹⁰ operations
- C) Compare: 10¹⁰ needed vs 2·10⁷ available — over-budget by ~500×, and
  no constant-factor tuning recovers three orders of magnitude
- D) Conclude the *asymptotic class* must change: an O(n log n) approach
  (sort + linear scan, ~2·10⁶ ops) fits with ~10× headroom

### Answer

A, B, C, D

### Why

Budget → demand → gap → required class: the ops-per-second estimate is
crude, but the conclusion survives because the gap is 500×, not 1.5× —
which is exactly when back-of-envelope reasoning is decisive (MIT 6.006's
first lecture tabulates running times per complexity class at one
operation per cycle on a 1 GHz machine). Running the
comparison in the other direction (pick the algorithm, then justify the
budget) is how quadratic endpoints reach production.

### Probe

Marketing caps n at 300 per user next quarter. Redo step B–C: does the
all-pairs design become defensible, and what guardrail would you insist
on?

## algorithms-BR-01-complexity-defense-q06

```yaml
id: algorithms-BR-01-complexity-defense-q06
format: mcq
difficulty: 4
tags: [bfs-vs-dijkstra, preconditions]
source: https://cp-algorithms.com/graph/breadth-first-search.html
last-verified: 2026-09-26
status: verified
```

### Stem

Your service computes shortest routes with Dijkstra (binary heap,
O((V + E) log V)). Which single change to the problem's constraints would
justify replacing it with plain BFS?

### Options

- A) The graph becomes directed — BFS is defined for digraphs, Dijkstra
  only for undirected graphs
- B) All edge weights become equal (unit cost) — BFS then returns exact
  shortest paths in O(V + E)
- C) Negative edge weights appear — BFS tolerates them while Dijkstra
  does not
- D) The graph becomes dense (E ≈ V²) — BFS handles dense graphs better
  than heaps do

### Answer

B

### Why

BFS explores in nondecreasing hop count, which equals nondecreasing path
cost precisely when every edge costs the same — that is the entire
precondition. When it holds, the priority queue is pure overhead: BFS's
FIFO *is* the priority queue for unit weights, dropping the log V factor.
Constraint-driven downgrades like this are the cheap wins a panel expects
you to spot: the simpler algorithm isn't "worse", it's the right tool
once the constraint that demanded Dijkstra disappears.

### Why not

- A) Both algorithms run on directed graphs; direction is a non-issue.
- C) Negative weights break *both* (BFS was never cost-correct beyond unit
  weights); they demand Bellman-Ford.
- D) Density argues about E's size, not weight structure; dense graphs
  favor the array-based Dijkstra variant, not BFS.

### Probe

Weights become "1 or 2, nothing else". Is there still a
no-priority-queue option, and what does it cost?

## algorithms-BR-01-complexity-defense-q07

```yaml
id: algorithms-BR-01-complexity-defense-q07
format: debug-snippet
difficulty: 4
tags: [hidden-quadratic, deque, python-lists]
source: https://docs.python.org/3/library/collections.html#collections.deque
last-verified: 2026-09-26
status: verified
```

### Stem

This queue-based job dispatcher was fine in staging but its dispatch loop
slows to a crawl at ~10⁶ queued jobs. The author insists "everything here
is O(1)". Where is the hidden cost?

### Code

```python
jobs: list = []

def enqueue(job):
    jobs.append(job)          # O(1) amortized

def dispatch_all():
    while jobs:
        job = jobs.pop(0)     # "O(1)" ?
        run(job)
```

### Options

- A) The `while jobs:` truthiness check scans the list each iteration,
  adding Θ(n) per loop
- B) `jobs.append` is the problem: list growth reallocates on every call
  at large sizes
- C) `list.pop(0)` shifts every remaining element left, so draining n jobs
  is Θ(n²); `deque.popleft()` is truly O(1)
- D) Python function-call overhead on `run(job)` dominates once the queue
  exceeds 10⁵ entries, since every call allocates a fresh frame

### Answer

C

### Why

A Python list is a contiguous array: removing index 0 memmoves the other
n−1 pointers, so the drain loop does 1 + 2 + … + n shifts — the classic
"accidentally quadratic" pattern. The docs position `deque` as the fix
("deques support thread-safe, memory efficient appends and pops from
either side… with approximately the same O(1) performance in either
direction", while lists "incur O(n) memory movement costs" for pop(0)).
The reviewable lesson: an O(1) claim about a primitive is a claim about a
specific data structure, and it must be checked against the one actually
in use.

### Why not

- A) Truthiness of a list reads its stored length — O(1).
- B) append is O(1) amortized via geometric over-allocation; growth is not
  the bottleneck.
- D) Call overhead is a constant per job: linear total, unable to produce
  the observed super-linear cliff.

### Probe

A colleague counter-proposes keeping the list but iterating with an index
and clearing at the end. What does that trade away, and when is it the
better fix?

## algorithms-BR-01-complexity-defense-q08

```yaml
id: algorithms-BR-01-complexity-defense-q08
format: what-breaks
difficulty: 5
tags: [precomputation, write-heavy, sorted-structures]
source: https://docs.python.org/3/library/bisect.html
last-verified: 2026-09-26
status: verified
```

### Stem

To serve percentile queries you keep scores in a sorted array: O(log n)
binary-search reads, and you defended the O(n) insert cost because "reads
outnumber writes 100:1". The product pivots: live leaderboards now ingest
a write-heavy stream (writes ≈ reads). What breaks?

### Scenario

```
structure: sorted array + bisect; n ≈ 10^7 scores
old mix: 100 reads : 1 write     new mix: 1 read : 1 write, sustained stream
```

### Options

- A) Reads degrade to O(n) because bisect must now verify order on every
  call
- B) The array overflows: sorted structures cannot exceed 10⁷ entries
- C) Binary search stops working because concurrent writes leave the array
  unsorted between an insert's shift and its final write
- D) Inserts now run as often as reads, so each O(n) shift is paid per
  write and the 100:1 defense dies with its ratio

### Answer

D

### Why

The sorted-array choice was never "best", it was best *under the stated
mix* — the Python docs flag the exact weak spot ("the O(log n) search is
dominated by the slow O(n) insertion step"). At parity, each write
memmoves ~n/2 elements: ~5·10⁶ moves per write, forever. A
constraint change invalidates the defense, and the honest move is to
re-choose: a balanced-tree/skip-list (O(log n) both ways), a heap if only
extremes matter, or bucketed histograms if percentiles may be approximate.

### Why not

- A) bisect never verifies order (it trusts the invariant); read cost is
  untouched — writes are the casualty.
- B) Arrays scale to memory limits; there is no structural entry cap.
- C) Ordering under concurrency is a locking question in either design;
  it isn't what the mix change breaks.

### Probe

Percentiles may be off by 0.1%. Which structure does that tolerance
unlock, and what happens to both bounds?

## algorithms-BR-01-complexity-defense-q09

```yaml
id: algorithms-BR-01-complexity-defense-q09
format: what-breaks
difficulty: 5
tags: [string-concatenation, accidental-quadratic]
source: https://docs.python.org/3/library/stdtypes.html#str
last-verified: 2026-09-26
status: verified
```

### Stem

A report generator appends each line with `self.out += line + "\n"`. It
shipped after a review that reasoned "each += is one concatenation, the
loop is O(n)". Reports were 100 lines then; a customer now exports 10⁶
lines. What breaks?

### Scenario

```python
class Report:
    def __init__(self):
        self.out = ""
    def add(self, line):              # called once per line
        self.out += line + "\n"       # lines grow from 10^2 to 10^6
```

### Options

- A) The loop breaks at 10⁶ iterations because Python limits string length
  to 2³² bytes
- B) Strings are immutable, so each += copies the whole accumulated prefix:
  Θ(total²) work — the review counted iterations, not copied bytes
- C) Nothing asymptotic changes; the slowdown is interpreter overhead that
  PyPy would remove by JIT-compiling the whole loop down to machine code
- D) `+ "\n"` allocates a new string per line, which fragments the heap
  until allocation fails

### Answer

B

### Why

The unit of cost is bytes copied, not statements executed: += on an
immutable str builds a fresh string of the whole running length, so the
k-th iteration copies Θ(k·L) bytes and the loop sums to quadratic. (CPython
can skip the copy when the target is an unshared *local* variable; an
attribute target like `self.out` defeats that — on CPython 3.12 this class
took 0.40 s, 1.59 s and 6.17 s for 2·10⁴, 4·10⁴ and 8·10⁴ lines, 4× per
doubling.) `"\n".join(...)` or an io.StringIO buffer measures each
byte once: Θ(total). The review failed at *choosing the cost model* — the
step everything downstream depended on.

### Why not

- A) CPython strings are bounded by memory, not a 2³² cap that the loop
  would hit here.
- C) The blowup is asymptotic (quadratic bytes copied); a faster
  interpreter shifts the wall, never the curve.
- D) Per-line temporaries are freed promptly; fragmentation is not the
  scaling failure.

### Probe

Why is the same += pattern fine for `list` accumulation — what property
of the receiver changes the cost model?

## algorithms-BR-01-complexity-defense-q10

```yaml
id: algorithms-BR-01-complexity-defense-q10
format: what-breaks
difficulty: 5
tags: [asymptotics-vs-constants, galactic-algorithms]
source: https://en.wikipedia.org/wiki/Karatsuba_algorithm
last-verified: 2026-09-26
status: verified
```

### Stem

To speed up multiplying ~20-digit integers inside a hot loop, a teammate
implements Karatsuba multiplication (O(n^1.585) vs schoolbook O(n²)) and
is surprised the service got slower. You must explain what broke in the
complexity argument.

### Scenario

```
operands: fixed-size, ~64–128 bits (fit in 1–2 machine words)
change: schoolbook/hardware multiply → recursive Karatsuba with splitting,
        allocation, and recombination per multiply
```

### Options

- A) n is effectively constant (1–2 words): both bounds are O(1), so
  constants decide and Karatsuba's recursion loses to one hardware multiply
- B) Karatsuba only applies to integers with an even number of digits, and
  the padding negates the gain
- C) Karatsuba's exponent analysis is wrong; it is asymptotically slower
  than schoolbook for all n
- D) The recursion depth for 128-bit operands overflows the stack, forcing
  the slow error path, which catches and retries each multiply
  schoolbook-style

### Answer

A

### Why

Asymptotic comparisons are claims about growth as n → ∞; at fixed small n
there is no growth to compare, only constants — for small n Karatsuba's
"extra shift and add operations may make it run slower than the longhand
method" (Wikipedia, Karatsuba algorithm), which is why bignum libraries
switch to it only above a tuned size threshold. The defense of any "asymptotically better" swap must state the
crossover point and show the workload lives beyond it; here the workload
lives at n ≈ 2, the hardware's home turf.

### Why not

- B) Odd-length splits are handled with a one-digit adjustment; padding is
  a rounding detail, not the regression.
- C) Karatsuba's O(n^log₂3) is a correct and celebrated bound — the flaw
  is applying an asymptotic claim to constant-size inputs, not the bound
  itself.
- D) Depth for 2-word operands is ~2 frames; the stack is untouched.

### Probe

The same loop later moves to 4096-bit RSA-style operands. What
measurement decides whether Karatsuba re-enters, and where would you put
the switch-over?
