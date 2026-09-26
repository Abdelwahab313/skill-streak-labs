---
lesson: algorithms-L3-01-graph-traversal
title: Graph traversal (BFS/DFS)
skill: algorithms
track: trees-graphs
level: L3
status: verified
version-pin: none
question-count: 12
updated: 2026-09-18
---

## algorithms-L3-01-graph-traversal-q01

```yaml
id: algorithms-L3-01-graph-traversal-q01
format: mcq
difficulty: 3
tags: [bfs, shortest-path, invariants]
source: https://cp-algorithms.com/graph/breadth-first-search.html
last-verified: 2026-09-18
status: verified
```

### Stem

Which property of BFS guarantees that the first time a vertex is discovered,
the discovery is along a path with the minimum number of edges?

### Options

- A) Neighbors are explored in sorted order
- B) The queue never contains vertices from more than one BFS layer at any
  moment of the search
- C) Each vertex is enqueued at most once
- D) The FIFO queue processes vertices in nondecreasing distance from the source

### Answer

D

### Why

BFS's queue holds vertices in nondecreasing distance order: everything at
distance d is dequeued before anything at distance d+1, so the first edge that
reaches a vertex comes from a vertex on a shortest path. cp-algorithms states
the BFS path to any node "is the shortest path to that node" in unweighted
graphs.

### Why not

- A) Neighbor order changes which shortest path you get, never its length;
  believing sorted order matters is a common tie-breaking confusion.
- B) The queue routinely spans two adjacent layers (d and d+1); "one layer at
  a time" is a mental model of level-order printing, not the invariant.
- C) Enqueue-once also holds for DFS-with-a-stack, which does not find
  shortest paths — uniqueness of visits is not the ordering guarantee.

## algorithms-L3-01-graph-traversal-q02

```yaml
id: algorithms-L3-01-graph-traversal-q02
format: predict-output
difficulty: 3
tags: [bfs, traversal-order]
source: https://cp-algorithms.com/graph/breadth-first-search.html
last-verified: 2026-09-18
status: verified
```

### Stem

What does this program print? (Python 3)

### Code

```python
from collections import deque

graph = {1: [2, 4], 2: [3], 3: [], 4: [3, 5], 5: []}
seen = {1}
order = []
q = deque([1])
while q:
    v = q.popleft()
    order.append(v)
    for w in graph[v]:
        if w not in seen:
            seen.add(w)
            q.append(w)
print(order)
```

### Answer

`[1, 2, 4, 3, 5]`

### Why

BFS visits by layers: 1 (layer 0), then 2 and 4 in adjacency order (layer 1).
Vertex 3 is enqueued while processing 2, so when 4 is processed, 3 is already
in `seen` and is not re-enqueued; 5 is enqueued from 4. Dequeue order is
therefore 1, 2, 4, 3, 5.

## algorithms-L3-01-graph-traversal-q03

```yaml
id: algorithms-L3-01-graph-traversal-q03
format: predict-output
difficulty: 3
tags: [bfs, distance-computation]
source: https://cp-algorithms.com/graph/breadth-first-search.html
last-verified: 2026-09-18
status: verified
```

### Stem

What does this program print? (Python 3)

### Code

```python
from collections import deque

graph = {0: [1, 2], 1: [3], 2: [3], 3: [4], 4: []}
dist = {0: 0}
q = deque([0])
while q:
    v = q.popleft()
    for w in graph[v]:
        if w not in dist:
            dist[w] = dist[v] + 1
            q.append(w)
print(dist[4])
```

### Answer

`3`

### Why

BFS assigns each vertex its distance the first (and only) time it is
discovered: 1 and 2 get distance 1, vertex 3 gets distance 2 (first reached
from 1), and 4 gets distance 3. Using the `dist` dict itself as the visited
set is a standard idiom — membership in `dist` means "already discovered".

## algorithms-L3-01-graph-traversal-q04

```yaml
id: algorithms-L3-01-graph-traversal-q04
format: fill-blank
difficulty: 3
tags: [bfs, deque, queue-discipline]
source: https://docs.python.org/3/library/collections.html#collections.deque
last-verified: 2026-09-18
status: verified
```

