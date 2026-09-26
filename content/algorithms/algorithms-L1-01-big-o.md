---
lesson: algorithms-L1-01-big-o
title: Big-O basics
skill: algorithms
track: complexity-analysis
level: L1
status: verified
version-pin: "none (timeless; snippets Python 3.12)"
question-count: 12
updated: 2026-09-26
---

## algorithms-L1-01-big-o-q01

```yaml
id: algorithms-L1-01-big-o-q01
format: mcq
difficulty: 1
tags: [big-o, amortized, python-list]
source: https://wiki.python.org/moin/TimeComplexity
last-verified: 2026-09-26
status: verified
```

### Stem

What is the amortized time complexity of appending one element to the end of a
Python list with `lst.append(x)`?

### Options

- A) O(1)
- B) O(n log n)
- C) O(log n)
- D) O(n)

### Answer

A

### Why

CPython lists are dynamic arrays that over-allocate; most appends write into
spare capacity, and the occasional resize-and-copy cost spreads out so each
append is O(1) amortized (Python wiki TimeComplexity table: append is O(1)
amortized worst case).

### Why not

- B) O(n log n) is a sorting cost; nothing about append compares elements.
- C) O(log n) belongs to tree/heap insertions; dynamic arrays don't rebalance
  anything on append.
- D) O(n) is the cost of a single *resize* event (or of `insert(0, x)`), not
  the amortized per-append cost.

## algorithms-L1-01-big-o-q02

```yaml
id: algorithms-L1-01-big-o-q02
format: mcq
difficulty: 1
tags: [big-o, dominant-term]
source: https://en.wikipedia.org/wiki/Big_O_notation
last-verified: 2026-09-26
status: verified
```

### Stem

A function performs exactly `3n² + 100n + 7` basic operations for input size
`n`. What is its Big-O class?

### Options

- A) O(n² + n)
- B) O(n)
- C) O(n²)
- D) O(3n²)

### Answer

C

### Why

Big-O keeps only the fastest-growing term and drops constant factors: as n
grows, 3n² dominates 100n and 7, and the constant 3 is absorbed by the
definition (∃c: f(n) ≤ c·g(n)).

### Why not

- A) The lower-order n term is dominated by n² and is dropped; keeping it
  mistakes Big-O for an exact operation count.
- B) Picks the term with the big coefficient (100n) instead of the term with
  the higher growth rate — coefficients don't decide asymptotics.
- D) Writing the constant inside O(...) is redundant — O(3n²) is the same set
  as O(n²); the conventional (simplest) form drops the constant.

## algorithms-L1-01-big-o-q03

```yaml
id: algorithms-L1-01-big-o-q03
format: mcq
difficulty: 2
tags: [big-o, nested-loops]
source: https://en.wikipedia.org/wiki/Big_O_notation
last-verified: 2026-09-26
status: verified
```

### Stem

What is the time complexity of this function in terms of `n = len(nums)`?

```python
def has_pair_sum(nums, target):
    for i in range(len(nums)):
        for j in range(len(nums)):
            if i != j and nums[i] + nums[j] == target:
                return True
    return False
```

### Options

- A) O(n log n) worst case
- B) O(n) worst case
- C) O(2n) worst case
- D) O(n²) worst case

### Answer

D

### Why

The inner loop runs n times for each of the n outer iterations, so the worst
case (no pair found, no early return) performs n·n comparisons — O(n²). Early
return can help on lucky inputs but does not change the worst case.

### Why not

- A) O(n log n) would need a sort or a halving structure; there is none here.
- B) Counts only one loop level; nested dependent iteration multiplies, it
  doesn't add.
- C) Treats the two loops as sequential (n + n); they are nested, so the
  counts multiply. O(2n) is also just O(n) written non-canonically.

## algorithms-L1-01-big-o-q04

```yaml
id: algorithms-L1-01-big-o-q04
format: mcq
difficulty: 2
tags: [big-o, logarithmic]
source: https://cp-algorithms.com/num_methods/binary_search.html
last-verified: 2026-09-26
status: verified
```

### Stem

What is the time complexity of this loop in terms of `n`?

```python
def count_halvings(n):
    steps = 0
    while n > 1:
        n = n // 2
        steps += 1
    return steps
```

### Options

- A) O(n/2)
- B) O(log n)
- C) O(√n)
- D) O(n)

### Answer

B

### Why

Each iteration halves n, so the loop runs until n reaches 1 — about log₂(n)
iterations. Repeated halving is the signature of logarithmic complexity, the
same reason binary search is O(log n) (cp-algorithms: taking log₂ of the
range gives h ≈ log₂(R−L) ∈ O(log n)).

