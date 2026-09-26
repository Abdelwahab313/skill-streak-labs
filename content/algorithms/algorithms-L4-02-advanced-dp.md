---
lesson: algorithms-L4-02-advanced-dp
title: Advanced DP
skill: algorithms
track: dp-greedy
level: L4
status: verified
version-pin: "none (timeless; snippets Python 3.12)"
question-count: 12
updated: 2026-09-26
---

## algorithms-L4-02-advanced-dp-q01

```yaml
id: algorithms-L4-02-advanced-dp-q01
format: mcq
difficulty: 4
tags: [bitmask-dp, tsp, state-space]
source: https://en.wikipedia.org/wiki/Held%E2%80%93Karp_algorithm
last-verified: 2026-09-26
status: verified
```

### Stem

Held-Karp solves TSP with DP over `dp[mask][last]` = cheapest way to visit
exactly the cities in `mask`, ending at `last`. What are the state count
and total time?

### Options

- A) 2ⁿ states; O(2ⁿ·n) time — the ending city is recoverable from the mask
- B) 2ⁿ·n states; O(2ⁿ·n²) time — each state tries every next city
- C) n² states; O(n³) time — like Floyd-Warshall
- D) n! states; O(n!) time — DP cannot beat enumerating tours

### Answer

B

### Why

Each subset of cities (2ⁿ) pairs with each possible last city (n), and a
transition extends a state to one of ≤ n unvisited cities: 2ⁿ·n·n total
work. That O(2ⁿ·n²) versus n! is the entire point — 20! ≈ 2.4 × 10¹⁸ tours
collapse to ~4 × 10⁸ DP transitions, because tours sharing (visited-set,
last-city) are interchangeable going forward and need only their best
representative.

### Why not

- A) The mask alone loses the ending city, and the next-edge cost depends
  on it; dropping `last` breaks the recurrence.
- C) n² states can't distinguish *which* cities were visited — the visited
  set is essential state for TSP.
- D) Overlapping (mask, last) pairs are exactly what DP exploits; n! is
  what you pay *without* it.

## algorithms-L4-02-advanced-dp-q02

```yaml
id: algorithms-L4-02-advanced-dp-q02
format: predict-output
difficulty: 4
tags: [lis, patience-sorting, bisect]
source: https://cp-algorithms.com/dynamic_programming/longest_increasing_subsequence.html
last-verified: 2026-09-26
status: verified
```

### Stem

The O(n log n) LIS via a `tails` array and binary search. What does it
print?

### Code

```python
import bisect

def lis_length(a):
    tails = []
    for x in a:
        i = bisect.bisect_left(tails, x)
        if i == len(tails):
            tails.append(x)
        else:
            tails[i] = x
    return len(tails)

print(lis_length([10, 9, 2, 5, 3, 7, 101, 18]))
```

### Answer

`4`

### Why

`tails[i]` holds the smallest possible tail of an increasing subsequence of
length i + 1 — an invariant that keeps `tails` sorted, so `bisect_left`
finds each element's spot in O(log n). Trace: [10] → [9] → [2] → [2,5] →
[2,3] → [2,3,7] → [2,3,7,101] → [2,3,7,18]; length 4 (e.g. 2, 3, 7, 101).
Note `tails` itself is *not* an LIS — only its length is meaningful.

## algorithms-L4-02-advanced-dp-q03

```yaml
id: algorithms-L4-02-advanced-dp-q03
format: mcq
difficulty: 5
tags: [lis, invariant, bisect-left-vs-right]
source: https://cp-algorithms.com/dynamic_programming/longest_increasing_subsequence.html
last-verified: 2026-09-26
status: verified
```

### Stem

In the O(n log n) LIS for *strictly* increasing subsequences, why must the
search be `bisect_left` (replace the first element ≥ x) rather than
`bisect_right`?

### Options

- A) `bisect_left` keeps `tails` sorted while `bisect_right` can break the
  ordering invariant when duplicates arrive, corrupting later searches
- B) `bisect_right` is O(n) on lists while `bisect_left` is O(log n)
- C) `bisect_right` would place a duplicate *after* its equal, extending the
  subsequence with an equal element — so 3, 3 counts as increasing
- D) The two are interchangeable here; the choice only matters when
  searching for absent values

### Answer

C

### Why

With `bisect_right`, an incoming x equal to some `tails[i]` is placed at
i + 1: if that appends, the algorithm just claimed x extends a subsequence
whose tail equals x — legal only for *non-decreasing* subsequences.
`bisect_left` overwrites the equal element instead, refusing the phantom
extension. (Flipping left↔right is precisely how you convert the algorithm
between strict and non-strict LIS — a one-token semantic switch.)

