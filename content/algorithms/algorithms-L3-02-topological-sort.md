---
lesson: algorithms-L3-02-topological-sort
title: Topological sort
skill: algorithms
track: trees-graphs
level: L3
status: verified
version-pin: none
question-count: 12
updated: 2026-09-18
---

## algorithms-L3-02-topological-sort-q01

```yaml
id: algorithms-L3-02-topological-sort-q01
format: mcq
difficulty: 3
tags: [toposort, dag, preconditions]
source: https://cp-algorithms.com/graph/topological-sort.html
last-verified: 2026-09-18
status: verified
```

### Stem

A directed graph is handed to a topological-sort routine. What single
structural property decides whether *any* valid topological order exists?

### Options

- A) Every vertex is reachable from some root vertex
- B) The graph is connected
- C) The graph contains no directed cycle
- D) The graph has exactly one vertex with no incoming edges

### Answer

C

### Why

A topological order "only exists, if the directed graph contains no cycles"
(cp-algorithms): inside a cycle, each vertex must come both before and after
the others — a contradiction. Acyclicity is both necessary and sufficient;
every DAG has at least one order.

### Why not

- A) Reachability from a root matters for traversal coverage, not for order
  existence — unreachable vertices still get positions.
- B) Disconnected DAGs sort fine — components are just concatenated;
  connectivity intuition is imported from spanning-tree problems.
- D) Multiple sources are normal (Kahn's algorithm starts with *all* of
  them); single-root thinking comes from trees.

## algorithms-L3-02-topological-sort-q02

```yaml
id: algorithms-L3-02-topological-sort-q02
format: predict-output
difficulty: 3
tags: [kahns-algorithm, indegree]
source: https://en.wikipedia.org/wiki/Topological_sorting
last-verified: 2026-09-18
status: verified
```

### Stem

What does this program print? (Python 3)

### Code

```python
from collections import deque

edges = [(1, 2), (1, 3), (3, 2), (2, 4), (3, 4)]
n = 4
adj = {v: [] for v in range(1, n + 1)}
indeg = {v: 0 for v in range(1, n + 1)}
for u, v in edges:
    adj[u].append(v)
    indeg[v] += 1

q = deque(v for v in range(1, n + 1) if indeg[v] == 0)
out = []
while q:
    v = q.popleft()
    out.append(v)
    for w in adj[v]:
        indeg[w] -= 1
        if indeg[w] == 0:
            q.append(w)
print(out)
```

### Answer

`[1, 3, 2, 4]`

### Why

Kahn's algorithm repeatedly removes zero-in-degree vertices. Initially only 1
qualifies (in-degrees: 2→2, 3→1, 4→2). Removing 1 frees 3 (but 2 still waits
on the edge 3→2); removing 3 frees 2; removing 2 frees 4. Vertex 2 cannot
precede 3 because of edge 3→2 — tracing in-degree counts, not source order,
is the point.

## algorithms-L3-02-topological-sort-q03

```yaml
id: algorithms-L3-02-topological-sort-q03
format: mcq
difficulty: 3
tags: [dfs, finish-order, toposort]
source: https://cp-algorithms.com/graph/topological-sort.html
last-verified: 2026-09-18
status: verified
```

### Stem

In the DFS-based topological sort, at what moment is a vertex appended to the
output list?

### Options

- A) When it is pushed onto the recursion stack, before its neighbors; the
  list is then reversed
- B) When its DFS call *finishes* (all descendants explored); the list is then
  reversed
- C) When its DFS call *starts*; the list is used as-is
- D) When its last incoming edge is deleted

### Answer

B

### Why

The DFS variant appends each vertex at *exit* time and reverses the result
(cp-algorithms: append "when finishing their DFS traversal, then reversing").
At exit time, every vertex reachable from v — everything that must come after
v — is already in the list, so reversed finish order respects all edges.

### Why not

- A) Push time equals entry time; reversing a preorder does not fix it —
  reversal is only sound for finish order.
- C) Entry-time (preorder) appending is the classic broken implementation —
  a vertex can be emitted before a not-yet-visited predecessor.
