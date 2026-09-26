---
lesson: algorithms-L1-05-stacks-queues
title: Stacks & queues
skill: algorithms
track: linked-hash-structures
level: L1
status: verified
version-pin: "none (timeless; snippets Python 3.12)"
question-count: 12
updated: 2026-09-26
---

## algorithms-L1-05-stacks-queues-q01

```yaml
id: algorithms-L1-05-stacks-queues-q01
format: mcq
difficulty: 1
tags: [stack, lifo]
source: https://en.wikipedia.org/wiki/Stack_(abstract_data_type)
last-verified: 2026-09-26
status: verified
```

### Stem

Elements are removed from a stack in which order relative to their insertion?

### Options

- A) Smallest first — elements pop in ascending order
- B) Last in, first out — the most recently pushed element pops first
- C) First in, first out — the oldest element pops first, like a checkout
  line
- D) Random — pop order is unspecified

### Answer

B

### Why

A stack exposes one end (the top): push and pop both operate there, so the
newest element is the first one back out (LIFO). That single-ended discipline
is what makes stacks the natural fit for nesting — call frames, undo,
matching brackets.

### Why not

- A) Ordered removal is a *priority queue/heap* property, which pays O(log n)
  for it.
- C) FIFO is the *queue* contract — the classic stack/queue swap.
- D) Pop order is fully determined by push order; nothing is random.

## algorithms-L1-05-stacks-queues-q02

```yaml
id: algorithms-L1-05-stacks-queues-q02
format: predict-output
difficulty: 1
tags: [stack, trace]
source: https://docs.python.org/3/tutorial/datastructures.html
last-verified: 2026-09-26
status: verified
```

### Stem

What does this program print?

### Code

```python
stack = []
for x in [1, 2, 3]:
    stack.append(x)
stack.pop()
stack.append(4)
print(stack)
```

### Answer

`[1, 2, 4]`

### Why

`append`/`pop` on a Python list operate at the right end — the stack top.
Pushing 1, 2, 3 then popping removes 3 (last in, first out); pushing 4 puts
it on the new top, leaving [1, 2, 4].

## algorithms-L1-05-stacks-queues-q03

```yaml
id: algorithms-L1-05-stacks-queues-q03
format: mcq
difficulty: 2
tags: [queue, deque, big-o]
source: https://docs.python.org/3/library/collections.html
last-verified: 2026-09-26
status: verified
```

### Stem

Why is `collections.deque` preferred over a plain list for a FIFO queue in
Python?

### Options

- A) Dequeuing from a list front with `pop(0)` shifts every remaining element
  — O(n) — while `deque.popleft()` is O(1)
- B) `pop(0)` on a list raises an error, so lists can't dequeue at all
- C) Lists are not thread-safe for appends, deques are the only safe option
- D) Lists have a fixed maximum size, deques grow without bound

### Answer

A

### Why

The collections docs are explicit: lists "incur O(n) memory movement costs
for `pop(0)` and `insert(0, v)`", while deques support "appends and pops from
either side... with approximately the same O(1) performance". Processing n
items through a list-based queue costs O(n²); through a deque, O(n).

### Why not

- B) `pop(0)` is perfectly legal — that's the trap; it works correctly and
  slowly.
- C) List appends are actually atomic under the GIL; thread-safety is a
  deque marketing point but not the asymptotic reason, and lists aren't
  disqualified by it.
- D) Python lists grow dynamically; there is no fixed cap (deques are the
  ones that *can* take a `maxlen`).

## algorithms-L1-05-stacks-queues-q04

```yaml
id: algorithms-L1-05-stacks-queues-q04
format: predict-output
difficulty: 1
tags: [deque, fifo, trace]
source: https://docs.python.org/3/library/collections.html
last-verified: 2026-09-26
status: verified
```

### Stem

What does this program print?

### Code

```python
from collections import deque

q = deque([1, 2, 3])
q.append(4)
q.popleft()
q.popleft()
print(list(q))
```

### Answer

`[3, 4]`

### Why

`append` enqueues at the right, `popleft` dequeues at the left — FIFO. The
two oldest elements (1, then 2) leave first, so 3 and the newly enqueued 4
remain, in arrival order.

## algorithms-L1-05-stacks-queues-q05

```yaml
id: algorithms-L1-05-stacks-queues-q05
format: fill-blank
difficulty: 2
tags: [stack, balanced-brackets]
source: https://en.wikipedia.org/wiki/Stack_(abstract_data_type)
last-verified: 2026-09-26
status: verified
```

