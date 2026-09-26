---
lesson: algorithms-L2-08-bit-manipulation
title: Bit manipulation
skill: algorithms
track: arrays-strings
level: L2
status: verified
version-pin: "none (timeless; snippets Python 3.12)"
question-count: 12
updated: 2026-09-26
---

## algorithms-L2-08-bit-manipulation-q01

```yaml
id: algorithms-L2-08-bit-manipulation-q01
format: mcq
difficulty: 2
tags: [clear-lowest-bit, bit-tricks]
source: https://cp-algorithms.com/algebra/bit-manipulation.html
last-verified: 2026-09-26
status: verified
```

### Stem

For a positive integer n, what does the expression `n & (n - 1)` compute?

### Options

- A) n rounded down to the nearest even number
- B) n with its highest set bit cleared
- C) The lowest set bit of n, isolated
- D) n with its lowest set bit cleared

### Answer

D

### Why

Subtracting 1 flips the lowest set bit to 0 and every bit below it to 1
(e.g. 0b10100 − 1 = 0b10011); ANDing with n keeps all higher bits and zeroes
that entire tail. Applied repeatedly it strips set bits one per iteration —
Kernighan's popcount loop (cp-algorithms, bit manipulation).

### Why not

- A) `n & ~1` rounds down to even; `n & (n-1)` can jump much further
  (8 → 0).
- B) The borrow in n − 1 propagates only up to the *lowest* set bit; higher
  bits are untouched.
- C) Isolation of the lowest set bit is the sibling trick `n & (-n)`.

## algorithms-L2-08-bit-manipulation-q02

```yaml
id: algorithms-L2-08-bit-manipulation-q02
format: predict-output
difficulty: 2
tags: [bitwise-operators, trace]
source: https://docs.python.org/3/library/stdtypes.html#bitwise-operations-on-integer-types
last-verified: 2026-09-26
status: verified
```

### Stem

What does this program print?

### Code

```python
print(5 & 3, 5 | 3, 5 ^ 3)
```

### Answer

`1 7 6`

### Why

5 is 0b101, 3 is 0b011. AND keeps bits set in both (0b001 = 1), OR keeps
bits set in either (0b111 = 7), XOR keeps bits set in exactly one
(0b110 = 6). XOR is where mistakes cluster: it's "or" *minus* the overlap.

## algorithms-L2-08-bit-manipulation-q03

```yaml
id: algorithms-L2-08-bit-manipulation-q03
format: fill-blank
difficulty: 2
tags: [bit-test, shift-mask]
source: https://cp-algorithms.com/algebra/bit-manipulation.html
last-verified: 2026-09-26
status: verified
```

### Stem

Fill in the mask so the expression evaluates to 1 when bit i of x is set and
0 otherwise.

### Code

```python
bit = (x >> i) & ____
```

### Answer

`1` — accepted variants: `0b1`, `0x1`

### Why

Shifting right by i moves the target bit into position 0; masking with 1
discards everything above it. The unmasked `x >> i` is truthy whenever *any*
bit at or above i is set — a classic source of false positives when the
result is used as a number rather than a boolean.

## algorithms-L2-08-bit-manipulation-q04

```yaml
id: algorithms-L2-08-bit-manipulation-q04
format: predict-output
difficulty: 2
tags: [popcount, kernighan-loop, trace]
source: https://cp-algorithms.com/algebra/bit-manipulation.html
last-verified: 2026-09-26
status: verified
```

### Stem

What does this program print?

### Code

```python
n, count = 13, 0
while n:
    n &= n - 1
    count += 1
print(count)
```

### Answer

`3`

### Why

13 is 0b1101 — three set bits. Each `n &= n - 1` clears exactly the lowest
set bit: 1101 → 1100 → 1000 → 0000, so the loop runs three times. The loop
count equals the popcount, independent of where the bits sit.

## algorithms-L2-08-bit-manipulation-q05

```yaml
id: algorithms-L2-08-bit-manipulation-q05
format: mcq
difficulty: 3
tags: [isolate-lowest-bit, twos-complement]
source: https://cp-algorithms.com/data_structures/fenwick.html
last-verified: 2026-09-26
status: verified
```

### Stem

Why does `x & (-x)` isolate the lowest set bit of x (two's-complement
representation)?

### Options

- A) −x is ~x + 1: the +1 carry turns the inverted low zeros back into
  zeros and re-sets the lowest set bit, so it is the only position where
  x and −x agree
- B) −x equals x with only the sign bit flipped, and the AND masks the sign
  away
- C) Negation reverses the bit order, aligning the lowest bit with the
  highest
- D) It works only because compilers special-case the pattern into a
  hardware instruction

### Answer

A

### Why

