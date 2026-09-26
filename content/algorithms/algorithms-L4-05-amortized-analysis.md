---
lesson: algorithms-L4-05-amortized-analysis
title: Amortized analysis
skill: algorithms
track: complexity-analysis
level: L4
status: verified
version-pin: "none (timeless; snippets Python 3.12)"
question-count: 12
updated: 2026-09-26
---

## algorithms-L4-05-amortized-analysis-q01

```yaml
id: algorithms-L4-05-amortized-analysis-q01
format: mcq
difficulty: 4
tags: [amortized-analysis, aggregate-method]
source: https://en.wikipedia.org/wiki/Amortized_analysis
last-verified: 2026-09-26
status: verified
```

### Stem

What does the aggregate method establish when it proves a sequence of n
operations costs T(n) in total?

### Options

- A) An amortized cost of T(n)/n per operation, charged uniformly to every
  operation whatever its actual cost
- B) A lower bound of T(n)/n that every operation must pay
- C) A worst-case cost of T(n)/n for each individual operation
- D) An expected cost of T(n)/n per operation, averaged over random inputs
  drawn from the typical workload distribution

### Answer

A

### Why

The aggregate method "determines the upper bound T(n) on the total cost of
a sequence of n operations, then calculates the amortized cost to be
T(n) / n" (Wikipedia, Amortized analysis): bound *any* sequence's worst-case
total, then charge each operation the uniform average. It is a worst-case guarantee about
sequences, with no probability anywhere — the averaging is over the
operations in one worst-case run, not over inputs.

### Why not

- B) It is an upper bound on aggregate cost; cheap operations really are
  cheap.
- C) Individual operations may still cost far more than T(n)/n (one table
  double costs Θ(n)); only the sequence total is bounded.
- D) Amortized ≠ average-case: no randomness or input distribution is
  involved — the most common confusion about amortization.

## algorithms-L4-05-amortized-analysis-q02

```yaml
id: algorithms-L4-05-amortized-analysis-q02
format: mcq
difficulty: 4
tags: [accounting-method, credit-invariant]
source: https://en.wikipedia.org/wiki/Accounting_method_(computer_science)
last-verified: 2026-09-26
status: verified
```

### Stem

In the accounting method, overcharged operations bank credit that later
expensive operations spend. What invariant makes the resulting amortized
costs a valid bound?

### Options

- A) Credits are spent in the same order they were banked (FIFO discipline),
  so each operation draws on the oldest credit first
- B) Every operation banks at least one unit of credit before any is spent
- C) The total credit in the data structure stays non-negative after every
  operation in every possible sequence
- D) The credit total equals the number of elements currently stored

### Answer

C

### Why

The sum of amortized costs must upper-bound the sum of actual costs for
*every* prefix of every sequence, which holds exactly when banked credit
never goes negative (the expensive operations may only run when the pool
already holds enough payment) — you may not pay for work with credit you
haven't earned yet. Prove the invariant and the amortized costs are
legitimate worst-case-sequence bounds.

### Why not

- A) Credit is a bookkeeping fiction with no ordering — FIFO imports queue
  intuition where none applies.
- B) Cheap operations may bank zero (a multipop banks nothing); only the
  running balance matters.
- D) Tying credit to element count describes one particular scheme (e.g.
  $2-per-push for multipop stacks), not the general validity condition.

## algorithms-L4-05-amortized-analysis-q03

```yaml
id: algorithms-L4-05-amortized-analysis-q03
format: predict-output
difficulty: 4
tags: [binary-counter, aggregate-method, trace]
source: https://en.wikipedia.org/wiki/Potential_method
last-verified: 2026-09-26
status: verified
```

### Stem

This 8-bit binary counter counts every bit flip across 8 increments
(0 → 8). What does it print?

### Code

```python
counter = [0] * 8        # counter[0] = least significant bit
flips = 0

def inc():
    global flips
    i = 0
    while i < 8 and counter[i] == 1:
        counter[i] = 0; flips += 1; i += 1
    if i < 8:
        counter[i] = 1; flips += 1

for _ in range(8):
    inc()
print(flips)
```

### Answer

`15`

### Why

