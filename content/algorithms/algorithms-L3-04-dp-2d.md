---
lesson: algorithms-L3-04-dp-2d
title: "Dynamic programming: 2-D"
skill: algorithms
track: dp-greedy
level: L3
status: verified
version-pin: none
question-count: 12
updated: 2026-09-18
---

## algorithms-L3-04-dp-2d-q01

```yaml
id: algorithms-L3-04-dp-2d-q01
format: mcq
difficulty: 3
tags: [lcs, recurrence]
source: https://ocw.mit.edu/courses/6-006-introduction-to-algorithms-spring-2020/resources/mit6_006s20_lec16/
last-verified: 2026-09-18
status: verified
```

### Stem

In the longest-common-subsequence DP, `dp[i][j]` is the LCS length of
prefixes `a[:i]` and `b[:j]`. When `a[i-1] == b[j-1]`, what is `dp[i][j]`?

### Options

- A) `dp[i-1][j-1] + 1`
- B) `dp[i-1][j-1]`
- C) `max(dp[i-1][j], dp[i][j-1]) + 1`
- D) `dp[i-1][j] + dp[i][j-1] - dp[i-1][j-1]`

### Answer

A

### Why

Matching last characters can always be paired: some optimal LCS of the two
prefixes uses this pair, so the answer extends the LCS of both prefixes
*minus that character* by exactly 1. This is the two-index ("cross product of
prefixes") subproblem design from MIT 6.006 lecture 16.

### Why not

- B) Ignoring a free match understates the length whenever the match is
  usable — which it always is (exchange argument).
- C) Adding 1 to the *skip* branches over-counts: `dp[i-1][j]` may already use
  `b[j-1]`, so the character could be counted twice.
- D) Inclusion–exclusion arithmetic belongs to *counting* grid problems, not
  to a max-length recurrence.

## algorithms-L3-04-dp-2d-q02

```yaml
id: algorithms-L3-04-dp-2d-q02
format: predict-output
difficulty: 3
tags: [edit-distance, trace]
source: https://en.wikipedia.org/wiki/Levenshtein_distance
last-verified: 2026-09-18
status: verified
```

### Stem

What does this program print? (Python 3)

### Code

```python
def edit(a, b):
    n, m = len(a), len(b)
    dp = [[0] * (m + 1) for _ in range(n + 1)]
    for i in range(n + 1):
        dp[i][0] = i
    for j in range(m + 1):
        dp[0][j] = j
    for i in range(1, n + 1):
        for j in range(1, m + 1):
            cost = 0 if a[i - 1] == b[j - 1] else 1
            dp[i][j] = min(dp[i - 1][j] + 1,      # delete
                           dp[i][j - 1] + 1,      # insert
                           dp[i - 1][j - 1] + cost)  # substitute/match
    return dp[n][m]

print(edit("kitten", "sitting"))
```

### Answer

`3`

### Why

kitten → sitting is the canonical Levenshtein example: substitute k→s,
substitute e→i, insert g — three unit operations. The recurrence takes the
cheapest of delete/insert/substitute per Wagner–Fischer, with row 0 and
column 0 seeded to the cost of building a string from nothing.

## algorithms-L3-04-dp-2d-q03

```yaml
id: algorithms-L3-04-dp-2d-q03
format: fill-blank
difficulty: 3
tags: [lcs, recurrence]
source: https://ocw.mit.edu/courses/6-006-introduction-to-algorithms-spring-2020/resources/mit6_006s20_lec16/
last-verified: 2026-09-18
status: verified
```

### Stem

Complete the mismatch branch of the LCS recurrence.

### Code

```python
for i in range(1, n + 1):
    for j in range(1, m + 1):
        if a[i - 1] == b[j - 1]:
            dp[i][j] = dp[i - 1][j - 1] + 1
        else:
            dp[i][j] = max(dp[i - 1][j], dp[i][____])
```

### Answer

`j - 1` (accepted: `j-1`)

### Why

On mismatch, at least one of the two final characters is not in the LCS, so
drop one from either string and take the better: skip `a[i-1]` →
`dp[i-1][j]`, or skip `b[j-1]` → `dp[i][j-1]`. The two-prefix state space is
what makes this a 2-D DP with Θ(nm) subproblems.