- D) Deleting incoming edges is Kahn's algorithm, the *other* topological
  sort — a real conflation, wrong mechanism for the DFS variant.

## algorithms-L3-02-topological-sort-q04

```yaml
id: algorithms-L3-02-topological-sort-q04
format: fill-blank
difficulty: 3
tags: [kahns-algorithm, indegree]
source: https://en.wikipedia.org/wiki/Topological_sorting
last-verified: 2026-09-18
status: verified
```

### Stem

Complete the blank so Kahn's algorithm enqueues a vertex exactly when it
becomes ready.

### Code

```python
while q:
    v = q.popleft()
    out.append(v)
    for w in adj[v]:
        indeg[w] -= 1
        if indeg[w] == ____:
            q.append(w)
```

### Answer

`0`

### Why

A vertex is ready only when *all* its prerequisites are emitted — i.e. its
remaining in-degree hits zero. Enqueuing at any positive threshold would emit
a vertex while an incoming edge (an unmet dependency) still exists, breaking
the order; checking `== 0` (not `<= 0`) also guarantees each vertex is
enqueued exactly once.

## algorithms-L3-02-topological-sort-q05

```yaml
id: algorithms-L3-02-topological-sort-q05
format: debug-snippet
difficulty: 4
tags: [dfs, preorder-bug, toposort]
source: https://cp-algorithms.com/graph/topological-sort.html
last-verified: 2026-09-18
status: verified
```

### Stem

For `adj = {1: [2], 2: [], 3: [2]}` this returns `[3, 2, 1]`, which violates
edge 1 → 2. What is the bug?

### Code

```python
def topo(adj, n):
    seen = set()
    order = []
    def dfs(v):
        seen.add(v)
        order.append(v)
        for w in adj[v]:
            if w not in seen:
                dfs(w)
    for v in range(1, n + 1):
        if v not in seen:
            dfs(v)
    order.reverse()
    return order
```

### Options

- A) The outer loop must iterate vertices in decreasing order `n..1`
- B) The final `order.reverse()` is wrong; the DFS order should be returned
  directly, since it already lists sources first
- C) `seen.add(v)` must happen after the recursive calls, not before
- D) `order.append(v)` runs at entry time; it must run after the neighbor
  loop (exit time) for the reversal to be valid

### Answer

D

### Why

Reversed *finish* order is a topological order because a vertex finishes only
after everything it points to; reversed *entry* order carries no such
guarantee. Here vertex 1 is entered first, so reversal puts it last — after
its own successor 2. Moving the append below the loop fixes it.

### Why not

- A) Iteration order of DFS roots changes *which* valid order you get, never
  validity — this confuses tie-breaking with correctness.
- B) Dropping the reverse breaks the correct algorithm too: finish order
  itself lists dependencies *before* dependents' prerequisites reversed —
  the un-reversed postorder puts successors first.
- C) Marking after recursion causes infinite recursion on any cycle of
  revisits and repeated visits on shared descendants; the mark placement is
  correct as written.

## algorithms-L3-02-topological-sort-q06

```yaml
id: algorithms-L3-02-topological-sort-q06
format: what-breaks
difficulty: 3
tags: [kahns-algorithm, cycle-detection]
source: https://en.wikipedia.org/wiki/Topological_sorting
last-verified: 2026-09-18
status: verified
```

### Stem

A build system topologically sorts its dependency graph with Kahn's
algorithm. Someone introduces a circular dependency between two targets. What
does the algorithm do?

### Scenario

The graph now contains a 2-cycle (a → b, b → a) plus other acyclic targets.

### Options

- A) It terminates normally but the output contains fewer vertices than the
  graph — the cycle members never reach in-degree 0
- B) It emits the cycle members in arbitrary relative order
- C) It loops forever alternating between the two cycle members
- D) It raises an exception on the first repeated vertex

### Answer

A

### Why

Cycle vertices wait on each other, so their in-degree never drops to zero and
they are never enqueued; the queue drains with them unprocessed. That is
Kahn's built-in cycle detector: "if the graph has edges [left] then... the
graph has at least one cycle" — in practice you compare `len(out) < n`.
Callers that skip this check silently drop targets.

