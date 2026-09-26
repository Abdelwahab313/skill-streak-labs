---
lesson: algorithms-L2-04-sliding-window
title: Sliding window
skill: algorithms
track: arrays-strings
level: L2
status: verified
version-pin: "none (timeless; snippets Python 3.12)"
question-count: 12
updated: 2026-09-26
---

## algorithms-L2-04-sliding-window-q01

```yaml
id: algorithms-L2-04-sliding-window-q01
format: mcq
difficulty: 2
tags: [sliding-window, big-o, amortized]
source: https://en.wikipedia.org/wiki/Amortized_analysis
last-verified: 2026-09-26
status: verified
```

### Stem

A variable-size sliding window moves two pointers `left` and `right` across an
array of n elements, each only ever forward. Why is the total running time
O(n) even though the inner shrink loop can run many times for one element?

### Options

- A) The compiler unrolls the inner loop, amortizing its cost away
- B) The shrink loop runs at most a constant number of times per element
- C) The window size is bounded by a constant, so each step is O(1)
- D) Each pointer advances at most n times over the whole run, so total work
  is bounded by 2n regardless of how it clusters per element

### Answer

D

### Why

This is aggregate analysis — bound the total cost of the whole sequence,
then divide: charge the work to pointer *movements*, not to loop iterations
per element. `left` and `right` each move
monotonically from 0 to n, so across the entire execution there are at most
2n movements — even if one unlucky element triggers a long shrink burst.

### Why not

- A) Amortization is a property of the algorithm's accounting, not of
  compiler optimizations.
- B) False — a single element can trigger up to n shrink steps; the bound is
  global, not per-element.
- C) The window can grow to size n; nothing bounds it by a constant.

## algorithms-L2-04-sliding-window-q02

```yaml
id: algorithms-L2-04-sliding-window-q02
format: predict-output
difficulty: 2
tags: [sliding-window, longest-substring, trace]
source: https://usaco.guide/silver/two-pointers
last-verified: 2026-09-26
status: verified
```

### Stem

What does this program print? (Longest substring without repeated characters.)

### Code

```python
def longest(s):
    seen = {}
    best = left = 0
    for right, ch in enumerate(s):
        if ch in seen and seen[ch] >= left:
            left = seen[ch] + 1
        seen[ch] = right
        best = max(best, right - left + 1)
    return best

print(longest("abcabcbb"))
```

### Answer

`3`

### Why

The window holds a repeat-free substring. It stretches over `abc`
(best = 3), then every later extension hits a character already inside the
window, jumping `left` past the previous occurrence — the window never
exceeds 3 (`abc`, `bca`, `cab`, `abc`, `b`…), so 3 is returned.

## algorithms-L2-04-sliding-window-q03

```yaml
id: algorithms-L2-04-sliding-window-q03
format: debug-snippet
difficulty: 3
tags: [sliding-window, shrink-loop, if-vs-while]
source: https://usaco.guide/silver/two-pointers
last-verified: 2026-09-26
status: verified
```

### Stem

This "shortest subarray with sum ≥ target" returns 4 for
`min_len([1, 1, 1, 1, 4], 4)`, but the correct answer is 1 (the `[4]`
subarray). What is the bug?

### Code

```python
def min_len(a, target):
    best = float("inf")
    s = left = 0
    for right, v in enumerate(a):
        s += v
        if s >= target:          # suspicious
            best = min(best, right - left + 1)
            s -= a[left]
            left += 1
    return best if best != float("inf") else 0
```

### Options

- A) `best` must be updated before `s += v`, otherwise the measured sum
  already includes a new element outside the window
- B) The `if` shrinks the window at most once per element; it must be
  `while s >= target` so the window contracts fully
- C) `s -= a[left]` must come after `left += 1`, or the wrong element is
  removed
- D) `left` should start at 1, since the window's first element is a[0]

### Answer

B

### Why

When `a[4] = 4` arrives, the window `[1,1,1,1,4]` could shed all four leading
1s and still satisfy the target — but the `if` performs exactly one shrink
step and moves on. A `while` keeps contracting as long as the constraint
holds, and each contraction is a candidate answer; that repeated contraction
is the whole point of the variable-size window.

### Why not

- A) `s += v` deliberately admits a[right] *into* the window before
  measuring it — the order is right.
- C) `s -= a[left]` then `left += 1` removes exactly the departing element;
  swapping them would subtract a[left+1] instead.
- D) 0-based `left = 0` is correct; starting at 1 would permanently exclude
  a[0].

## algorithms-L2-04-sliding-window-q04

```yaml
id: algorithms-L2-04-sliding-window-q04
format: fill-blank
difficulty: 2
tags: [sliding-window, fixed-window, incremental-update]
source: https://usaco.guide/silver/two-pointers
last-verified: 2026-09-26
status: verified
```

### Stem

Fill in the index so each step updates the fixed-size-k window sum in O(1):
add the entering element, remove the leaving one.

### Code

```python
w = sum(a[:k])
best = w
for i in range(k, len(a)):
    w += a[i] - a[____]
    best = max(best, w)
```

