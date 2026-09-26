---
lesson: algorithms-L1-03-strings-basics
title: String manipulation
skill: algorithms
track: arrays-strings
level: L1
status: verified
version-pin: "none (timeless; snippets Python 3.12, one Go 1.27)"
question-count: 12
updated: 2026-09-26
---

## algorithms-L1-03-strings-basics-q01

```yaml
id: algorithms-L1-03-strings-basics-q01
format: mcq
difficulty: 1
tags: [strings, immutability]
source: https://docs.python.org/3/library/stdtypes.html
last-verified: 2026-09-26
status: verified
```

### Stem

In Python, what happens when you run `s = "cat"; s[0] = "b"`?

### Options

- A) `s` becomes `"bat"`
- B) A new string `"bat"` is created and bound to `s`
- C) TypeError — strings are immutable and don't support item assignment
- D) IndexError — single characters can't be assigned

### Answer

C

### Why

Python strings are "immutable sequences of Unicode code points" (stdtypes);
no in-place mutation exists, so item assignment raises TypeError. To get
"bat" you must build a new string, e.g. `"b" + s[1:]`.

### Why not

- A) That's mutable-array thinking (works on a list, not a str).
- B) Rebinding would require an expression producing a new string; plain item
  assignment never implicitly creates one.
- D) The index is valid; the error is about mutability (TypeError), not
  bounds (IndexError).

## algorithms-L1-03-strings-basics-q02

```yaml
id: algorithms-L1-03-strings-basics-q02
format: predict-output
difficulty: 1
tags: [indexing, slicing, trace]
source: https://docs.python.org/3/library/stdtypes.html
last-verified: 2026-09-26
status: verified
```

### Stem

What does this program print?

### Code

```python
s = "algorithm"
print(s[0], s[-1], s[2:4])
```

### Answer

`a m go`

### Why

`s[0]` is the first character, `s[-1]` counts from the end (last character
`m`), and the half-open slice `s[2:4]` takes indices 2 and 3 (`g`, `o`) while
excluding index 4.

## algorithms-L1-03-strings-basics-q03

```yaml
id: algorithms-L1-03-strings-basics-q03
format: mcq
difficulty: 2
tags: [string-concatenation, big-o, join]
source: https://docs.python.org/3/library/stdtypes.html
last-verified: 2026-09-26
status: verified
```

### Stem

What is the total time complexity of building a string from n pieces this
way?

```python
result = ""
for piece in pieces:   # n pieces, each of bounded length
    result += piece
```

### Options

- A) O(n) — `+=` appends in place like a list
- B) O(1) per iteration and O(n) total, guaranteed by CPython's in-place
  string resize
- C) O(n²) — each `+=` copies the whole accumulated string into a new object
- D) O(n log n) — the interpreter merges strings tree-style

### Answer

C

### Why

Strings are immutable, so "concatenating immutable sequences always results
in a new object... building up a sequence by repeated concatenation will have
a quadratic runtime cost in the total sequence length" (stdtypes). Without
an implementation shortcut the k-th iteration copies ~k characters:
1+2+…+n ∈ O(n²). The linear alternative is
collecting pieces in a list and calling `"".join(pieces)`.

### Why not

- A) In-place append is list behavior; a str `+=` must allocate and copy a
  brand-new object every time.
- B) CPython has a narrow refcount-based optimization that *sometimes* avoids
  the copy, but it is an implementation detail; the language docs state the
  quadratic cost and direct you to `str.join()` for linear building.
- D) No merge tree exists; each concatenation is a flat copy of everything so
  far.

## algorithms-L1-03-strings-basics-q04

```yaml
id: algorithms-L1-03-strings-basics-q04
format: fill-blank
difficulty: 1
tags: [join, string-building]
source: https://docs.python.org/3/library/stdtypes.html
last-verified: 2026-09-26
status: verified
```

### Stem

Fill the blank so the program prints `skill streak daily`.

### Code

```python
words = ["skill", "streak", "daily"]
sentence = ____.join(words)
print(sentence)
```

### Answer

`" "` — accepted variants: `' '`

### Why

`join` is a method on the *separator* string: `" ".join(words)` interleaves a
space between elements in one linear pass — the O(n) way to assemble a string
from pieces (vs quadratic repeated `+=`).

