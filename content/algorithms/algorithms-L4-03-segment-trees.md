---
lesson: algorithms-L4-03-segment-trees
title: Segment trees & fenwick
skill: algorithms
track: trees-graphs
level: L4
status: verified
version-pin: "none (timeless; snippets Python 3.12)"
question-count: 12
updated: 2026-09-26
---

## algorithms-L4-03-segment-trees-q01

```yaml
id: algorithms-L4-03-segment-trees-q01
format: mcq
difficulty: 4
tags: [segment-tree, big-o, operations]
source: https://cp-algorithms.com/data_structures/segment_tree.html
last-verified: 2026-09-26
status: verified
```

### Stem

For a segment tree over n elements, what are the costs of build, point
update, and range query?

### Options

- A) Build O(n); point update O(log n); range query O(log n)
- B) Build O(n); point update O(1); range query O(√n)
- C) Build O(n log n); point update O(log² n); range query O(log² n)
- D) Build O(n log n); point update O(log n); range query O(log n)

### Answer

A

### Why

Build computes each of the ≤ 4n nodes once from its two children — O(n)
total (cp-algorithms). A point update touches one leaf-to-root path
(O(log n) nodes); a range query decomposes any [l, r] into O(log n)
canonical node segments — the tree's defining trick: every interval is
coverable by at most ~2 nodes per level.

### Why not

- B) O(√n) queries belong to sqrt-decomposition, the simpler cousin.
- C) O(log² n) appears in 2-D segment trees or merge-sort trees, not the
  1-D structure.
- D) Building bottom-up is linear; n log n is the cost people misremember
  from "n updates".

## algorithms-L4-03-segment-trees-q02

```yaml
id: algorithms-L4-03-segment-trees-q02
format: predict-output
difficulty: 4
tags: [fenwick, prefix-sum, trace]
source: https://cp-algorithms.com/data_structures/fenwick.html
last-verified: 2026-09-26
status: verified
```

### Stem

A Fenwick tree (BIT) over the array [3, 1, 4, 1, 5, 9, 2, 6] (1-indexed).
What does it print?

### Code

```python
class BIT:
    def __init__(self, n):
        self.n = n
        self.t = [0] * (n + 1)

    def update(self, i, delta):
        while i <= self.n:
            self.t[i] += delta
            i += i & (-i)

    def query(self, i):          # prefix sum a[1..i]
        s = 0
        while i > 0:
            s += self.t[i]
            i -= i & (-i)
        return s

b = BIT(8)
for i, v in enumerate([3, 1, 4, 1, 5, 9, 2, 6], start=1):
    b.update(i, v)
print(b.query(5), b.query(8) - b.query(4))
```

### Answer

`14 22`

### Why

query(5) = 3+1+4+1+5 = 14. A range sum comes from two prefix sums:
sum(5..8) = query(8) − query(4) = 31 − 9 = 22. The subtraction is why plain
Fenwick handles range queries only for *invertible* operations.

## algorithms-L4-03-segment-trees-q03

```yaml
id: algorithms-L4-03-segment-trees-q03
format: fill-blank
difficulty: 4
tags: [fenwick, lowbit, bit-trick]
source: https://cp-algorithms.com/data_structures/fenwick.html
last-verified: 2026-09-26
status: verified
```

### Stem

Fill in the expression that isolates the lowest set bit of `i`, moving the
prefix-sum walk to the next covering block.

### Code

```python
def query(self, i):
    s = 0
    while i > 0:
        s += self.t[i]
        i -= ____
    return s
```

### Answer

`i & (-i)` — accepted variants: `i & -i`

### Why

In two's complement, −i flips all bits above the lowest set bit and keeps
that bit, so `i & (-i)` extracts exactly it (cp-algorithms writes the
Fenwick ranges as [i − (i & −i) + 1, i]). Subtracting it jumps from block
to disjoint block — index 13 (1101₂) → 12 (1100₂) → 8 (1000₂) → 0 — which
is why a prefix query touches only O(log n) cells.

## algorithms-L4-03-segment-trees-q04

```yaml
id: algorithms-L4-03-segment-trees-q04
format: mcq
difficulty: 4
tags: [fenwick, segment-tree, structure-choice]
source: https://cp-algorithms.com/data_structures/fenwick.html
last-verified: 2026-09-26
status: verified
```

### Stem

Both a Fenwick tree and a segment tree solve point-update/range-sum in
O(log n). When is the segment tree worth its extra weight?

### Options

