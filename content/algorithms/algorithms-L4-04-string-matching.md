---
lesson: algorithms-L4-04-string-matching
title: "String matching (KMP, hashing)"
skill: algorithms
track: arrays-strings
level: L4
status: verified
version-pin: "none (timeless; snippets Python 3.12)"
question-count: 12
updated: 2026-09-26
---

## algorithms-L4-04-string-matching-q01

```yaml
id: algorithms-L4-04-string-matching-q01
format: mcq
difficulty: 4
tags: [prefix-function, kmp, definitions]
source: https://cp-algorithms.com/string/prefix-function.html
last-verified: 2026-09-26
status: verified
```

### Stem

For a string s, what does the prefix-function value π[i] denote?

### Options

- A) The length of the longest common prefix of s and the suffix starting
  at i
- B) The index at which the prefix s[0..i] reappears later in s
- C) The length of the longest prefix of s[0..i] that occurs anywhere else
  in s[0..i], at any offset
- D) The length of the longest *proper* prefix of s[0..i] that is also a
  suffix of s[0..i]

### Answer

D

### Why

cp-algorithms defines π[i] as "the length of the longest proper prefix of
the substring s[0…i] which is also a suffix of this substring". "Proper"
excludes the substring itself — otherwise π[i] would trivially be i+1. This
border length is exactly the state KMP resumes from after a mismatch.

### Why not

- A) That is the Z-function, z[i] — the classic sibling-function mixup.
- B) π stores a *length*, not a position — indices and border lengths get
  conflated in many buggy implementations.
- C) "Occurs anywhere" describes general substring repetition; π constrains
  the second occurrence to end exactly at position i (a border).

## algorithms-L4-04-string-matching-q02

```yaml
id: algorithms-L4-04-string-matching-q02
format: predict-output
difficulty: 4
tags: [prefix-function, trace]
source: https://cp-algorithms.com/string/prefix-function.html
last-verified: 2026-09-26
status: verified
```

### Stem

What does this program print?

### Code

```python
def prefix_function(s):
    pi = [0] * len(s)
    for i in range(1, len(s)):
        j = pi[i-1]
        while j > 0 and s[i] != s[j]:
            j = pi[j-1]
        if s[i] == s[j]:
            j += 1
        pi[i] = j
    return pi

print(prefix_function("abacaba"))
```

### Answer

`[0, 0, 1, 0, 1, 2, 3]`

### Why

Borders of "abacaba" grow and reset: "ab" has none (0), "aba" has border
"a" (1), "abac" none (0), then "abaca", "abacab", "abacaba" rebuild borders
"a", "ab", "aba" — lengths 1, 2, 3. The final 3 says the longest proper
prefix that is also a suffix is "aba".

## algorithms-L4-04-string-matching-q03

```yaml
id: algorithms-L4-04-string-matching-q03
format: fill-blank
difficulty: 4
tags: [kmp, failure-links]
source: https://cp-algorithms.com/string/prefix-function.html
last-verified: 2026-09-26
status: verified
```

### Stem

Fill in the fallback so this KMP-style matcher stays O(n + m): on a
mismatch, the pattern pointer must retreat to the longest border of the
part matched so far.

### Code

```python
def kmp_search(text, pat):
    pi = prefix_function(pat)
    j = 0
    hits = []
    for i, c in enumerate(text):
        while j > 0 and c != pat[j]:
            j = ____
        if c == pat[j]:
            j += 1
        if j == len(pat):
            hits.append(i - len(pat) + 1)
            j = pi[j-1]
    return hits
```

### Answer

`pi[j-1]` — accepted variants: `pi[j - 1]`

### Why

Having matched pat[0..j-1], the only positions worth resuming from are its
borders; π[j−1] is the longest one, and the while-loop walks the border
chain until a character matches or the chain bottoms out. Restarting at 0
instead would be correct but O(nm); retreating to `pi[j]` reads one entry
too far and breaks the invariant.

## algorithms-L4-04-string-matching-q04

```yaml
id: algorithms-L4-04-string-matching-q04
format: mcq
difficulty: 4
tags: [kmp, amortized-analysis, big-o]
source: https://cp-algorithms.com/string/prefix-function.html
last-verified: 2026-09-26
status: verified
```

### Stem

The KMP scan contains a nested while-loop that can fire many times for one
text character, yet the whole search is O(n + m). What bounds the total
work of that inner loop?

### Options

- A) The prefix table stores at most m distinct values, so the loop cannot
  iterate more than m times overall across the whole text, however long it
  is
