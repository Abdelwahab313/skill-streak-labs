---
lesson: algorithms-L2-07-prefix-sums
title: Prefix sums
skill: algorithms
track: arrays-strings
level: L2
status: verified
version-pin: "none (timeless; snippets Python 3.12)"
question-count: 12
updated: 2026-09-26
---

## algorithms-L2-07-prefix-sums-q01

```yaml
id: algorithms-L2-07-prefix-sums-q01
format: mcq
difficulty: 2
tags: [prefix-sums, range-query, big-o]
source: https://usaco.guide/silver/prefix-sums
last-verified: 2026-09-26
status: verified
```

### Stem

An array of n values receives q range-sum queries. What does the prefix-sum
approach cost in total?

### Options

- A) O(n + q) — one linear pass to build, then O(1) per query
- B) O(n · q) — each query still scans its range once
- C) O(q log n) — each query binary-searches the prefix table
- D) O(n log n + q) — the prefix table must be built with a sort

### Answer

A

### Why

Building `pre` where pre[i] holds the sum of the first i elements is one
addition per element; afterwards any range sum collapses to a subtraction of
two table entries. Precompute-once, answer-many is the entire trade: the
build is paid one time, each query O(1).

### Why not

- B) O(n·q) is the naive per-query scan that prefix sums exist to replace.
- C) Nothing is searched — the query indices address the table directly.
- D) No sorting is involved; the table is built in input order.

## algorithms-L2-07-prefix-sums-q02

```yaml
id: algorithms-L2-07-prefix-sums-q02
format: predict-output
difficulty: 2
tags: [prefix-sums, trace]
source: https://usaco.guide/silver/prefix-sums
last-verified: 2026-09-26
status: verified
```

### Stem

What does this program print?

### Code

```python
a = [3, 1, 4, 1, 5]
pre = [0]
for v in a:
    pre.append(pre[-1] + v)
print(pre[4] - pre[1])
```

### Answer

`6`

### Why

`pre` becomes [0, 3, 4, 8, 9, 14]; pre[4] − pre[1] = 9 − 3 = 6, the sum of
a[1..3] = 1 + 4 + 1. With the leading 0, pre[j] − pre[i] is always the sum
of the half-open slice a[i:j] — same convention as Python slicing.

## algorithms-L2-07-prefix-sums-q03

```yaml
id: algorithms-L2-07-prefix-sums-q03
format: fill-blank
difficulty: 2
tags: [prefix-sums, range-query, indexing]
source: https://usaco.guide/silver/prefix-sums
last-verified: 2026-09-26
status: verified
```

### Stem

`pre` has a leading 0 (`pre[i]` = sum of the first i elements). Fill in the
index so the function returns the sum of a[l..r] **inclusive**.

### Code

```python
def range_sum(l, r):
    return pre[r + 1] - pre[____]
```

### Answer

`l` — accepted variants: none

### Why

pre[r+1] accumulates a[0..r] and pre[l] accumulates a[0..l−1]; subtracting
cancels exactly the elements before l, leaving a[l..r]. The leading zero is
what lets l = 0 work without a special case.

## algorithms-L2-07-prefix-sums-q04

```yaml
id: algorithms-L2-07-prefix-sums-q04
format: debug-snippet
difficulty: 2
tags: [prefix-sums, off-by-one]
source: https://usaco.guide/silver/prefix-sums
last-verified: 2026-09-26
status: verified
```

### Stem

`range_sum(1, 3)` on `a = [3, 1, 4, 1, 5]` should return 6 (1 + 4 + 1) but
returns 5. What is the bug?

### Code

```python
a = [3, 1, 4, 1, 5]
pre = [0]
for v in a:
    pre.append(pre[-1] + v)

def range_sum(l, r):          # sum of a[l..r] inclusive
    return pre[r] - pre[l]    # suspicious
```

### Options

- A) The table is built one element too long; the loop must skip the last
  element
- B) `pre` must start empty, not with a leading 0 — the extra entry shifts
  every index one slot to the right
- C) `pre[r]` only accumulates a[0..r−1], dropping a[r]; the inclusive query
  needs `pre[r + 1] - pre[l]`
- D) The subtrahend is wrong: it should be `pre[l - 1]`, which for l = 1
  gives pre[0]

### Answer

C

### Why

With the leading zero, pre[k] is the sum of the first k elements — i.e.
a[0..k−1]. So pre[r] − pre[l] covers a[l..r−1]: the returned 5 is 1 + 4,
missing a[3]. Inclusive right endpoints need the +1; this is the single most
common prefix-sum bug and why many authors standardize on half-open queries.

### Why not

- A) The table is meant to have n + 1 entries; shortening it re-creates the
  missing-element problem at the other end.
- B) The leading 0 is the fix, not the bug — dropping it forces l = 0
  special-casing.
- D) `pre[l - 1]` mixes conventions: correct only for the *no-leading-zero*
  layout, and it breaks at l = 0 with a negative index (silently, in
  Python).

## algorithms-L2-07-prefix-sums-q05