### Answer

`i - k` — accepted variants: `i-k`

### Why

When a[i] enters, the element k positions behind it leaves: the window
covering [i−k+1, i] gained a[i] and lost a[i−k]. Recomputing the sum from
scratch would make the loop O(nk); the differential update keeps it O(n).

## algorithms-L2-04-sliding-window-q05

```yaml
id: algorithms-L2-04-sliding-window-q05
format: mcq
difficulty: 3
tags: [sliding-window-minimum, monotonic-deque, invariant]
source: https://cp-algorithms.com/data_structures/stack_queue_modification.html
last-verified: 2026-09-26
status: verified
```

### Stem

The O(n) sliding-window-maximum algorithm keeps a deque of indices. What
invariant does the deque maintain?

### Options

- A) Indices increase and values decrease front to back, so the front is
  always the window maximum
- B) Indices are increasing and their values are increasing, so the back is
  always the window maximum
- C) It holds every index of the current window, sorted by value
- D) It holds the k largest values of the current window in sorted order

### Answer

A

### Why

cp-algorithms ("Minimum stack / Minimum queue" adapted to max): before
appending index i, every back index with a value ≤ a[i] is popped — those
elements can never be a future maximum because a[i] is newer *and* larger.
What survives is a monotonically decreasing sequence of "still potentially
maximal" candidates, with the current answer at the front.

### Why not

- B) Inverts the invariant: an increasing deque would put the max at the
  back, but then a new large element couldn't evict dominated candidates
  from the correct end.
- C) Keeping every window index sorted by value would cost O(log k) per
  insertion — the deque's O(1) amortized step depends on discarding.
- D) The deque usually holds far fewer than k entries; dominated elements are
  discarded entirely, not ranked.

## algorithms-L2-04-sliding-window-q06

```yaml
id: algorithms-L2-04-sliding-window-q06
format: what-breaks
difficulty: 3
tags: [sliding-window, negative-numbers, monotonicity]
source: https://usaco.guide/silver/two-pointers
last-verified: 2026-09-26
status: verified
```

### Stem

A service uses the classic shrink-while-valid sliding window to find the
shortest subarray with sum ≥ target. It was tested on traffic counts (all
non-negative). A new caller passes deltas that can be negative. What happens?

### Scenario

```python
min_len([2, -1, 4], 4)   # window shrinks while s >= target
```

### Options

- A) The shrink loop underflows `left` below 0 and crashes with IndexError
- B) Silently wrong answers: with negatives, the window sum is no longer
  monotonic in window size, so shrinking can discard subarrays the
  algorithm assumes are covered
- C) It loops forever because the sum oscillates around the target
- D) The algorithm still returns correct answers but degrades to O(n²)

### Answer

B

### Why

The two-pointer argument relies on monotonicity: growing the window never
decreases the sum, shrinking never increases it. A negative element breaks
both directions — a *longer* window can have a *smaller* sum, so the "once
invalid, stop shrinking" step abandons candidates that were still worth
examining. Here the window reaches [2, −1, 4] (sum 5), drops the 2 (sum 3),
stops, and returns 3 — but [4] alone qualifies, so the answer is 1. The
failure is silent and input-dependent; the negative-number
variant needs prefix sums with a monotonic deque instead.

### Why not

- A) `left` only increments inside the valid-window loop; it never passes
  `right + 1`, and no index goes negative.
- C) Both pointers still only move forward, so termination is guaranteed.
- D) The algorithm stays O(n) — it just reasons from a premise that is now
  false; speed is not the casualty, correctness is.

## algorithms-L2-04-sliding-window-q07

```yaml
id: algorithms-L2-04-sliding-window-q07
format: predict-output
difficulty: 2
tags: [fixed-window, max-sum, trace]
source: https://usaco.guide/silver/two-pointers
last-verified: 2026-09-26
status: verified
```

### Stem

What does this program print? (Maximum sum over windows of size 3.)

### Code

```python
a = [2, 1, 5, 1, 3, 2]
k = 3
w = sum(a[:k])
best = w
for i in range(k, len(a)):
    w += a[i] - a[i - k]
    best = max(best, w)
print(best)
```

### Answer

`9`

### Why

Window sums in order: [2,1,5] = 8, then 8+1−2 = 7, then 7+3−1 = 9, then
9+2−5 = 6. The maximum seen is 9 (the window [5,1,3]).

## algorithms-L2-04-sliding-window-q08

```yaml
id: algorithms-L2-04-sliding-window-q08
format: mcq
difficulty: 2
tags: [sliding-window, applicability]
source: https://usaco.guide/silver/two-pointers
last-verified: 2026-09-26
status: verified
```

### Stem

A problem asks for the longest *contiguous* run of an array satisfying a
predicate. What property of the predicate makes the two-pointer sliding
window applicable?

### Options

- A) Removing an element from a satisfying window keeps it satisfying
  (monotone under shrinking)
- B) The predicate depends only on the first and last window elements
- C) The array must be sorted before the window can slide
- D) The predicate can be evaluated in O(1) on any subarray from scratch, so
  each window is checked independently

