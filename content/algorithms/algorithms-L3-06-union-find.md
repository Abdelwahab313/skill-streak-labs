---
lesson: algorithms-L3-06-union-find
title: Union-find
skill: algorithms
track: trees-graphs
level: L3
status: verified
version-pin: none
question-count: 12
updated: 2026-09-18
---

## algorithms-L3-06-union-find-q01

```yaml
id: algorithms-L3-06-union-find-q01
format: mcq
difficulty: 3
tags: [dsu, complexity, inverse-ackermann]
source: https://cp-algorithms.com/data_structures/disjoint_set_union.html
last-verified: 2026-09-18
status: verified
```

### Stem

A DSU uses both path compression and union by size. What is the amortized
cost per operation over a sequence of m operations?

### Options

- A) O(log n)
- B) O(1) worst case per call
- C) O(α(n)), where α is the inverse Ackermann function
- D) O(log* n) only if all unions come before any finds are issued

### Answer

C

### Why

With both optimizations "the final amortized time complexity is O(α(n)),
where α(n) is the inverse Ackermann function, which grows very slowly"
(cp-algorithms) — at most 4 for any input that fits in the universe. Each
optimization alone gives only O(log n) average/amortized.

### Why not

- A) O(log n) is the bound with *one* optimization (either one alone);
  quoting it for both undersells the combination.
- B) No worst-case O(1) exists: an individual find can still walk a
  logarithmic path before compressing it.
- D) The α(n) bound needs no ordering assumption; log* is a related but
  different (weaker-result) analysis from older proofs.

## algorithms-L3-06-union-find-q02

```yaml
id: algorithms-L3-06-union-find-q02
format: predict-output
difficulty: 3
tags: [dsu, components, trace]
source: https://cp-algorithms.com/data_structures/disjoint_set_union.html
last-verified: 2026-09-18
status: verified
```

### Stem

`union` returns True when it merges two distinct sets. What does this
program print? (Python 3)

### Code

```python
class DSU:
    def __init__(self, n):
        self.p = list(range(n))
        self.size = [1] * n
    def find(self, x):
        while self.p[x] != x:
            self.p[x] = self.p[self.p[x]]   # path halving
            x = self.p[x]
        return x
    def union(self, a, b):
        ra, rb = self.find(a), self.find(b)
        if ra == rb:
            return False
        if self.size[ra] < self.size[rb]:
            ra, rb = rb, ra
        self.p[rb] = ra
        self.size[ra] += self.size[rb]
        return True

d = DSU(6)
edges = [(0, 1), (1, 2), (3, 4), (2, 0), (4, 5)]
merged = sum(d.union(a, b) for a, b in edges)
print(merged, sum(1 for i in range(6) if d.find(i) == i))
```

### Answer

`4 2`

### Why

Four unions succeed — (2, 0) returns False because 0, 1, 2 are already one
set — and each success reduces the component count by exactly one: 6 − 4 = 2
components ({0,1,2} and {3,4,5}), counted as the number of self-parent roots.
The invariant `components = n − successful_unions` is the standard DSU
bookkeeping trick.

## algorithms-L3-06-union-find-q03

```yaml
id: algorithms-L3-06-union-find-q03
format: mcq
difficulty: 3
tags: [union-by-size, tree-height]
source: https://cp-algorithms.com/data_structures/disjoint_set_union.html
last-verified: 2026-09-18
status: verified
```

### Stem

In union by size, the root of the smaller tree is attached under the root of
the larger. What does this policy guarantee?

### Options

- A) A node's depth grows only when its set at least doubles, so tree height
  stays O(log n)
- B) find becomes O(1) worst case
- C) The root is always the smallest element of its set, so min queries are
  answered by find
- D) Every tree is perfectly balanced

### Answer

A

### Why

A node gets one level deeper only when its tree is merged *under* a tree at
least as large — its set size at least doubles — and doubling can happen at
most log₂ n times. cp-algorithms: union by size/rank alone "works in
O(log n) time per query" by preventing degenerate chains.

### Why not

- B) O(1) worst-case find is not achievable this way; even with compression
  the guarantee is amortized.
- C) DSU roots are arbitrary representatives; imposing "smallest element as
  root" is a different (and slower) discipline.
- D) The trees are only height-bounded, not balanced; shapes can be very
  lopsided while staying shallow.

## algorithms-L3-06-union-find-q04

```yaml
id: algorithms-L3-06-union-find-q04
format: fill-blank
difficulty: 3
tags: [path-compression, dsu]
source: https://cp-algorithms.com/data_structures/disjoint_set_union.html
last-verified: 2026-09-18
status: verified
```

### Stem

Complete the blank so `find` performs full path compression (every node on
the walked path ends up pointing directly at the root).

### Code

```python
def find(self, x):
    if self.p[x] == x:
        return x
    self.p[x] = ____
    return self.p[x]
```

### Answer

`self.find(self.p[x])` (accepted: `self.find(self.p[x])` only)

### Why