- B) The pattern pointer j rises by at most 1 per text character and every
  while-iteration lowers j, so total decreases ≤ total increases ≤ n
- C) The compiler hoists the loop; the bound is empirical, not analytical
- D) The while-loop can run at most log n times per character because each
  fallback halves j

### Answer

B

### Why

This is a textbook amortized (aggregate) argument: j gains at most one per
character of text, and each `j = pi[j-1]` step strictly lowers j, which
never goes negative — so across the whole scan the inner loop runs at most
n times total, not per character. cp-algorithms uses the same argument to
bound the prefix-function construction itself.

### Why not

- A) The table's *values* are irrelevant; the loop could revisit the same
  value many times across different characters.
- C) The O(n + m) bound is a proof about pointer monotonicity, not a
  measurement.
- D) Borders need not halve — on "aaaa…" each fallback shrinks j by exactly
  1; the bound is amortized, not per-step geometric.

## algorithms-L4-04-string-matching-q05

```yaml
id: algorithms-L4-04-string-matching-q05
format: predict-output
difficulty: 4
tags: [polynomial-hashing, anagrams]
source: https://cp-algorithms.com/string/string-hashing.html
last-verified: 2026-09-26
status: verified
```

### Stem

A junior engineer "hashes" strings by summing character codes; a colleague
uses a polynomial hash (base 31, mod 97). What does this comparison print?

### Code

```python
p, m = 31, 97

def poly_hash(s):
    v = 0
    for i, c in enumerate(s):
        v = (v + (ord(c) - ord('a') + 1) * pow(p, i, m)) % m
    return v

print(sum(map(ord, "ab")) == sum(map(ord, "ba")),
      poly_hash("ab") == poly_hash("ba"))
```

### Answer

`True False`

### Why

Summing codes is permutation-blind: every anagram collides, so "ab" and
"ba" hash equal (True). The polynomial hash weights position i by pᶦ
(cp-algorithms' standard form), so reordering characters changes the value:
h("ab") = 1 + 2·31 = 63 mod 97, h("ba") = 2 + 1·31 = 33 mod 97 (False).
Position-weighting is the entire point of polynomial hashing.

## algorithms-L4-04-string-matching-q06

```yaml
id: algorithms-L4-04-string-matching-q06
format: mcq
difficulty: 4
tags: [string-hashing, collisions, birthday-paradox]
source: https://cp-algorithms.com/string/string-hashing.html
last-verified: 2026-09-26
status: verified
```

### Stem

You compare all pairs among n ≈ 10⁶ strings by a single polynomial hash
with modulus m ≈ 10⁹. Why is this expected to produce false matches?

### Options

- A) A modulus near 10⁹ overflows 64-bit intermediate products
- B) The base 31 is too small for alphabets larger than 26 characters
- C) Polynomial hashes of distinct strings are equal whenever the strings
  share a long common prefix, since the prefix terms dominate
- D) There are ~n²/2 ≈ 5·10¹¹ pairs, far exceeding m, so by the birthday
  bound some pair collides with probability near 1

### Answer

D

### Why

cp-algorithms warns exactly this: with m ≈ 10⁹, comparing 10⁶ strings
pairwise makes collisions near-certain (birthday paradox: collisions become
likely once pair count approaches m). The standard fix is hashing with two
independent moduli, squaring the effective space to ~10¹⁸.

### Why not

- A) 64-bit arithmetic handles (10⁹)·(10⁹)-scale products of the reduced
  operands; overflow is a 32-bit worry here, not the collision cause.
- B) The base must exceed alphabet size for injectivity of single chars,
  but 31 vs 53 does not change the birthday arithmetic that drives this
  failure.
- C) Common prefixes shift the hash by a common additive term; they do not
  by themselves force equality — this confuses hashing with trie behavior.

## algorithms-L4-04-string-matching-q07

```yaml
id: algorithms-L4-04-string-matching-q07
format: what-breaks
difficulty: 5
tags: [rabin-karp, adversarial-inputs, hash-collisions]
source: https://cp-algorithms.com/string/string-hashing.html
last-verified: 2026-09-26
status: verified
```

### Stem

A code-search service uses Rabin-Karp with a hash-only equality check
(no character-by-character verification). Base and modulus are fixed
constants visible in the open-source repo. What breaks when inputs turn
adversarial?

### Scenario

```
match(text, pattern):
    if poly_hash(window) == poly_hash(pattern):  # no verify step
        report match
# base p and mod m are compile-time constants, public
```

