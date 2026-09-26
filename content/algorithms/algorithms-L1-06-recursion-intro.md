---
lesson: algorithms-L1-06-recursion-intro
title: Recursion intro
skill: algorithms
track: complexity-analysis
level: L1
status: verified
version-pin: "none (timeless; snippets Python 3.12)"
question-count: 12
updated: 2026-09-26
---

## algorithms-L1-06-recursion-intro-q01

```yaml
id: algorithms-L1-06-recursion-intro-q01
format: mcq
difficulty: 1
tags: [recursion, base-case]
source: https://en.wikipedia.org/wiki/Recursion_(computer_science)
last-verified: 2026-09-26
status: verified
```

### Stem

Which two ingredients must every terminating recursive function have?

### Options

- A) A loop guard and a global visited flag
- B) A helper function and an accumulator parameter that carries the partial
  result down each call
- C) A memoization cache and a depth counter
- D) A base case that returns without recursing, and calls that move
  strictly toward it

### Answer

D

### Why

Termination needs an anchor (the base case) and guaranteed progress (each
call handles a strictly smaller subproblem). Remove either and the recursion
never bottoms out — the definitional structure of recursive algorithms.

### Why not

- A) Loop guards and visited flags belong to iteration and graph traversal;
  simple structural recursion (factorial, list sum) needs neither.
- B) Accumulators are a *style* (tail-form recursion), not a requirement —
  plain `n * fact(n-1)` has neither.
- C) Memoization is a performance optimization; correctness and termination
  don't depend on it.

## algorithms-L1-06-recursion-intro-q02

```yaml
id: algorithms-L1-06-recursion-intro-q02
format: predict-output
difficulty: 1
tags: [factorial, trace]
source: https://en.wikipedia.org/wiki/Recursion_(computer_science)
last-verified: 2026-09-26
status: verified
```

### Stem

What does this program print?

### Code

```python
def fact(n):
    if n <= 1:
        return 1
    return n * fact(n - 1)

print(fact(4))
```

### Answer

`24`

### Why

fact(4) = 4 × fact(3) = 4 × 3 × fact(2) = 4 × 3 × 2 × fact(1) = 4 × 3 × 2 × 1
= 24. Each call suspends at the multiplication until the base case returns,
then the results multiply on the way back up the call stack.

## algorithms-L1-06-recursion-intro-q03

```yaml
id: algorithms-L1-06-recursion-intro-q03
format: debug-snippet
difficulty: 1
tags: [base-case, recursion-error]
source: https://docs.python.org/3/library/exceptions.html#RecursionError
last-verified: 2026-09-26
status: verified
```

### Stem

Calling `countdown(3)` prints 3, 2, 1, 0, −1, −2 … and then crashes. What is
the diagnosis?

### Code

```python
def countdown(n):
    print(n)
    countdown(n - 1)
```

### Options

- A) `countdown(n - 1)` should be `countdown(n + 1)` to move toward the base
  case
- B) The result of the recursive call must be returned, otherwise the stack
  can't unwind and each frame stays pinned
- C) `print` inside recursion overflows the output buffer, not the stack
- D) There is no base case, so recursion runs past 0 until Python raises
  RecursionError; fix: `if n < 0: return`

### Answer

D

### Why

Every call unconditionally recurses, so nothing ever stops the descent; the
call stack grows until the interpreter's recursion limit is exceeded and
RecursionError ("maximum recursion depth exceeded") is raised. A base case
that returns before recursing is the fix.

### Why not

- A) `n - 1` is the correct direction for a countdown; incrementing would
  recurse away from any sensible stop just the same.
- B) `countdown` produces no value; returning the call is irrelevant to
  termination — void recursion unwinds fine once a base case exists.
- C) The crash is stack growth (one frame per call), not stdout; the
  exception name says so.

## algorithms-L1-06-recursion-intro-q04

```yaml
id: algorithms-L1-06-recursion-intro-q04
format: mcq
difficulty: 2
tags: [fibonacci, exponential, big-o]
source: https://en.wikipedia.org/wiki/Recursion_(computer_science)
last-verified: 2026-09-26
status: verified
```

### Stem

What is the time complexity of the naive recursive Fibonacci?

```python
def fib(n):
    if n < 2:
        return n
    return fib(n - 1) + fib(n - 2)
```

### Options

- A) O(n log n), because the input shrinks on every call
- B) O(n), because there are only n distinct inputs
- C) Exponential — O(2ⁿ)-class, because each call spawns two more and
  subproblems are recomputed over and over
- D) O(n²), because there are two recursive calls per level

### Answer

C

### Why

The call tree branches in two at every non-base node, and identical
subproblems (fib(n−2), fib(n−3)…) are recomputed exponentially many times —
the count of calls itself grows like the Fibonacci sequence, which is
exponential in n. Caching results (memoization) collapses it to O(n) — the
gateway observation to dynamic programming.

