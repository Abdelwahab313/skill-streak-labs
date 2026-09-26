---
lesson: algorithms-L4-01-shortest-paths
title: Shortest paths (Dijkstra, BF)
skill: algorithms
track: trees-graphs
level: L4
status: verified
version-pin: "none (timeless; snippets Python 3.12)"
question-count: 12
updated: 2026-09-26
---

## algorithms-L4-01-shortest-paths-q01

```yaml
id: algorithms-L4-01-shortest-paths-q01
format: mcq
difficulty: 4
tags: [dijkstra, big-o, binary-heap]
source: https://cp-algorithms.com/graph/dijkstra_sparse.html
last-verified: 2026-09-26
status: verified
```

### Stem

What is the running time of Dijkstra's algorithm on a graph with V vertices
and E edges when the priority queue is a binary heap?

### Options

- A) O((V + E) log V)
- B) O(E + V log V)
- C) O(V E)
- D) O(V²) regardless of the queue

### Answer

A

### Why

Each vertex extraction costs O(log V) (V of them) and each edge relaxation
may push/decrease a heap entry at O(log V) (E of them), giving
O((V + E) log V) — cp-algorithms gives O(n log n + m log n) for the
set/heap variant. On sparse graphs (E ≈ V) this beats the array-scan
version; on dense graphs (E ≈ V²) the plain O(V²) array version is
actually better because it avoids E log V heap traffic.

### Why not

- B) O(E + V log V) needs a Fibonacci heap's O(1) amortized decrease-key —
  the theoretical bound, rarely the practical one.
- C) O(VE) is Bellman-Ford's bound, not Dijkstra's.
- D) O(V²) is the *array* implementation (scan all vertices for the
  minimum); the whole point of the heap is escaping it on sparse graphs.

## algorithms-L4-01-shortest-paths-q02

```yaml
id: algorithms-L4-01-shortest-paths-q02
format: predict-output
difficulty: 4
tags: [dijkstra, heapq, lazy-deletion, trace]
source: https://docs.python.org/3/library/heapq.html
last-verified: 2026-09-26
status: verified
```

### Stem

Lazy-deletion Dijkstra (stale heap entries skipped on pop). What does it
print?

### Code

```python
import heapq

def dijkstra(g, src):
    dist = {src: 0}
    h = [(0, src)]
    while h:
        d, u = heapq.heappop(h)
        if d > dist.get(u, float("inf")):
            continue
        for v, w in g.get(u, []):
            nd = d + w
            if nd < dist.get(v, float("inf")):
                dist[v] = nd
                heapq.heappush(h, (nd, v))
    return dist

g = {"A": [("B", 4), ("C", 1)], "C": [("B", 2), ("D", 5)], "B": [("D", 1)]}
print(dijkstra(g, "A")["D"])
```

### Answer

`4`

### Why

Pop A(0): relax B→4, C→1. Pop C(1): relax B→3 (improves 4, pushing a second
B entry), D→6. Pop B(3): relax D→4 (improves 6). Pop the stale B(4) entry —
skipped by the `d > dist` guard. Pop D(4). Shortest A→C→B→D = 1 + 2 + 1 = 4.
The stale-entry skip is how `heapq` (no decrease-key, per the module docs'
priority-queue notes) still yields a correct Dijkstra.

## algorithms-L4-01-shortest-paths-q03

```yaml
id: algorithms-L4-01-shortest-paths-q03
format: what-breaks
difficulty: 4
tags: [dijkstra, negative-edges, silent-wrong-answer]
source: https://cp-algorithms.com/graph/dijkstra.html
last-verified: 2026-09-26
status: verified
```

### Stem

A routing service runs Dijkstra on link costs. A new "promotion" feature
lets one link carry a negative cost. What is the observable failure?

### Scenario

```text
A --2--> B
A --10--> C
C --(-9)--> B      # promoted link
Query: shortest A→B  (true answer: 10 + (−9) = 1 via C)
```

### Options

- A) Distances come out wrong only if a negative *cycle* exists
- B) The heap raises an exception on a negative priority
- C) The algorithm loops forever, re-relaxing the negative edge
- D) Dijkstra can return a wrong (too large) distance with no error: B gets
  settled via the direct edge before the negative edge is ever examined,
  and settled vertices are never revisited

### Answer

D

### Why

Dijkstra's greedy invariant — the minimum-tentative vertex is final —
assumes extending a path never shrinks it. With A→B cost 2 in the scenario,
B (tentative 2) settles before C (tentative 10); the later relaxation
C→B = 10 − 9 = 1 arrives after B is finalized and is ignored (or, in
lazy-deletion variants, may or may not repair it depending on
implementation detail). The result is a silently suboptimal answer —
no crash, no warning — which is why negative edges mandate Bellman-Ford or
Johnson's reweighting.