### Options

- A) An adversary who knows p and m can construct distinct strings with
  equal hashes, producing false "matches" at will (and, with a verify
  step added, degrading the scan toward O(nm))
- B) The rolling update stops being O(1) because adversarial windows
  invalidate the precomputed powers
- C) Long texts overflow the rolling hash, crashing the scanner on inputs
  past 2⁶⁴ characters
- D) Matching still works but only reports the first occurrence instead of
  all of them

### Answer

A

### Why

With p and m public and fixed, colliding pairs are constructible offline
(cp-algorithms notes a known method generates colliding strings for
m = 2⁶⁴ independently of p, and recommends computing two independent
hashes). Hash-only equality then reports matches that aren't there; adding
verification restores correctness but lets the adversary force a full
compare at every position — the O(nm) degradation. Randomized parameters
per process, double hashing, or a worst-case-linear algorithm (KMP) are
the defenses.

### Why not

- B) Power tables depend only on p, m and length — content cannot
  invalidate them.
- C) The rolling hash reduces mod m each step; there is no accumulating
  overflow to crash on.
- D) Occurrence enumeration is a loop-structure property, untouched by
  collision quality.

## algorithms-L4-04-string-matching-q08

```yaml
id: algorithms-L4-04-string-matching-q08
format: debug-snippet
difficulty: 4
tags: [prefix-function, border-chain, off-by-one]
source: https://cp-algorithms.com/string/prefix-function.html
last-verified: 2026-09-26
status: verified
```

### Stem

This prefix-function attempt returns wrong values for inputs like "aaab"
(it reports π[3] = 1; the correct value is 0). What is the bug?

### Code

```python
def prefix_function(s):
    pi = [0] * len(s)
    for i in range(1, len(s)):
        j = pi[i-1]
        if j > 0 and s[i] != s[j]:   # suspicious
            j = pi[j-1]
        if s[i] == s[j]:
            j += 1
        pi[i] = j
    return pi
```

### Options

- A) The fallback uses `if` instead of `while`: it follows one border link,
  but a mismatch may need the whole border chain
- B) `j = pi[i-1]` should be `j = pi[i]`, since the loop must extend the
  border of the current position, not the previous one
- C) `pi` must be initialized to `[-1] * len(s)`; starting at 0 skips the
  empty border
- D) The final `if s[i] == s[j]` must be `while`, otherwise multi-character
  borders are never built

### Answer

A

### Why

Border shrinking is iterative: if the longest border can't be extended,
try the border-of-the-border, and so on until a match or zero. A single
`if` stops after one hop and then *records j even though it was never
validated*: on "aaab" at the final 'b', j falls 2 → 1, the extension test
fails, and the unvalidated 1 is written as π[3]. cp-algorithms' reference
implementation uses `while (j > 0 && s[i] != s[j])` to walk the chain to
a matching border or to 0.

### Why not

- B) `pi[i]` is the value being computed — reading it would use
  uninitialized state; extending from π[i−1] is correct.
- C) The 0-based convention with π[0] = 0 is standard and sound; −1
  sentinels belong to a different (automaton-style) formulation.
- D) Borders grow by at most one character per position — a single `if`
  extension is provably sufficient there; the chain walk is only needed
  when *shrinking*.

## algorithms-L4-04-string-matching-q09

```yaml
id: algorithms-L4-04-string-matching-q09
format: mcq
difficulty: 4
tags: [z-function, prefix-function, definitions]
source: https://cp-algorithms.com/string/z-function.html
last-verified: 2026-09-26
status: verified
```

### Stem

How does the Z-function value z[i] differ from the prefix-function value
π[i]?

### Options

- A) z[i] counts occurrences of the prefix s[0..i] in s; π[i] locates the
  first one
- B) z[i] is the length of the longest common prefix of s and the suffix
  starting at i; π[i] is the longest border of the prefix ending at i
- C) z[i] is defined only for pattern strings, π[i] only for text strings
- D) z[i] and π[i] measure the same quantity; only the array indexing
  convention differs

### Answer

B

### Why

cp-algorithms: z[i] is "the length of the longest string that is, at the
same time, a prefix of s and a prefix of the suffix of s starting at i" —
an LCP anchored at position i looking *forward*; π[i] is a border of the
prefix ending at i, anchored looking *backward*. Each can be converted to
the other in O(n), which is why either one powers pattern search via the
"pattern#text" concatenation trick.