## algorithms-L1-03-strings-basics-q05

```yaml
id: algorithms-L1-03-strings-basics-q05
format: predict-output
difficulty: 1
tags: [slicing, reversal, trace]
source: https://docs.python.org/3/library/stdtypes.html
last-verified: 2026-09-26
status: verified
```

### Stem

What does this program print?

### Code

```python
s = "stressed"
print(s[::-1])
```

### Answer

`desserts`

### Why

A slice with step −1 walks the sequence backwards and materializes a *new*
string (slices copy; strings can't be reversed in place because they are
immutable). "stressed" reversed reads "desserts".

## algorithms-L1-03-strings-basics-q06

```yaml
id: algorithms-L1-03-strings-basics-q06
format: debug-snippet
difficulty: 2
tags: [palindrome, off-by-one, two-pointers]
source: https://docs.python.org/3/library/stdtypes.html
last-verified: 2026-09-26
status: verified
```

### Stem

This palindrome check crashes on any non-empty input. What is the bug?

### Code

```python
def is_palindrome(s):
    s = s.lower()
    i, j = 0, len(s)
    while i < j:
        if s[i] != s[j]:
            return False
        i += 1
        j -= 1
    return True
```

### Options

- A) `j` starts at `len(s)`, one past the last valid index, so `s[j]` raises
  IndexError on the first comparison; fix: `j = len(s) - 1`
- B) `s.lower()` fails on strings that are already lowercase
- C) The loop must run while `i <= j`, otherwise the middle character is
  skipped
- D) `return True` is unreachable because the loop never terminates

### Answer

A

### Why

Valid indices are 0 … len(s) − 1; initializing the right pointer to `len(s)`
is the classic off-by-one, and the very first `s[j]` is out of bounds. With
`len(s) - 1` the two pointers correctly bracket the string.

### Why not

- B) `lower()` on an already-lowercase string just returns an equal string —
  harmless.
- C) When i == j both pointers sit on the *same* middle character, which
  trivially matches itself; `i < j` is correct and skips a redundant compare.
- D) `i` strictly increases and `j` strictly decreases each iteration, so the
  loop always terminates.

## algorithms-L1-03-strings-basics-q07

```yaml
id: algorithms-L1-03-strings-basics-q07
format: mcq
difficulty: 1
tags: [string-methods, immutability]
source: https://docs.python.org/3/library/stdtypes.html
last-verified: 2026-09-26
status: verified
```

### Stem

After `s = "  hi  "; s.strip()`, what is the value of `s`?

### Options

- A) `"hi"` — strip removed the whitespace in place
- B) `"  hi  "` — strip returned a new string that was discarded
- C) An empty string — strip removes whitespace and returns None
- D) `"hi  "` — strip only removes leading whitespace

### Answer

B

### Why

String methods can't mutate an immutable object, so they *return* the
transformed string. Calling `s.strip()` without assigning (`s = s.strip()`)
computes `"hi"` and throws it away — one of the most common beginner string
bugs.

### Why not

- A) In-place mutation is impossible for str; that behavior belongs to
  mutable types (e.g. `list.sort()`).
- C) `strip()` returns the new string, not None; methods returning None to
  signal in-place mutation is the *list* convention.
- D) `strip()` trims both ends (`lstrip`/`rstrip` do one end) — but the
  result was discarded anyway.

## algorithms-L1-03-strings-basics-q08

```yaml
id: algorithms-L1-03-strings-basics-q08
format: predict-output
difficulty: 2
tags: [string-methods, find, trace]
source: https://docs.python.org/3/library/stdtypes.html
last-verified: 2026-09-26
status: verified
```

### Stem

What does this program print?

### Code

```python
s = "banana"
print(s.count("an"), s.find("na"), s.find("z"))
```

### Answer

`2 2 -1`

### Why

`count` counts non-overlapping occurrences ("b-an-an-a" → 2), `find` returns
the *lowest index* of the substring ("na" first starts at index 2), and a
missing substring returns −1 rather than raising — that's the contract
difference between `find` (−1) and `index` (ValueError).

## algorithms-L1-03-strings-basics-q09

