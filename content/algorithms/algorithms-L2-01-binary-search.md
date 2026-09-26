---
lesson: algorithms-L2-01-binary-search
title: Binary search
skill: algorithms
track: sorting-searching
level: L2
status: verified
version-pin: "none (timeless; snippets Python 3.12, Go 1.27)"
question-count: 12
updated: 2026-09-26
---

## algorithms-L2-01-binary-search-q01

```yaml
id: algorithms-L2-01-binary-search-q01
format: mcq
difficulty: 2
tags: [binary-search, big-o]
source: https://cp-algorithms.com/num_methods/binary_search.html
last-verified: 2026-09-26
status: verified
```

### Stem

Roughly how many comparisons does binary search need, worst case, to locate a
value in a *sorted* array of 1,000,000 elements?

### Options

- A) ~1,000
- B) ~500,000
- C) ~100
- D) ~20

### Answer

D

### Why

Each comparison halves the candidate range, so the worst case is about
log₂(n) steps (cp-algorithms: the halving depth h ≈ log₂ of the range);
log₂(1,000,000) ≈ 19.9 — twenty questions to pin one item in a million.

### Why not

- A) ~1,000 is √n — the step count of *jump search*, a different (weaker)
  sorted-search technique.
- B) ~500,000 is n/2, the expected cost of a *linear* scan.
- C) ~100 misestimates the logarithm; even a billion elements need only ~30
  halvings.

## algorithms-L2-01-binary-search-q02

```yaml
id: algorithms-L2-01-binary-search-q02
format: predict-output
difficulty: 2
tags: [binary-search, trace]
source: https://cp-algorithms.com/num_methods/binary_search.html
last-verified: 2026-09-26
status: verified
```

### Stem

What does this program print?

### Code

```python
def bsearch(a, x):
    lo, hi = 0, len(a) - 1
    while lo <= hi:
        mid = (lo + hi) // 2
        if a[mid] == x:
            return mid
        if a[mid] < x:
            lo = mid + 1
        else:
            hi = mid - 1
    return -1

a = [2, 4, 7, 10, 15, 20]
print(bsearch(a, 15))
```

### Answer

`4`

### Why

First probe: mid = (0+5)//2 = 2, a[2] = 7 < 15, so lo = 3. Second probe:
mid = (3+5)//2 = 4, a[4] = 15 — found at index 4. Two comparisons instead of
five: the halving at work.

## algorithms-L2-01-binary-search-q03

```yaml
id: algorithms-L2-01-binary-search-q03
format: debug-snippet
difficulty: 3
tags: [binary-search, infinite-loop, boundary-update]
source: https://cp-algorithms.com/num_methods/binary_search.html
last-verified: 2026-09-26
status: verified
```

### Stem

This lower-bound search hangs forever on some inputs (e.g.
`lower_bound([1, 3], 4)`). What is the bug?

### Code

```python
def lower_bound(a, x):
    lo, hi = 0, len(a)
    while lo < hi:
        mid = (lo + hi) // 2
        if a[mid] < x:
            lo = mid        # suspicious
        else:
            hi = mid
    return lo
```

### Options

- A) Integer division makes `mid` round down, skipping odd-indexed elements
- B) `hi` starts at `len(a)`, which is out of bounds and must be
  `len(a) - 1`
- C) `lo = mid` makes no progress when hi == lo + 1 (mid equals lo, so lo is
  reassigned to itself forever); fix: `lo = mid + 1`
- D) The loop condition should be `lo <= hi`, otherwise the last element is
  never examined and the search stalls just short of it

### Answer

C

### Why

With floor division, mid = (lo + hi) // 2 equals lo whenever hi = lo + 1.
If a[mid] < x then `lo = mid` reassigns lo to itself — the interval never
shrinks and the loop spins forever. `lo = mid + 1` is correct *and* sound:
a[mid] < x proves index mid can't be the lower bound, so it may be excluded.

### Why not

- A) Floor rounding is fine — every element remains reachable; the failure is
  the non-shrinking reassignment, not rounding.
- B) `hi = len(a)` is deliberate: the half-open interval must allow "insert
  after the last element" as an answer, and a[hi] is never read.
- D) In the half-open [lo, hi) convention, `lo < hi` is the right condition;
  `lo <= hi` belongs to the closed-interval variant; with `hi = len(a)` it
  would eventually probe `a[len(a)]` and raise IndexError.

## algorithms-L2-01-binary-search-q04

```yaml
id: algorithms-L2-01-binary-search-q04
format: mcq
difficulty: 3
tags: [binary-search, integer-overflow, midpoint]
source: https://cp-algorithms.com/num_methods/binary_search.html
last-verified: 2026-09-26
status: verified
```

### Stem

In fixed-width-integer languages (Go, Java, C++), why is
`mid := lo + (hi-lo)/2` preferred over `mid := (lo + hi) / 2`?

### Options

- A) The subtraction form compiles to fewer instructions on modern CPUs
- B) `(lo + hi) / 2` is undefined when lo equals hi
- C) `lo + hi` can overflow the integer type when both are large, producing a
  negative or wrapped midpoint; `lo + (hi-lo)/2` never exceeds hi