### Why not

- A) Both insertion points keep a sorted list sorted; ordering is never at
  risk.
- B) Both bisect variants are O(log n); they differ only in tie placement
  (Python bisect docs).
- D) The difference shows up exactly on *present* (duplicate) values — the
  opposite of this claim.

## algorithms-L4-02-advanced-dp-q04

```yaml
id: algorithms-L4-02-advanced-dp-q04
format: predict-output
difficulty: 4
tags: [knapsack-01, space-optimization, rolling-array]
source: https://cp-algorithms.com/dynamic_programming/knapsack.html
last-verified: 2026-09-26
status: verified
```

### Stem

0/1 knapsack compressed to a 1-D array. What does it print?

### Code

```python
def knapsack(items, cap):
    dp = [0] * (cap + 1)
    for w, v in items:
        for c in range(cap, w - 1, -1):
            dp[c] = max(dp[c], dp[c - w] + v)
    return dp[cap]

print(knapsack([(2, 3), (3, 4), (4, 5), (5, 8)], 5))
```

### Answer

`8`

### Why

At capacity 5 the contenders are {(2,3),(3,4)} → value 7 and {(5,8)} →
value 8; the lone heavy item wins. The reverse capacity loop makes the 1-D
compression sound: `dp[c - w]` is still the *previous item row* when read,
so each item is counted at most once.

## algorithms-L4-02-advanced-dp-q05

```yaml
id: algorithms-L4-02-advanced-dp-q05
format: debug-snippet
difficulty: 4
tags: [knapsack-01, iteration-direction, item-reuse]
source: https://cp-algorithms.com/dynamic_programming/knapsack.html
last-verified: 2026-09-26
status: verified
```

### Stem

This "0/1 knapsack" returns 9 for `items=[(2, 3)], cap=6` — but one copy of
a single item can only be worth 3. What is the bug?

### Code

```python
def knapsack(items, cap):
    dp = [0] * (cap + 1)
    for w, v in items:
        for c in range(w, cap + 1):     # suspicious
            dp[c] = max(dp[c], dp[c - w] + v)
    return dp[cap]
```

### Options

- A) The capacity loop runs forward, so `dp[c - w]` already includes the
  *current* item — each item can be taken unlimited times (this is the
  unbounded-knapsack recurrence); iterate capacities downward
- B) `dp` needs initialization to −∞ except `dp[0]`, otherwise infeasible
  capacities contribute
- C) The loop must start at `w + 1`; starting at `w` lets zero-capacity
  states leak value
- D) `max` should be `+`, accumulating value across capacities

### Answer

A

### Why

Forward iteration reads `dp[c - w]` *after* the current item may have been
written into it: dp[2]=3, then dp[4]=dp[2]+3=6, then dp[6]=dp[4]+3=9 — the
(2,3) item taken three times. Downward iteration reads only last-item-round
values, enforcing take-at-most-once. The delicious part: the "bug" is the
*correct* algorithm for unbounded knapsack — direction of one loop is the
entire difference between the two problems.

### Why not

- B) With max-value semantics, 0-initialization is correct — any capacity
  can hold "nothing". (−∞ init is for exact-fill variants.)
- C) `c = w` (taking the item into exact remaining capacity) is a
  legitimate, necessary case.
- D) Summing across capacities has no meaning in the recurrence.

## algorithms-L4-02-advanced-dp-q06

```yaml
id: algorithms-L4-02-advanced-dp-q06
format: what-breaks
difficulty: 4
tags: [memoization, recursion-limit, python]
source: https://docs.python.org/3/library/sys.html#sys.setrecursionlimit
last-verified: 2026-09-26
status: verified
```

### Stem

A memoized top-down DP (`@functools.cache` on `f(i)`, where `f(i)` calls
`f(i − 1)`) passes all tests at n = 500. Production calls it with
n = 100,000. What happens in CPython?

### Scenario

```python
@functools.cache
def f(i):
    if i == 0:
        return 0
    return best(f(i - 1), ...)

f(100_000)
```

### Options

- A) Results stay correct but the cache lookup makes it O(n log n)
- B) RecursionError: the first call chains 100,000 frames, far past
  CPython's default limit of 1,000; the memo never gets a hit
- C) The cache evicts old entries under memory pressure, silently degrading
  to exponential time