### Why not

- A) The input shrinks by 1 or 2, not by half — no log factor ever appears.
- B) There are only n distinct *subproblems*, but the naive version doesn't
  reuse them; O(n) is what memoization achieves, not the naive cost.
- D) "Two calls per level" doesn't square the work — it *doubles* it per
  level, which compounds to exponential.

## algorithms-L1-06-recursion-intro-q05

```yaml
id: algorithms-L1-06-recursion-intro-q05
format: predict-output
difficulty: 2
tags: [call-stack, unwinding, trace]
source: https://en.wikipedia.org/wiki/Recursion_(computer_science)
last-verified: 2026-09-26
status: verified
```

### Stem

What does this program print?

### Code

```python
def f(n):
    if n == 0:
        return
    print(n, end=" ")
    f(n - 1)
    print(n, end=" ")

f(3)
```

### Answer

`3 2 1 1 2 3 ` (trailing space; i.e. the sequence 3 2 1 1 2 3)

### Why

Code *before* the recursive call runs on the way down (3, 2, 1); code *after*
it runs as each suspended frame resumes on the way back up (1, 2, 3). The
mirror shape is the call stack made visible — the same before/after split
distinguishes preorder from postorder work in tree recursion.

## algorithms-L1-06-recursion-intro-q06

```yaml
id: algorithms-L1-06-recursion-intro-q06
format: fill-blank
difficulty: 1
tags: [recursion, list-sum]
source: https://en.wikipedia.org/wiki/Recursion_(computer_science)
last-verified: 2026-09-26
status: verified
```

### Stem

Complete the recursive list sum so each call handles a strictly smaller
list.

### Code

```python
def total(nums):
    if not nums:
        return 0
    return nums[0] + total(____)
```

### Answer

`nums[1:]`

### Why

The recursion peels off the head and delegates the *rest* of the list; each
call's argument is one element shorter, guaranteeing arrival at the empty
base case. (Note the hidden cost: slicing copies, making this O(n²) overall —
fine for learning, replaced by an index parameter in production.)

## algorithms-L1-06-recursion-intro-q07

```yaml
id: algorithms-L1-06-recursion-intro-q07
format: mcq
difficulty: 2
tags: [call-stack, space-complexity]
source: https://en.wikipedia.org/wiki/Recursion_(computer_science)
last-verified: 2026-09-26
status: verified
```

### Stem

`fact(n)` recurses n levels deep with O(1) local data per call. What is its
space complexity, and why?

### Options

- A) O(n) — each active call holds a stack frame until the base case returns
- B) O(n²) — every frame copies all frames below it
- C) O(log n) — the interpreter compresses idle frames that are only waiting
  on a return value
- D) O(1) — recursion reuses a single stack frame

### Answer

A

### Why

When fact(n) calls fact(n−1), the caller's frame stays alive waiting to do
its multiplication; at the deepest point n frames coexist. Recursion depth ×
per-frame size is the space bill — the cost that iteration (or true
tail-call elimination, which CPython does not perform) avoids.

### Why not

- B) Frames don't copy each other; they stack — linear, not quadratic.
- C) No mainstream runtime compresses stack frames; log-depth comes from
  halving recursions (binary search), not from the runtime.
- D) Frame reuse is tail-call optimization; `n * fact(n-1)` isn't even a tail
  call (the multiply happens after the return), and CPython wouldn't
  eliminate it anyway.

## algorithms-L1-06-recursion-intro-q08

```yaml
id: algorithms-L1-06-recursion-intro-q08
format: order-steps
difficulty: 1
tags: [call-stack, factorial, trace]
source: https://en.wikipedia.org/wiki/Recursion_(computer_science)
last-verified: 2026-09-26
status: verified
```

### Stem

Put the events of evaluating `fact(3)` (with base case `n <= 1: return 1`) in
chronological order.

### Steps

- A) fact(1) hits the base case and returns 1
- B) fact(3) is called and suspends at `3 * fact(2)`
- C) fact(2) resumes and returns 2 × 1 = 2
- D) fact(2) is called and suspends at `2 * fact(1)`
- E) fact(3) resumes and returns 3 × 2 = 6

### Answer

B, D, A, C, E

### Why

Calls descend (3 → 2 → 1) with each frame suspended at its multiplication,
then results ascend in reverse order as frames resume. Deepest call returns
first — the LIFO behavior that makes "the call stack" literally a stack.

## algorithms-L1-06-recursion-intro-q09

```yaml
id: algorithms-L1-06-recursion-intro-q09
format: mcq
difficulty: 2
tags: [recursion-error, python]
source: https://docs.python.org/3/library/exceptions.html#RecursionError
last-verified: 2026-09-26
status: verified
```