### Stem

Complete the blank so this function performs a breadth-first (not depth-first)
traversal.

### Code

```python
from collections import deque

def bfs_order(graph, s):
    q = deque([s])
    seen = {s}
    order = []
    while q:
        v = q.____()
        order.append(v)
        for w in graph[v]:
            if w not in seen:
                seen.add(w)
                q.append(w)
    return order
```

### Answer

`popleft` (accepted: `popleft()`)

### Why

BFS requires FIFO discipline: append at the right, remove from the left.
`deque.popleft()` is O(1), which is why `deque` — not a plain list with
`pop(0)`, which is O(n) — is the standard BFS queue in Python. Using `pop()`
here would remove from the right and turn the traversal into DFS order.

## algorithms-L3-01-graph-traversal-q05

```yaml
id: algorithms-L3-01-graph-traversal-q05
format: debug-snippet
difficulty: 4
tags: [bfs, shortest-path, queue-discipline]
source: https://cp-algorithms.com/graph/breadth-first-search.html
last-verified: 2026-09-18
status: verified
```

### Stem

This function is supposed to return the minimum number of edges from `s` to
`t`, but `shortest(g, 1, 4)` returns 3 for the graph below, whose true
shortest path 1 → 5 → 4 has length 2. What is the bug?

### Code

```python
from collections import deque

def shortest(graph, s, t):
    q = deque([(s, 0)])
    seen = {s}
    while q:
        v, d = q.pop()
        if v == t:
            return d
        for w in graph[v]:
            if w not in seen:
                seen.add(w)
                q.append((w, d + 1))
    return -1

g = {1: [5, 2], 2: [3], 3: [4], 5: [4], 4: []}
print(shortest(g, 1, 4))
```

### Options

- A) `q.pop()` removes from the right, making the search LIFO/depth-first, so
  vertices can be first discovered along non-shortest paths
- B) Vertices are marked `seen` at enqueue time; they must be marked at
  dequeue time instead
- C) The check `if v == t` must happen at enqueue time, not dequeue time
- D) The graph dict is missing reverse edges, so the search only explores one
  direction

### Answer

A

### Why

`deque.pop()` removes from the right end — the search explores newest-first
(a stack), so vertex 4 is first discovered along the deep path 1→2→3→4 and
`seen` then blocks the shorter 5→4 discovery. Changing `pop()` to `popleft()`
restores FIFO order and the layer-by-layer invariant that makes first
discovery shortest.

### Why not

- B) Enqueue-time marking is correct standard BFS and uses less queue memory;
  "mark at dequeue" is a legal variant, not a fix for LIFO order.
- C) Checking `t` at enqueue time is a valid micro-optimization for real BFS,
  but with LIFO order the first enqueue of `t` is still not guaranteed
  shortest — it does not address the cause.
- D) The graph is directed by design and 4 is reachable; missing reverse
  edges would change reachability, not return 3 instead of 2.

## algorithms-L3-01-graph-traversal-q06

```yaml
id: algorithms-L3-01-graph-traversal-q06
format: mcq
difficulty: 3
tags: [complexity, adjacency-matrix, dfs]
source: https://cp-algorithms.com/graph/depth-first-search.html
last-verified: 2026-09-18
status: verified
```

### Stem

A DFS is run on a graph with n vertices and m edges stored as an adjacency
*matrix*. What is the traversal's time complexity?

### Options

- A) O(n + m)
- B) O(n log n)
- C) O(n²)
- D) O(n · m)

### Answer

C

### Why

With a matrix, enumerating the neighbors of one vertex costs O(n) — you scan
a full row regardless of how many neighbors exist — so visiting all n
vertices costs O(n²). The familiar O(n + m) bound (cp-algorithms: DFS "works
in O(m + n)") assumes adjacency lists, where neighbor enumeration is
proportional to degree.

### Why not

- A) O(n + m) is the adjacency-list bound; quoting it for a matrix is the
  classic representation-blind complexity answer.