- D) `(lo + hi) / 2` rounds toward hi, which breaks the loop invariant

### Answer

C

### Why

cp-algorithms calls it out directly: "Calculating m as m = (r + l) / 2 can
lead to overflow if l and r are two positive integers, and this error lived
about 9 years in JDK". For 0 ≤ lo ≤ hi, `hi - lo` cannot overflow and
`lo + (hi-lo)/2` never exceeds hi, so the rewritten form is safe. Python users are
exempt (arbitrary-precision ints) — which is exactly why the habit gets lost.

### Why not

- A) Performance is not the motive — if anything the safe form does one extra
  operation.
- B) lo == hi gives a perfectly defined result in both forms; the hazard is
  magnitude, not equality.
- D) Both forms round identically (floor of the true midpoint) for
  non-negative lo, hi.

## algorithms-L2-01-binary-search-q05

```yaml
id: algorithms-L2-01-binary-search-q05
format: fill-blank
difficulty: 3
tags: [bisect, lower-bound, python]
source: https://docs.python.org/3/library/bisect.html
last-verified: 2026-09-26
status: verified
```

### Stem

Fill in the stdlib function so the program prints the index of the *first* 3
(i.e. 1).

### Code

```python
import bisect

a = [1, 3, 3, 5]
print(bisect.____(a, 3))
```

### Answer

`bisect_left` — accepted variants: none

### Why

`bisect_left` returns the leftmost position where the value could be inserted
while keeping the list sorted — for a present value, that is the index of its
first occurrence (here 1). `bisect_right` (alias `bisect`) would return 3,
the slot *after* the last 3.

## algorithms-L2-01-binary-search-q06

```yaml
id: algorithms-L2-01-binary-search-q06
format: mcq
difficulty: 3
tags: [lower-bound, upper-bound, semantics]
source: https://cp-algorithms.com/num_methods/binary_search.html
last-verified: 2026-09-26
status: verified
```

### Stem

In standard terminology for a sorted array, what do the *lower bound* and
*upper bound* of a key k denote?

### Options

- A) Lower bound: last position with value < k; upper bound: last position
  with value ≤ k
- B) Lower bound: first position with value ≥ k; upper bound: first position
  with value > k
- C) Lower bound: the smallest value in the array ≥ k; upper bound: the
  largest value ≤ k
- D) Lower bound: first occurrence of k; upper bound: last occurrence of k —
  both undefined if k is absent

### Answer

B

### Why

cp-algorithms: the lower bound is "the position of the first element that is
greater or equal than k" and the upper bound "the position of the first
element that is greater than k". Together they bracket the half-open run of
elements equal to k — and `upper − lower` counts the occurrences, even when
that count is zero.

### Why not

- A) Off by one on both: these are the positions just *before* the standard
  bounds — a common inversion when translating between conventions.
- C) Confuses positions with values; both bounds are *indices*, which is what
  makes arithmetic like `upper − lower` meaningful.
- D) The bounds are defined for absent keys too (both equal the insertion
  point) — that totality is precisely their advantage over "find first/last
  occurrence".

## algorithms-L2-01-binary-search-q07

```yaml
id: algorithms-L2-01-binary-search-q07
format: what-breaks
difficulty: 3
tags: [binary-search, sorted-precondition]
source: https://cp-algorithms.com/num_methods/binary_search.html
last-verified: 2026-09-26
status: verified
```

### Stem

A catalog service binary-searches a price list that is *supposed* to be
sorted. A bad import leaves one element out of order. What is the observable
failure mode for searches?

### Scenario

```python
prices = [10, 20, 90, 40, 50]   # 90 landed out of order
bsearch(prices, 40)              # standard binary search
```

### Options

- A) Searches crash with IndexError when the probe lands on the misplaced
  element
- B) Searches still work but degrade to O(n) as the algorithm falls back to
  scanning
- C) Every search now fails, making the corruption obvious immediately
- D) Some present values become unfindable (search returns "absent") while
  other searches still succeed — silent, input-dependent wrongness

### Answer

D

### Why

Binary search's discard step trusts the ordering: probing 90 at mid tells it
40 must lie left of it, and the true 40 (right of the 90) is discarded
unexamined — here `bsearch` returns −1 for a value that is present, while
searches whose probes avoid the bad region (e.g. 20) still succeed. Partial,
silent failure is why "is the input actually sorted?" is the first question
in any binary-search bug hunt.

### Why not

- A) All indices stay in bounds; the pointers converge normally — on wrong
  regions.
- B) Binary search has no scan fallback; it confidently halves based on a
  broken invariant.
- C) Total failure would be *kind*; most probe paths never touch the
  misplaced element, so most searches keep working.

## algorithms-L2-01-binary-search-q08

```yaml
id: algorithms-L2-01-binary-search-q08
format: order-steps
difficulty: 3
tags: [lower-bound, trace, half-open]
source: https://cp-algorithms.com/num_methods/binary_search.html
last-verified: 2026-09-26
status: verified
```

