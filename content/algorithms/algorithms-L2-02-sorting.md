---
lesson: algorithms-L2-02-sorting
title: Sorting algorithms
skill: algorithms
track: sorting-searching
level: L2
status: verified
version-pin: "none (timeless; snippets Python 3.12, Go 1.27)"
question-count: 12
updated: 2026-09-26
---

## algorithms-L2-02-sorting-q01

```yaml
id: algorithms-L2-02-sorting-q01
format: mcq
difficulty: 2
tags: [stability, sorting]
source: https://docs.python.org/3/howto/sorting.html
last-verified: 2026-09-26
status: verified
```

### Stem

A sorting algorithm is called *stable*. What does that guarantee?

### Options

- A) The sort produces the same result no matter the initial order
- B) The algorithm never allocates extra memory
- C) The worst-case running time equals the average-case running time
- D) Records with equal keys keep their original relative order

### Answer

D

### Why

Stability is about ties: "when multiple records have the same key, their
original order is preserved" (Python Sorting HOWTO). It's what makes
multi-pass sorting work — sort by secondary key first, then by primary key,
and the secondary order survives within each primary group.

### Why not

- A) Any correct sort produces the same *keys* order; stability concerns the
  arrangement of equal-key records, which unstable sorts may permute
  depending on input order.
- B) In-place vs out-of-place is a space property; stable sorts like merge
  sort often use *more* memory.
- C) Predictable running time is a complexity property (e.g. merge sort vs
  quicksort), orthogonal to stability.

## algorithms-L2-02-sorting-q02

```yaml
id: algorithms-L2-02-sorting-q02
format: predict-output
difficulty: 2
tags: [stability, key-function, trace]
source: https://docs.python.org/3/howto/sorting.html
last-verified: 2026-09-26
status: verified
```

### Stem

What does this program print?

### Code

```python
pairs = [("b", 2), ("a", 1), ("c", 2), ("d", 1)]
pairs.sort(key=lambda p: p[1])
print(pairs)
```

### Answer

`[('a', 1), ('d', 1), ('b', 2), ('c', 2)]`

### Why

The sort compares only the numeric second field, and Python's sort is
guaranteed stable — so within the 1-group, ("a",1) stays ahead of ("d",1) as
in the input, and within the 2-group ("b",2) stays ahead of ("c",2). The
letters are never compared at all.

## algorithms-L2-02-sorting-q03

```yaml
id: algorithms-L2-02-sorting-q03
format: mcq
difficulty: 3
tags: [quicksort, worst-case, pivot]
source: https://en.wikipedia.org/wiki/Quicksort
last-verified: 2026-09-26
status: verified
```

### Stem

Classic quicksort with "always pick the first element as pivot" is fed an
already-sorted array of n elements. What running time results, and why?

### Options

- A) O(n log n) — sorted input is quicksort's best case
- B) O(n log² n) — the recursion depth doubles but stays polylogarithmic
  for sorted input of any size
- C) O(n²) — every partition splits off just one element, giving n levels of
  O(n) work
- D) O(n) — the algorithm detects sorted input and stops early

### Answer

C

### Why

On sorted input the first element is the minimum, so each partition produces
an empty left side and an (n−1)-element right side: recursion depth n with
linear partitioning per level — the classic O(n²) degenerate case (Wikipedia,
Quicksort: worst case O(n²)). Randomized or median-of-three pivot selection
exists precisely to dodge this.

### Why not

- A) Sorted input is the *worst* case for naive-pivot quicksort — the
  balanced-split assumption behind O(n log n) fails maximally.
- B) There is no mechanism producing a log² factor; the splits are maximally
  unbalanced, hence linear depth.
- D) Plain quicksort has no sortedness check (adaptive sorts like Timsort
  do — a different algorithm family).

## algorithms-L2-02-sorting-q04

```yaml
id: algorithms-L2-02-sorting-q04
format: mcq
difficulty: 2
tags: [merge-sort, worst-case-guarantee]
source: https://en.wikipedia.org/wiki/Merge_sort
last-verified: 2026-09-26
status: verified
```

### Stem

Which classic comparison sort guarantees O(n log n) running time even in the
worst case?

### Options

- A) Insertion sort
- B) Merge sort
- C) Bubble sort
- D) Quicksort (first-element pivot)

### Answer

B

### Why

Merge sort always splits exactly in half and merges in linear time, so the
recurrence T(n) = 2T(n/2) + O(n) resolves to O(n log n) regardless of input
order (Wikipedia, Merge sort). That worst-case guarantee — bought with O(n)
auxiliary space — is why merge-based sorts (including Timsort) back stdlib
implementations.

### Why not

- A) Insertion sort is O(n²) worst case — its niche is small or nearly-sorted
  inputs where it's O(n + inversions).