- B) O(n log n) imports a sorting/heap mental model; nothing in DFS sorts.
- D) O(n·m) would mean rescanning all edges per vertex; the matrix scan is
  per-row (n), not per-edge-set (m).

## algorithms-L3-01-graph-traversal-q07

```yaml
id: algorithms-L3-01-graph-traversal-q07
format: what-breaks
difficulty: 4
tags: [dfs, recursion-limit, python]
source: https://docs.python.org/3/library/sys.html#sys.setrecursionlimit
last-verified: 2026-09-18
status: verified
```

### Stem

A recursive Python DFS works fine in tests on small graphs. It is then run on
a path graph with 1,000,000 vertices (a chain: 0 → 1 → 2 → …). What happens?

### Scenario

```python
def dfs(v, graph, seen):
    seen.add(v)
    for w in graph[v]:
        if w not in seen:
            dfs(w, graph, seen)
```

### Options

- A) It completes, just slowly — Python grows the stack as needed
- B) The `seen` set overflows and lookups degrade to O(n)
- C) It silently visits only the vertices it can reach within the limit and
  returns a partial `seen` set
- D) It raises `RecursionError` once recursion depth exceeds the interpreter
  limit (1000 by default)

### Answer

D

### Why

A path graph drives recursion depth to the graph's diameter — here ~10⁶
frames — but CPython caps interpreter stack depth (default limit 1000,
readable via `sys.getrecursionlimit()`) precisely "to prevent infinite
recursion from causing an overflow of the C stack". The fix is an explicit
stack (iterative DFS) — raising the limit merely moves the cliff and can
crash the process outright.

### Why not

- A) Python does not grow recursion unboundedly; the docs warn a too-high
  limit "can lead to a crash" — the limit exists because the C stack is finite.
- B) Python sets resize automatically and stay O(1) average; set size is not
  the failure mode here.
- C) The error propagates as an exception; nothing is silently truncated.

### Probe

Deep recursion also breaks in compiled languages — Go goroutine stacks grow
dynamically but main-thread C stacks don't. What graph shape makes recursive
DFS safe even on huge graphs?

## algorithms-L3-01-graph-traversal-q08

```yaml
id: algorithms-L3-01-graph-traversal-q08
format: order-steps
difficulty: 3
tags: [bfs, algorithm-steps]
source: https://cp-algorithms.com/graph/breadth-first-search.html
last-verified: 2026-09-18
status: verified
```

### Stem

Order the steps of a correct BFS from a single source `s` (steps C–E repeat
until termination).

### Steps

- A) Mark `s` visited and enqueue it
- B) Initialize an empty FIFO queue and an empty visited set
- C) Dequeue the front vertex `v`
- D) For each unvisited neighbor `w` of `v`: mark `w` visited, enqueue `w`
- E) If the queue is non-empty, go back to dequeue; otherwise stop

### Answer

B, A, C, D, E

### Why

The source must be marked *before* the loop starts (otherwise it can be
re-enqueued via a cycle), and neighbors are marked at enqueue time so each
vertex enters the queue at most once — that single-enqueue discipline is what
bounds the work at O(n + m).

## algorithms-L3-01-graph-traversal-q09

```yaml
id: algorithms-L3-01-graph-traversal-q09
format: mcq
difficulty: 4
tags: [dfs, cycle-detection, edge-classification]
source: https://cp-algorithms.com/graph/depth-first-search.html
last-verified: 2026-09-18
status: verified
```

### Stem

During DFS of a *directed* graph you traverse an edge into a vertex `u` that
has already been discovered. Under what condition does this edge prove the
graph has a cycle?

### Options

- A) Only if `u` is the immediate parent of the current vertex
- B) Only if `u` is still on the current recursion stack (entered but not yet
  exited)
- C) Any edge into a discovered vertex proves a cycle
- D) Only if `u` has already been fully explored (exited)

### Answer

B

### Why

An edge to an in-progress vertex is a *back edge*: there is a tree path from
`u` down to the current vertex and this edge back up to `u`, closing a cycle
(cp-algorithms: "Cycles can be detected using back edges"). That is why
directed cycle detection uses three states (unvisited / in-stack / done), not
a boolean visited flag.