### Why not

- A) Neither function counts occurrences directly; counting is a derived
  use.
- C) Both are defined for any string; pattern-vs-text roles come from how
  you concatenate, not from the definitions.
- D) They are interconvertible but not equal — e.g. for "aaaaa", z =
  [0,4,3,2,1] while π = [0,1,2,3,4].

## algorithms-L4-04-string-matching-q10

```yaml
id: algorithms-L4-04-string-matching-q10
format: order-steps
difficulty: 4
tags: [kmp, trace, failure-links]
source: https://cp-algorithms.com/string/prefix-function.html
last-verified: 2026-09-26
status: verified
```

### Stem

KMP is scanning text "ababX" with pattern "abab" (π = [0, 0, 1, 2]) and
has just matched all of "abab" (j = 4) when it reads 'X'. Put the matcher's
actions in execution order.

### Steps

- A) Report the completed match of "abab" ending at text index 3, then set
  j = π[3] = 2
- B) Mismatch: 'X' ≠ pat[2] ('a'), fall back j = π[1] = 0
- C) Mismatch: 'X' ≠ pat[0] ('a') with j = 0 — advance to the next text
  character, keeping j = 0
- D) Compare text char 'X' against pat[j] with j = 2

### Answer

A, D, B, C

### Why

On a full match KMP does not reset to zero — it continues from the longest
border (π[m−1] = 2), which is what finds overlapping occurrences. Then the
mismatch on 'X' walks the border chain: from j = 2 to π[1] = 0, and at
j = 0 there is nowhere left to fall, so the text pointer simply moves on.
The text pointer never backs up — that is KMP's defining property.

## algorithms-L4-04-string-matching-q11

```yaml
id: algorithms-L4-04-string-matching-q11
format: fill-blank
difficulty: 4
tags: [substring-hashing, prefix-hashes]
source: https://cp-algorithms.com/string/string-hashing.html
last-verified: 2026-09-26
status: verified
```

### Stem

Prefix hashes are built Horner-style: hp[0] = 0 and
hp[k] = (hp[k-1] * p + s[k-1]) mod m, with pw[t] = pᵗ mod m. Complete the
O(1) substring-hash so that equal substrings of equal length produce equal
values.

### Code

```python
def sub_hash(hp, pw, l, r):          # hash of s[l..r], inclusive
    return (hp[r+1] - hp[l] * ____) % m
```

### Answer

`pw[r - l + 1]` — accepted variants: `pw[r-l+1]`

### Why

Under Horner weighting, hp[r+1] = hp[l] · p^(r−l+1) + hash(s[l..r]):
the first l characters sit shifted left by exactly the substring's length.
Multiplying hp[l] by pw[r−l+1] and subtracting cancels them, leaving a
value that depends only on the substring's content and length. Using
`pw[l]` or `pw[r]` shifts by the wrong amount, so equal substrings at
different positions stop comparing equal — the most common substring-hash
bug.

## algorithms-L4-04-string-matching-q12

```yaml
id: algorithms-L4-04-string-matching-q12
format: mcq
difficulty: 5
tags: [naive-search, worst-case, algorithm-selection]
source: https://cp-algorithms.com/string/prefix-function.html
last-verified: 2026-09-26
status: verified
```

### Stem

Library substring searches run fast in practice, yet a plain naive scan is
Θ(nm) in the worst case. Which input family realizes that worst case for
the naive algorithm?

### Options

- A) Text "abcabc…" with pattern "xyz" — periodic text with a disjoint
  pattern, retried at every one of the n offsets
- B) A pattern longer than half the text, regardless of content
- C) Text "aaa…a" with pattern "aa…ab" — every alignment matches m−1
  characters before failing on the final 'b'
- D) Text and pattern drawn uniformly at random over a large alphabet

### Answer

C

### Why

The naive scan restarts the comparison at every text offset; with
all-'a' text and a pattern of a's ending in 'b', each of the ~n offsets
burns m−1 successful comparisons before the mismatch — Θ(nm) total.
Low-entropy, highly periodic inputs are precisely where border-aware
algorithms (KMP) or two-way matching win, because they refuse to re-verify
characters already known to match.

### Why not

- A) A disjoint pattern fails on the first character of every alignment:
  O(n) comparisons.
- B) Length ratio alone is harmless; without long partial matches there is
  no repeated work to amplify.
- D) Random text over a big alphabet mismatches almost immediately at each
  offset — expected O(n), the naive scan's *best* regime.