### Stem

A correct recursive function is called on input requiring ~1,000,000 levels
of depth in CPython (default settings). Which exception is raised?

### Options

- A) TimeoutError
- B) RecursionError
- C) MemoryError
- D) StackOverflowError

### Answer

B

### Why

CPython guards the interpreter stack with a recursion limit (default is far
below a million frames); exceeding it raises RecursionError — the docs say it
"is raised when the interpreter detects that the maximum recursion depth (see
sys.getrecursionlimit()) is exceeded". The limit exists
to fail cleanly before the underlying C stack actually overflows.

### Why not

- A) Depth is not time; nothing times out in a deep synchronous call chain.
- C) MemoryError signals allocation failure of *heap* memory; the recursion
  guard fires long before RAM is exhausted.
- D) StackOverflowError is Java's name for this failure; Python has no such
  exception class.

## algorithms-L1-06-recursion-intro-q10

```yaml
id: algorithms-L1-06-recursion-intro-q10
format: what-breaks
difficulty: 2
tags: [recursion-depth, refactoring]
source: https://docs.python.org/3/library/exceptions.html#RecursionError
last-verified: 2026-09-26
status: verified
```

### Stem

A Python batch job sums values by walking a chain of linked records
iteratively. A refactor rewrites the walk as an elegant recursion — one call
per record. Tests (chains of ~50) pass. Production chains hold ~100,000
records. What happens on the first production run?

### Scenario

```python
def chain_total(node):
    if node is None:
        return 0
    return node.value + chain_total(node.next)   # was: a while loop
```

### Options

- A) It crashes with RecursionError — 100,000 frames blows past CPython's
  default recursion limit, which the 50-record tests never approached
- B) It returns a partially summed total for the records it reached
- C) It works but ~100× slower, since function calls are 100× the loop cost
- D) It works — CPython converts tail-position recursion into a loop

### Answer

A

### Why

Recursion depth equals chain length here, and CPython's default limit (1,000)
is orders of magnitude below 100,000 — the process dies with RecursionError.
The recursion-vs-iteration choice is a *correctness* boundary in Python once
depth scales with input size; the iterative walk (or an explicit stack) is
the safe form.

### Why not

- B) An uncaught exception propagates; no partial result is returned to the
  caller.
- C) Call overhead is real but constant-factor — and irrelevant, because the
  crash happens first.
- D) CPython deliberately performs no tail-call optimization (and this call
  isn't in tail position anyway — the addition happens after the return).

## algorithms-L1-06-recursion-intro-q11

```yaml
id: algorithms-L1-06-recursion-intro-q11
format: predict-output
difficulty: 2
tags: [fibonacci, trace]
source: https://en.wikipedia.org/wiki/Recursion_(computer_science)
last-verified: 2026-09-26
status: verified
```

### Stem

What does this program print?

### Code

```python
def fib(n):
    if n < 2:
        return n
    return fib(n - 1) + fib(n - 2)

print(fib(6))
```

### Answer

`8`

### Why

With fib(0)=0 and fib(1)=1, the sequence runs 0, 1, 1, 2, 3, 5, 8 — fib(6) is
8. The two base cases anchor both recursive branches; note the zero-based
convention (fib(6)=8, not 13) is set entirely by the `n < 2: return n` base
case.

## algorithms-L1-06-recursion-intro-q12

```yaml
id: algorithms-L1-06-recursion-intro-q12
format: mcq
difficulty: 2
tags: [recursion-vs-iteration, explicit-stack]
source: https://en.wikipedia.org/wiki/Recursion_(computer_science)
last-verified: 2026-09-26
status: verified
```

### Stem

A recursive algorithm must be rewritten without recursion (e.g. to escape
Python's depth limit). Which general-purpose transformation works for any
recursive function?

### Options

- A) Memoize the function so repeated calls return instantly
- B) Replace each recursive call with a `while` loop over the same arguments,
  updating them in place each pass
- C) Simulate the call stack explicitly — push pending state onto your own
  stack data structure and loop
- D) Increase the recursion limit — the only complete solution

### Answer

C

### Why

Recursion *is* iteration plus a stack: the runtime's call stack holds each
suspended frame's state. Any recursion can therefore be mechanized with an
explicit stack of pending work in a loop — heap-allocated, so depth is bounded
by memory, not by the interpreter's frame limit. (Simple tail-shaped
recursions simplify further into plain loops.)

### Why not

- A) Memoization reduces repeated *work*; the first deep call chain still
  recurses to full depth and crashes.
- B) A bare while loop suffices only for *tail* recursion (one call, nothing
  after it); tree-shaped recursion has multiple pending calls that need
  storage.
- D) Raising the limit trades one crash threshold for another (and risks
  overflowing the real C stack) — it postpones, not solves.
