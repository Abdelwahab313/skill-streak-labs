---
lesson: algorithms-L3-03-dp-1d
title: "Dynamic programming: 1-D"
skill: algorithms
track: dp-greedy
level: L3
status: verified
version-pin: none
question-count: 12
updated: 2026-09-18
---

## algorithms-L3-03-dp-1d-q01

```yaml
id: algorithms-L3-03-dp-1d-q01
format: mcq
difficulty: 3
tags: [dp-fundamentals, overlapping-subproblems]
source: https://ocw.mit.edu/courses/6-006-introduction-to-algorithms-spring-2020/resources/mit6_006s20_lec15/
last-verified: 2026-09-18
status: verified
```

### Stem

Divide-and-conquer and dynamic programming both split a problem into
subproblems. What additional property of the subproblem structure makes
memoization pay off?

### Options

- A) The subproblem count is logarithmic in the input size, so the cache
  stays tiny
- B) The subproblems can be solved in parallel
- C) The subproblems are half the size of the parent
- D) The same subproblems recur many times across different branches

### Answer

D

### Why

Memoization converts repeated work into table lookups, so it only helps when
the recursion DAG has *shared* nodes — overlapping subproblems. MIT 6.006
frames DP as recursion on a subproblem DAG: runtime becomes (number of
subproblems) × (work per subproblem) precisely because each shared node is
computed once.

### Why not

- A) With logarithmically few subproblems there is nothing worth caching —
  the win comes from exponentially many calls collapsing onto few states.
- B) Parallelism is orthogonal; DP dependencies often *prevent* it.
- C) Halving describes classic divide-and-conquer (merge sort), where
  subproblems are disjoint and caching buys nothing.

## algorithms-L3-03-dp-1d-q02

```yaml
id: algorithms-L3-03-dp-1d-q02
format: predict-output
difficulty: 3
tags: [house-robber, state-machine-dp]
source: https://ocw.mit.edu/courses/6-006-introduction-to-algorithms-spring-2020/resources/mit6_006s20_lec15/
last-verified: 2026-09-18
status: verified
```

### Stem

This solves "maximum sum of non-adjacent elements" with two rolling states.
What does it print? (Python 3)

### Code

```python
def rob(vals):
    take, skip = 0, 0
    for v in vals:
        take, skip = skip + v, max(skip, take)
    return max(take, skip)

print(rob([2, 7, 9, 3, 1]))
```

### Answer

`12`

### Why

`take` is the best sum that includes the current element (so the previous one
was skipped), `skip` the best that excludes it. Tracing: (2,0) → (7,2) →
(11,7) → (10,11) → (12,11); max is 12 = 2 + 9 + 1. The simultaneous tuple
assignment is what keeps both right-hand sides reading the *old* values.

## algorithms-L3-03-dp-1d-q03

```yaml
id: algorithms-L3-03-dp-1d-q03
format: fill-blank
difficulty: 3
tags: [recurrence, climbing-stairs]
source: https://ocw.mit.edu/courses/6-006-introduction-to-algorithms-spring-2020/resources/mit6_006s20_lec15/
last-verified: 2026-09-18
status: verified
```

### Stem

`ways[i]` counts distinct ways to reach step `i` taking 1 or 2 steps at a
time. Complete the recurrence.

### Code

```python
ways = [0] * (n + 1)
ways[0] = 1
ways[1] = 1
for i in range(2, n + 1):
    ways[i] = ways[i - 1] + ways[____]
```

### Answer

`i - 2` (accepted: `i-2`)

### Why

The last move onto step i came either from i−1 (a 1-step) or from i−2 (a
2-step); the two option sets are disjoint and exhaustive, so counts add.
This is the Fibonacci recurrence — MIT 6.006's canonical example of a 1-D
subproblem ("suffixes/prefixes of the input, one index of state").

## algorithms-L3-03-dp-1d-q04

```yaml
id: algorithms-L3-03-dp-1d-q04
format: mcq
difficulty: 3
tags: [coin-change, complexity]
source: https://ocw.mit.edu/courses/6-006-introduction-to-algorithms-spring-2020/resources/mit6_006s20_lec16/
last-verified: 2026-09-18
status: verified
```

### Stem

The bottom-up minimum-coin-count DP fills `dp[0..A]` for amount A, trying
each of the k coin denominations at every cell. What is its time complexity?

### Options

- A) O(A + k)
- B) O(A · k)
- C) O(k log A)
- D) O(A^k)

### Answer

B

### Why

DP cost = (number of subproblems) × (work per subproblem): A + 1 amounts,
each relaxed against k coins in O(1), giving O(A·k). This is the standard
accounting MIT 6.006 applies to the coins problem (lecture 16).

### Why not

- A) Addition would mean each coin is consulted once *total*; every amount
  consults every coin, so the terms multiply.
- C) log A imports binary-search/greedy intuition; canonical-coin greedy is a
  different (and generally incorrect) algorithm.
- D) Exponential is the *unmemoized* recursion tree — the whole point of the
  table is to collapse it.

## algorithms-L3-03-dp-1d-q05