### Stem

Trace `lower_bound(a, 5)` on `a = [1, 3, 5, 7]` using the half-open [lo, hi)
form (`while lo < hi`, `a[mid] < x → lo = mid+1`, else `hi = mid`). Put the
steps in execution order.

### Steps

- A) mid = 2: a[2] = 5, not < 5 → hi = 2
- B) mid = 1: a[1] = 3 < 5 → lo = 2
- C) lo == hi == 2 — loop exits, return 2
- D) Initialize lo = 0, hi = 4

### Answer

D, A, B, C

### Why

The half-open invariant keeps the answer inside [lo, hi): probing 5 at mid=2
can't exclude index 2 (it may *be* the first ≥ 5), so hi = mid; probing 3
proves indices ≤ 1 are too small, so lo = 2. The pointers meet exactly at the
first element ≥ 5 — index 2.

## algorithms-L2-01-binary-search-q09

```yaml
id: algorithms-L2-01-binary-search-q09
format: predict-output
difficulty: 3
tags: [go, sort-search, predicate]
source: https://pkg.go.dev/sort
last-verified: 2026-09-26
status: verified
```

### Stem

What does this Go program print?

### Code

```go
package main

import (
    "fmt"
    "sort"
)

func main() {
    a := []int{1, 3, 5, 7, 9}
    i := sort.Search(len(a), func(i int) bool { return a[i] >= 6 })
    fmt.Println(i)
}
```

### Answer

`3`

### Why

`sort.Search` "uses binary search to find and return the smallest index i in
[0, n) at which f(i) is true" (pkg.go.dev/sort). The predicate `a[i] >= 6`
is false for 1, 3, 5 and true from 7 on, so the first true index is 3. Note
it returns an insertion point, not a "found" flag — if no element satisfies
f, it returns n.

## algorithms-L2-01-binary-search-q10

```yaml
id: algorithms-L2-01-binary-search-q10
format: mcq
difficulty: 3
tags: [bisect, insort, big-o]
source: https://docs.python.org/3/library/bisect.html
last-verified: 2026-09-26
status: verified
```

### Stem

`bisect.insort(a, x)` keeps a Python list sorted as items arrive. What is the
cost of one `insort` call on a list of n elements?

### Options

- A) O(n) — the position is found in O(log n), but inserting shifts elements
- B) O(n log n) — it re-sorts the list after inserting
- C) O(1) amortized — like append, thanks to over-allocation
- D) O(log n) — both the search and the insertion are logarithmic, like a
  balanced tree

### Answer

A

### Why

The bisect docs warn exactly this: "the O(log n) search is dominated by the
slow O(n) insertion step." A sorted *array* can locate fast but must shift to
make room. For heavy insert workloads where you only ever need the smallest
item, a heap gives O(log n) true insertion.

### Why not

- B) insort never re-sorts — it exploits (and preserves) existing order by
  construction.
- C) Amortized O(1) applies only to appends at the end; insort writes into
  the middle.
- D) Logarithmic insertion into an ordered structure needs a tree/skip list —
  a flat array physically cannot avoid the shift.

## algorithms-L2-01-binary-search-q11

```yaml
id: algorithms-L2-01-binary-search-q11
format: mcq
difficulty: 2
tags: [binary-search, boundary-update]
source: https://cp-algorithms.com/num_methods/binary_search.html
last-verified: 2026-09-26
status: verified
```

### Stem

In the closed-interval binary search (`hi = len(a) - 1`, loop
`while lo <= hi`), the probe finds `a[mid] < x`. What is the correct update?

### Options

- A) `lo = mid + 1`
- B) `hi = mid`
- C) `hi = mid - 1`
- D) `lo = mid`

### Answer

A

### Why

`a[mid] < x` proves mid itself cannot hold x, so the surviving range is
[mid+1, hi] — the update must both discard mid (progress) and keep every
possible location (correctness). Excluding the probed index is what
guarantees the interval strictly shrinks each iteration.

### Why not

- B) Pulls the upper boundary down although x lies above mid, and in a
  closed interval keeps the disproven mid reachable.
- C) Moves the wrong boundary: it discards the half where x actually lives.
- D) Keeps mid in range: sound but non-shrinking — the closed-interval twin
  of the classic infinite-loop bug.

## algorithms-L2-01-binary-search-q12

```yaml
id: algorithms-L2-01-binary-search-q12
format: predict-output
difficulty: 3
tags: [bisect, duplicates, trace]
source: https://docs.python.org/3/library/bisect.html
last-verified: 2026-09-26
status: verified
```

### Stem

What does this program print?

### Code

```python
import bisect

a = [1, 3, 3, 5]
print(bisect.bisect_left(a, 3), bisect.bisect_right(a, 3))
```

### Answer

`1 3`

### Why

For duplicated keys the two functions bracket the run: `bisect_left` returns
the index of the first 3 (position 1), `bisect_right` the slot just past the
last 3 (position 3). Their difference, 3 − 1 = 2, counts the occurrences —
the standard O(log n) "count values equal to k" trick.