Bit k flips once every 2ᵏ increments: bit 0 flips 8 times, bit 1 four,
bit 2 twice, bit 3 once — 8 + 4 + 2 + 1 = 15. The aggregate bound is the
same sum: Σ ⌊n/2ᵏ⌋ < 2n, so incrementing is O(1) amortized even
though a single increment (7 → 8) flips four bits.

## algorithms-L4-05-amortized-analysis-q04

```yaml
id: algorithms-L4-05-amortized-analysis-q04
format: predict-output
difficulty: 4
tags: [dynamic-array, table-doubling, trace]
source: https://en.wikipedia.org/wiki/Dynamic_array
last-verified: 2026-09-26
status: verified
```

### Stem

This simulates a doubling dynamic array and counts every element copied
during a grow. What does it print after 16 appends?

### Code

```python
cap, size, copies = 1, 0, 0
for _ in range(16):
    if size == cap:
        copies += size    # relocate existing elements
        cap *= 2
    size += 1
print(copies, cap)
```

### Answer

`15 16`

### Why

Grows fire when size hits 1, 2, 4, 8, copying 1 + 2 + 4 + 8 = 15 elements;
capacity ends at 16. The geometric series Σ 2ᶦ < n is why doubling gives
O(1) amortized appends: 16 appends did 15 copies — about one copy per
append, forever, regardless of n.

## algorithms-L4-05-amortized-analysis-q05

```yaml
id: algorithms-L4-05-amortized-analysis-q05
format: mcq
difficulty: 5
tags: [dynamic-array, growth-policy]
source: https://en.wikipedia.org/wiki/Dynamic_array
last-verified: 2026-09-26
status: verified
```

### Stem

A teammate "saves memory" by growing a dynamic array with `cap += 1024`
instead of `cap *= 2`. What happens to the amortized cost of append as n
grows?

### Options

- A) It becomes Θ(n) only when n exceeds 1024², and is O(1) below that
- B) It becomes Θ(log n): the number of grows is what drives the bound, not
  how many elements each copy moves
- C) It stays O(1): 1024 appends of saved work pay for each grow
- D) It becomes Θ(n): each grow every 1024 appends copies all n elements,
  summing to Θ(n²) over n appends

### Answer

D

### Why

With additive growth there are n/1024 grows and the k-th one copies about
1024k elements: Σ 1024k = Θ(n²) total, i.e. Θ(n) amortized per append.
Constant-factor geometric growth is essential — the payment argument needs
each grow's cost proportional to the *new* room created, and +1024 creates
room proportional to a constant, not to n.

### Why not

- A) There is no threshold effect: the quadratic sum accumulates from the
  start; the constant 1024 only shifts the curve.
- B) Grow *count* is irrelevant on its own; what matters is the total
  copied volume, which additive growth makes quadratic.
- C) 1024 banked appends must fund a copy of *n* elements; the bank is
  constant while the bill grows linearly — the credit invariant fails.

## algorithms-L4-05-amortized-analysis-q06

```yaml
id: algorithms-L4-05-amortized-analysis-q06
format: what-breaks
difficulty: 5
tags: [table-doubling, shrink-threshold, thrashing]
source: https://en.wikipedia.org/wiki/Dynamic_array
last-verified: 2026-09-26
status: verified
```

### Stem

A hash-backed table doubles when full and — to keep load high — halves as
soon as occupancy drops below 1/2. A workload cycles insert, delete,
delete, insert right at a power-of-two boundary. What breaks?

### Scenario

```
policy: grow ×2 at load 1.0, shrink ×½ at load < 0.5
workload: n = 2^k items (table full), then: I, D, D, I, I, D, D, I, I, …
```

### Options

- A) Deletes start failing once capacity falls below the initial size
- B) Load factor oscillates but resizes stay rare, so only cache locality
  suffers
- C) Every second operation triggers a full-table grow or shrink, each
  Θ(n), so the amortized O(1) claim collapses to Θ(n) per operation
- D) The table leaks capacity because shrinks lag grows by one operation

### Answer

C

### Why

From a full table of 2ᵏ items, the insert grows it (copy n), two deletes
drop load below ½ (shrink, copy n), two inserts fill and overflow it again
(grow) — every second operation is a Θ(n) resize. The fix is hysteresis:
shrink only at a threshold strictly below ½ (e.g. ¼), so between any two
resizes the structure must gain or lose a constant fraction of its
elements, giving the potential function time to bank the next resize.

