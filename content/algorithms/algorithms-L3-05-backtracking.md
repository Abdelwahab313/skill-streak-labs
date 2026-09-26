---
lesson: algorithms-L3-05-backtracking
title: Backtracking
skill: algorithms
track: dp-greedy
level: L3
status: verified
version-pin: none
question-count: 12
updated: 2026-09-18
---

## algorithms-L3-05-backtracking-q01

```yaml
id: algorithms-L3-05-backtracking-q01
format: mcq
difficulty: 3
tags: [backtracking, pruning, search]
source: https://en.wikipedia.org/wiki/Backtracking
last-verified: 2026-09-18
status: verified
```

### Stem

What distinguishes backtracking from plain brute-force enumeration of all
candidate solutions?

### Options

- A) It only explores candidates that are locally optimal
- B) It abandons a *partial* candidate as soon as it provably cannot extend to
  a valid solution
- C) It enumerates candidates in random order to avoid worst cases, reaching
  a solution sooner on average
- D) It caches previously seen candidates to avoid recomputation

### Answer

B

### Why

Backtracking "incrementally builds candidates … and abandons a candidate
('backtracks') as soon as it determines that the candidate cannot possibly be
completed to a valid solution" (Wikipedia). Rejecting a partial candidate
kills its entire subtree of extensions at once — that subtree elimination is
the whole speedup.

### Why not

- A) Following only locally-best moves is greedy — it explores one path;
  backtracking explores all non-pruned paths.
- C) Randomized ordering is a quicksort-style defense; backtracking's gain is
  structural pruning, not order shuffling.
- D) Caching shared results is *memoization/DP*; backtracking states are
  typically all distinct paths, so there is nothing to cache.

## algorithms-L3-05-backtracking-q02

```yaml
id: algorithms-L3-05-backtracking-q02
format: predict-output
difficulty: 3
tags: [n-queens, solution-count]
source: https://en.wikipedia.org/wiki/Eight_queens_puzzle
last-verified: 2026-09-18
status: verified
```

### Stem

What does this program print? (Python 3)

### Code

```python
def queens(n):
    count = 0
    def bt(row, cols, diag1, diag2):
        nonlocal count
        if row == n:
            count += 1
            return
        for c in range(n):
            if c in cols or (row - c) in diag1 or (row + c) in diag2:
                continue
            bt(row + 1, cols | {c}, diag1 | {row - c}, diag2 | {row + c})
    bt(0, set(), set(), set())
    return count

print(queens(8))
```

### Answer

`92`

### Why

"The eight queens puzzle has 92 distinct solutions" (Wikipedia). The solver
places one queen per row; a column is blocked by set membership, and the two
diagonal families are indexed by the invariants row − col and row + col,
which are constant along ↘ and ↙ diagonals respectively.

## algorithms-L3-05-backtracking-q03

```yaml
id: algorithms-L3-05-backtracking-q03
format: mcq
difficulty: 4
tags: [n-queens, state-representation, search-space]
source: https://en.wikipedia.org/wiki/Eight_queens_puzzle
last-verified: 2026-09-18
status: verified
```

### Stem

For 8 queens, restricting to one queen per column gives 8⁸ ≈ 16.8M
candidates. Which further representation change shrinks the candidate space
to 8! = 40,320 before any diagonal check runs?

### Options

- A) Sort candidate rows by number of remaining conflicts
- B) Exploit board symmetry to enumerate only 12 fundamental solutions,
  pruning mirrored and rotated boards before search
- C) Encode the board as a permutation (queen in column i sits in row
  perm[i]), so distinct rows hold by construction
- D) Prune columns already used, checked with a hash set

### Answer

C

### Why

Generating permutations bakes the "no two share a row" constraint into the
candidate generator itself, cutting 8⁸ to 8! (Wikipedia gives exactly these
numbers). Constraints enforced *by construction* are strictly cheaper than
constraints checked *by rejection* — the search never even visits the
violating states.

### Why not

- A) Conflict-ordering heuristics change visit order, not the size of the
  space.
- B) Symmetry reduction to the 12 fundamental solutions is applied when
  *counting/deduplicating* results, and yields 12, not 40,320 — wrong
  mechanism and wrong number.
- D) Column reuse is already impossible in the one-per-column encoding;
  this answer re-solves a solved constraint.

## algorithms-L3-05-backtracking-q04

```yaml
id: algorithms-L3-05-backtracking-q04
format: fill-blank
difficulty: 3
tags: [n-queens, diagonal-check]
source: https://en.wikipedia.org/wiki/Eight_queens_puzzle
last-verified: 2026-09-18
status: verified
```

### Stem

Complete the predicate: two queens at (r1, c1) and (r2, c2) attack each other
when they share a row, a column, or a diagonal.

### Code

```python
def attacks(r1, c1, r2, c2):
    return r1 == r2 or c1 == c2 or abs(r1 - r2) == ____
```

### Answer

`abs(c1 - c2)` (accepted: `abs(c2 - c1)`)

### Why

On a diagonal, each step changes row and column by the same magnitude, so the
absolute row difference equals the absolute column difference — this one
comparison covers both diagonal directions. (The set-based solver encodes the
same fact as constancy of r − c and r + c.)