- A) When n exceeds ~10⁶, where Fenwick's bit tricks overflow
- B) When the array is updated more often than queried
- C) When the operation isn't invertible (min/max/gcd) or you need
  range *updates* with lazy propagation — Fenwick's
  prefix-minus-prefix trick and its update paths stop working there
- D) When memory is tight — segment trees use less space per element

### Answer

C

### Why

Fenwick computes range aggregates as f(prefix(r)) minus f(prefix(l−1)) —
demanding an inverse (subtraction for sums). Min has no inverse: knowing
min(1..r) and min(1..l−1) tells you nothing certain about min(l..r). The
segment tree stores per-node aggregates for *arbitrary* associative
operations and extends to range updates via lazy propagation. Fenwick's
compensation: ~n memory (vs 2–4n), shorter code, better constants — the
right default when sums are all you need.

### Why not

- A) Bit tricks work to any index width; there is no magic 10⁶ cliff.
- B) Update/query mix doesn't separate them — both are O(log n) at both
  operations.
- D) Backwards: Fenwick is the memory-lean one (one cell per index).

## algorithms-L4-03-segment-trees-q05

```yaml
id: algorithms-L4-03-segment-trees-q05
format: predict-output
difficulty: 4
tags: [segment-tree, iterative, range-query]
source: https://usaco.guide/gold/PURS
last-verified: 2026-09-26
status: verified
```

### Stem

An iterative (bottom-up) segment tree for range sums over [2, 7, 1, 8, 2, 8].
What does it print?

### Code

```python
def build(a):
    n = len(a)
    t = [0] * (2 * n)
    t[n:] = a
    for i in range(n - 1, 0, -1):
        t[i] = t[2 * i] + t[2 * i + 1]
    return t

def query(t, n, l, r):           # sum over [l, r)
    s = 0
    l += n; r += n
    while l < r:
        if l & 1:
            s += t[l]; l += 1
        if r & 1:
            r -= 1; s += t[r]
        l //= 2; r //= 2
    return s

a = [2, 7, 1, 8, 2, 8]
t = build(a)
print(query(t, len(a), 1, 4))
```

### Answer

`16`

### Why

The half-open query [1, 4) sums a[1] + a[2] + a[3] = 7 + 1 + 8 = 16. The
iterative walk (the bottom-up layout USACO's point-update/range-sum module
uses: a 2n array, leaves at t[n..2n), end-exclusive ranges) climbs both
boundaries, absorbing a node
whenever a boundary is a right/left child that lies fully inside the range
— the `l & 1` / `r & 1` tests.

## algorithms-L4-03-segment-trees-q06

```yaml
id: algorithms-L4-03-segment-trees-q06
format: debug-snippet
difficulty: 5
tags: [fenwick, one-indexing, infinite-loop]
source: https://cp-algorithms.com/data_structures/fenwick.html
last-verified: 2026-09-26
status: verified
```

### Stem

A developer feeds 0-based indices straight into this Fenwick tree. Queries
merely come back wrong-by-one — but `update(0, 5)` hangs the process. Why?

### Code

```python
def update(self, i, delta):      # expects 1-based i
    while i <= self.n:
        self.t[i] += delta
        i += i & (-i)
```

### Options

- A) `self.t[0]` raises IndexError, which the loop swallows and retries
- B) `0 & (-0)` is 0, so `i += 0` never advances and `i <= n` stays true
  forever
- C) Negative two's-complement masking overflows Python ints, wrapping i
  back to 0
- D) The loop condition should be `i < self.n`; `<=` overshoots the array
  by one

### Answer

B

### Why

The whole Fenwick addressing scheme runs on lowest-set-bits, and 0 has
none: `i & (-i)` evaluates to 0, the increment does nothing, and the loop
spins at i = 0 indefinitely. This is why Fenwick trees are canonically
1-indexed (cp-algorithms sizes the array n + 1 and starts at 1); accepting
0-based callers means shifting (`i + 1`) at the API boundary — or using
the alternative 0-based formulation, but never mixing the two.

### Why not

- A) `t[0]` exists (slot 0 is allocated, unused) and no exception is
  swallowed — the loop simply never progresses.
- C) Python ints are arbitrary-precision and `-0 == 0`; there is no wrap.
- D) `i <= n` is correct for 1-based indexing; tightening it doesn't
  terminate the i = 0 spin.

## algorithms-L4-03-segment-trees-q07

```yaml
id: algorithms-L4-03-segment-trees-q07
format: what-breaks
difficulty: 5
tags: [fenwick, non-invertible, range-min]
source: https://cp-algorithms.com/data_structures/fenwick.html
last-verified: 2026-09-26
status: verified
```

### Stem

