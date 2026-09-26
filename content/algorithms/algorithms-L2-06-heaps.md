---
lesson: algorithms-L2-06-heaps
title: Heaps & priority queues
skill: algorithms
track: linked-hash-structures
level: L2
status: verified
version-pin: "none (timeless; snippets Python 3.12)"
question-count: 12
updated: 2026-09-26
---

## algorithms-L2-06-heaps-q01

```yaml
id: algorithms-L2-06-heaps-q01
format: mcq
difficulty: 2
tags: [heap-property, min-heap]
source: https://en.wikipedia.org/wiki/Binary_heap
last-verified: 2026-09-26
status: verified
```

### Stem

What ordering guarantee does a binary min-heap provide?

### Options

- A) Every level is sorted left to right, and levels stack smallest-first,
  so a level-order read yields sorted output
- B) Every node's key is ≤ its children's keys, so the minimum is at the
  root; siblings and cousins are unordered
- C) The underlying array is kept fully sorted ascending
- D) Each node's left child is smaller than its right child

### Answer

B

### Why

The heap property is strictly parent-to-child: along any
root-to-leaf path keys are non-decreasing, which pins the global minimum to
the root — and pins nothing else. That deliberate weakness (a *partial*
order) is what makes O(log n) insert and O(n) construction possible; a total
order would cost sorting prices.

### Why not

- A) Levels have no left-to-right guarantee; a node may be larger than a
  node one level deeper in another subtree.
- C) A sorted array is a valid min-heap, but heaps never pay to maintain
  full sortedness — that's the misconception behind "just read the array in
  order".
- D) Left and right children are mutually unordered; only the parent bound
  holds.

## algorithms-L2-06-heaps-q02

```yaml
id: algorithms-L2-06-heaps-q02
format: predict-output
difficulty: 2
tags: [heapq, heappush-heappop, trace]
source: https://docs.python.org/3/library/heapq.html
last-verified: 2026-09-26
status: verified
```

### Stem

What does this program print?

### Code

```python
import heapq

h = []
for x in [5, 1, 4]:
    heapq.heappush(h, x)
print(heapq.heappop(h), heapq.heappop(h))
```

### Answer

`1 4`

### Why

`heapq`'s core functions implement a min-heap (the Python docs: "heap[0] is
the smallest item"), so pops come out in ascending order regardless of push
order: first 1, then 4. Pushed order 5-1-4 only affects the internal array
layout, never the pop sequence.

## algorithms-L2-06-heaps-q03

```yaml
id: algorithms-L2-06-heaps-q03
format: fill-blank
difficulty: 2
tags: [heap-array-layout, child-indices]
source: https://en.wikipedia.org/wiki/Binary_heap
last-verified: 2026-09-26
status: verified
```

### Stem

Fill in the index formula for the right child in a 0-based array-backed
binary heap.

### Code

```python
left = 2 * i + 1
right = ____
```

### Answer

`2 * i + 2` — accepted variants: `2*i + 2`, `2*i+2`, `left + 1`

### Why

Storing a complete binary tree level-by-level in an array puts node i's
children at 2i+1 and 2i+2 (0-based; the 1-based layout uses 2i and
2i+1). The implicit layout is why heaps need no pointers — parent of i is
(i−1)//2, and the whole tree is one contiguous allocation.

## algorithms-L2-06-heaps-q04

```yaml
id: algorithms-L2-06-heaps-q04
format: mcq
difficulty: 2
tags: [heapq, max-heap, negation-trick]
source: https://docs.python.org/3/library/heapq.html
last-verified: 2026-09-26
status: verified
```

### Stem

On Python 3.12 (this lesson's pin), `heapq` only provides min-heap
functions. What is the standard way to use it as a max-heap of numbers?

### Options

- A) Call `heapq._heapify_max` — the supported public max-heap API
- B) Read `heap[-1]`, which is always the maximum of a min-heap
- C) Push negated values and negate again on pop
- D) Pass `reverse=True` to `heappush`

### Answer

C

### Why

Negation reverses the comparison order, so the largest original value
becomes the smallest stored value and surfaces at `heap[0]`. Python 3.14
added public `heapify_max`, `heappush_max` and `heappop_max`; on 3.12 and
3.13, negation is the idiom.

### Why not

- A) On 3.12 the underscore marks it private; it may change without notice
  and has no matching push function.
- B) The last array slot is merely *some* leaf; the maximum can be any leaf,
  not necessarily the final one.
- D) `heappush` accepts no ordering parameter — that keyword belongs to
  `sorted`/`list.sort`.

## algorithms-L2-06-heaps-q05

