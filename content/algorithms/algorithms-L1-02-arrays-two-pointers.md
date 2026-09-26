---
lesson: algorithms-L1-02-arrays-two-pointers
title: Arrays & two pointers
skill: algorithms
track: arrays-strings
level: L1
status: verified
version-pin: "none (timeless; snippets Python 3.12)"
question-count: 12
updated: 2026-09-26
---

## algorithms-L1-02-arrays-two-pointers-q01

```yaml
id: algorithms-L1-02-arrays-two-pointers-q01
format: mcq
difficulty: 1
tags: [arrays, indexing, big-o]
source: https://wiki.python.org/moin/TimeComplexity
last-verified: 2026-09-26
status: verified
```

### Stem

What is the time complexity of reading `a[i]` for an arbitrary valid index `i`
in a Python list (a dynamic array)?

### Options

- A) O(n)
- B) O(log n)
- C) O(i)
- D) O(1)

### Answer

D

### Why

A dynamic array stores elements contiguously, so `a[i]` is address arithmetic:
base + i × slot size — constant time regardless of i or n (Python wiki
TimeComplexity: "Get Item" is O(1)).

### Why not

- A) O(n) is the cost of *searching for a value* (`x in a`), not of reading a
  known index.
- B) O(log n) lookup belongs to balanced trees; arrays need no descent.
- C) O(i) describes walking a *linked list* to position i; arrays jump
  directly.

## algorithms-L1-02-arrays-two-pointers-q02

```yaml
id: algorithms-L1-02-arrays-two-pointers-q02
format: predict-output
difficulty: 1
tags: [two-pointers, in-place-reversal, trace]
source: https://usaco.guide/silver/two-pointers
last-verified: 2026-09-26
status: verified
```

### Stem

What does this program print?

### Code

```python
a = [1, 2, 3, 4, 5]
i, j = 0, len(a) - 1
while i < j:
    a[i], a[j] = a[j], a[i]
    i += 1
    j -= 1
print(a)
```

### Answer

`[5, 4, 3, 2, 1]`

### Why

Opposite-direction pointers swap the outermost pair and walk inward: (0,4),
(1,3), then i == j == 2 stops the loop, leaving the middle element in place.
Each element is touched once, so in-place reversal is O(n) with O(1) extra
space.

## algorithms-L1-02-arrays-two-pointers-q03

```yaml
id: algorithms-L1-02-arrays-two-pointers-q03
format: mcq
difficulty: 2
tags: [two-pointers, pair-sum, sorted-array]
source: https://usaco.guide/silver/two-pointers
last-verified: 2026-09-26
status: verified
```

### Stem

You run the classic two-pointer pair-sum on a *sorted ascending* array with
`i` at the left end and `j` at the right end. The current sum
`a[i] + a[j]` is *smaller* than the target. Which move keeps the search
correct?

### Options

- A) Move `j` one step left
- B) Move `i` one step right
- C) Move both pointers inward one step
- D) Restart `j` at the right end

### Answer

B

### Why

With the array sorted, `a[j]` is the largest value still available to pair
with `a[i]`; if even that sum is too small, no partner exists for `a[i]`, so
`i` can be safely discarded and advanced. Monotonic pointer movement is what
makes the whole scan O(n).

### Why not

- A) Moving `j` left *shrinks* the sum further — the exact wrong direction
  when the sum is already too small.
- C) Moving both skips candidate pairs (the new `a[i]` was never tried against
  the old `a[j]`), so valid answers can be jumped over.
- D) Resetting a pointer breaks monotonicity and degrades the technique back
  toward O(n²); it is also unnecessary given the discard argument.

## algorithms-L1-02-arrays-two-pointers-q04

```yaml
id: algorithms-L1-02-arrays-two-pointers-q04
format: fill-blank
difficulty: 2
tags: [two-pointers, pair-sum]
source: https://usaco.guide/silver/two-pointers
last-verified: 2026-09-26
status: verified
```

### Stem

Complete the two-pointer pair-sum so both directions of adjustment are
handled.

### Code

```python
def pair_sum(sorted_nums, target):
    i, j = 0, len(sorted_nums) - 1
    while i < j:
        s = sorted_nums[i] + sorted_nums[j]
        if s == target:
            return (i, j)
        if s < target:
            i += 1
        else:
            ____
    return None
```

### Answer

`j -= 1` — accepted variants: `j = j - 1`

### Why

When the sum overshoots the target, the only way to shrink it (in a sorted
array) is to drop the largest participant: move the right pointer left. The
symmetric rule (`i += 1` on undershoot) already handles the other case.

## algorithms-L1-02-arrays-two-pointers-q05