## algorithms-L3-04-dp-2d-q04

```yaml
id: algorithms-L3-04-dp-2d-q04
format: mcq
difficulty: 4
tags: [edit-distance, space-optimization]
source: https://en.wikipedia.org/wiki/Levenshtein_distance
last-verified: 2026-09-18
status: verified
```

### Stem

You need only the edit-distance *value* between strings of lengths m and n,
not the operation sequence. How far can the memory be reduced while keeping
the standard O(mn) DP?

### Options

- A) O(m + n) is the floor, because both margins must persist
- B) O(1) — a running counter of mismatches suffices
- C) O(min(m, n)) — each row depends only on the previous row
- D) O(mn) is unavoidable; the whole table is live

### Answer

C

### Why

Wikipedia states it directly: "each row depends only on the previous row and
the current row … the working memory can therefore be reduced to
O(min(m,n))" — keep two rows, oriented so the shorter string spans the row.
The full table is only needed to *traceback* the actual alignment.

### Why not

- A) Only one previous row is live at a time; the other margin is regenerated
  as the rows roll — m + n keeps a dead dimension.
- B) Counting mismatches computes Hamming distance; insertions/deletions
  shift alignment, which no single counter tracks.
- D) True only when reconstructing the operations; conflating value and
  traceback requirements is the standard error.

## algorithms-L3-04-dp-2d-q05

```yaml
id: algorithms-L3-04-dp-2d-q05
format: predict-output
difficulty: 3
tags: [lcs, trace]
source: https://ocw.mit.edu/courses/6-006-introduction-to-algorithms-spring-2020/resources/mit6_006s20_lec16/
last-verified: 2026-09-18
status: verified
```

### Stem

What does this program print? (Python 3)

### Code

```python
def lcs(a, b):
    n, m = len(a), len(b)
    dp = [[0] * (m + 1) for _ in range(n + 1)]
    for i in range(1, n + 1):
        for j in range(1, m + 1):
            if a[i - 1] == b[j - 1]:
                dp[i][j] = dp[i - 1][j - 1] + 1
            else:
                dp[i][j] = max(dp[i - 1][j], dp[i][j - 1])
    return dp[n][m]

print(lcs("ABCBDAB", "BDCABA"))
```

### Answer

`4`

### Why

The longest common subsequences of ABCBDAB and BDCABA have length 4 — e.g.
BCBA or BDAB (subsequences need not be contiguous). Row/column 0 stay 0 (LCS
with an empty prefix), and each cell extends a diagonal match or carries the
best skip.

## algorithms-L3-04-dp-2d-q06

```yaml
id: algorithms-L3-04-dp-2d-q06
format: debug-snippet
difficulty: 4
tags: [edit-distance, off-by-one]
source: https://en.wikipedia.org/wiki/Levenshtein_distance
last-verified: 2026-09-18
status: verified
```

### Stem

`edit("cat", "cart")` raises `IndexError: string index out of range`. What is
the bug?

### Code

```python
def edit(a, b):
    n, m = len(a), len(b)
    dp = [[0] * (m + 1) for _ in range(n + 1)]
    for i in range(n + 1):
        dp[i][0] = i
    for j in range(m + 1):
        dp[0][j] = j
    for i in range(1, n + 1):
        for j in range(1, m + 1):
            cost = 0 if a[i] == b[j] else 1
            dp[i][j] = min(dp[i - 1][j] + 1,
                           dp[i][j - 1] + 1,
                           dp[i - 1][j - 1] + cost)
    return dp[n][m]
```

### Options

- A) The base-case loops overwrite each other at `dp[0][0]`
- B) `dp` must be sized `n × m`, not `(n+1) × (m+1)`
- C) The loops must run to `range(n)` and `range(m)` to stay inside the
  strings
- D) The table is offset by one from the strings: cell (i, j) describes
  prefixes of length i and j, so the characters compared must be `a[i - 1]`
  and `b[j - 1]`

### Answer

D

### Why

The (n+1)×(m+1) table deliberately shifts indices — row i means "first i
characters" — so string accesses need the −1 correction; at i = n, `a[i]`
reads one past the end. The off-by-one between table coordinates and string
coordinates is *the* classic 2-D DP bug.