```yaml
id: algorithms-L2-07-prefix-sums-q05
format: mcq
difficulty: 3
tags: [subarray-sum-k, hash-map, prefix-counts]
source: https://usaco.guide/problems/cses-1661-subarray-sums-ii/solution
last-verified: 2026-09-26
status: verified
```

### Stem

To count subarrays summing exactly to k in one pass, you maintain a running
sum `s` and a hash map. What does the map store, and what do you look up at
each element?

### Options

- A) Store how often each prefix sum has occurred; look up `count[s - k]` —
  each earlier prefix equal to s − k closes one subarray
- B) Store all subarray sums seen so far; look up k directly
- C) Store prefix sums as keys mapped to their latest index; look up
  `s - k` and add the index difference to the running total of matches
- D) Store each element's index; look up whether k − a[i] appeared earlier

### Answer

A

### Why

A subarray (i, j] sums to k exactly when pre[j] − pre[i] = k, i.e.
pre[i] = s − k. Counting *occurrences* of each prefix value (seeded with
{0: 1} for subarrays starting at index 0) turns the pair search into an O(1)
lookup per element — n(n+1)/2 candidate subarrays checked in O(n).

### Why not

- B) All subarray sums is Θ(n²) keys — the thing the trick avoids
  materializing.
- C) Storing one index per prefix value answers *length* questions
  (earliest index for the longest match, latest for the shortest); for
  *counting*, every earlier occurrence matters, not just one.
- D) That's the two-sum recipe — it pairs *elements*, not prefix sums, and
  misses multi-element subarrays.

## algorithms-L2-07-prefix-sums-q06

```yaml
id: algorithms-L2-07-prefix-sums-q06
format: predict-output
difficulty: 3
tags: [subarray-sum-k, trace]
source: https://usaco.guide/problems/cses-1661-subarray-sums-ii/solution
last-verified: 2026-09-26
status: verified
```

### Stem

What does this program print?

### Code

```python
from collections import defaultdict

a, k = [1, 2, 1, 2, 1], 3
count, s = 0, 0
seen = defaultdict(int)
seen[0] = 1
for v in a:
    s += v
    count += seen[s - k]
    seen[s] += 1
print(count)
```

### Answer

`4`

### Why

Prefix sums run 1, 3, 4, 6, 7. Hits: s = 3 finds seen[0] (subarray [1,2]);
s = 4 finds seen[1] ([2,1]); s = 6 finds seen[3] ([1,2] again, positions
2–3); s = 7 finds seen[4] ([2,1], positions 3–4). Four subarrays sum to 3.

## algorithms-L2-07-prefix-sums-q07

```yaml
id: algorithms-L2-07-prefix-sums-q07
format: what-breaks
difficulty: 3
tags: [prefix-sums, point-updates, fenwick]
source: https://cp-algorithms.com/data_structures/fenwick.html
last-verified: 2026-09-26
status: verified
```

### Stem

A leaderboard answers range-sum queries from a prefix table built at
startup. A new feature lets scores change at any time, and the team keeps
the prefix table. What breaks?

### Scenario

```python
a[i] = new_score          # point update
# pre[] was built once at startup and is still used for queries
```

### Options

- A) Only pre[i + 1] is stale; patching that single cell after each update
  keeps everything correct in O(1)
- B) Every prefix entry from i+1 onward is now stale: either queries return
  silently wrong sums, or each update pays O(n) to repair the tail —
  frequent updates call for a Fenwick tree (O(log n) update and query)
- C) The table stays correct because pre was built from a reference to `a`
  and sees the mutation
- D) Queries whose range contains i raise IndexError against the stale
  table

### Answer

B

### Why

pre[j] embeds a[i] for every j > i, so one point update invalidates the
whole suffix of the table — the structure is static by construction. The
choices are stale reads, O(n) repair per update, or switching structures:
cp-algorithms' Fenwick tree stores partial sums so both point-update and
prefix-query cost O(log n), the standard answer once updates and queries
interleave.

### Why not

- A) The "just fix one cell" intuition misses that *every* later entry
  contains the old value; patching one cell leaves n − i − 1 stale ones.
- C) pre holds computed integers, not live references; Python ints are
  values, and the sums were materialized at build time.
- D) Nothing changes shape — reads succeed and return wrong numbers, which
  is worse than crashing.

## algorithms-L2-07-prefix-sums-q08

```yaml
id: algorithms-L2-07-prefix-sums-q08
format: mcq
difficulty: 2
tags: [difference-array, range-update]
source: https://usaco.guide/silver/more-prefix-sums
last-verified: 2026-09-26
status: verified
```

### Stem

A difference array supports many range updates followed by one read-out. To
add v to every element of the inclusive range [l, r], what do you write?

### Options

- A) `diff[l] += v` only; ranges are recovered from update order at
  read-out
- B) `diff[l] += v` and `diff[r + 1] -= v`; a final prefix-sum pass over
  `diff` materializes the array
- C) `diff[i] += v` for each i in [l, r] — the structure just batches the
  writes until the read-out pass