```yaml
id: algorithms-L3-03-dp-1d-q05
format: predict-output
difficulty: 3
tags: [lis, quadratic-dp]
source: https://cp-algorithms.com/dynamic_programming/longest_increasing_subsequence.html
last-verified: 2026-09-18
status: verified
```

### Stem

What does this program print? (Python 3)

### Code

```python
def lis(a):
    d = [1] * len(a)
    for i in range(len(a)):
        for j in range(i):
            if a[j] < a[i]:
                d[i] = max(d[i], d[j] + 1)
    return max(d)

print(lis([3, 1, 4, 1, 5, 9, 2, 6]))
```

### Answer

`4`

### Why

`d[i]` is "the length of the longest increasing subsequence that ends in the
element at index i" (cp-algorithms). The best chains here have length 4, e.g.
1, 4, 5, 9 or 3, 4, 5, 6. Note the answer is `max(d)`, not `d[-1]` — the LIS
need not end at the last element.

## algorithms-L3-03-dp-1d-q06

```yaml
id: algorithms-L3-03-dp-1d-q06
format: debug-snippet
difficulty: 4
tags: [knapsack, loop-direction, space-optimization]
source: https://cp-algorithms.com/dynamic_programming/knapsack.html
last-verified: 2026-09-18
status: verified
```

### Stem

This 1-D 0/1 knapsack returns 30 for `items = [(3, 10), (4, 12)]`, `W = 9`,
but the true optimum (each item used at most once) is 22. What is the bug?

### Code

```python
def knapsack(items, W):        # items: (weight, value)
    f = [0] * (W + 1)
    for w, v in items:
        for j in range(w, W + 1):
            f[j] = max(f[j], f[j - w] + v)
    return f[W]
```

### Options

- A) `f` must be initialized to `-inf` except `f[0]`, or infeasible states
  leak into the answer
- B) The loops are nested the wrong way; items must be the inner loop
- C) `f[j - w] + v` should be `f[j - w] + v * (j // w)`
- D) The inner loop ascends, so `f[j - w]` may already include item i — the
  item is reused; iterate `j` from `W` down to `w`

### Answer

D

### Why

With ascending `j`, `f[j - w]` was possibly updated *this same item
iteration*, so it can already contain item i — that computes the *unbounded*
knapsack (here 3×(3,10) = 30). cp-algorithms flags exactly this: the
descending order ensures `f[j-w]` "is taken from the (i−1)-th step". One loop
direction separates two different problems.

### Why not

- A) `-inf` initialization is for "exact weight" variants; for "at most W"
  capacity, 0-init is correct and not the source of over-counting.
- B) Swapping loop nesting (capacity outer, items inner) changes the
  recurrence semantics again; it is neither necessary nor sufficient here.
- C) Multiplying value by count *deliberately* computes bounded-by-capacity
  reuse — it encodes the misreading that the bug is arithmetic, not ordering.

## algorithms-L3-03-dp-1d-q07

```yaml
id: algorithms-L3-03-dp-1d-q07
format: what-breaks
difficulty: 3
tags: [memoization, exponential-blowup]
source: https://ocw.mit.edu/courses/6-006-introduction-to-algorithms-spring-2020/resources/mit6_006s20_lec15/
last-verified: 2026-09-18
status: verified
```

### Stem

A teammate ships this and the endpoint that calls `fib(50)` starts timing
out. What is the failure mode?

### Scenario

```python
def fib(n):
    if n < 2:
        return n
    return fib(n - 1) + fib(n - 2)
```

### Options

- A) Exponential running time — the recursion tree has ~φⁿ nodes because
  identical subproblems are recomputed
- B) Integer overflow at fib(47)
- C) O(n²) time from repeated list allocations
- D) Stack overflow — recursion depth 50 exceeds Python's limit

### Answer

A

### Why

Without memoization the two-way recursion recomputes fib(k) exponentially
many times — MIT 6.006's opening example: the naive recurrence runs in
Θ(φⁿ) time while the memoized version is linear in the number of distinct
subproblems (n of them, O(1) work each). fib(50) means ~10¹⁰ calls: a
timeout, not a crash.

### Why not

- B) Python integers are arbitrary-precision; there is no overflow at any n.
- C) No lists are allocated; quadratic is the wrong growth class for a binary
  recursion tree anyway.
- D) Depth equals n = 50, far under the default limit of 1000 — width, not
  depth, is the problem.

### Probe

`functools.lru_cache` fixes the time. On which call pattern does the *memoized
recursive* version still fail where a bottom-up loop would not?

## algorithms-L3-03-dp-1d-q08

```yaml
id: algorithms-L3-03-dp-1d-q08
format: mcq
difficulty: 4
tags: [memoization, tabulation, sparse-states]
source: https://ocw.mit.edu/courses/6-006-introduction-to-algorithms-spring-2020/resources/mit6_006s20_lec15/
last-verified: 2026-09-18
status: verified
```

### Stem

Both top-down memoization and bottom-up tabulation implement the same
recurrence. When the reachable state space is a small fraction of the full
table, what advantage does top-down have?

### Options

- A) It always uses O(1) auxiliary space
- B) It has strictly better asymptotic complexity on all inputs, dense or
  sparse