```yaml
id: algorithms-L1-02-arrays-two-pointers-q05
format: mcq
difficulty: 2
tags: [two-pointers, big-o]
source: https://usaco.guide/silver/two-pointers
last-verified: 2026-09-26
status: verified
```

### Stem

Why is the two-pointer pair-sum scan over a sorted array of n elements O(n)
in total, even though it sits inside a `while` loop with two moving indices?

### Options

- A) The loop body is O(1), and any loop with an O(1) body is O(n)
- B) The `while` loop runs exactly n/2 times by construction
- C) The array is sorted, and sorted data always halves the work per step
- D) Each pointer only ever moves forward (toward the other), so the two
  pointers make at most n moves combined

### Answer

D

### Why

Monotonicity is the whole argument: `i` only increases and `j` only
decreases, and the loop stops when they meet — so across the entire run the
pointers advance at most n times total (USACO Guide: "Since both pointers
will move at most N times, the overall time complexity is O(N)").

### Why not

- A) The bound comes from counting iterations, not from the body being cheap;
  an O(1) body inside an unbounded loop proves nothing.
- B) The iteration count varies with where (or whether) a pair is found;
  n/2 is neither guaranteed nor the point of the bound.
- C) "Sorted halves the work" describes binary search's O(log n); two
  pointers never halve anything — they discard one element per step.

## algorithms-L1-02-arrays-two-pointers-q06

```yaml
id: algorithms-L1-02-arrays-two-pointers-q06
format: predict-output
difficulty: 2
tags: [fast-slow-pointers, in-place, trace]
source: https://usaco.guide/silver/two-pointers
last-verified: 2026-09-26
status: verified
```

### Stem

What does this program print?

### Code

```python
def dedupe_sorted(a):
    if not a:
        return 0
    slow = 0
    for fast in range(1, len(a)):
        if a[fast] != a[slow]:
            slow += 1
            a[slow] = a[fast]
    return slow + 1

a = [1, 1, 2, 2, 3]
k = dedupe_sorted(a)
print(k, a[:k])
```

### Answer

`3 [1, 2, 3]`

### Why

Fast/slow (same-direction) pointers: `fast` scans every element while `slow`
marks the end of the deduplicated prefix, copying forward only when a new
value appears. Three distinct values survive (1, 2, 3), so k = 3 and the
first three slots hold them — one pass, O(1) extra space.

## algorithms-L1-02-arrays-two-pointers-q07

```yaml
id: algorithms-L1-02-arrays-two-pointers-q07
format: debug-snippet
difficulty: 2
tags: [in-place-reversal, off-by-one]
source: https://usaco.guide/silver/two-pointers
last-verified: 2026-09-26
status: verified
```

### Stem

This "reverse in place" function returns the array unchanged. Why?

### Code

```python
def reverse_in_place(a):
    n = len(a)
    for i in range(n):
        a[i], a[n - 1 - i] = a[n - 1 - i], a[i]
    return a
```

### Options

- A) `n - 1 - i` goes out of range on the final iteration; fix: `range(n - 1)`
- B) `return a` returns a copy, discarding the in-place changes; fix: return
  nothing
- C) The loop runs over the whole array, so every pair is swapped twice —
  once from each side; fix: `for i in range(n // 2)`
- D) Tuple assignment evaluates the right side after the left slot is
  overwritten, corrupting one element; fix: use a temp variable

### Answer

C

### Why

After i passes the midpoint, the loop revisits pairs it already swapped
(i=0 swaps with n−1; later i=n−1 swaps with 0 again), undoing all the work.
Stopping at the midpoint — the two-pointer meeting condition — performs each
swap exactly once.

### Why not

- A) For i in [0, n−1], `n - 1 - i` stays within [0, n−1]; no index ever
  escapes the array.
- B) Lists are mutated in place and `return a` returns the same object, not a
  copy.
- D) Python tuple assignment evaluates the entire right-hand side before any
  store, so the paired swap is safe.

## algorithms-L1-02-arrays-two-pointers-q08

```yaml
id: algorithms-L1-02-arrays-two-pointers-q08
format: mcq
difficulty: 2
tags: [arrays, insertion-cost]
source: https://wiki.python.org/moin/TimeComplexity
last-verified: 2026-09-26
status: verified
```

### Stem

What is the time complexity of `a.insert(0, x)` — inserting at the *front* of
a Python list of n elements?

### Options

- A) O(1)
- B) O(n²)
- C) O(n)
- D) O(log n)

### Answer

C

### Why

Arrays are contiguous, so making room at index 0 shifts all n existing
elements one slot right (Python wiki TimeComplexity: insert is O(n); the
collections docs likewise note lists "incur O(n) memory movement costs" for
`insert(0, v)`).

### Why not