### Why not

- A) O(n/2) misreads "divide by two" as "half the iterations of a linear
  loop"; the division compounds every iteration.
- C) O(√n) comes from loops like `while i*i <= n`; halving is much faster
  than that.
- D) O(n) assumes the loop decrements by a constant (`n -= 1`); halving
  shrinks the remaining work geometrically, not linearly.

## algorithms-L1-01-big-o-q05

```yaml
id: algorithms-L1-01-big-o-q05
format: predict-output
difficulty: 1
tags: [logarithmic, trace]
source: https://cp-algorithms.com/num_methods/binary_search.html
last-verified: 2026-09-26
status: verified
```

### Stem

What does this program print?

### Code

```python
n = 16
count = 0
while n > 1:
    n = n // 2
    count += 1
print(count)
```

### Answer

`4`

### Why

16 → 8 → 4 → 2 → 1 is four halvings: count = log₂(16) = 4. This is exactly
how a size-16 search space collapses under binary search — 4 steps, not 8 or
16.

## algorithms-L1-01-big-o-q06

```yaml
id: algorithms-L1-01-big-o-q06
format: fill-blank
difficulty: 2
tags: [big-o, nested-loops, pairs]
source: https://en.wikipedia.org/wiki/Big_O_notation
last-verified: 2026-09-26
status: verified
```

### Stem

Complete the complexity annotation for counting all unordered pairs.

### Code

```python
def total_pairs(items):
    count = 0
    for i in range(len(items)):
        for j in range(i + 1, len(items)):
            count += 1
    return count  # runs in O(____) time for n items
```

### Answer

`n**2` — accepted variants: `n^2`, `n²`, `n*n`

### Why

The loop body executes (n−1) + (n−2) + … + 1 = n(n−1)/2 times. The n²/2 term
dominates and the constant ½ is dropped, so the triangular loop is still
O(n²) — "half of n²" is not a smaller complexity class.

## algorithms-L1-01-big-o-q07

```yaml
id: algorithms-L1-01-big-o-q07
format: what-breaks
difficulty: 2
tags: [set-vs-list, membership, big-o]
source: https://wiki.python.org/moin/TimeComplexity
last-verified: 2026-09-26
status: verified
```

### Stem

A teammate "simplifies" a de-duplication helper by changing `seen = set()` to
`seen = []` (and `seen.add(x)` to `seen.append(x)`). The `if x in seen:` check
stays unchanged. What happens to the function's overall complexity on a list
of n items?

### Scenario

```python
def dedupe(nums):
    seen = []          # was: set()
    out = []
    for x in nums:
        if x in seen:  # unchanged
            continue
        seen.append(x) # was: seen.add(x)
        out.append(x)
    return out
```

### Options

- A) It degrades from O(n) average to O(n²), because `x in list` scans
  linearly while `x in set` is O(1) average
- B) It degrades to O(n log n), because lists fall back to binary search
- C) It stays O(n), because `in` has the same cost on any container
- D) It stays O(n) but uses more memory, because lists store duplicates

### Answer

A

### Why

Membership on a list scans elements one by one — O(n) per check (Python wiki:
`x in s` for list is O(n); for set it is O(1) average). Doing an O(n) check
inside an O(n) loop multiplies to O(n²). The set's hash-based membership is
what kept the original linear.

### Why not

- B) Binary search requires sorted data and is never applied implicitly by
  `in`; lists have no such fallback.
- C) Assumes the `in` operator abstracts away cost; the operator is the same,
  the underlying algorithm (hash probe vs linear scan) is not.
- D) The code never appends a value twice into `seen`, so the list holds
  each distinct value once, as the set did; the regression is time, not
  duplicate storage.

## algorithms-L1-01-big-o-q08

```yaml
id: algorithms-L1-01-big-o-q08
format: predict-output
difficulty: 2
tags: [nested-loops, triangular, trace]
source: https://en.wikipedia.org/wiki/Big_O_notation
last-verified: 2026-09-26
status: verified
```

### Stem

What does this program print?

### Code

```python
total = 0
for i in range(1, 5):
    for j in range(i):
        total += 1
print(total)
```

### Answer

`10`

### Why

The inner loop runs i times for i = 1, 2, 3, 4: 1 + 2 + 3 + 4 = 10. This is
the triangular sum n(n+1)/2 with n = 4 — the iteration pattern behind why
"inner loop depends on outer index" code is still O(n²).

## algorithms-L1-01-big-o-q09