### Why not

- A) Parent-edge logic belongs to *undirected* cycle detection; in a digraph
  an edge back to the parent (u→v and v→u) genuinely is a 2-cycle.
- C) Edges to *finished* vertices are cross or forward edges — they exist in
  every DAG with shared descendants and prove nothing; this is the classic
  two-color bug.
- D) Exactly backwards: a fully-explored target is the safe case (cross or
  forward edge).

## algorithms-L3-01-graph-traversal-q10

```yaml
id: algorithms-L3-01-graph-traversal-q10
format: predict-output
difficulty: 4
tags: [dfs, iterative-stack, traversal-order]
source: https://cp-algorithms.com/graph/depth-first-search.html
last-verified: 2026-09-18
status: verified
```

### Stem

What does this program print? (Python 3)

### Code

```python
graph = {1: [2, 3], 2: [4], 3: [4], 4: []}
stack = [1]
seen = set()
order = []
while stack:
    v = stack.pop()
    if v in seen:
        continue
    seen.add(v)
    order.append(v)
    for w in graph[v]:
        stack.append(w)
print(order)
```

### Answer

`[1, 3, 4, 2]`

### Why

An explicit stack pops the *last-pushed* neighbor first, so from vertex 1 the
neighbors [2, 3] are popped in reverse: 3 before 2. From 3, vertex 4 is pushed
and popped next; when 2 is finally popped, its neighbor 4 is skipped by the
`seen` guard. Recursive DFS on the same graph would give [1, 2, 4, 3] — the
reversal of neighbor order is the standard iterative-vs-recursive gotcha.

## algorithms-L3-01-graph-traversal-q11

```yaml
id: algorithms-L3-01-graph-traversal-q11
format: mcq
difficulty: 3
tags: [bipartite, bfs, odd-cycle]
source: https://cp-algorithms.com/graph/bipartite-check.html
last-verified: 2026-09-18
status: verified
```

### Stem

While 2-coloring a connected undirected graph with BFS (alternating colors by
layer), you find an edge whose endpoints received the same color. What does
this prove about the graph?

### Options

- A) It contains a cycle of odd length
- B) It contains a cycle of even length
- C) It has a vertex of odd degree
- D) It is disconnected

### Answer

A

### Why

A graph is bipartite iff every cycle has even length (cp-algorithms bipartite
check). A same-color edge joins two vertices whose BFS-layer distances have
the same parity; the two root paths plus this edge close a walk of odd total
length, which must contain an odd cycle — the certificate of
non-bipartiteness.

### Why not

- B) Even cycles are harmless — a single even cycle is itself bipartite;
  confusing the two parities is the standard error here.
- C) Vertex degree parity is Eulerian-path territory, not bipartiteness — a
  star graph has odd-degree vertices and is bipartite.
- D) Disconnection makes 2-coloring *easier* (color each component
  independently); it cannot create a conflict.

## algorithms-L3-01-graph-traversal-q12

```yaml
id: algorithms-L3-01-graph-traversal-q12
format: fill-blank
difficulty: 4
tags: [dfs, entry-exit-times, ancestor-query]
source: https://cp-algorithms.com/graph/depth-first-search.html
last-verified: 2026-09-18
status: verified
```

### Stem

DFS records `tin[v]` (entry time) and `tout[v]` (exit time) for each vertex
of a rooted tree. Complete the comparison so the function reports whether `u`
is a proper ancestor of `v`.

### Code

```python
def is_ancestor(u, v, tin, tout):
    return tin[u] < tin[v] and tout[u] ____ tout[v]
```

### Answer

`>` (accepted: `>=` only if u == v should count as ancestor — not "proper")

### Why

DFS intervals are laterally disjoint or nested: `u` is an ancestor of `v`
exactly when `v`'s interval nests inside `u`'s — entered after (`tin[u] <
tin[v]`) and exited before (`tout[u] > tout[v]`). cp-algorithms lists this
O(1) ancestor check as a direct application of entry/exit times.