Two's complement negation is invert-then-increment. Inverting turns the
trailing zeros of x into ones and its lowest set bit into 0; adding 1
ripples through those ones and stops exactly at that position, re-setting
it. Above it, −x is the complement of x, so AND yields zero everywhere
except the lowest set bit — the trick behind Fenwick-tree index arithmetic
(cp-algorithms).

### Why not

- B) Sign-bit-only flipping describes sign-magnitude representation, which
  mainstream hardware does not use for integers.
- C) No bitwise operation reverses bit order; negation is arithmetic.
- D) The identity is representation-level math, true regardless of how it
  compiles.

## algorithms-L2-08-bit-manipulation-q06

```yaml
id: algorithms-L2-08-bit-manipulation-q06
format: debug-snippet
difficulty: 3
tags: [set-bit, xor-vs-or]
source: https://cp-algorithms.com/algebra/bit-manipulation.html
last-verified: 2026-09-26
status: verified
```

### Stem

This function is supposed to *set* bit i (leave it 1 regardless of its
previous value), but `set_bit(5, 0)` returns 4 instead of 5. What is the
bug?

### Code

```python
def set_bit(x, i):
    return x ^ (1 << i)   # suspicious
```

### Options

- A) `1 << i` overflows for i ≥ 31, so the mask must be `1 << (i % 31)`
- B) XOR toggles: when bit i is already 1 it flips to 0; setting
  unconditionally needs OR — `x | (1 << i)`
- C) The shift is reversed: it should be `x ^ (i << 1)`
- D) Python's `^` is exponentiation, so the expression raises x to a power
  instead of combining it with a mask

### Answer

B

### Why

`x ^ mask` inverts the masked bit; since bit 0 of 5 (0b101) is already set,
the XOR clears it, giving 4 (0b100). OR is idempotent — `x | mask` leaves a
set bit set — which is what "set" means. The toggle/set/clear triple is
XOR / OR / AND-with-complement, and mixing them up is this exact bug.

### Why not

- A) Python integers are arbitrary precision — `1 << 100` is a perfectly
  valid mask (a C habit misapplied).
- C) `i << 1` just doubles i; the mask construction `1 << i` is correct as
  written.
- D) Exponentiation is `**`; `^` has been bitwise XOR since forever, though
  the confusion is real for newcomers from math notation.

## algorithms-L2-08-bit-manipulation-q07

```yaml
id: algorithms-L2-08-bit-manipulation-q07
format: what-breaks
difficulty: 3
tags: [python-infinite-precision, bitwise-not, porting]
source: https://docs.python.org/3/reference/expressions.html#unary-arithmetic-and-bitwise-operations
last-verified: 2026-09-26
status: verified
```

### Stem

A C routine manipulating 32-bit unsigned masks is ported line-by-line to
Python, including `mask = ~x`. What breaks?

### Scenario

```python
x = 0b1010
mask = ~x            # C version: uint32_t mask = ~x;  (0xFFFFFFF5)
if mask > 0:
    ...
```

### Options

- A) The port is fine: Python pads ints to 32 bits before bitwise
  operations
- B) `~x` in Python inverts only the lowest byte, silently truncating the
  mask
- C) Python ints are arbitrary-precision and signed: `~x` is −x − 1
  (here −11), never a 32-bit pattern, so sign checks and comparisons
  misbehave — mask with `~x & 0xFFFFFFFF` to emulate uint32
- D) Python raises OverflowError because ~ needs a fixed width to invert

### Answer

C

### Why

Python defines the bitwise inversion of x "as -(x+1)" on unbounded signed
integers (language reference, unary operators) — conceptually an infinite run of leading 1s, materialized as a
negative number. The C code's implicit truncation to 32 bits never happens,
so `mask > 0` flips outcome and shifted comparisons go wrong. The idiom is
to re-truncate explicitly after every complement: `~x & 0xFFFFFFFF`.

### Why not

- A) There is no fixed width to pad to; "int" in Python has no 32-bit
  boundary at all.
- B) Python never truncates integers implicitly, in either direction.
- D) No error is raised — the operation succeeds with different semantics,
  which is precisely what makes the port hazardous.

## algorithms-L2-08-bit-manipulation-q08

```yaml
id: algorithms-L2-08-bit-manipulation-q08
format: mcq
difficulty: 2
tags: [shifts, multiply-divide]
source: https://cp-algorithms.com/algebra/bit-manipulation.html
last-verified: 2026-09-26
status: verified
```

### Stem

For a non-negative integer x, what is `x << k` arithmetically?

### Options

- A) x · 2ᵏ
- B) x + 2ᵏ
- C) x · k²
- D) x rotated left by k positions, high bits wrapping to the bottom