- D) CPython converts the tail call to a loop, so it works but only because
  `f` is tail-recursive, so its stack depth stays constant at every n

### Answer

B

### Why

Memoization caps the *number of evaluations*, not the *depth of the first
evaluation*: computing f(100000) before any cache exists recurses 100,000
deep, and CPython raises RecursionError at its default limit of 1,000
frames (`sys.getrecursionlimit()` returns 1000 on CPython 3.12; the docs say
the limit "prevents infinite recursion from causing an overflow of the C
stack"). Fixes: convert to bottom-up iteration, seed the cache in
increasing order (`for i in range(n): f(i)`), or raise the limit and accept
the C-stack risk. Bottom-up is the production answer.

### Why not

- A) Dict-backed memo lookups are O(1); asymptotics are unchanged.
- C) `functools.cache` is unbounded — it never evicts (that's `lru_cache`
  with maxsize set).
- D) CPython famously does *not* eliminate tail calls — and this call isn't
  in tail position anyway.

## algorithms-L4-02-advanced-dp-q07

```yaml
id: algorithms-L4-02-advanced-dp-q07
format: fill-blank
difficulty: 5
tags: [bitmask-dp, submask-enumeration]
source: https://cp-algorithms.com/algebra/all-submasks.html
last-verified: 2026-09-26
status: verified
```

### Stem

Fill in the expression that steps `sub` to the next-smaller submask of
`mask` (the standard submask-enumeration idiom).

### Code

```python
sub = mask
while sub:
    process(sub)
    sub = (sub - 1) & ____
```

### Answer

`mask` — accepted variants: none

### Why

`sub - 1` flips `sub`'s lowest set bit to 0 and sets all bits below it;
AND-ing with `mask` throws away any of those new bits that lie outside
`mask`. The result is exactly the next submask in decreasing numeric order
(cp-algorithms, "Submask Enumeration") — every submask is visited once,
with no wasted iterations over non-submasks.

## algorithms-L4-02-advanced-dp-q08

```yaml
id: algorithms-L4-02-advanced-dp-q08
format: mcq
difficulty: 5
tags: [submask-enumeration, complexity, 3n]
source: https://cp-algorithms.com/algebra/all-submasks.html
last-verified: 2026-09-26
status: verified
```

### Stem

A DP iterates over all submasks of every mask of n bits (the sum-over-subsets
pattern). What is the total number of (mask, submask) pairs?

### Options

- A) 2ⁿ · log n — submask counts are logarithmic on average
- B) 2ⁿ · n — each mask has at most n submasks worth visiting, one per set
  bit
- C) 3ⁿ — each bit independently chooses: absent, in mask only, or in both
- D) 4ⁿ — each of 2ⁿ masks times 2ⁿ submask candidates

### Answer

C

### Why

Count per bit: a bit is either (0) outside the mask, (1) in the mask but
not the submask, or (2) in both — three independent choices per bit gives
3ⁿ pairs total (cp-algorithms proves it the same way). This is why
submask-DP is feasible at n = 20 (3²⁰ ≈ 3.5 × 10⁹… borderline) and
comfortable at n = 16 (≈ 4.3 × 10⁷), and why the naive "for each mask, for
each of 2ⁿ candidates, test submask-ness" (4ⁿ) is the trap to avoid.

### Why not

- A) No averaging argument gets you to log; the per-bit trichotomy is
  exact.
- B) A mask with k set bits has 2ᵏ submasks — exponential in k, not ≤ n.
- D) 4ⁿ counts candidate pairs *including non-submasks*; the `(sub-1) &
  mask` idiom never touches those.

## algorithms-L4-02-advanced-dp-q09

```yaml
id: algorithms-L4-02-advanced-dp-q09
format: order-steps
difficulty: 4
tags: [lis, tails-array, trace]
source: https://cp-algorithms.com/dynamic_programming/longest_increasing_subsequence.html
last-verified: 2026-09-26
status: verified
```

### Stem

Run the O(n log n) LIS (`bisect_left` on `tails`) over the sequence
3, 1, 4, 2. Put the `tails` states in execution order.

### Steps

- A) `tails = [1, 4]` — 4 exceeds every tail, appended
- B) `tails = [1]` — 1 replaces 3 (a smaller tail for length-1 subsequences)
- C) `tails = [3]` — first element appended to the empty list
- D) `tails = [1, 2]` — 2 replaces 4, tightening the length-2 tail

### Answer

C, B, A, D

### Why