- C) Bubble sort is O(n²) worst case and dominated by insertion sort in
  practice.
- D) Naive-pivot quicksort degrades to O(n²) on adversarial (e.g. sorted)
  input; only expected time is O(n log n).

## algorithms-L2-02-sorting-q05

```yaml
id: algorithms-L2-02-sorting-q05
format: predict-output
difficulty: 2
tags: [sort-vs-sorted, in-place, trace]
source: https://docs.python.org/3/howto/sorting.html
last-verified: 2026-09-26
status: verified
```

### Stem

What does this program print?

### Code

```python
a = [3, 1, 2]
b = a.sort()
print(a, b)
```

### Answer

`[1, 2, 3] None`

### Why

`list.sort()` sorts in place and returns None (Python's convention for
mutating methods), while the builtin `sorted(a)` returns a new sorted list
and leaves `a` untouched. Assigning the result of `.sort()` is the classic
way to lose your data into a None.

## algorithms-L2-02-sorting-q06

```yaml
id: algorithms-L2-02-sorting-q06
format: debug-snippet
difficulty: 3
tags: [go, sort-slice, stability]
source: https://pkg.go.dev/sort
last-verified: 2026-09-26
status: verified
```

### Stem

This Go handler lists users by age, and the spec requires that users of the
same age appear in signup order (the order of the input slice). QA reports
same-age users coming out of signup order. What is the flaw?

### Code

```go
sort.Slice(users, func(i, j int) bool {
    return users[i].Age < users[j].Age
})
// requirement: equal ages keep signup order
```

### Options

- A) `sort.Slice` is not stable — equal elements may be reordered; fix: use
  `sort.SliceStable` with the same less function
- B) The less function must use `<=` instead of `<` to preserve ties
- C) The slice must be pre-sorted by signup date before calling sort.Slice,
  so same-age users already sit in signup order going in
- D) Ages must be compared as strings for a deterministic order

### Answer

A

### Why

pkg.go.dev/sort states it plainly: "The sort is not guaranteed to be stable:
equal elements may be reversed from their original order." When ties must
keep input order, that guarantee has to be bought explicitly —
`sort.SliceStable` sorts "keeping equal elements in their original order".

### Why not

- B) Using `<=` makes the less function report `less(i,j)` and `less(j,i)`
  both true for ties — an invalid ordering that can produce garbage, not
  stability.
- C) Pre-sorting is exactly what an unstable sort is free to destroy; the
  multi-pass trick only works with stable sorts.
- D) String comparison changes *which* orders are equal (and breaks numeric
  order: "9" > "10"); it does nothing about tie handling.

## algorithms-L2-02-sorting-q07

```yaml
id: algorithms-L2-02-sorting-q07
format: fill-blank
difficulty: 2
tags: [python-sort, descending]
source: https://docs.python.org/3/howto/sorting.html
last-verified: 2026-09-26
status: verified
```

### Stem

Fill the keyword argument so the list sorts in descending order.

### Code

```python
scores = [3, 1, 2]
scores.sort(____=True)
print(scores)   # [3, 2, 1]
```

### Answer

`reverse`

### Why

Both `list.sort` and `sorted` accept `reverse=True`, which sorts as if each
comparison were inverted — and, notably, it is still stable in Python: equal
elements keep their original order rather than being reversed.

## algorithms-L2-02-sorting-q08

```yaml
id: algorithms-L2-02-sorting-q08
format: order-steps
difficulty: 2
tags: [merge-sort, trace]
source: https://en.wikipedia.org/wiki/Merge_sort
last-verified: 2026-09-26
status: verified
```

### Stem

Put the phases of merge-sorting `[5, 2, 4, 1]` in order.

### Steps

- A) Recursively sort each half: [5,2] → [2,5] and [4,1] → [1,4]
- B) Merging finishes, producing [1, 2, 4, 5]
- C) Split the array into halves [5,2] and [4,1]
- D) Begin merging the sorted halves: compare heads 2 vs 1, emit 1

### Answer

C, A, D, B

### Why

Merge sort is divide (split), conquer (sort each half recursively), combine
(linear merge of two sorted sequences by repeatedly taking the smaller head).
The merge's head-vs-head comparisons are where all inter-half ordering work
happens.

## algorithms-L2-02-sorting-q09

```yaml
id: algorithms-L2-02-sorting-q09
format: mcq
difficulty: 3
tags: [timsort, adaptive, runs]
source: https://docs.python.org/3/howto/sorting.html
last-verified: 2026-09-26
status: verified
```

### Stem

Sorting an already-sorted million-element list in Python finishes far faster
than sorting a shuffled one. Which property of the underlying algorithm
explains this?

### Options