### Stem

Complete the balanced-brackets checker: on a closer, the *most recent* opener
must match.

### Code

```python
def balanced(s):
    stack = []
    pairs = {")": "(", "]": "[", "}": "{"}
    for ch in s:
        if ch in "([{":
            stack.append(ch)
        elif ch in pairs:
            if not stack or stack.____ != pairs[ch]:
                return False
    return not stack
```

### Answer

`pop()` — accepted variants: `pop( )`

### Why

Bracket nesting is LIFO: the closer must match the most recently opened,
still-unclosed bracket — exactly what `pop()` removes and returns. Peeking
(`stack[-1]`) without removing would leave the matched opener on the stack
and corrupt later matches.

## algorithms-L1-05-stacks-queues-q06

```yaml
id: algorithms-L1-05-stacks-queues-q06
format: debug-snippet
difficulty: 2
tags: [balanced-brackets, edge-case]
source: https://en.wikipedia.org/wiki/Stack_(abstract_data_type)
last-verified: 2026-09-26
status: verified
```

### Stem

This checker correctly rejects `"(]"` and accepts `"()[]"` — but it accepts
`"((("`. What is the flaw?

### Code

```python
def balanced(s):
    stack = []
    pairs = {")": "(", "]": "[", "}": "{"}
    for ch in s:
        if ch in "([{":
            stack.append(ch)
        elif ch in pairs:
            if not stack or stack.pop() != pairs[ch]:
                return False
    return True
```

### Options

- A) `stack.pop()` on an empty stack raises IndexError before the check runs
- B) It only fails on bad *closers*; leftover unclosed openers survive to the
  end — fix: `return not stack`
- C) Characters other than brackets corrupt the stack
- D) The `pairs` dict maps closers to openers, which inverts every comparison
  against the popped opener in the loop

### Answer

B

### Why

The loop can only return False when a closer arrives; input that simply never
closes its brackets sails through and hits `return True`. A balanced string
must also end with an *empty* stack, so the final line has to assert that:
`return not stack`.

### Why not

- A) The `not stack or ...` short-circuit guards the pop; an empty stack
  returns False before popping.
- C) Non-bracket characters match neither branch and are skipped — they never
  touch the stack.
- D) Closer→opener is the correct mapping direction: we look up what the
  arriving closer requires and compare with the popped opener.

## algorithms-L1-05-stacks-queues-q07

```yaml
id: algorithms-L1-05-stacks-queues-q07
format: mcq
difficulty: 1
tags: [deque, big-o]
source: https://docs.python.org/3/library/collections.html
last-verified: 2026-09-26
status: verified
```

### Stem

What is the time complexity of `deque.append(x)` and `deque.popleft()` on a
`collections.deque` of n elements?

### Options

- A) append O(n), popleft O(1)
- B) Both O(log n)
- C) Both O(1)
- D) append O(1), popleft O(n)

### Answer

C

### Why

The deque docs guarantee "appends and pops from either side of the deque with
approximately the same O(1) performance in either direction" — that
both-ends guarantee is the type's entire reason to exist. (Its trade-off:
indexed access in the *middle* degrades to O(n).)

### Why not

- A) No common structure is cheap at the front but linear at the back;
  this reverses the list's actual weakness.
- B) O(log n) ends belong to heaps/balanced trees; a deque of linked blocks
  needs no descent.
- D) popleft O(n) describes `list.pop(0)` — the structure deque replaces.

## algorithms-L1-05-stacks-queues-q08

```yaml
id: algorithms-L1-05-stacks-queues-q08
format: order-steps
difficulty: 2
tags: [postfix, stack, trace]
source: https://en.wikipedia.org/wiki/Reverse_Polish_notation
last-verified: 2026-09-26
status: verified
```

### Stem

Evaluate the postfix expression `3 4 + 2 *` with a stack. Put the steps in
execution order.

### Steps

- A) Read `*`: pop 2 and 7, push 7 × 2 = 14
- B) Read `3`: push 3
- C) Read `+`: pop 4 and 3, push 3 + 4 = 7
- D) Read `2`: push 2
- E) Read `4`: push 4

### Answer

B, E, C, D, A

### Why

Postfix evaluation is pure stack discipline: operands are pushed; each
operator pops its two most recent operands, applies, and pushes the result.
The final stack holds one value, 14 — equivalent to (3 + 4) × 2, with no
parentheses or precedence rules needed.

## algorithms-L1-05-stacks-queues-q09