### Why not

- A) Both loops write `dp[0][0] = 0` — a harmless idempotent overlap, not a
  fault.
- B) An n × m table loses the empty-prefix row/column that seeds
  insert/delete costs; the padding is load-bearing.
- C) Shrinking the loops silently skips the last row and column — the crash
  disappears but `dp[n][m]` is never computed from real data.

## algorithms-L3-04-dp-2d-q07

```yaml
id: algorithms-L3-04-dp-2d-q07
format: what-breaks
difficulty: 4
tags: [edit-distance, memory-blowup]
source: https://en.wikipedia.org/wiki/Levenshtein_distance
last-verified: 2026-09-18
status: verified
```

### Stem

A diff service computes edit distance with a full DP table. It works on
config files, then someone feeds it two ~100,000-character documents. What
breaks first?

### Scenario

`dp = [[0] * (m + 1) for _ in range(n + 1)]` with n ≈ m ≈ 10⁵.

### Options

- A) Python's recursion limit, since the table is built recursively
- B) Memory: the table needs ~10¹⁰ cells (Θ(mn)); allocation fails or the
  process is OOM-killed before time matters
- C) Integer overflow in the distance values around 2³¹
- D) Time only: 10¹⁰ operations finish, just slowly, since each cell is O(1)
  and the table fills in row by row as it goes

### Answer

B

### Why

Θ(mn) space is 10¹⁰ entries — at Python object sizes, terabytes — so the
allocation dies long before the CPU matters ("The full matrix takes Θ(mn)
time and Θ(mn) space"). The two-row variant cuts space to O(min(m,n)) and
makes the same computation feasible; time then becomes the real (but
survivable) cost.

### Why not

- A) The list comprehension is iterative; no recursion is involved.
- C) Distances are bounded by max(m, n) = 10⁵, nowhere near any limit, and
  Python ints don't overflow anyway.
- D) The time is also brutal, but the list-of-lists allocation up front is
  what actually kills the process first — the loop never starts.

### Probe

Reads are 99% near-identical files. Which algorithm exploits that —
and what does it cost when the files are in fact unrelated?

## algorithms-L3-04-dp-2d-q08

```yaml
id: algorithms-L3-04-dp-2d-q08
format: order-steps
difficulty: 4
tags: [lcs, traceback]
source: https://ocw.mit.edu/courses/6-006-introduction-to-algorithms-spring-2020/resources/mit6_006s20_lec16/
last-verified: 2026-09-18
status: verified
```

### Stem

The LCS table `dp` is fully computed. Order the steps to reconstruct one LCS
string (steps B–D repeat while i > 0 and j > 0).

### Steps

- A) Start at cell (i, j) = (n, m)
- B) If `a[i-1] == b[j-1]`: record the character, move diagonally to
  (i-1, j-1)
- C) Otherwise move to whichever of (i-1, j) and (i, j-1) holds the larger
  value
- D) Repeat until i or j reaches 0
- E) Reverse the recorded characters

### Answer

A, B, C, D, E

### Why

Traceback replays the recurrence's decisions backwards from the answer cell:
a diagonal move is only taken on a genuine match (that's where the +1 came
from), a lateral move follows the argmax of the skip branches, and characters
come out last-first, hence the final reversal. This is why reconstruction
needs the full Θ(nm) table while the value alone needs two rows.

## algorithms-L3-04-dp-2d-q09

```yaml
id: algorithms-L3-04-dp-2d-q09
format: mcq
difficulty: 3
tags: [knapsack, state-meaning]
source: https://cp-algorithms.com/dynamic_programming/knapsack.html
last-verified: 2026-09-18
status: verified
```

### Stem

In the 2-D 0/1 knapsack table, what does the cell `f[i][j]` hold?

### Options

- A) The maximum total value achievable using only the first i items with
  capacity j
- B) The minimum weight needed to reach value j with the first i items
- C) The maximum total value achievable using exactly i items of total
  weight exactly j
- D) Whether the first i items can exactly fill capacity j

### Answer

A

### Why

cp-algorithms defines the state as "the maximum total value the knapsack can
carry with capacity j, when only the first i items are considered" — an *at
most* formulation on both dimensions. Getting the state's exact meaning
wrong is where most knapsack bugs (wrong base cases, wrong answer cell)
originate.