## algorithms-L3-05-backtracking-q05

```yaml
id: algorithms-L3-05-backtracking-q05
format: debug-snippet
difficulty: 4
tags: [mutable-state, aliasing, subsets]
source: https://en.wikipedia.org/wiki/Backtracking
last-verified: 2026-09-18
status: verified
```

### Stem

This subset enumerator returns `[[], [], [], []]` for `[1, 2]` instead of
`[[], [2], [1], [1, 2]]`. What is the bug?

### Code

```python
def subsets(a):
    res = []
    def bt(i, path):
        if i == len(a):
            res.append(path)
            return
        bt(i + 1, path)
        path.append(a[i])
        bt(i + 1, path)
        path.pop()
    bt(0, [])
    return res
```

### Options

- A) `res.append(path)` stores a reference to the single shared list, which
  is empty again after all pops; it must append a copy (`path[:]`)
- B) The two recursive calls must be swapped so "take" comes before "skip"
- C) `path.pop()` removes the wrong element; it should pop index 0
- D) `res` must be declared `nonlocal` inside `bt`

### Answer

A

### Why

Every appended entry aliases the *same* list object that the backtracking
undo (`path.pop()`) later mutates; when recursion unwinds, the shared list is
empty, so `res` holds four views of one empty list. The undo step is correct
backtracking — the error is snapshotting by reference. `res.append(path[:])`
(or `list(path)`) fixes it.

### Why not

- B) Branch order changes result *order* ([[], [2], …] vs [[1,2], …]),
  never the aliasing of contents.
- C) `pop()` from the end is exactly the mirror image of `append` — the
  undo discipline is right; popping index 0 would corrupt the prefix.
- D) `nonlocal` is only needed for *rebinding*; mutating `res` via method
  calls works fine through the closure.

## algorithms-L3-05-backtracking-q06

```yaml
id: algorithms-L3-05-backtracking-q06
format: what-breaks
difficulty: 3
tags: [pruning, reject-predicate, performance]
source: https://en.wikipedia.org/wiki/Backtracking
last-verified: 2026-09-18
status: verified
```

### Stem

A refactor introduces a bug in a backtracking solver's reject predicate: it
now returns `False` for every partial candidate. What is the consequence?

### Scenario

The final-acceptance check (on complete candidates) is untouched; only the
partial-candidate pruning is disabled.

### Options

- A) The solver terminates early and misses valid solutions, since every
  partial candidate is cut off
- B) The recursion no longer terminates
- C) The solver starts returning invalid solutions
- D) Results stay correct, but the search degenerates to brute-force
  enumeration of the whole tree

### Answer

D

### Why

Wikipedia states it precisely: "If reject always returns false, the algorithm
will still find all solutions, but it will be equivalent to a brute-force
search." Pruning is a pure optimization — soundness lives in the final accept
check. The failure mode is a silent, potentially exponential slowdown, which
is why prune regressions escape correctness tests.

### Why not

- A) Returning `False` prunes *nothing* — the risk of missing solutions
  belongs to the opposite bug (over-eager reject returning `True` unsoundly).
- B) The tree is finite (candidates have bounded length); it terminates,
  eventually.
- C) Complete candidates are still validated at the leaves; invalid ones are
  filtered there.

### Probe

Which regression-test signal would catch this bug class — and why do
assertion-based tests pass it?

## algorithms-L3-05-backtracking-q07

```yaml
id: algorithms-L3-05-backtracking-q07
format: predict-output
difficulty: 3
tags: [permutations, enumeration-order]
source: https://en.wikipedia.org/wiki/Backtracking
last-verified: 2026-09-18
status: verified
```

### Stem

What does this program print? (Python 3)

### Code

```python
def perms(a):
    res = []
    def bt(path, rest):
        if not rest:
            res.append(path[:])
            return
        for i in range(len(rest)):
            path.append(rest[i])
            bt(path, rest[:i] + rest[i + 1:])
            path.pop()
    bt([], a)
    return res

print(perms([1, 2, 3])[:3])
```

### Answer

`[[1, 2, 3], [1, 3, 2], [2, 1, 3]]`

### Why

Backtracking with a left-to-right choice loop enumerates permutations in
lexicographic order of choices: all permutations starting 1 come first (in
sub-lexicographic order), then those starting 2. The slice takes the first
three: [1,2,3], [1,3,2], [2,1,3].

## algorithms-L3-05-backtracking-q08

```yaml
id: algorithms-L3-05-backtracking-q08
format: order-steps
difficulty: 3
tags: [backtracking, algorithm-steps]
source: https://en.wikipedia.org/wiki/Backtracking
last-verified: 2026-09-18
status: verified
```

### Stem

Order the steps executed for each candidate extension inside a backtracking
node (the sequence repeats per extension).

### Steps

- A) Apply the extension to the partial candidate
- B) If the reject predicate proves it dead, skip to undo
- C) If the candidate is complete and valid, record it
- D) Otherwise recurse to try further extensions
- E) Undo the extension, restoring the parent state

### Answer