- A) Sorted data produces fewer hash collisions during comparison
- B) The comparison operator short-circuits on ordered input, halving work
- C) CPython caches the result of the previous sort and detects the repeat by
  comparing the list against the cached copy
- D) Timsort is adaptive — it detects existing sorted runs and exploits them,
  approaching O(n) on ordered data

### Answer

D

### Why

The Sorting HOWTO notes "the Timsort algorithm used in Python does multiple
sorts efficiently because it can take advantage of any ordering already
present in a dataset." Timsort scans for pre-existing runs and merges them;
a fully sorted input is one giant run — nearly a single verification pass.

### Why not

- A) Sorting uses comparisons, not hashing — collisions play no role.
- B) Individual comparisons cost the same either way; the win is doing
  *fewer* of them thanks to run detection, an algorithm-level property.
- C) No result caching exists; each sort call examines the actual list.

## algorithms-L2-02-sorting-q10

```yaml
id: algorithms-L2-02-sorting-q10
format: what-breaks
difficulty: 3
tags: [nan, transitivity, go]
source: https://pkg.go.dev/sort
last-verified: 2026-09-26
status: verified
```

### Stem

A Go service sorts measurement values with
`sort.Slice(vals, func(i, j int) bool { return vals[i] < vals[j] })`. One
upstream sensor starts emitting `NaN`. What happens to the sort?

### Scenario

```go
vals := []float64{3.0, math.NaN(), 1.0, 2.0}
sort.Slice(vals, func(i, j int) bool { return vals[i] < vals[j] })
```

### Options

- A) sort.Slice panics with a "comparison failed" runtime error
- B) The output can be silently mis-sorted — `<` on NaN violates the
  transitive-ordering requirement (NaN compares false against everything), so
  the sort's contract is broken
- C) The sort loops forever trying to place the NaN
- D) NaN values are automatically moved to the end and the rest sorts
  correctly

### Answer

B

### Why

The sort package requires the less function to describe a strict weak
ordering, and its docs call out that floating-point comparison "is not a
strict weak ordering when not-a-number (NaN) values are involved". With the
contract violated, the algorithm's discards are unsound and the result is
undefined — on go1.27.1 this exact input comes back as `[3 NaN 1 2]`, with
no error raised. The documented
remedy is a NaN-aware comparator (e.g. ordering NaNs first via `x < y ||
(math.IsNaN(x) && !math.IsNaN(y))`).

### Why not

- A) Go's sort never validates the comparator; garbage in, garbage out,
  silently.
- C) The algorithms are structurally terminating (index-driven loops); the
  failure is a wrong *result*, not a hang.
- D) NaN-last is a behavior you must code deliberately; nothing automatic
  exists.

## algorithms-L2-02-sorting-q11

```yaml
id: algorithms-L2-02-sorting-q11
format: predict-output
difficulty: 2
tags: [key-function, sorted, trace]
source: https://docs.python.org/3/howto/sorting.html
last-verified: 2026-09-26
status: verified
```

### Stem

What does this program print?

### Code

```python
words = ["kiwi", "fig", "banana"]
print(sorted(words, key=len))
```

### Answer

`['fig', 'kiwi', 'banana']`

### Why

`key=len` sorts by each word's length (3, 4, 6), computing the key exactly
once per record (Sorting HOWTO) and never comparing the strings themselves.
`sorted` returns a new list; `words` is unchanged.

## algorithms-L2-02-sorting-q12

```yaml
id: algorithms-L2-02-sorting-q12
format: mcq
difficulty: 3
tags: [comparison-sort, lower-bound]
source: https://en.wikipedia.org/wiki/Comparison_sort
last-verified: 2026-09-26
status: verified
```

### Stem

Why can no *comparison-based* sort beat O(n log n) comparisons in the worst
case?

### Options

- A) A comparison sort must distinguish all n! input orderings, and a binary
  decision tree needs depth ≥ log₂(n!) ≈ n log n to have n! leaves
- B) Because reading the input alone costs O(n log n)
- C) Comparison sorts can beat it — counting sort runs in O(n + k)
- D) Because merging two sorted halves fundamentally costs O(n)

### Answer

A

### Why

Each comparison yields one bit, splitting the space of consistent input
permutations in two; distinguishing all n! permutations needs at least
log₂(n!) = Θ(n log n) comparisons (the information-theoretic lower bound,
Wikipedia: Comparison sort). Counting/radix sorts sidestep it only by
extracting more than one bit per operation from key *values* — they are not
comparison sorts.

### Why not

- B) Reading input is O(n); the log factor comes from decision-making, not
  I/O.
- C) Counting sort is real but non-comparison — it indexes by key value, so
  the bound (which is specifically about comparison sorts) doesn't apply.
- D) Merge cost explains merge sort's own complexity, not a bound on every
  possible comparison algorithm.