```yaml
id: algorithms-L1-05-stacks-queues-q09
format: what-breaks
difficulty: 2
tags: [queue, list-pop0, performance]
source: https://docs.python.org/3/library/collections.html
last-verified: 2026-09-26
status: verified
```

### Stem

A job worker processes a large in-memory queue. Someone swaps the
`collections.deque` for a plain list "to drop the import", keeping the same
enqueue/dequeue call pattern. What happens as the queue length n grows?

### Scenario

```python
queue = []                # was: deque()
queue.append(job)         # enqueue (unchanged behavior)
job = queue.pop(0)        # was: queue.popleft()
```

### Options

- A) Results stay correct, but each dequeue shifts all remaining elements —
  O(n) per pop, O(n²) to drain the queue — so throughput collapses at scale
- B) Jobs begin to process in LIFO order, breaking fairness
- C) Memory usage doubles because lists store both ends
- D) `pop(0)` intermittently raises IndexError under load

### Answer

A

### Why

`list.pop(0)` is functionally identical to `popleft` but costs O(n) memory
movement per call (collections docs) — every remaining element shifts left
one slot. Draining n jobs costs 1 + 2 + … + n ∈ O(n²). It's the worst kind of
regression: correct in tests, catastrophic on production-sized queues.

### Why not

- B) `pop(0)` still removes the *front* element; ordering (and fairness) is
  preserved — only speed breaks.
- C) Lists store one contiguous buffer; there is no doubling — the cost is
  time, not space.
- D) IndexError only occurs on an *empty* list, same as popping an empty
  deque; load doesn't change that.

## algorithms-L1-05-stacks-queues-q10

```yaml
id: algorithms-L1-05-stacks-queues-q10
format: mcq
difficulty: 1
tags: [stack, applications]
source: https://en.wikipedia.org/wiki/Stack_(abstract_data_type)
last-verified: 2026-09-26
status: verified
```

### Stem

An editor needs an undo feature: each action is recorded, and undo reverts
the *most recent* action first. Which data structure fits the access pattern
directly?

### Options

- A) Sorted array
- B) Hash map
- C) Queue
- D) Stack

### Answer

D

### Why

Undo is LIFO by definition — the last action performed is the first undone —
which is exactly a stack's push (record action) and pop (undo). The same
shape underlies back-buttons and call-stack unwinding.

### Why not

- A) Sorted order is irrelevant to recency; maintaining it costs extra for
  nothing.
- B) A hash map has no notion of "most recent"; it answers by key, not by
  order.
- C) A queue would undo the *oldest* action first — the reverse of what users
  expect.

## algorithms-L1-05-stacks-queues-q11

```yaml
id: algorithms-L1-05-stacks-queues-q11
format: predict-output
difficulty: 2
tags: [deque, both-ends, trace]
source: https://docs.python.org/3/library/collections.html
last-verified: 2026-09-26
status: verified
```

### Stem

What does this program print?

### Code

```python
from collections import deque

q = deque([1, 2, 3, 4])
a = q.popleft()
b = q.pop()
print(a, b, list(q))
```

### Answer

`1 4 [2, 3]`

### Why

A deque is double-ended: `popleft` takes from the front (1), `pop` from the
back (4), both O(1). The middle [2, 3] remains. Mixing the two is how a deque
serves as stack, queue, or both at once.

## algorithms-L1-05-stacks-queues-q12

```yaml
id: algorithms-L1-05-stacks-queues-q12
format: mcq
difficulty: 2
tags: [stack, python-list, big-o]
source: https://docs.python.org/3/tutorial/datastructures.html
last-verified: 2026-09-26
status: verified
```

### Stem

To use a plain Python list as an *efficient* stack, which pair of operations
should implement push and pop?

### Options

- A) `insert(0, x)` and `pop()` — push left, pop right
- B) `append(x)` and `pop(0)` — push right, pop left
- C) `insert(0, x)` and `pop(0)` — both act on the left end
- D) `append(x)` and `pop()` — both act on the right end

### Answer

D

### Why

The Python tutorial's "using lists as stacks" pattern: the right end is where
lists are cheap — `append` and `pop()` are O(1) amortized, and both touching
the same end gives LIFO. The left end forces O(n) shifts.

### Why not

- A) Also opposite ends (FIFO semantics, reversed), with the O(n) cost moved
  to push.
- B) Opposite ends makes it a *queue* (FIFO), not a stack — and a slow one.
- C) LIFO order is preserved, but *every* operation shifts the whole array —
  O(n) each for no benefit.