```yaml
id: algorithms-L2-06-heaps-q05
format: predict-output
difficulty: 2
tags: [heapify, heappop, trace]
source: https://docs.python.org/3/library/heapq.html
last-verified: 2026-09-26
status: verified
```

### Stem

What does this program print?

### Code

```python
import heapq

a = [7, 2, 9, 4]
heapq.heapify(a)
print([heapq.heappop(a) for _ in range(3)])
```

### Answer

`[2, 4, 7]`

### Why

`heapify` rearranges the list into min-heap order in place (in O(n)), and
each `heappop` removes the current minimum: 2, then 4, then 7. Popping
everything from a heap is selection in ascending order — exactly heapsort's
extraction phase.

## algorithms-L2-06-heaps-q06

```yaml
id: algorithms-L2-06-heaps-q06
format: debug-snippet
difficulty: 3
tags: [heap-array-order, second-smallest]
source: https://docs.python.org/3/library/heapq.html
last-verified: 2026-09-26
status: verified
```

### Stem

This code claims to print the second-smallest element, but for the given
input it prints 3 while the second-smallest is 2. What is wrong?

### Code

```python
import heapq

h = [1, 3, 2, 4, 5, 6]
heapq.heapify(h)
print("second smallest:", h[1])   # suspicious
```

### Options

- A) Index 1 is the root's *right* child; the second-smallest is always the
  left child at index 2
- B) The list was already heap-ordered, so `heapify` scrambled it
- C) `heapify` builds a max-heap by default, so `h[1]` is near the large end
- D) Only `h[0]` is guaranteed by the heap property; `h[1]` and `h[2]` are
  merely the root's children in arbitrary relative order — pop once, then
  read `h[0]` (or use `heapq.nsmallest(2, h)`)

### Answer

D

### Why

The heap invariant orders parents against children only: both children of
the root exceed `h[0]`, but nothing orders them against *each other*. Here
the array `[1, 3, 2, 4, 5, 6]` already satisfies the heap property with 3 at
index 1 and 2 at index 2. The second-smallest is the smaller root child —
findable, but only by comparing them or by popping.

### Why not

- A) Exactly backwards-and-still-wrong: neither child index is reliably the
  second-smallest; the answer can sit at index 1 *or* 2.
- B) `heapify` never breaks an already-valid heap — it's idempotent on one.
- C) `heapify` is strictly min-heap; there is no default toggle.

## algorithms-L2-06-heaps-q07

```yaml
id: algorithms-L2-06-heaps-q07
format: what-breaks
difficulty: 3
tags: [priority-update, heap-invariant, lazy-deletion]
source: https://docs.python.org/3/library/heapq.html
last-verified: 2026-09-26
status: verified
```

### Stem

A task scheduler stores `[priority, task]` lists in a `heapq` heap. To
reprioritize a task, a developer finds its entry mid-heap and mutates the
priority in place. What breaks?

### Scenario

```python
entry = next(e for e in heap if e[1] == task_id)
entry[0] = new_priority          # mutate in place, no re-heap
```

### Options

- A) Only performance suffers: pops stay correct but degrade to O(n)
- B) The heap invariant is silently violated at that position; later pops
  can return non-minimum entries — heapq has no decrease-key, so the idiom
  is to push a new entry and mark the old one invalid (lazy deletion)
- C) Nothing breaks, because heappop re-sorts the array before extracting
- D) heapq detects the stale ordering on the next pop and raises
  RuntimeError

### Answer

B

### Why

Sift-up/sift-down run only *during* push and pop; a mid-array mutation
bypasses them, leaving an entry that may now be smaller than its parent (or
larger than its children) with nothing to repair it. Pops then trust a
broken invariant and can surface the wrong minimum — silently. The heapq
docs' priority-queue notes prescribe exactly the lazy pattern: mark the old
entry removed, push a fresh one, and skip marked entries on pop.

### Why not

- A) The failure is wrongness, not slowness; operations keep their O(log n)
  cost while returning bad answers.
- C) heappop does one O(log n) sift, assuming the invariant already holds —
  it never re-sorts.
- D) heapq never validates the invariant; it's plain Python lists with no
  integrity checks.

## algorithms-L2-06-heaps-q08

```yaml
id: algorithms-L2-06-heaps-q08
format: mcq
difficulty: 3
tags: [build-heap, big-o]
source: https://en.wikipedia.org/wiki/Binary_heap
last-verified: 2026-09-26
status: verified
```

### Stem

Building a heap from n unordered elements with `heapify` (bottom-up
BUILD-HEAP) costs O(n). Why is it not O(n log n)?

### Options

- A) Sift-down cost is bounded by node height, and half the nodes are leaves
  with height 0; the sum Σ n/2^(h+1) · O(h) converges to O(n)
- B) The O(n) claim is amortized over later pops; a single heapify in
  isolation still costs O(n log n)