The recursive call returns the *root*, and assigning it to `self.p[x]` on the
way back re-points every visited node straight at that root — cp-algorithms'
"make visited nodes point directly to the root" optimization that yields
O(log n) average alone and O(α(n)) combined with union by size. Assigning
`self.p[self.p[x]]` instead would be the weaker path-halving variant.

## algorithms-L3-06-union-find-q05

```yaml
id: algorithms-L3-06-union-find-q05
format: debug-snippet
difficulty: 4
tags: [dsu, union-on-nodes-bug]
source: https://cp-algorithms.com/data_structures/disjoint_set_union.html
last-verified: 2026-09-18
status: verified
```

### Stem

After `union(0,1)`, `union(2,3)`, `union(1,3)`, the query
`find(2) == find(3)` returns False — but 2 and 3 were merged into the same
set two calls ago. What is the bug?

### Code

```python
p = list(range(5))

def find(x):
    while p[x] != x:
        x = p[x]
    return x

def union(a, b):
    p[b] = a
```

### Options

- A) `union` links the nodes themselves; it must link their *roots*
  (`p[find(b)] = find(a)`), otherwise `p[b]` is overwritten and b's old
  subtree is orphaned
- B) The parent array must be initialized to −1, not `range(n)`
- C) `p[b] = a` should be `p[a] = b`
- D) `find` must use recursion instead of a while loop

### Answer

A

### Why

`union(1, 3)` overwrites `p[3] = 1`. Node 3's previous parent edge to 2 is
destroyed — 2 remains rooted at itself while 3 now hangs under {0,1}. Sets
must be merged at their roots: reassigning a non-root's parent doesn't move
its set, it *splits* it. Correct: `p[find(b)] = find(a)`.

### Why not

- B) −1-sentinel and self-parent are equivalent conventions; neither fixes
  linking non-roots.
- C) Reversing the link direction has the identical orphaning defect, just
  mirrored.
- D) Loop vs. recursion is an implementation detail; both walk to the same
  root.

## algorithms-L3-06-union-find-q06

```yaml
id: algorithms-L3-06-union-find-q06
format: what-breaks
difficulty: 4
tags: [dsu, degenerate-chain, performance]
source: https://cp-algorithms.com/data_structures/disjoint_set_union.html
last-verified: 2026-09-18
status: verified
```

### Stem

A refactor drops union by size — `union` now always attaches a's root under
b's root — and there is no path compression. The system then processes
`union(1,2), union(2,3), …, union(n-1, n)` followed by many `find(1)` calls.
What happens?

### Scenario

Sequential unions over n ≈ 10⁶ elements, then a find-heavy query phase.

### Options

- A) Memory doubles because both trees are retained after each union
- B) The parent pointers form a chain of depth n − 1, so each `find(1)` walks
  O(n) links; the query phase goes quadratic in aggregate
- C) Results become incorrect: some unions are silently dropped
- D) Nothing changes: DSU cost is dominated by the union calls

### Answer

B

### Why

Attach direction now follows call order, and this order builds a path: 1
under 2 under 3 … under n. Every `find(1)` traverses the whole chain — the
exact degeneracy union by size exists to prevent (cp-algorithms: naive trees
"can degenerate into long chains", size/rank alone keeps queries O(log n)).
Correctness survives; latency dies.

### Why not

- A) Trees are merged by one pointer write; nothing is copied, memory is
  unchanged.
- C) The partition is still maintained correctly — roots are linked to
  roots; this is purely a performance regression.
- D) Unions are O(find) here too, and the chain makes *those* linear as
  well — cost concentrates exactly where the deep tree is.

### Probe

Path compression alone (no union by size) is restored. What is the amortized
cost now, and why does the first `find` on the chain still hurt?

## algorithms-L3-06-union-find-q07

```yaml
id: algorithms-L3-06-union-find-q07
format: mcq
difficulty: 4
tags: [kruskal, mst, complexity]
source: https://cp-algorithms.com/graph/mst_kruskal_with_dsu.html
last-verified: 2026-09-18
status: verified
```

### Stem

Kruskal's MST algorithm on M edges and N vertices uses a DSU with both
optimizations. Which term dominates its running time?

### Options

- A) Checking connectivity per edge — O(M log N) of find calls, one pair per
  edge
- B) Building the adjacency list — O(N²)
- C) The DSU unions — O(M α(N)) dominates sorting
- D) Sorting the edge list — O(M log M), with all DSU work effectively linear

### Answer

D

### Why

cp-algorithms totals it as O(M log N + N + M) = O(M log N): the sort is the
log factor; the M find/union operations cost only α(N) ≈ constant each. This
is why pre-sorted or integer-radix-sortable edge weights make Kruskal
effectively linear.

### Why not

- A) Finds are amortized α(N), not log N, once both optimizations are on.
- B) Kruskal iterates an edge list; it never builds an adjacency structure.
- C) α(N) ≤ 4 in practice — the DSU term is the *cheap* one; inverting the
  two terms is the standard misreading.

## algorithms-L3-06-union-find-q08

```yaml
id: algorithms-L3-06-union-find-q08
format: order-steps
difficulty: 3
tags: [kruskal, algorithm-steps]
source: https://cp-algorithms.com/graph/mst_kruskal_with_dsu.html
last-verified: 2026-09-18
status: verified
```