```yaml
id: algorithms-L1-03-strings-basics-q09
format: mcq
difficulty: 2
tags: [anagrams, counting, big-o]
source: https://wiki.python.org/moin/TimeComplexity
last-verified: 2026-09-26
status: verified
```

### Stem

Two lowercase ASCII strings of length n must be tested for being anagrams.
Which approach has the best asymptotic time complexity?

### Options

- A) Generate permutations of the first string until one equals the second —
  O(n!)
- B) For each character of the first string, search and remove it from the
  second — O(n²)
- C) Sort both strings and compare — O(n log n)
- D) Count character frequencies of both strings and compare the counts —
  O(n)

### Answer

D

### Why

An anagram test only needs multiset equality: one pass builds each frequency
table (dict/array increments are O(1) average per Python wiki), and comparing
26 counters is O(1). Sorting also works and is the common idiom, but it pays
an unnecessary log factor.

### Why not

- A) Factorial brute force; it also confuses "is an anagram" with
  "enumerate anagrams".
- B) Each search-and-remove in a string/list is O(n), nested n times — the
  naive quadratic.
- C) Correct but asymptotically slower — the comparison sort's O(n log n)
  buys ordering the problem never asked for.

## algorithms-L1-03-strings-basics-q10

```yaml
id: algorithms-L1-03-strings-basics-q10
format: order-steps
difficulty: 1
tags: [palindrome, two-pointers, trace]
source: https://usaco.guide/silver/two-pointers
last-verified: 2026-09-26
status: verified
```

### Stem

Trace the two-pointer palindrome check on `s = "level"`. Put the steps in
execution order.

### Steps

- A) Compare s[0]='l' with s[4]='l' — equal, move to i=1, j=3
- B) Compare s[1]='e' with s[3]='e' — equal, move to i=2, j=2
- C) Loop condition i < j now fails — return True
- D) Initialize i = 0, j = 4

### Answer

D, A, B, C

### Why

The pointers close in from both ends, comparing mirrored characters; when
they meet at the middle character (index 2), every mirrored pair has matched,
so the string is a palindrome. n/2 comparisons — O(n), O(1) space.

## algorithms-L1-03-strings-basics-q11

```yaml
id: algorithms-L1-03-strings-basics-q11
format: predict-output
difficulty: 2
tags: [utf-8, go-strings, bytes]
source: https://go.dev/blog/strings
last-verified: 2026-09-26
status: verified
```

### Stem

What does this Go program print?

### Code

```go
package main

import "fmt"

func main() {
    s := "héllo"
    fmt.Println(len(s))
}
```

### Answer

`6`

### Why

In Go, a string is a read-only slice of *bytes*, and `len` returns the byte
count (Go blog, "Strings, bytes, runes and characters"). `é` encodes as two
bytes in UTF-8, so the 5 visible characters occupy 6 bytes. Counting
characters (runes) requires `utf8.RuneCountInString(s)` or ranging over the
string.

## algorithms-L1-03-strings-basics-q12

```yaml
id: algorithms-L1-03-strings-basics-q12
format: mcq
difficulty: 2
tags: [split, whitespace]
source: https://docs.python.org/3/library/stdtypes.html
last-verified: 2026-09-26
status: verified
```

### Stem

What does `"a  b   c".split()` (no arguments) return?

### Options

- A) `['a', ' b', '  c']` — splits only on the first space of each run
- B) `['a', 'b', 'c']` — runs of whitespace act as one separator, empties are
  dropped
- C) `['a', '', 'b', '', '', 'c']` — every single space is a separator, so
  runs leave empty strings
- D) `['a  b   c']` — with no argument, nothing is split

### Answer

B

### Why

Argument-less `split()` uses the special whitespace algorithm: consecutive
whitespace is treated as a single separator and leading/trailing whitespace
produces no empty strings (stdtypes, str.split). `split(" ")` — with an
explicit separator — is the variant that leaves empty strings between runs.

### Why not

- A) No split mode consumes "the first space of a run" while keeping the
  rest attached.
- C) That's the behavior of `split(" ")` with an explicit single-space
  separator; the no-argument form collapses runs.
- D) The no-argument form is the *most* aggressive splitter, not a no-op.