### Why not

- A) A single negative *edge* suffices to break the invariant; negative
  cycles are the stronger condition that breaks even Bellman-Ford's
  distances.
- B) Heaps order arbitrary comparable numbers; negative priorities are
  legal.
- C) Termination is unaffected: each vertex settles once; there is no
  re-relaxation loop to get stuck in.

## algorithms-L4-01-shortest-paths-q04

```yaml
id: algorithms-L4-01-shortest-paths-q04
format: mcq
difficulty: 4
tags: [bellman-ford, negative-cycle-detection]
source: https://cp-algorithms.com/graph/bellman_ford.html
last-verified: 2026-09-26
status: verified
```

### Stem

After running Bellman-Ford's standard V − 1 relaxation passes, how do you
detect a negative cycle reachable from the source?

### Options

- A) Count relaxations per vertex during the main loop; more than V for any
  vertex proves a cycle
- B) Run one more pass over all edges; if any distance still improves, a
  negative cycle exists
- C) Compare the results of forward and backward edge orderings; any
  disagreement proves a cycle
- D) Check whether any final distance is negative

### Answer

B

### Why

Any simple shortest path has at most V − 1 edges, so V − 1 passes suffice
to finalize all true distances (cp-algorithms: after the i-th phase, paths
of ≤ i edges are correct). If a V-th pass still finds `dist[u] + w <
dist[v]`, some path keeps getting cheaper beyond simple-path length — only
possible by traversing a cycle with negative total weight. The improving
edge also gives a starting point for reconstructing the cycle by walking
predecessor links.

### Why not

- A) The standard algorithm doesn't bound relaxations per vertex; this
  describes SPFA's cycle heuristic, not Bellman-Ford's test.
- C) Edge ordering changes intermediate values, never the converged result;
  both orderings agree after V − 1 passes on cycle-free instances.
- D) Negative distances are perfectly valid results of negative *edges*
  (e.g. a −3 edge on an acyclic path); they say nothing about cycles.

## algorithms-L4-01-shortest-paths-q05

```yaml
id: algorithms-L4-01-shortest-paths-q05
format: predict-output
difficulty: 4
tags: [bellman-ford, relaxation, trace]
source: https://cp-algorithms.com/graph/bellman_ford.html
last-verified: 2026-09-26
status: verified
```

### Stem

Bellman-Ford with a negative (but cycle-free) edge. What does it print?

### Code

```python
def bellman_ford(n, edges, src):
    INF = float("inf")
    dist = [INF] * n
    dist[src] = 0
    for _ in range(n - 1):
        for u, v, w in edges:
            if dist[u] + w < dist[v]:
                dist[v] = dist[u] + w
    return dist

edges = [(0, 1, 4), (0, 2, 2), (2, 1, -3), (1, 3, 2), (2, 3, 4)]
print(bellman_ford(4, edges, 0))
```

### Answer

`[0, -1, 2, 1]`

### Why

First pass, edges in listed order: 0→1 gives dist[1]=4; 0→2 gives
dist[2]=2; 2→1 gives 2−3=−1, overwriting 4; 1→3 gives −1+2=1; 2→3 offers 6,
loses. Later passes change nothing. Vertex 1 ends at −1 — a legitimate
negative *distance* from a negative edge, no cycle involved — and 3 rides
through it to 1.

## algorithms-L4-01-shortest-paths-q06

```yaml
id: algorithms-L4-01-shortest-paths-q06
format: debug-snippet
difficulty: 5
tags: [dijkstra, visited-on-push, wrong-distances]
source: https://cp-algorithms.com/graph/dijkstra_sparse.html
last-verified: 2026-09-26
status: verified
```

### Stem

This "Dijkstra" occasionally returns distances that are too large, e.g. 5
instead of 4 for D on the shown graph. What is the bug?

### Code

```python
import heapq

def dijkstra(g, src):
    dist = {src: 0}
    seen = {src}                    # suspicious: marked when PUSHED
    h = [(0, src)]
    while h:
        d, u = heapq.heappop(h)
        for v, w in g.get(u, []):
            if v not in seen:
                seen.add(v)
                dist[v] = d + w
                heapq.heappush(h, (d + w, v))
    return dist

g = {"A": [("B", 4), ("C", 1)], "C": [("B", 2)], "B": [("D", 1)]}
```

### Options

- A) `g.get(u, [])` hides missing adjacency entries; sink vertices need
  explicit empty lists
- B) The heap tuple ordering is (distance, vertex), so vertices with equal
  distance are settled alphabetically instead of by insertion order,
  inflating later ones
- C) Vertices are finalized when first *pushed*, so the first path to reach
  a vertex wins even if a cheaper one appears later; finalize at *pop*
  instead