- D) `diff[l] += v` and `diff[r] -= v`; the prefix pass handles the rest

### Answer

B

### Why

The difference array is the discrete derivative: adding v at l and removing
it at r+1 makes the running total carry +v across exactly [l, r]. Each
range update is O(1) regardless of range length; one O(n) integration pass
at the end recovers the final values — the inverse of taking prefix sums.

### Why not

- A) Without the cancelling entry the +v bleeds to the end of the array;
  update order carries no range information.
- C) Writing every cell is the O(range-length) work the structure exists to
  avoid.
- D) Cancelling at r ends the effect one slot early, leaving a[r] without
  its +v — the difference-array twin of the inclusive/exclusive bug.

## algorithms-L2-07-prefix-sums-q09

```yaml
id: algorithms-L2-07-prefix-sums-q09
format: fill-blank
difficulty: 3
tags: [difference-array, cancellation-index]
source: https://usaco.guide/silver/more-prefix-sums
last-verified: 2026-09-26
status: verified
```

### Stem

Fill in the index at which the range update's effect is cancelled
(`diff` has n + 1 slots; the update targets inclusive [l, r]).

### Code

```python
diff[l] += v
diff[____] -= v
```

### Answer

`r + 1` — accepted variants: `r+1`

### Why

The subtraction must land on the first index *outside* the range so that
integration carries +v through r and drops it at r+1. Sizing `diff` at n + 1
lets r = n − 1 (a range touching the last element) cancel harmlessly in the
sentinel slot instead of writing out of bounds.

## algorithms-L2-07-prefix-sums-q10

```yaml
id: algorithms-L2-07-prefix-sums-q10
format: predict-output
difficulty: 3
tags: [difference-array, trace]
source: https://usaco.guide/silver/more-prefix-sums
last-verified: 2026-09-26
status: verified
```

### Stem

What does this program print?

### Code

```python
n = 6
diff = [0] * (n + 1)
for l, r, v in [(1, 3, 2), (2, 5, 1)]:
    diff[l] += v
    diff[r + 1] -= v

a, run = [], 0
for i in range(n):
    run += diff[i]
    a.append(run)
print(a)
```

### Answer

`[0, 2, 3, 3, 1, 1]`

### Why

After both updates diff = [0, 2, 1, 0, −2, 0, −1]. Integrating: index 0
carries 0; +2 enters at 1; +1 stacks at 2 (total 3); the first update's −2
lands at 4 leaving 1; which persists through 5. Each element ends up
covered by exactly the updates whose ranges contain it: [1..3] gets +2,
[2..5] gets +1.

## algorithms-L2-07-prefix-sums-q11

```yaml
id: algorithms-L2-07-prefix-sums-q11
format: order-steps
difficulty: 2
tags: [prefix-sums, workflow]
source: https://usaco.guide/silver/prefix-sums
last-verified: 2026-09-26
status: verified
```

### Stem

Put the steps of the offline range-sum workflow in execution order.

### Steps

- A) Sweep the array once, appending the running total to the table
- B) Answer with `pre[r + 1] - pre[l]`
- C) Initialize the table as `pre = [0]`
- D) Receive a query for the inclusive range (l, r)

### Answer

C, A, D, B

### Why

Build fully before answering: sentinel first, one accumulation pass, then
every query is a two-entry subtraction. Interleaving builds and queries is
exactly the setup where prefix tables stop working (see the point-update
question) — the workflow's power comes from the build phase ending.

## algorithms-L2-07-prefix-sums-q12

```yaml
id: algorithms-L2-07-prefix-sums-q12
format: mcq
difficulty: 3
tags: [prefix-xor, invertible-operations]
source: https://cp-algorithms.com/data_structures/fenwick.html
last-verified: 2026-09-26
status: verified
```

### Stem

Prefix tables answer range queries by combining two prefix values. Besides
sum, which operation supports this, and what property makes it work?

### Options

- A) Multiplication over integers — division of the two prefixes always
  recovers the range product
- B) Maximum — `max(pre[r + 1], pre[l])` isolates the range maximum
- C) Any associative operation — associativity alone lets prefixes be
  split at an arbitrary index
- D) XOR — it is invertible (each element is its own inverse), so
  `pre[r + 1] ^ pre[l]` cancels the prefix before l exactly like
  subtraction does for sums

### Answer

D

### Why

The subtraction trick is really "apply the inverse of the prefix you don't
want": sums use minus, XOR uses XOR itself (x ^ x = 0). Any group operation
qualifies; max fails precisely because it has no inverse — once a large
value enters the prefix, no operation can un-take it (which is why range-max
needs sparse tables or segment trees; cp-algorithms defines the Fenwick
tree over a group operation and notes min "doesn't form a group, as there
are no inverse elements").

### Why not

- A) Zero breaks it: once any prefix product is 0, division cannot recover
  anything (and integer division loses information generally).
- B) max(pre[r+1], pre[l]) just returns the bigger prefix max — it cannot
  remove the influence of elements before l.
- C) Associativity allows *building* prefixes but not *cancelling* them;
  max is associative and still fails.