### Why not

- A) Shrinking copies live items and never rejects operations; correctness
  is intact, performance is not.
- B) Resizes are the *common* case here, not rare — that is precisely the
  thrash.
- D) Capacity is bounded by the policy; the failure is time, not space.

## algorithms-L4-05-amortized-analysis-q07

```yaml
id: algorithms-L4-05-amortized-analysis-q07
format: mcq
difficulty: 4
tags: [union-find, inverse-ackermann]
source: https://en.wikipedia.org/wiki/Disjoint-set_data_structure
last-verified: 2026-09-26
status: verified
```

### Stem

With both union by size/rank and path compression, what is the amortized
cost of a disjoint-set-union operation on n elements?

### Options

- A) O(log* n), and this is also the proven lower bound
- B) O(α(n)), where α is the inverse Ackermann function — below 5 for any
  realistic n
- C) O(log n), the tree height guaranteed by union by rank alone
- D) O(1) exactly, because path compression flattens trees permanently
  after the first find

### Answer

B

### Why

With both optimizations, DSU reaches O(α(n)) amortized per operation
(Tarjan, 1975); cp-algorithms notes α "doesn't exceed 4 for all reasonable
n (approximately n < 10^600)". The bound is amortized: single
operations can still walk long paths, but compression pays that walk
forward.

### Why not

- A) O(log* n) was Hopcroft and Ullman's 1973 bound; the tight result is
  α(n), which grows even more slowly.
- C) O(log n) is what *either* optimization achieves alone; combining them
  is what drops the bound further.
- D) Compression flattens the paths it touches, but unions keep creating
  new depth; Fredman and Saks (1989) proved an Ω(α(n)) amortized lower
  bound for any disjoint-set structure, so O(1) is impossible.

## algorithms-L4-05-amortized-analysis-q08

```yaml
id: algorithms-L4-05-amortized-analysis-q08
format: debug-snippet
difficulty: 4
tags: [dynamic-array, growth-policy, quadratic-blowup]
source: https://en.wikipedia.org/wiki/Dynamic_array
last-verified: 2026-09-26
status: verified
```

### Stem

This hand-rolled buffer (fixed-size slots, C-style) shows quadratic
slowdown in production once payloads reach ~10⁵ items. Which diagnosis is
right?

### Code

```python
class Buf:
    def __init__(self):
        self.cap, self.size = 4, 0
        self.slots = [None] * 4

    def push(self, x):
        if self.size == self.cap:
            self.cap = self.cap + 4          # make room
            new = [None] * self.cap
            for i in range(self.size):
                new[i] = self.slots[i]
            self.slots = new
        self.slots[self.size] = x
        self.size += 1
```

### Options

- A) Growth should happen after the write, not before, to avoid one wasted
  relocation
- B) The copy loop is the bug: Python's slice assignment would make the
  relocation O(1), since it moves the block in one step
- C) `self.slots[self.size] = x` writes out of bounds on the push that
  triggers growth
- D) Additive growth (`cap + 4`) copies all items every 4 pushes — Θ(n²)
  total; use geometric growth (`cap * 2`)

### Answer

D

### Why

The resize schedule, not the copy mechanics, sets the asymptotics: with
cap += 4 the k-th resize copies ~4k elements and there are n/4 resizes —
Θ(n²) total, the textbook anti-pattern the doubling analysis exists to
prevent. Geometric growth restores the geometric-series bound and O(1)
amortized pushes.

### Why not

- A) Reordering saves nothing: the relocation count is fixed by the growth
  policy, not by when the pending element lands.
- B) Slice assignment still copies every element — it lowers the constant,
  never the exponent.
- C) Growth runs before the write and guarantees `size < cap` at the store;
  bounds are respected.

## algorithms-L4-05-amortized-analysis-q09

```yaml
id: algorithms-L4-05-amortized-analysis-q09
format: order-steps
difficulty: 4
tags: [potential-method, multipop-stack]
source: https://en.wikipedia.org/wiki/Potential_method
last-verified: 2026-09-26
status: verified
```

### Stem

Order the steps of a potential-method proof that push and multipop on a
stack are both O(1) amortized.

### Steps

- A) Define the potential Φ(stack) = number of elements; note Φ ≥ 0 always
  and Φ = 0 for the empty starting stack