- D) `dist` should be initialized with all vertices at infinity, otherwise
  `dist[v]` raises KeyError for unreachable vertices

### Answer

C

### Why

Here B enters `seen` with dist 4 via the direct edge when A is expanded;
the better path A→C→B (cost 3) is discovered afterward but rejected by the
`v not in seen` guard, and D inherits the inflated 4 + 1 = 5. Dijkstra's
invariant covers vertices at the moment they are *popped* with minimum
tentative distance — never at push, when better offers may still be
in flight. Correct heap variants either skip stale entries at pop
(lazy deletion) or decrease keys in place.

### Why not

- A) `g.get(u, [])` is a standard, correct idiom for sinks like D.
- B) Tie-breaking order among equal distances never affects final distance
  values.
- D) Missing keys mean "unreachable", a representation choice; this graph
  has no unreachable reads.

## algorithms-L4-01-shortest-paths-q07

```yaml
id: algorithms-L4-01-shortest-paths-q07
format: fill-blank
difficulty: 4
tags: [dijkstra, initialization, python]
source: https://cp-algorithms.com/graph/dijkstra.html
last-verified: 2026-09-26
status: verified
```

### Stem

Distances start "unknown = unreachable-so-far". Fill in the float literal.

### Code

```python
from collections import defaultdict

dist = defaultdict(lambda: float("____"))
dist[src] = 0
```

### Answer

`inf` — accepted variants: `Infinity`

### Why

Initializing every tentative distance to +infinity encodes "no path found
yet": any first real relaxation `dist[u] + w < inf` succeeds, and vertices
never reached simply keep infinity — a value comparisons handle correctly
without sentinel checks. `float("inf")` is Python's standard spelling
(any capitalization of "inf"/"infinity" parses, "inf" is idiomatic).

## algorithms-L4-01-shortest-paths-q08

```yaml
id: algorithms-L4-01-shortest-paths-q08
format: mcq
difficulty: 4
tags: [bfs, 0-1-bfs, deque]
source: https://cp-algorithms.com/graph/01_bfs.html
last-verified: 2026-09-26
status: verified
```

### Stem

All edge weights are either 0 or 1. What replaces Dijkstra's priority queue
to get shortest paths in O(V + E)?

### Options

- A) A plain LIFO stack: push every improved neighbor and always expand
  the most recently pushed vertex next
- B) A plain FIFO queue — BFS already handles 0/1 weights
- C) A double-ended queue: relax 0-weight edges to the *front*, 1-weight
  edges to the *back*
- D) A bucket array of size V indexed by distance, scanned once

### Answer

C

### Why

0-1 BFS (cp-algorithms) keeps the deque sorted-enough: at any moment it
holds at most two consecutive distance values, front-loaded with the
smaller. Pushing a 0-edge neighbor to the front (same distance) and a
1-edge neighbor to the back (distance + 1) preserves that invariant, so
popping the front always yields a minimum — Dijkstra's extraction order at
deque cost, O(V + E) total. cp-algorithms also gives an equivalent
two-list form: one list per distance level, swapped when the current level
empties.

### Why not

- A) LIFO expands the newest vertex whatever its distance, so a neighbor
  reached by a 1-edge can be expanded before older vertices at the current
  distance — extraction order stops being nondecreasing.
- B) Plain BFS assumes *every* edge adds 1; a 0-weight edge would need to
  jump the queue, which FIFO can't express.
- D) Dial's bucket algorithm does work for small integer weights, but it is
  a different structure with O(V + E + maxDist) cost, not the standard 0/1
  answer.

## algorithms-L4-01-shortest-paths-q09

```yaml
id: algorithms-L4-01-shortest-paths-q09
format: order-steps
difficulty: 4
tags: [dijkstra, trace, settle-order]
source: https://cp-algorithms.com/graph/dijkstra.html
last-verified: 2026-09-26
status: verified
```

### Stem

Run Dijkstra from A on: A→B (4), A→C (1), C→B (2), B→D (1), C→D (5). Put
the vertex-settling steps in execution order.

### Steps

- A) Settle B at distance 3; relax B→D: D improves to 4
- B) Settle C at distance 1; relax C→B: B improves 4 → 3; relax C→D: D
  becomes 6
- C) Settle D at distance 4 — queue empties, done
- D) Settle A at distance 0; relax A→B: B ← 4; relax A→C: C ← 1

### Answer

D, B, A, C

### Why

Dijkstra settles vertices in nondecreasing distance order: A(0), then
C(1) — whose relaxations reroute B through C (3 < 4) and offer D a
first (poor) tentative 6 — then B(3), which improves D to 4, then D(4).
Every settled distance is final the moment it's popped; that monotone
settle order *is* the greedy invariant.

## algorithms-L4-01-shortest-paths-q10