### Stem

Order the steps of Kruskal's algorithm (steps C–E repeat over edges).

### Steps

- A) Sort all edges by non-decreasing weight
- B) Initialize the DSU with every vertex in its own set
- C) Take the next edge (u, v) from the sorted order
- D) If find(u) ≠ find(v), add the edge to the MST and union the two sets
- E) Stop once N − 1 edges are taken (or edges run out)

### Answer

A, B, C, D, E

### Why

Greedy correctness depends on scanning edges in weight order (the cut
property justifies each acceptance), and the DSU's find-before-union is the
cycle test: an edge inside one component would close a cycle. N − 1 accepted
edges means the tree is complete — continuing to scan is wasted work.

## algorithms-L3-06-union-find-q09

```yaml
id: algorithms-L3-06-union-find-q09
format: predict-output
difficulty: 3
tags: [dsu, cycle-detection]
source: https://cp-algorithms.com/graph/mst_kruskal_with_dsu.html
last-verified: 2026-09-18
status: verified
```

### Stem

Using the `DSU` class from q02 (union returns False when both endpoints are
already in the same set), what does this print? (Python 3)

### Code

```python
d = DSU(5)
for a, b in [(1, 2), (2, 3), (1, 3), (3, 4)]:
    if not d.union(a, b):
        print((a, b))
        break
```

### Answer

`(1, 3)`

### Why

(1,2) and (2,3) merge 1, 2, 3 into one set; the edge (1,3) then connects two
vertices with the same root — `union` finds ra == rb and returns False. That
"union failed" signal is exactly how Kruskal detects that an edge would close
a cycle. (3,4) is never reached because of the `break`.

## algorithms-L3-06-union-find-q10

```yaml
id: algorithms-L3-06-union-find-q10
format: mcq
difficulty: 4
tags: [dsu, limitations, operations]
source: https://cp-algorithms.com/data_structures/disjoint_set_union.html
last-verified: 2026-09-18
status: verified
```

### Stem

A design review proposes a DSU for a feature. Which requirement in the spec
rules a plain DSU out?

### Options

- A) Tracking the size of each group
- B) Occasionally *removing* an element from its set back into a singleton
- C) Merging two groups in near-constant time, even when both groups are
  large
- D) Checking whether two elements share a group

### Answer

B

### Why

DSU's amortized guarantees rely on merges being irreversible — path
compression aggressively forgets tree history, so there is no efficient
un-union or element extraction in the plain structure. Splits/deletions need
different machinery (rebuilds, "DSU with rollback" that forgoes path
compression, or link-cut trees).

### Why not

- A) Union by *size* already maintains exact set sizes at the roots for
  free.
- C) Union is the structure's namesake operation — α(n) amortized.
- D) Same-set queries are two finds — the other core operation.

## algorithms-L3-06-union-find-q11

```yaml
id: algorithms-L3-06-union-find-q11
format: predict-output
difficulty: 3
tags: [path-compression, trace]
source: https://cp-algorithms.com/data_structures/disjoint_set_union.html
last-verified: 2026-09-18
status: verified
```

### Stem

`p` encodes the chain 4 → 3 → 2 → 1 → 0. What does this program print after
one `find(4)` with full path compression? (Python 3)

### Code

```python
p = [0, 0, 1, 2, 3]

def find(x):
    if p[x] == x:
        return x
    p[x] = find(p[x])
    return p[x]

find(4)
print(p)
```

### Answer

`[0, 0, 0, 0, 0]`

### Why

The recursion walks 4 → 3 → 2 → 1 → 0, and as it unwinds, each frame assigns
the returned root 0 to its node's parent slot — flattening the entire walked
path to depth 1 in a single query. This is why a first expensive find
"pre-pays" for later ones: the amortized analysis charges the flattening
against the path it destroys.

## algorithms-L3-06-union-find-q12

```yaml
id: algorithms-L3-06-union-find-q12
format: mcq
difficulty: 4
tags: [dsu, amortized-vs-worst-case]
source: https://cp-algorithms.com/data_structures/disjoint_set_union.html
last-verified: 2026-09-18
status: verified
```

### Stem

With path compression and union by size both enabled, which statement
correctly separates the per-call worst case from the amortized bound of
`find`?

### Options

- A) Every single call is O(α(n)) worst case
- B) A single call can cost O(n) because compression may recurse deeply
- C) The amortized bound only holds if finds and unions strictly alternate
  in the sequence
- D) A single call can cost O(log n), but m consecutive calls average
  O(α(n)) each

### Answer

D

### Why

cp-algorithms states it verbatim: "a single call might take O(log n) in the
worst case, but if we do m such calls back to back we will end up with an
average time of O(α(n))." Union by size caps any path at O(log n); the
amortization then spreads the cost of the flattening work across the sequence.

### Why not

- A) α(n) is an *amortized* bound; claiming it per-call worst case is the
  most common DSU misstatement in interviews.
- B) O(n) paths cannot exist under union by size — depth grows only via
  doublings.
- C) The analysis is sequence-agnostic; no alternation assumption appears
  anywhere in it.