- C) Each of the n sift-downs is O(1) because the array is scanned in order
- D) heapify skips nodes that already satisfy the heap property, and on
  random input that's all but O(n / log n) of them, so only those pay a
  sift-down

### Answer

A

### Why

Bottom-up construction sifts each node down at most its *height*, not the
tree depth. Most nodes sit near the bottom where height is tiny — n/2 leaves
cost nothing, n/4 nodes cost ≤ 1, and the weighted sum telescopes to O(n)
(Wikipedia, Binary heap: O(h) swaps per node, most nodes near the
bottom). The lazy O(n log n) bound charges
every node the full log n and overshoots.

### Why not

- B) The O(n) is a plain worst-case bound on one call — no amortization
  against future operations is involved.
- C) Individual sift-downs near the root genuinely cost O(log n); the win
  is that few nodes are near the root.
- D) The bound is worst-case for *every* input, not a random-input skip
  optimization.

## algorithms-L2-06-heaps-q09

```yaml
id: algorithms-L2-06-heaps-q09
format: order-steps
difficulty: 2
tags: [heappop, sift-down, algorithm-steps]
source: https://en.wikipedia.org/wiki/Binary_heap
last-verified: 2026-09-26
status: verified
```

### Stem

Put the steps of extracting the minimum from a non-trivial array-backed
min-heap in execution order.

### Steps

- A) Move the last array element into the root slot and shrink the array
- B) Save the root element as the result
- C) Return the saved minimum
- D) Sift the new root down: swap with its smaller child until both
  children are ≥ it

### Answer

B, A, D, C

### Why

The last element is the only one whose removal keeps the tree *complete*, so
it gets promoted to the vacated root; sifting it down against the smaller
child restores the heap property along one path in O(log n). Sifting toward
the *larger* child would break the invariant on the other side — the classic
hand-rolled-heap bug.

## algorithms-L2-06-heaps-q10

```yaml
id: algorithms-L2-06-heaps-q10
format: predict-output
difficulty: 2
tags: [heapq, negation-trick, trace]
source: https://docs.python.org/3/library/heapq.html
last-verified: 2026-09-26
status: verified
```

### Stem

What does this program print?

### Code

```python
import heapq

h = []
for x in [3, 8, 5]:
    heapq.heappush(h, -x)
print(-h[0], -heapq.heappop(h))
```

### Answer

`8 8`

### Why

Stored values are −3, −8, −5; the min-heap root is −8, so `-h[0]` is 8, and
the subsequent pop removes that same −8, printing 8 again. Peek and pop see
the same element — the max-heap-by-negation trick at work.

## algorithms-L2-06-heaps-q11

```yaml
id: algorithms-L2-06-heaps-q11
format: mcq
difficulty: 3
tags: [min-heap, find-max, big-o]
source: https://en.wikipedia.org/wiki/Binary_heap
last-verified: 2026-09-26
status: verified
```

### Stem

What does it cost to find the **maximum** element of a binary min-heap with
n elements?

### Options

- A) O(1) — it is always the last element of the array
- B) O(log n) — walk down from the root always taking the larger child; the
  leaf you reach is the maximum
- C) O(n) — the maximum is some leaf, and about half the elements are
  leaves with no order among them
- D) O(log² n) — binary-search each root-to-leaf path

### Answer

C

### Why

The min-heap property pushes large elements *downward* but says nothing
about where among the ⌈n/2⌉ leaves the maximum lands; the leaves are
mutually unordered, so any of them could be it and all must be examined.
Heaps buy fast access to one extreme by giving up everything about the
other.

### Why not

- A) The array's last slot is just the most recently placed leaf — the max
  can be any leaf.
- B) Take-the-larger-child descends one path, but the max needn't lie on
  it; sibling subtrees are unordered against each other.
- D) Paths aren't sorted structures you can binary-search; each leaf still
  needs a look.

## algorithms-L2-06-heaps-q12

```yaml
id: algorithms-L2-06-heaps-q12
format: fill-blank
difficulty: 2
tags: [heapq, heapify, in-place]
source: https://docs.python.org/3/library/heapq.html
last-verified: 2026-09-26
status: verified
```

### Stem

Fill in the heapq function that reorders an existing list into a valid heap,
in place, in linear time.

### Code

```python
import heapq

scores = [9, 4, 7, 1, 8]
heapq.____(scores)
assert scores[0] == 1
```

### Answer

`heapify` — accepted variants: none

### Why

`heapq.heapify(x)` transforms list x into a heap "in-place, in linear time"
(Python docs). Pushing the elements one by one instead would cost
O(n log n) and allocate nothing extra either — heapify is strictly better
when all elements are already at hand.