```yaml
id: algorithms-L4-01-shortest-paths-q10
format: mcq
difficulty: 4
tags: [floyd-warshall, all-pairs, algorithm-choice]
source: https://cp-algorithms.com/graph/all-pair-shortest-path-floyd-warshall.html
last-verified: 2026-09-26
status: verified
```

### Stem

You need all-pairs shortest paths on a *dense* graph of ~400 vertices with
some negative edges (no negative cycles). What is the standard choice?

### Options

- A) One Bellman-Ford from an added super-source, then read all pairs from
  its tree
- B) Floyd-Warshall: O(V³) with a triple loop, handles negative edges, and
  V = 400 is only ~6.4 × 10⁷ operations
- C) V runs of Bellman-Ford, since negative edges rule out everything else
- D) V runs of Dijkstra with a binary heap — asymptotically better and
  correct here, since no negative cycles exist

### Answer

B

### Why

Floyd-Warshall's DP (through-vertex k as the outer dimension) is the
textbook all-pairs answer for dense graphs: V³ = 6.4 × 10⁷ simple
add-compare operations with tiny constants and negative-edge tolerance
built in. On dense graphs E ≈ V², so V × Dijkstra is O(V³ log V) — worse —
and Dijkstra is disqualified by negative edges anyway unless you first run
Johnson's reweighting, which only pays off on *sparse* graphs.

### Why not

- A) A single-source run yields one row of the distance matrix, not all
  pairs; the super-source trick is Johnson's *first phase*, not a
  standalone answer.
- C) V × Bellman-Ford is O(V²E) = O(V⁴) dense — far slower for the same
  correctness.
- D) Negative edges break Dijkstra outright; even reweighted (Johnson), the
  dense-graph arithmetic favors Floyd-Warshall.

## algorithms-L4-01-shortest-paths-q11

```yaml
id: algorithms-L4-01-shortest-paths-q11
format: predict-output
difficulty: 4
tags: [floyd-warshall, trace]
source: https://cp-algorithms.com/graph/all-pair-shortest-path-floyd-warshall.html
last-verified: 2026-09-26
status: verified
```

### Stem

What does this Floyd-Warshall run print?

### Code

```python
INF = float("inf")
d = [[0,   3,   INF, 7],
     [8,   0,   2,   INF],
     [5,   INF, 0,   1],
     [2,   INF, INF, 0]]
n = 4
for k in range(n):
    for i in range(n):
        for j in range(n):
            d[i][j] = min(d[i][j], d[i][k] + d[k][j])
print(d[0][2], d[1][3])
```

### Answer

`5 3`

### Why

0→2 improves when k = 1 allows routing through vertex 1: 0→1→2 = 3 + 2 = 5
(direct was ∞). 1→3 first becomes 15 at k = 0 (1→0→3 = 8 + 7), then drops
to 3 at k = 2: 1→2→3 = 2 + 1.
The k-loop must be outermost — each round k means "paths may now use
intermediate vertices 0..k", which is the DP dimension.

## algorithms-L4-01-shortest-paths-q12

```yaml
id: algorithms-L4-01-shortest-paths-q12
format: mcq
difficulty: 5
tags: [negative-edges, reweighting, misconception]
source: https://en.wikipedia.org/wiki/Johnson%27s_algorithm
last-verified: 2026-09-26
status: verified
```

### Stem

To cope with negative edges, an engineer adds a constant C (making every
weight non-negative) to all edges, runs Dijkstra, then subtracts C per hop
from the result. Why is the *path choice* still wrong?

### Options

- A) Adding C penalizes paths in proportion to their edge count, so a cheap
  many-edge path can lose to an expensive few-edge path in the shifted
  graph
- B) Subtracting C per hop restores exact distances, so the technique is
  actually correct
- C) The shift can overflow edge weights, corrupting comparisons
- D) Dijkstra caches distances between runs, so the shift never takes
  effect

### Answer

A

### Why

Uniform shifting adds k·C to a k-edge path — not the same amount to every
path. A 3-edge path of total −1 (shifted: −1 + 3C) can lose to a 1-edge
path of total 1 (shifted: 1 + C) whenever C > 1, so Dijkstra optimizes the
wrong objective and returns the wrong *path*, not just a mis-scaled number.
The correct reweighting is Johnson's: potentials h(v) from a Bellman-Ford
pass, w'(u,v) = w(u,v) + h(u) − h(v), which shifts every u→v path by the
identical amount h(u) − h(v) and therefore preserves the argmin.

### Why not

- B) Undoing the total offset fixes the reported *number* for the found
  path — but the found path is already the wrong one.
- C) With realistic magnitudes there is no overflow; the flaw exists in
  exact arithmetic.
- D) Nothing is cached between runs; the failure is mathematical, not an
  implementation artifact.