- B) Compute push: actual 1, ΔΦ = +1, amortized = 1 + 1 = 2 = O(1)
- C) Compute multipop(k): actual min(k, s), ΔΦ = −min(k, s), amortized =
  0 = O(1)
- D) Conclude: since Φ never drops below Φ(start), total actual cost ≤
  total amortized cost, so any n-operation sequence is O(n)

### Answer

A, B, C, D

### Why

The potential method's contract: pick Φ with Φ(final) ≥ Φ(initial),
then amortized-cost = actual + ΔΦ per operation, and summing telescopes —
total actual ≤ total amortized. Element count works because each pushed
element carries one unit of potential that later pays for its own pop,
which is why the expensive multipop nets out to zero.

## algorithms-L4-05-amortized-analysis-q10

```yaml
id: algorithms-L4-05-amortized-analysis-q10
format: predict-output
difficulty: 4
tags: [multipop-stack, aggregate-method, trace]
source: https://en.wikipedia.org/wiki/Potential_method
last-verified: 2026-09-26
status: verified
```

### Stem

What does this multipop-stack simulation print?

### Code

```python
stack = []
pops = 0

def multipop(k):
    global pops
    while stack and k > 0:
        stack.pop(); pops += 1; k -= 1

for i in range(6):
    stack.append(i)
multipop(4)
stack.append(6)
multipop(10)
print(pops, len(stack))
```

### Answer

`7 0`

### Why

`multipop(4)` pops 4 (stack keeps [0, 1]); after one more push,
`multipop(10)` finds only 3 elements and stops when the stack empties —
pops 3 more, total 7, stack empty. The aggregate insight is visible in the
numbers: 7 pushes happened, so at most 7 pops *can* happen, no matter how
large the multipop arguments are.

## algorithms-L4-05-amortized-analysis-q11

```yaml
id: algorithms-L4-05-amortized-analysis-q11
format: mcq
difficulty: 5
tags: [amortized-vs-worst-case, latency]
source: https://en.wikipedia.org/wiki/Amortized_analysis
last-verified: 2026-09-26
status: verified
```

### Stem

A trading system with a hard per-message deadline of 50 µs buffers ticks
in a doubling dynamic array (append is O(1) amortized). Why can this
design miss deadlines even though the amortized analysis is correct?

### Options

- A) The analysis assumes the array starts empty, which is false after
  warm-up
- B) Amortized O(1) bounds the sequence average; the individual append
  that triggers a grow still costs Θ(n), and one Θ(n) pause can blow a
  per-operation deadline
- C) Doubling stops being O(1) amortized once n exceeds the L3 cache
- D) Amortized bounds only hold in expectation, and an unlucky random run
  exceeds them

### Answer

B

### Why

Amortization redistributes cost on paper; the wall clock still pays Θ(n)
at the resize instant. Under hard latency budgets the relevant metric is
worst-case *per operation*, so real-time designs pre-allocate, cap size,
or spread the copy incrementally (moving a few elements per append) to
convert the amortized bound into a worst-case one.

### Why not

- A) The telescoping argument holds from any start with Φ(start) counted;
  warm-up does not invalidate it.
- C) Cache effects scale constants; the deadline miss is the Θ(n) spike,
  present at every size.
- D) Amortized analysis is deterministic — no randomness, no expectation;
  conflating it with expected cost is the classic error.

## algorithms-L4-05-amortized-analysis-q12

```yaml
id: algorithms-L4-05-amortized-analysis-q12
format: fill-blank
difficulty: 4
tags: [binary-counter, potential-method]
source: https://en.wikipedia.org/wiki/Potential_method
last-verified: 2026-09-26
status: verified
```

### Stem

For the binary-counter increment, the standard potential function is the
number of set bits — each 1-bit carries the credit that will pay for
clearing it during a future carry chain. Fill in the counted character.

### Code

```python
def phi(counter: int) -> int:
    return bin(counter).count("____")
```

### Answer

`1` — accepted variants: none

### Why

With Φ = number of 1-bits, an increment that clears t trailing ones does
t + 1 actual flips while ΔΦ = 1 − t, so amortized = (t + 1) + (1 − t) = 2:
constant — the standard binary-counter derivation. Counting zeros fails the contract — Φ
would start at its maximum and the telescoped inequality would run the
wrong way.