### Answer

A

### Why

Appending k zero bits in binary multiplies by 2ᵏ for the same reason
appending k zeros in decimal multiplies by 10ᵏ — each position is worth the
base times the one below. The right shift `x >> k` is the floor-division
counterpart, x // 2ᵏ.

### Why not

- B) Adding 2ᵏ sets or carries at one position; shifting moves *every* bit.
- C) Confuses the exponent's base: the factor is 2ᵏ, not k².
- D) Rotation (wrap-around) is a distinct CPU operation; Python shifts
  discard nothing on the left (ints grow) and never wrap.

## algorithms-L2-08-bit-manipulation-q09

```yaml
id: algorithms-L2-08-bit-manipulation-q09
format: predict-output
difficulty: 3
tags: [xor-cancellation, single-number, trace]
source: https://cp-algorithms.com/algebra/bit-manipulation.html
last-verified: 2026-09-26
status: verified
```

### Stem

Every value in the list appears twice except one. What does this program
print?

### Code

```python
x = 0
for v in [2, 3, 2, 4, 3]:
    x ^= v
print(x)
```

### Answer

`4`

### Why

XOR is associative and commutative with a ^ a = 0 and a ^ 0 = a, so the
paired values annihilate regardless of position: 2^2 and 3^3 vanish, leaving
4. O(n) time, O(1) space, no hash set needed — but it hinges on
exactly-one-unpaired-element being guaranteed.

## algorithms-L2-08-bit-manipulation-q10

```yaml
id: algorithms-L2-08-bit-manipulation-q10
format: fill-blank
difficulty: 2
tags: [power-of-two-test, bit-tricks]
source: https://cp-algorithms.com/algebra/bit-manipulation.html
last-verified: 2026-09-26
status: verified
```

### Stem

Fill in the constant that completes the classic power-of-two test.

### Code

```python
def is_power_of_two(x):
    return x > 0 and x & (x - 1) == ____
```

### Answer

`0` — accepted variants: none

### Why

A power of two has exactly one set bit, so clearing the lowest set bit
(`x & (x - 1)`) leaves nothing. Any other positive number keeps at least one
bit. The `x > 0` guard matters: without it, 0 would pass (0 & −1 == 0)
despite not being a power of two.

## algorithms-L2-08-bit-manipulation-q11

```yaml
id: algorithms-L2-08-bit-manipulation-q11
format: mcq
difficulty: 3
tags: [xor-swap, aliasing]
source: https://cp-algorithms.com/algebra/bit-manipulation.html
last-verified: 2026-09-26
status: verified
```

### Stem

The XOR swap `a[i] ^= a[j]; a[j] ^= a[i]; a[i] ^= a[j]` is applied when i
and j happen to be the same index. What is the result?

### Options

- A) The element is unchanged — swapping a value with itself is a no-op
- B) The element is zeroed: the first step computes x ^ x = 0 in place, and
  the remaining steps keep it 0
- C) The three statements cancel pairwise, restoring the original value after
  a brief intermediate corruption
- D) The element is doubled, since XOR accumulates the value twice

### Answer

B

### Why

With one storage location the trick's algebra collapses: step one overwrites
the *only* copy with x ^ x = 0, and 0 ^ 0 stays 0 forever after. The
temp-variable swap survives aliasing; the XOR swap does not — which is the
practical reason (besides readability and compiler optimization) it's
avoided in real code like in-place array partitioning.

### Why not

- A) True for a temp-based swap; the XOR variant's steps *share state*, so
  the intuition transfers wrongly.
- C) Cancellation requires two distinct locations holding the intermediate
  values; with one location the information is destroyed at step one.
- D) XOR never doubles — it has no carries; x ^ x is 0, not 2x.

## algorithms-L2-08-bit-manipulation-q12

```yaml
id: algorithms-L2-08-bit-manipulation-q12
format: order-steps
difficulty: 2
tags: [popcount, kernighan-loop, trace]
source: https://cp-algorithms.com/algebra/bit-manipulation.html
last-verified: 2026-09-26
status: verified
```

### Stem

Trace Kernighan's set-bit counter on n = 6. Put the steps in execution
order.

### Steps

- A) `n &= n - 1`: 0b110 → 0b100, count becomes 1
- B) n is 0 — loop exits, return count = 2
- C) Initialize count = 0 with n = 6 (0b110)
- D) `n &= n - 1`: 0b100 → 0b000, count becomes 2

### Answer

C, A, D, B

### Why

Each iteration removes exactly the lowest set bit: 6 has two set bits, so
the loop body runs twice and stops when n hits zero. The iteration count
tracks the popcount, not the bit-width — 0b100000 finishes in one step while
0b111 takes three.