### Why not

- B) Emitting them in some order is what a *sloppy fallback* would do; the
  algorithm as defined simply never emits them.
- C) Nothing re-enqueues a vertex: each vertex enters the queue at most once
  (at the 0 transition), so no oscillation is possible.
- D) Plain Kahn's has no repeated vertices to detect — cycle members are
  never emitted even once.

### Probe

Kahn's tells you a cycle exists but not where. Which traversal recovers the
actual cycle members, and at what extra cost?

## algorithms-L3-02-topological-sort-q07

```yaml
id: algorithms-L3-02-topological-sort-q07
format: predict-output
difficulty: 4
tags: [kahns-algorithm, cycle-detection]
source: https://en.wikipedia.org/wiki/Topological_sorting
last-verified: 2026-09-18
status: verified
```

### Stem

What does this program print? (Python 3)

### Code

```python
from collections import deque

edges = [(1, 2), (2, 3), (3, 2)]
n = 4
adj = {v: [] for v in range(1, n + 1)}
indeg = {v: 0 for v in range(1, n + 1)}
for u, v in edges:
    adj[u].append(v)
    indeg[v] += 1

q = deque(v for v in range(1, n + 1) if indeg[v] == 0)
out = []
while q:
    v = q.popleft()
    out.append(v)
    for w in adj[v]:
        indeg[w] -= 1
        if indeg[w] == 0:
            q.append(w)
print(out)
```

### Answer

`[1, 4]`

### Why

Vertices 2 and 3 form a cycle (2→3, 3→2). Initial zero-in-degree vertices are
1 and 4 (4 is isolated). Processing 1 lowers `indeg[2]` from 2 to 1 — never
to 0, since the cycle edge 3→2 remains — so neither cycle member is ever
enqueued. Partial output shorter than n is exactly how Kahn's signals a
cycle.

## algorithms-L3-02-topological-sort-q08

```yaml
id: algorithms-L3-02-topological-sort-q08
format: order-steps
difficulty: 3
tags: [kahns-algorithm, algorithm-steps]
source: https://en.wikipedia.org/wiki/Topological_sorting
last-verified: 2026-09-18
status: verified
```

### Stem

Order the steps of Kahn's algorithm (steps C–E repeat until the queue is
empty).

### Steps

- A) Compute the in-degree of every vertex
- B) Enqueue all vertices with in-degree 0
- C) Dequeue a vertex v and append it to the output
- D) Decrement the in-degree of each successor of v
- E) Enqueue any successor whose in-degree reached 0
- F) If the output is shorter than the vertex count, report a cycle

### Answer

A, B, C, D, E, F

### Why

In-degrees must exist before the initial frontier can be found, and the
frontier must be seeded with *all* sources before processing starts. The
final length check is part of the algorithm, not an optional extra — it is
the only way Kahn's reports that no valid order exists.

## algorithms-L3-02-topological-sort-q09

```yaml
id: algorithms-L3-02-topological-sort-q09
format: mcq
difficulty: 4
tags: [toposort, uniqueness, hamiltonian-path]
source: https://en.wikipedia.org/wiki/Topological_sorting
last-verified: 2026-09-18
status: verified
```

### Stem

A DAG has exactly one valid topological order. What does this imply about its
structure?

### Options

- A) Every vertex has in-degree at most 1
- B) It contains a directed Hamiltonian path
- C) It has exactly one source and one sink vertex
- D) It is a rooted tree

### Answer

B

### Why

If consecutive vertices in the unique order were ever *not* joined by an
edge, the pair could be swapped, giving a second valid order. So each
consecutive pair is connected — a directed Hamiltonian path. Wikipedia states
the equivalence both ways: without such a path "the DAG will have two or more
valid topological orderings."

### Why not

- A) In-degree ≤ 1 describes forests of in-trees; a diamond-free graph can
  still have many orders.
- C) One source and one sink is far weaker: a diamond a→b, a→c, b→d, c→d has
  both, yet two orders (b,c can swap).