```yaml
id: algorithms-L1-01-big-o-q09
format: predict-output
difficulty: 1
tags: [sequential-loops, trace]
source: https://en.wikipedia.org/wiki/Big_O_notation
last-verified: 2026-09-26
status: verified
```

### Stem

What does this program print?

### Code

```python
def steps(n):
    ops = 0
    for i in range(n):
        ops += 1
    for j in range(n):
        ops += 1
    return ops

print(steps(10))
```

### Answer

`20`

### Why

Two *sequential* loops of n iterations add their counts: n + n = 2n (here 20).
Sequential loops sum — O(n) + O(n) = O(n) — unlike nested loops, which
multiply to O(n²).

## algorithms-L1-01-big-o-q10

```yaml
id: algorithms-L1-01-big-o-q10
format: order-steps
difficulty: 1
tags: [big-o, growth-rates]
source: https://en.wikipedia.org/wiki/Big_O_notation
last-verified: 2026-09-26
status: verified
```

### Stem

Order these complexity classes from slowest-growing (fastest algorithm at
large n) to fastest-growing (slowest algorithm at large n).

### Steps

- A) O(n log n)
- B) O(1)
- C) O(n²)
- D) O(log n)
- E) O(n)

### Answer

B, D, E, A, C

### Why

The canonical ladder is constant < logarithmic < linear < linearithmic <
quadratic. Each step is asymptotically dominated by the next: log n grows
slower than n, and n log n slower than n², for all sufficiently large n.

## algorithms-L1-01-big-o-q11

```yaml
id: algorithms-L1-01-big-o-q11
format: mcq
difficulty: 2
tags: [amortized, dynamic-array]
source: https://wiki.python.org/moin/TimeComplexity
last-verified: 2026-09-26
status: verified
```

### Stem

A Python list append is usually instant, but occasionally one append triggers
a full reallocation that copies all n elements. Which term describes why
append is still considered O(1)?

### Options

- A) Average-case analysis — we assume random inputs make resizes unlikely,
  so the expected cost per append is O(1)
- B) Lazy evaluation — the copy is deferred until the list is read
- C) Best-case analysis — we report the cost when no resize happens
- D) Amortized analysis — the rare O(n) resizes average out to O(1) per append
  over any sequence of appends

### Answer

D

### Why

Geometric over-allocation means a resize copying n elements is followed by
~n cheap appends before the next resize; the total cost of m appends is O(m),
so each append is O(1) *amortized* (the Python wiki TimeComplexity table
lists list append as O(1) in its "Amortized Worst Case" column). It is a guarantee over any sequence, not a
probabilistic assumption.

### Why not

- A) Resizes are triggered deterministically by size, not by input
  distribution; no randomness assumption is involved.
- B) CPython copies eagerly during the resizing append; no read-time deferral
  exists.
- C) Best-case analysis would be an honest label for "usually fast, sometimes
  O(n) per op"; amortized is stronger — the *total* is bounded.

## algorithms-L1-01-big-o-q12

```yaml
id: algorithms-L1-01-big-o-q12
format: debug-snippet
difficulty: 2
tags: [hidden-loop, membership, big-o]
source: https://wiki.python.org/moin/TimeComplexity
last-verified: 2026-09-26
status: verified
```

### Stem

This function is documented as "O(n) single pass", but it is measurably slow
on large inputs. What is the actual flaw?

### Code

```python
def first_duplicate(nums):
    seen = []
    for x in nums:          # documented: O(n) single pass
        if x in seen:
            return x
        seen.append(x)
    return None
```

### Options

- A) Iterating `nums` while appending to `seen` mutates the sequence being
  iterated, which is undefined behavior
- B) `seen.append(x)` reallocates the list on every call, making it O(n²);
  fix: preallocate `seen`
- C) `x in seen` scans the list linearly on every iteration, making the
  worst case O(n²); fix: make `seen` a set
- D) The early `return x` prevents the loop from completing, so results are
  wrong for inputs with multiple duplicates

### Answer

C

### Why

The loop itself is a single pass, but `x in list` is O(n) per check (Python
wiki TimeComplexity), so the hidden inner scan multiplies with the outer loop:
O(n²) worst case. With `seen = set()`, membership is O(1) average and the
function genuinely becomes O(n).

### Why not

- A) The loop iterates `nums` and appends to a *different* list `seen`;
  mutating a separate container during iteration is fine.
- B) Appends are O(1) amortized precisely because reallocation is occasional,
  not per-call; preallocating changes nothing asymptotically.
- D) Returning the *first* duplicate on first sight is the documented
  behavior, not a bug.