- C) It computes only the states actually reachable from the original problem
- D) It avoids recursion overhead

### Answer

C

### Why

Memoized recursion is demand-driven: it touches exactly the subproblem DAG
reachable from the root, while a naive bottom-up loop fills every cell
whether needed or not. When states are sparse (e.g. amounts reachable by odd
coin sums), that gap is the practical difference — same recurrence, different
iteration set.

### Why not

- A) O(1) space describes rolling-array *bottom-up* tricks; the memo table
  plus call stack is Ω(reachable states).
- B) On dense state spaces both do the same Θ(states × transitions) work;
  "strictly better always" overclaims.
- D) Backwards: recursion overhead is top-down's *cost*, not its benefit —
  bottom-up avoids it.

## algorithms-L3-03-dp-1d-q09

```yaml
id: algorithms-L3-03-dp-1d-q09
format: fill-blank
difficulty: 4
tags: [knapsack, loop-direction]
source: https://cp-algorithms.com/dynamic_programming/knapsack.html
last-verified: 2026-09-18
status: verified
```

### Stem

Complete the blank so the space-optimized DP solves *0/1* knapsack (each item
used at most once).

### Code

```python
f = [0] * (W + 1)
for w, v in items:
    for j in range(W, ____ - 1, -1):
        f[j] = max(f[j], f[j - w] + v)
```

### Answer

`w`

### Why

The loop must run j = W, W−1, …, w: descending so `f[j - w]` still holds the
previous item's row (cp-algorithms: the order "should be strictly followed"),
and stopping at `w` because smaller capacities cannot fit the item —
`range(W, w - 1, -1)` yields exactly W down to w inclusive.

## algorithms-L3-03-dp-1d-q10

```yaml
id: algorithms-L3-03-dp-1d-q10
format: order-steps
difficulty: 3
tags: [dp-design, srtbot]
source: https://ocw.mit.edu/courses/6-006-introduction-to-algorithms-spring-2020/resources/mit6_006s20_lec15/
last-verified: 2026-09-18
status: verified
```

### Stem

Order the steps of designing a DP solution, per MIT 6.006's SRTBOT framework.

### Steps

- A) Define the subproblem set (what does dp[i] mean?)
- B) Write the recurrence relating a subproblem to smaller ones
- C) Fix an evaluation order consistent with the dependencies (topological)
- D) Identify base cases
- E) State how the original problem is read off the table
- F) Analyze time as subproblem-count × work-per-subproblem

### Answer

A, B, D, C, E, F

### Why

SRTBOT: Subproblems, Relate, Topological order, Base, Original, Time — the
recurrence (B) only makes sense once the subproblem meaning (A) is pinned
down; bases (D) fall out of where the recurrence bottoms; the evaluation
order (C) must topologically respect the recurrence's dependency DAG; only
then can the original answer and cost be stated.

## algorithms-L3-03-dp-1d-q11

```yaml
id: algorithms-L3-03-dp-1d-q11
format: mcq
difficulty: 3
tags: [kadane, state-meaning]
source: https://en.wikipedia.org/wiki/Maximum_subarray_problem
last-verified: 2026-09-18
status: verified
```

### Stem

In Kadane's maximum-subarray algorithm, what does the running value
`cur = max(x, cur + x)` represent after processing element x at index i?

### Options

- A) The sum of the current longest subarray
- B) The maximum sum of a subarray that ends exactly at index i
- C) The maximum prefix sum up to index i
- D) The maximum sum of any subarray within the first i elements

### Answer

B

### Why

The invariant is positional: `cur` is "the subarray with the largest sum
*ending at* j" (Wikipedia). Each step decides whether extending the previous
best-ending-here (`cur + x`) beats starting fresh (`x`). The global answer is
tracked separately in `best` — conflating the two variables is the classic
Kadane misunderstanding.

### Why not

- A) Kadane maximizes *sum*, not length; "longest" is a different objective.
- C) Max prefix sums solve a different problem (they always anchor at index
  0); Kadane's window can start anywhere.
- D) That is `best`, the other variable; if `cur` meant this it could never
  legally decrease, but it does.

## algorithms-L3-03-dp-1d-q12

```yaml
id: algorithms-L3-03-dp-1d-q12
format: predict-output
difficulty: 3
tags: [kadane, trace]
source: https://en.wikipedia.org/wiki/Maximum_subarray_problem
last-verified: 2026-09-18
status: verified
```

### Stem

What does this program print? (Python 3)

### Code

```python
def max_sub(a):
    best = cur = a[0]
    for x in a[1:]:
        cur = max(x, cur + x)
        best = max(best, cur)
    return best

print(max_sub([-2, 1, -3, 4, -1, 2, 1, -5, 4]))
```

### Answer

`6`

### Why

The maximum subarray is [4, −1, 2, 1] with sum 6 (the worked example on the
Wikipedia page). `cur` resets whenever the accumulated sum would drag a new
element below its own value — e.g. after −3, restarting at 4 beats extending
(1 vs 4). Initializing with `a[0]` (not 0) keeps the all-negative case
correct.