- A) O(1) holds only at the *end* (`append`), where no shifting is needed —
  the classic front/back confusion.
- B) O(n²) would be n front-insertions in a row, not one.
- D) O(log n) implies a tree-like structure; lists do no rebalancing.

## algorithms-L1-02-arrays-two-pointers-q09

```yaml
id: algorithms-L1-02-arrays-two-pointers-q09
format: what-breaks
difficulty: 2
tags: [two-pointers, sorted-precondition]
source: https://usaco.guide/silver/two-pointers
last-verified: 2026-09-26
status: verified
```

### Stem

A working two-pointer `pair_sum(sorted_nums, target)` is reused on data that
is no longer sorted (the caller removed the sort to "save time"). What is the
consequence?

### Scenario

```python
nums = [8, 1, 5, 3]          # unsorted!
pair_sum(nums, 9)            # two-pointer scan, expects sorted input
```

### Options

- A) It can return None even though a valid pair exists — the discard logic
  ("sum too small → advance left") is only sound on sorted data
- B) It returns the pair with the wrong index order (j before i)
- C) It still finds every pair but takes O(n²) instead of O(n)
- D) It raises an IndexError because the pointers cross incorrectly

### Answer

A

### Why

The correctness proof discards an element only because sortedness guarantees
no remaining partner can work with it. On unsorted data that guarantee is
gone: here 8+1=9 is found only if the pointers happen to align — with
[8, 1, 5, 3], i=0/j=3 gives 8+3=11 → j−−, 8+5=13 → j−−, 8+1=9 is found by
luck, but reorder to [1, 8, 5, 3] and the pair (1, 8) is skipped. Silent
wrong answers, not crashes.

### Why not

- B) Index order is fixed by construction (`i < j`); ordering is the one
  thing that cannot break.
- C) The scan still terminates in ≤ n steps; the failure is *correctness*,
  not speed.
- D) The loop condition `i < j` still bounds both pointers; no index leaves
  the array.

## algorithms-L1-02-arrays-two-pointers-q10

```yaml
id: algorithms-L1-02-arrays-two-pointers-q10
format: order-steps
difficulty: 2
tags: [two-pointers, trace]
source: https://usaco.guide/silver/two-pointers
last-verified: 2026-09-26
status: verified
```

### Stem

Trace the two-pointer pair-sum on `a = [1, 3, 5, 8]` with `target = 8`. Put
the steps in execution order.

### Steps

- A) Compare a[0] + a[3] = 9 — too large, move j to 2
- B) Compare a[0] + a[2] = 6 — too small, move i to 1
- C) Compare a[1] + a[2] = 8 — equal, return (1, 2)
- D) Initialize i = 0, j = 3

### Answer

D, A, B, C

### Why

The scan always starts at the extremes, then each comparison discards exactly
one element: overshoot shrinks from the right (drop 8), undershoot grows from
the left (drop 1), until 3 + 5 hits the target. Three comparisons for four
elements — the ≤ n total moves in action.

## algorithms-L1-02-arrays-two-pointers-q11

```yaml
id: algorithms-L1-02-arrays-two-pointers-q11
format: mcq
difficulty: 1
tags: [indexing, negative-index]
source: https://docs.python.org/3/library/stdtypes.html
last-verified: 2026-09-26
status: verified
```

### Stem

For a non-empty Python list `a`, which expression reads the last element?

### Options

- A) `a[len(a)]`
- B) `a[-1]`
- C) `a.last()`
- D) `a[len(a) + 1]`

### Answer

B

### Why

Python sequences accept negative indices counting from the end: `a[-1]` is
the last element, `a[-2]` the second-to-last (stdtypes sequence operations).
Valid positive indices run 0 … len(a) − 1.

### Why not

- A) Off-by-one: indices are zero-based, so `len(a)` is one past the end and
  raises IndexError.
- C) Python lists have no `last()` method — that idiom belongs to other
  languages' collection APIs.
- D) Even further past the end; also IndexError.

## algorithms-L1-02-arrays-two-pointers-q12

```yaml
id: algorithms-L1-02-arrays-two-pointers-q12
format: predict-output
difficulty: 1
tags: [slicing, half-open, trace]
source: https://docs.python.org/3/library/stdtypes.html
last-verified: 2026-09-26
status: verified
```

### Stem

What does this program print?

### Code

```python
a = [10, 20, 30, 40]
print(a[1:3], a[-1])
```

### Answer

`[20, 30] 40`

### Why

Slices are half-open: `a[1:3]` includes indices 1 and 2 but excludes 3 —
the same [start, stop) convention that makes `a[i:j]` contain exactly j − i
elements. `a[-1]` is the last element, 40. The slice is a new list, not a
view.