- D) A path *is* a degenerate tree, but most rooted trees (any branching)
  admit many orders — sibling subtrees commute.

## algorithms-L3-02-topological-sort-q10

```yaml
id: algorithms-L3-02-topological-sort-q10
format: mcq
difficulty: 4
tags: [dag, longest-path, dp-on-dag]
source: https://ocw.mit.edu/courses/6-006-introduction-to-algorithms-spring-2020/resources/mit6_006s20_lec15/
last-verified: 2026-09-18
status: verified
```

### Stem

Longest path is NP-hard on general graphs but solvable on a DAG in O(V + E).
What makes the DAG case easy?

### Options

- A) DAGs have at most V − 1 edges, so brute force is linear
- B) Negating weights and running Dijkstra works when there are no cycles
- C) Processing vertices in topological order guarantees each vertex's
  predecessors are finalized before it, enabling one-pass DP
- D) In a DAG the longest path always starts at a source and ends at a sink

### Answer

C

### Why

Topological order is exactly the evaluation order a DP needs: when v is
processed, every `dist[u]` for edges u→v is final, so
`dist[v] = max(dist[u] + w(u,v))` is computed once per edge. MIT 6.006
frames DP itself as shortest/longest paths on a (sub)problem DAG — no cycles
means no "longer and longer" revisits, which is what breaks general graphs.

### Why not

- A) DAGs can have ~V²/2 edges (dense triangular DAGs); the sparse-DAG
  assumption is a tree fact misapplied.
- B) Dijkstra fails with negative weights regardless of acyclicity — its
  greedy finalization assumes non-negative edges; negate-and-Dijkstra is a
  well-known trap.
- D) A longest path may start and end anywhere (weights can make interior
  paths dominate); even where true, it wouldn't give an algorithm.

## algorithms-L3-02-topological-sort-q11

```yaml
id: algorithms-L3-02-topological-sort-q11
format: predict-output
difficulty: 4
tags: [kahns-algorithm, lexicographic-order, heap]
source: https://docs.python.org/3/library/heapq.html
last-verified: 2026-09-18
status: verified
```

### Stem

What does this program print? (Python 3)

### Code

```python
import heapq

edges = [(4, 2), (1, 2), (2, 3)]
n = 4
adj = {v: [] for v in range(1, n + 1)}
indeg = {v: 0 for v in range(1, n + 1)}
for u, v in edges:
    adj[u].append(v)
    indeg[v] += 1

heap = [v for v in range(1, n + 1) if indeg[v] == 0]
heapq.heapify(heap)
out = []
while heap:
    v = heapq.heappop(heap)
    out.append(v)
    for w in adj[v]:
        indeg[w] -= 1
        if indeg[w] == 0:
            heapq.heappush(heap, w)
print(out)
```

### Answer

`[1, 4, 2, 3]`

### Why

Replacing Kahn's FIFO queue with a min-heap emits the smallest ready vertex
at each step — the lexicographically smallest topological order. Sources 1
and 4 are ready initially; the heap pops 1 first, but 2 only becomes ready
after *both* its in-edges (from 4 and 1) are consumed, so 4 precedes 2, then
2 frees 3.

## algorithms-L3-02-topological-sort-q12

```yaml
id: algorithms-L3-02-topological-sort-q12
format: fill-blank
difficulty: 3
tags: [dfs, finish-order]
source: https://cp-algorithms.com/graph/topological-sort.html
last-verified: 2026-09-18
status: verified
```

### Stem

Complete the blank so the function returns a valid topological order.

### Code

```python
def topo_sort(adj, n):
    seen = [False] * (n + 1)
    order = []
    def dfs(v):
        seen[v] = True
        for w in adj[v]:
            if not seen[w]:
                dfs(w)
        order.append(v)
    for v in range(1, n + 1):
        if not seen[v]:
            dfs(v)
    order.____()
    return order
```

### Answer

`reverse` (accepted: `reverse()`)

### Why

The DFS appends vertices in *finish* order, which lists each vertex after all
of its successors; a topological order needs each vertex *before* its
successors, so the postorder list is reversed in place (cp-algorithms: append
on finish, "then reversing the result").