A, B, C, D, E

### Why

The apply→test→recurse→undo cycle is the backtracking contract: the reject
test runs on the *extended* candidate (that's what gets pruned), recording
happens before deeper recursion when solutions can be interior, and the undo
must execute on every path out — which is why the aliasing bug (recording
without copying) is so common.

## algorithms-L3-05-backtracking-q09

```yaml
id: algorithms-L3-05-backtracking-q09
format: mcq
difficulty: 4
tags: [complexity, pruning, worst-case]
source: https://en.wikipedia.org/wiki/Backtracking
last-verified: 2026-09-18
status: verified
```

### Stem

A strong reject predicate is added to an exponential backtracking search.
Which claim about the effect is accurate?

### Options

- A) It can prune subtrees near the root and win big in practice, but the
  worst-case bound generally remains exponential
- B) It reduces the worst case to polynomial time
- C) It only saves time if it runs in O(1)
- D) It guarantees the first solution found is optimal

### Answer

A

### Why

Pruning efficiency "depends on reject returning true for candidates that are
as close to the root as possible" (Wikipedia) — a root-level cut removes an
exponentially large subtree. But for NP-hard targets (SAT, n-queens
generalizations) no predicate is both sound and complete enough to certify a
polynomial bound; the gain is empirical, not asymptotic.

### Why not

- B) A polynomial worst case for these problems would be a complexity-theory
  breakthrough, not a code review win.
- C) An expensive-but-sharp reject often pays for itself; the trade is
  test cost vs. subtree size, not a hard O(1) rule.
- D) Ordering, not pruning, governs which solution appears first; pruning
  never reorders the survivors, and backtracking has no optimality invariant.

## algorithms-L3-05-backtracking-q10

```yaml
id: algorithms-L3-05-backtracking-q10
format: mcq
difficulty: 4
tags: [backtracking-vs-dp, enumeration]
source: https://en.wikipedia.org/wiki/Backtracking
last-verified: 2026-09-18
status: verified
```

### Stem

For which task is backtracking the right tool where dynamic programming
fundamentally cannot help?

### Options

- A) Deciding whether any valid configuration exists, returning a single
  yes/no answer
- B) Counting the number of valid configurations
- C) Listing *every* valid configuration (e.g. all 92 eight-queens boards)
- D) Finding the maximum-score configuration

### Answer

C

### Why

DP's leverage is collapsing overlapping subproblems into one cached value —
a *summary*. When the output is the explicit list of solutions, the output
size itself can be exponential and each solution is a distinct root-to-leaf
path; there is nothing to collapse. Backtracking enumerates exactly those
paths with O(depth) working memory.

### Why not

- A) Existence is also a scalar (boolean) aggregate — same story as counting.
- B) Counting is a scalar aggregate — precisely what DP over shared
  substructure *can* often do (and does, e.g. counting paths in DAGs).
- D) Optimization returns one value/witness; if the state space has shared
  structure, DP applies.

## algorithms-L3-05-backtracking-q11

```yaml
id: algorithms-L3-05-backtracking-q11
format: fill-blank
difficulty: 3
tags: [undo-step, mutable-state]
source: https://en.wikipedia.org/wiki/Backtracking
last-verified: 2026-09-18
status: verified
```

### Stem

Complete the undo step so the shared `path` list is restored after exploring
the branch that includes `a[i]`.

### Code

```python
def bt(i, path):
    if i == len(a):
        res.append(path[:])
        return
    bt(i + 1, path)          # exclude a[i]
    path.append(a[i])        # include a[i]
    bt(i + 1, path)
    path.____()              # undo
```

### Answer

`pop` (accepted: `pop()`)

### Why

Backtracking on a shared mutable structure must leave the state exactly as it
found it — `pop()` reverses the `append` so the caller's `path` is unchanged
when this frame returns. Copying the list at every level also works but costs
O(n) per node; append/pop keeps the per-node state change O(1).

## algorithms-L3-05-backtracking-q12

```yaml
id: algorithms-L3-05-backtracking-q12
format: predict-output
difficulty: 3
tags: [n-queens, solution-count]
source: https://en.wikipedia.org/wiki/Eight_queens_puzzle
last-verified: 2026-09-18
status: verified
```

### Stem

Using the same `queens(n)` counter from earlier in this lesson (one queen
per row, column and diagonal sets), what does `print(queens(5))` output?

### Code

```python
def queens(n):
    count = 0
    def bt(row, cols, diag1, diag2):
        nonlocal count
        if row == n:
            count += 1
            return
        for c in range(n):
            if c in cols or (row - c) in diag1 or (row + c) in diag2:
                continue
            bt(row + 1, cols | {c}, diag1 | {row - c}, diag2 | {row + c})
    bt(0, set(), set(), set())
    return count

print(queens(5))
```

### Answer

`10`

### Why

The 5×5 board admits 10 distinct placements (2 fundamental solutions × 5
symmetry images each; the n-queens solution-count sequence runs 1, 0, 0, 2,
10, 4, 40, 92 for n = 1..8). The counter explores one row per level, so depth
is at most n and the diagonal sets make each placement test O(1).