### Answer

A

### Why

The window pattern advances `right` until the window violates the predicate,
then shrinks from `left` until it holds again — which only finds all optima
if validity is monotone: a subwindow of a valid window is valid ("at most K
distinct", "no repeats", "sum ≤ S" with non-negatives). Without monotonicity
the shrink step can skip solutions.

### Why not

- B) Windows routinely track interior state (character counts, distinct
  counts) — the endpoints alone rarely decide validity.
- C) Sliding windows run on unsorted arrays constantly (substring problems);
  sortedness is a binary-search precondition, not a window one.
- D) O(1) re-evaluation is a convenience; windows usually maintain the
  predicate *incrementally* (counters, sums) precisely because from-scratch
  evaluation is not O(1).

## algorithms-L2-04-sliding-window-q09

```yaml
id: algorithms-L2-04-sliding-window-q09
format: predict-output
difficulty: 3
tags: [sliding-window-maximum, monotonic-deque, trace]
source: https://cp-algorithms.com/data_structures/stack_queue_modification.html
last-verified: 2026-09-26
status: verified
```

### Stem

What does this program print?

### Code

```python
from collections import deque

def window_max(a, k):
    dq, out = deque(), []
    for i, v in enumerate(a):
        while dq and a[dq[-1]] <= v:
            dq.pop()
        dq.append(i)
        if dq[0] == i - k:
            dq.popleft()
        if i >= k - 1:
            out.append(a[dq[0]])
    return out

print(window_max([1, 3, -1, -3, 5, 3, 6, 7], 3))
```

### Answer

`[3, 3, 5, 5, 6, 7]`

### Why

The deque keeps indices of a decreasing subsequence; the front is each
window's max. Windows: [1,3,−1]→3, [3,−1,−3]→3, [−1,−3,5]→5 (5 evicts
everything smaller), [−3,5,3]→5, [5,3,6]→6, [3,6,7]→7. Every index is
appended once and popped at most once — O(n) total.

## algorithms-L2-04-sliding-window-q10

```yaml
id: algorithms-L2-04-sliding-window-q10
format: fill-blank
difficulty: 3
tags: [monotonic-deque, window-eviction, python-deque]
source: https://docs.python.org/3/library/collections.html#collections.deque
last-verified: 2026-09-26
status: verified
```

### Stem

Fill in the deque method that evicts the front index once it has slid out of
the size-k window.

### Code

```python
if dq[0] == i - k:
    dq.____()
```

### Answer

`popleft` — accepted variants: `popleft()`

### Why

The expired candidate sits at the *front* (it is the oldest index);
`deque.popleft()` removes it in O(1) — the very operation deques exist for
(the Python docs note pops from both ends are O(1), vs O(n) for `list.pop(0)`).
`pop()` would instead discard the newest candidate from the back.

## algorithms-L2-04-sliding-window-q11

```yaml
id: algorithms-L2-04-sliding-window-q11
format: mcq
difficulty: 3
tags: [at-most-k, exactly-k, counting-trick]
source: https://usaco.guide/silver/two-pointers
last-verified: 2026-09-26
status: verified
```

### Stem

`atMost(K)` counts subarrays with **at most** K distinct values using a
sliding window. How do you count subarrays with **exactly** K distinct
values?

### Options

- A) Fix the window size at K and slide it across the array
- B) Run `atMost(K)` and filter its windows down to those with exactly K
  distinct values
- C) `atMost(K) - atMost(K - 1)`
- D) `atMost(K + 1) - atMost(K)`

### Answer

C

### Why

"Exactly K" is not monotone under shrinking (dropping an element can lose a
distinct value), so no direct window works — but "at most K" is monotone, and
the sets nest: {≤ K distinct} ⊇ {≤ K−1 distinct}. Subtracting the counts
leaves precisely the subarrays with exactly K.

### Why not

- A) Confuses window *size* with the number of *distinct values* inside it.
- B) `atMost` returns a count, not an enumerable list of windows; it tallies
  `right - left + 1` per step and never materializes subarrays.
- D) Computes "exactly K+1" — the classic off-by-one when applying the trick
  from memory.

## algorithms-L2-04-sliding-window-q12

```yaml
id: algorithms-L2-04-sliding-window-q12
format: order-steps
difficulty: 2
tags: [monotonic-deque, algorithm-steps]
source: https://cp-algorithms.com/data_structures/stack_queue_modification.html
last-verified: 2026-09-26
status: verified
```

### Stem

Put in order the work done for one new element a[i] in the deque-based
sliding-window-maximum (window size k, window already full).

### Steps

- A) Pop indices from the back while their values are ≤ a[i]
- B) Append index i at the back
- C) Drop the front index if it equals i − k (it left the window)
- D) Record a[front] as this window's maximum

### Answer

A, B, C, D

### Why

Dominated candidates are evicted from the back *before* i joins (they are
older and no larger, so never maximal again); then the expired front is
retired; only then is the surviving front read as the answer. Reading the max
before eviction would report an element no longer in the window.