A metrics service uses a Fenwick tree for range *sums* and answers
sum(l..r) = query(r) − query(l−1). A teammate swaps `+=`/`+` for `min` to
get range minimums "for free". What breaks?

### Scenario

```text
Same code, sum → min:  range_min(l, r) = min_query(r) ??? min_query(l−1)
```

### Options

- A) The tree still works but updates degrade to O(n) because min isn't
  commutative
- B) It works as long as updates only ever decrease values
- C) The subtraction step has no min-analogue: prefix minimums can't be
  combined into an interior range minimum, so only queries with l = 1 are
  answerable — everything else silently returns the wrong prefix value
- D) min over the Fenwick blocks double-counts overlapping cells, inflating
  results

### Answer

C

### Why

Fenwick's range trick is algebraic: sum(l..r) = prefix(r) − prefix(l−1)
requires an *inverse* operation. Min is associative and commutative but has
no inverse — knowing min(1..r) = 0 and min(1..l−1) = 0 leaves min(l..r)
completely undetermined. The structure computes prefix minimums perfectly;
it just cannot cut the left end off. Interior range minimums need a segment
tree (or sparse table for static data). Subtle trap: min *is* idempotent,
so the double-counting fear is the one problem min doesn't have.

### Why not

- A) Update cost is O(log n) regardless of the operation (and min is
  commutative anyway); cost isn't the failure.
- B) Monotone updates keep prefix queries valid but still don't create the
  inverse needed for interior ranges (cp-algorithms' min-Fenwick answers
  only [0, r] prefixes, and only under decreasing updates).
- D) Overlap would be fatal for sums but is harmless for idempotent min —
  the real failure is the missing inverse, not double-counting.

## algorithms-L4-03-segment-trees-q08

```yaml
id: algorithms-L4-03-segment-trees-q08
format: mcq
difficulty: 4
tags: [segment-tree, memory, 4n]
source: https://cp-algorithms.com/data_structures/segment_tree.html
last-verified: 2026-09-26
status: verified
```

### Stem

Why does the classic recursive segment tree allocate 4n array slots for n
elements, when the tree "obviously" has about 2n nodes?

### Options

- A) Heap-style indexing (2v, 2v+1) on a non-power-of-two n leaves an
  uneven last level whose indices reach nearly 4n
- B) Each node stores both its value and its lazy tag, doubling 2n to 4n
- C) The extra factor reserves space for growing the array by insertion
- D) 4n is a cache-alignment convention; 2n + 1 works for correctness, and
  the padding only keeps each level on its own cache line

### Answer

A

### Why

The node *count* is ≤ 2n, but heap indexing wastes addresses: when n isn't
a power of two the recursion splits ranges unevenly, the tree's height
rounds up, and the largest assigned index can approach 4n (cp-algorithms
bounds the vertices by 1 + 2 + 4 + … + 2^⌈log₂ n⌉ < 4n). It's an
addressing artifact, not real node mass — the iterative bottom-up layout
packs the same aggregates into exactly 2n by abandoning the recursive
version's heap indexing.

### Why not

- B) Lazy tags live in a *second* 4n array; they don't explain the factor
  in the value array.
- C) Segment trees are fixed-size structures; there is no insertion
  reserve.
- D) 2n + 1 genuinely overflows for many n under 2v/2v+1 indexing — the
  bound is correctness, not alignment.

## algorithms-L4-03-segment-trees-q09

```yaml
id: algorithms-L4-03-segment-trees-q09
format: order-steps
difficulty: 4
tags: [segment-tree, build, bottom-up]
source: https://usaco.guide/gold/PURS
last-verified: 2026-09-26
status: verified
```

### Stem

Building the iterative segment tree over a = [5, 3, 8, 6] (array `t` of
size 2n = 8, sums, internal loop `for i in range(n - 1, 0, -1)`). Put the
steps in execution order.

### Steps

- A) t[3] = t[6] + t[7] = 8 + 6 = 14
- B) t[4..7] = [5, 3, 8, 6] — copy leaves into the array's back half
- C) t[1] = t[2] + t[3] = 8 + 14 = 22 — the root holds the total
- D) t[2] = t[4] + t[5] = 5 + 3 = 8

### Answer

B, A, D, C

### Why

Bottom-up build fills leaves first, then computes internal nodes in
*decreasing index order* (i = n−1 … 1), so each parent's children already
exist: index 3 before 2 before 1. Every node is written exactly once from
two reads — the O(n) build.

## algorithms-L4-03-segment-trees-q10