Each element either appends (extends the longest subsequence) or overwrites
the first tail ≥ it (making a future extension easier without changing any
length). The final length 2 is correct (e.g. 1, 4 or 1, 2 — or 3, 4).
Note the replacements never shrink the answer: overwriting 3 with 1 keeps
length 1, it just lowers the bar for what may follow.

## algorithms-L4-02-advanced-dp-q10

```yaml
id: algorithms-L4-02-advanced-dp-q10
format: mcq
difficulty: 4
tags: [space-optimization, rolling-array, dependency-structure]
source: https://cp-algorithms.com/dynamic_programming/knapsack.html
last-verified: 2026-09-26
status: verified
```

### Stem

A 2-D DP table `dp[i][j]` is a candidate for compression to O(columns)
memory. What property of the recurrence makes the rolling-array trick
valid?

### Options

- A) Each `dp[i][j]` reads only row i − 1 (and maybe earlier entries of
  row i), so one or two rows are live at any time
- B) The recurrence is associative, so rows can be computed in any order
  and each one overwritten as soon as it has been used
- C) The table is symmetric, so half of it is redundant
- D) All values fit in a machine word, so the table can be bit-packed

### Answer

A

### Why

Rolling arrays exploit dependency *locality across the outer dimension*: if
row i needs only row i − 1, then rows ≤ i − 2 are dead and two buffers
(or one, with the right in-row iteration direction — knapsack's downward
scan) suffice. The tradeoff: you keep the optimal *value* but lose the
table needed to walk back the *choices* — reconstruction requires extra
machinery (checkpointing, or Hirschberg's divide-and-conquer for
alignment-style DPs).

### Why not

- B) Rows must be computed in dependency order precisely; "any order" would
  break the recurrence, not enable compression.
- C) Symmetry (when present) halves storage but is unrelated to the rolling
  pattern.
- D) Value width changes constants, not the number of live cells.

## algorithms-L4-02-advanced-dp-q11

```yaml
id: algorithms-L4-02-advanced-dp-q11
format: predict-output
difficulty: 4
tags: [coin-change, counting-combinations, loop-order]
source: https://cp-algorithms.com/dynamic_programming/knapsack.html
last-verified: 2026-09-26
status: verified
```

### Stem

Counting ways to make change (order of coins irrelevant). What does it
print?

### Code

```python
def ways(coins, target):
    dp = [0] * (target + 1)
    dp[0] = 1
    for c in coins:
        for s in range(c, target + 1):
            dp[s] += dp[s - c]
    return dp[target]

print(ways([1, 2, 5], 5))
```

### Answer

`4`

### Why

The four multisets: 1+1+1+1+1, 1+1+1+2, 1+2+2, 5. Coins-outer/sums-inner
counts *combinations*: all ways using only coin 1 are finalized before coin
2 is considered, so 1+2+2 and 2+2+1 can never be counted separately.
Swapping the loops (sums outer, coins inner) would count ordered
*permutations* instead — 9 for this input. Same two lines, different
combinatorial object: loop order is part of the DP's meaning, echoing the
direction trick in 0/1 knapsack.

## algorithms-L4-02-advanced-dp-q12

```yaml
id: algorithms-L4-02-advanced-dp-q12
format: mcq
difficulty: 4
tags: [tree-dp, rerooting, state-design]
source: https://usaco.guide/gold/dp-trees
last-verified: 2026-09-26
status: verified
```

### Stem

For "maximum independent set on a tree", the standard DP keeps two values
per vertex v. What are they?

### Options

- A) Best over paths through v, and best avoiding v
- B) Best using at most k vertices of v's subtree, for every k
- C) Best for v's subtree, and the size of v's subtree
- D) Best for v's subtree with v *included*, and best with v *excluded* —
  a child's inclusion choice is constrained only by whether its parent was
  included

### Answer

D

### Why

The independence constraint is purely local to tree edges: if v is in the
set, its children must be out (`incl[v] = w(v) + Σ excl[child]`); if v is
out, each child independently picks its better state
(`excl[v] = Σ max(incl[child], excl[child])`). Two numbers per vertex,
one post-order pass, O(n). This include/exclude state pair is the template
for most tree DPs (vertex cover, dominating set variants; USACO's
tree-matching DP keeps the same kind of pair per vertex) — the state records exactly what the parent
needs to know, nothing more.

### Why not

- A) Path-through-v states solve diameter/max-path problems, a different
  family.
- B) A per-k table adds a cardinality dimension nothing in the problem
  asks for — O(n²) state for free.
- C) Subtree size doesn't tell the parent whether v was picked — the only
  fact the parent's constraint touches.