### Why not

- B) Min-weight-per-value is the *inverted* knapsack used when values are
  small and weights huge; a real variant, but not this table.
- C) "Exactly i items, exactly weight j" is a different, stricter DP (needs
  −∞ sentinels); mixing it with 0-initialization gives silent nonsense.
- D) Boolean fill-ability is subset-sum — the decision cousin, not the
  optimization table.

## algorithms-L3-04-dp-2d-q10

```yaml
id: algorithms-L3-04-dp-2d-q10
format: mcq
difficulty: 4
tags: [evaluation-order, dependencies]
source: https://ocw.mit.edu/courses/6-006-introduction-to-algorithms-spring-2020/resources/mit6_006s20_lec15/
last-verified: 2026-09-18
status: verified
```

### Stem

A 2-D DP cell (i, j) reads `dp[i-1][j]`, `dp[i][j-1]`, and `dp[i-1][j-1]`.
Which condition must an evaluation order satisfy to be correct?

### Options

- A) Cells must be computed in row-major order specifically
- B) Cells must be computed along anti-diagonals specifically
- C) Any order works, because each cell is written only once
- D) Every cell is computed after the three cells it reads — any topological
  order of the dependency DAG works

### Answer

D

### Why

The recurrence induces a dependency DAG (edges from (i-1,j), (i,j-1),
(i-1,j-1) into (i,j)); MIT 6.006's framework requires exactly a topological
order over it. Row-major, column-major and anti-diagonal sweeps are all valid
linearizations — anti-diagonal is the one that additionally exposes
parallelism.

### Why not

- A) Row-major is sufficient, not necessary — mistaking one valid order for
  the requirement.
- B) Same error from the other side; anti-diagonal is chosen for
  vectorization, not correctness.
- C) Write-once doesn't help if a cell is written *before* its inputs — you'd
  read zeros; ordering is precisely the thing single-assignment doesn't buy.

## algorithms-L3-04-dp-2d-q11

```yaml
id: algorithms-L3-04-dp-2d-q11
format: predict-output
difficulty: 4
tags: [edit-distance, rolling-rows]
source: https://en.wikipedia.org/wiki/Levenshtein_distance
last-verified: 2026-09-18
status: verified
```

### Stem

This edit-distance implementation keeps only two rows. What does it print?
(Python 3)

### Code

```python
def edit2(a, b):
    if len(a) < len(b):
        a, b = b, a
    prev = list(range(len(b) + 1))
    for i in range(1, len(a) + 1):
        cur = [i] + [0] * len(b)
        for j in range(1, len(b) + 1):
            cost = 0 if a[i - 1] == b[j - 1] else 1
            cur[j] = min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost)
        prev = cur
    return prev[-1]

print(edit2("saturday", "sunday"))
```

### Answer

`3`

### Why

saturday → sunday: delete a, delete t, substitute r→n — distance 3. The
rolling version computes identical values to the full table because row i
reads only row i−1 (`prev`) and its own left neighbor (`cur[j-1]`); the swap
at the top just makes the kept row the shorter string, giving O(min(m,n))
memory.

## algorithms-L3-04-dp-2d-q12

```yaml
id: algorithms-L3-04-dp-2d-q12
format: fill-blank
difficulty: 3
tags: [knapsack, recurrence]
source: https://cp-algorithms.com/dynamic_programming/knapsack.html
last-verified: 2026-09-18
status: verified
```

### Stem

Complete the take-branch of the 2-D 0/1 knapsack recurrence (`w[i]`, `v[i]`
are item i's weight and value).

### Code

```python
if w[i] <= j:
    dp[i][j] = max(dp[i - 1][j], dp[i - 1][j - w[i]] + ____)
else:
    dp[i][j] = dp[i - 1][j]
```

### Answer

`v[i]`

### Why

Taking item i spends `w[i]` capacity and earns `v[i]` value on top of the
best achievable with the *previous* items at the reduced capacity —
`dp[i-1][j - w[i]]`. Reading from row `i-1` in both branches is what encodes
"each item at most once"; that row index is exactly what the 1-D
space-optimized version protects with its descending loop.