```yaml
id: algorithms-L4-03-segment-trees-q10
format: mcq
difficulty: 5
tags: [lazy-propagation, range-update]
source: https://cp-algorithms.com/data_structures/segment_tree.html
last-verified: 2026-09-26
status: verified
```

### Stem

Range updates ("add x to every element in [l, r]") *and* range queries must
both run in O(log n). What does lazy propagation add to the segment tree to
achieve this?

### Options

- A) A second tree indexed by update time, merged with the first at query
  time
- B) A per-node pending tag: a range update marks the O(log n) covering
  nodes and stops; tags are pushed down lazily on later descents
- C) A queue of whole-range updates replayed against each query's result
- D) Rebalancing: updated ranges move nearer the root so later queries find
  them faster, while rarely touched ranges sink toward the leaves

### Answer

B

### Why

Without laziness, a range update writes every covered leaf — O(n). Lazy
propagation stores "everything below me still owes +x" at each of the
O(log n) canonical nodes covering [l, r] and returns. Correctness needs
one discipline: before descending past a tagged node, push its tag to the
children (cp-algorithms' `push`), so anything a query sees is up to date
along its own path. Deferred work is done only when — and where — someone
actually looks.

### Why not

- A) Time-indexed second trees exist (persistence, offline tricks) but are
  a different, heavier machine.
- C) Replaying a queue per query grows with update count — O(u) per query,
  not O(log n).
- D) Segment trees are shape-static; nothing rebalances or migrates.

## algorithms-L4-03-segment-trees-q11

```yaml
id: algorithms-L4-03-segment-trees-q11
format: predict-output
difficulty: 5
tags: [fenwick, inversions, trace]
source: https://cp-algorithms.com/data_structures/fenwick.html
last-verified: 2026-09-26
status: verified
```

### Stem

Counting inversions (pairs i < j with a[i] > a[j]) by scanning from the
right with a Fenwick tree over *values*. What does it print?

### Code

```python
class BIT:
    def __init__(self, n):
        self.n = n
        self.t = [0] * (n + 1)
    def update(self, i, d):
        while i <= self.n:
            self.t[i] += d
            i += i & (-i)
    def query(self, i):
        s = 0
        while i > 0:
            s += self.t[i]
            i -= i & (-i)
        return s

a = [3, 1, 4, 2]
b = BIT(4)
inv = 0
for x in reversed(a):
    inv += b.query(x - 1)   # smaller values already seen to the right
    b.update(x, 1)
print(inv)
```

### Answer

`3`

### Why

Scanning right-to-left, `query(x − 1)` counts values smaller than x already
inserted — i.e. smaller elements to x's right, each one an inversion.
Trace (processing 2, 4, 1, 3): x=2 adds 0 (nothing seen); x=4 adds
query(3) = 1 (value 2 present); x=1 adds 0; x=3 adds query(2) = 2 (values
1 and 2 present). Total 0 + 1 + 0 + 2 = 3, matching the hand count
{(3,1), (3,2), (4,2)}. Value-indexed BITs like this are the standard
O(n log n) inversion counter (values must be small or coordinate-compressed
first).

## algorithms-L4-03-segment-trees-q12

```yaml
id: algorithms-L4-03-segment-trees-q12
format: mcq
difficulty: 4
tags: [fenwick, range-update-point-query, difference-array]
source: https://cp-algorithms.com/data_structures/fenwick.html
last-verified: 2026-09-26
status: verified
```

### Stem

Using one plain Fenwick tree, how do you support "add x to every element in
[l, r]" plus "read a single element a[i]" — both in O(log n)?

### Options

- A) Store elements directly and loop update(j, x) for j in [l, r]
- B) Keep two BITs and subtract them — the standard range-update
  range-query construction, reused as-is for single-element reads
- C) It cannot be done: range updates always require lazy propagation
- D) Store the *difference array* in the BIT: range-add is update(l, +x)
  and update(r + 1, −x); a point read is query(i)

### Answer

D

### Why

Switch what the tree *means*: hold d[i] = a[i] − a[i−1]. A range add to
[l, r] changes only two differences (d[l] += x, d[r+1] −= x), and
recovering a[i] is summing d[1..i] — exactly a BIT prefix query
(cp-algorithms lists this as the range-update/point-query variant). Same
code, re-aimed at a transformed array: the recurring trick of making a
sum-only structure express something richer.

### Why not

- A) Correct but O(r − l + 1) · log n per update — the cost being escaped.
- B) The two-BIT construction is real but solves the *harder*
  range-update/range-query problem; for point queries one tree suffices.
- C) Lazy propagation is one route; the difference transform is the
  lighter one for this operation pair.
