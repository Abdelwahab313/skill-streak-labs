---
lesson: algorithms-L1-04-hash-maps-sets
title: Hash maps & sets
skill: algorithms
track: linked-hash-structures
level: L1
status: verified
version-pin: "none (timeless; snippets Python 3.12, Go 1.27)"
question-count: 12
updated: 2026-09-26
---

## algorithms-L1-04-hash-maps-sets-q01

```yaml
id: algorithms-L1-04-hash-maps-sets-q01
format: mcq
difficulty: 1
tags: [hash-map, big-o, lookup]
source: https://wiki.python.org/moin/TimeComplexity
last-verified: 2026-09-26
status: verified
```

### Stem

What is the *average-case* time complexity of looking up a key in a hash map
(e.g. `d[k]` on a Python dict) holding n entries?

### Options

- A) O(n)
- B) O(√n)
- C) O(1)
- D) O(log n)

### Answer

C

### Why

Hashing maps the key directly to a bucket, so an average lookup does constant
work independent of n (Python wiki TimeComplexity: dict get item is O(1)
average). This is the property the entire "trade memory for speed" family of
techniques is built on.

### Why not

- A) O(n) is the hash map's *worst case* (pathological collisions) or a plain
  list scan — not the expected cost.
- B) O(√n) doesn't arise in hashing; it's a distractor from
  square-root-decomposition techniques.
- D) O(log n) is a *sorted tree* map (e.g. C++ std::map); hash maps skip the
  comparison descent entirely.

## algorithms-L1-04-hash-maps-sets-q02

```yaml
id: algorithms-L1-04-hash-maps-sets-q02
format: mcq
difficulty: 2
tags: [hashable, dict-keys]
source: https://docs.python.org/3/glossary.html#term-hashable
last-verified: 2026-09-26
status: verified
```

### Stem

What happens when you run `d = {}; d[[1, 2]] = "x"` in Python?

### Options

- A) It works, but the entry becomes unreachable if the list is later mutated
- B) ValueError — dict keys must be strings or numbers
- C) The key is stored as the tuple `(1, 2)` automatically
- D) TypeError — a list is unhashable, so it can't be a dict key

### Answer

D

### Why

Dict keys must be hashable: they need a hash value that never changes during
their lifetime (Python glossary, "hashable"). Mutable built-ins — list, dict,
set — define no `__hash__`, so using one as a key raises
`TypeError: unhashable type: 'list'`. The immutable counterpart (a tuple of
hashables) works.

### Why not

- A) That mutation hazard is exactly *why* the operation is banned up front
  rather than allowed to corrupt the table.
- B) Any hashable object can be a key (tuples, frozensets, user objects) —
  the restriction is hashability, not a type whitelist; and the error is
  TypeError.
- C) Python never silently converts key types; you must write the tuple
  yourself.

## algorithms-L1-04-hash-maps-sets-q03

```yaml
id: algorithms-L1-04-hash-maps-sets-q03
format: predict-output
difficulty: 2
tags: [frequency-count, dict-get, trace]
source: https://docs.python.org/3/library/stdtypes.html
last-verified: 2026-09-26
status: verified
```

### Stem

What does this program print?

### Code

```python
counts = {}
for ch in "abracadabra":
    counts[ch] = counts.get(ch, 0) + 1
print(counts["a"], counts["b"], len(counts))
```

### Answer

`5 2 5`

### Why

`get(ch, 0)` returns 0 for unseen keys, so the loop builds a frequency table
in one O(n) pass: "abracadabra" has a×5, b×2, r×2, c×1, d×1 — five distinct
characters. This get-with-default pattern avoids the KeyError that plain
`counts[ch] += 1` would raise on first sight of a character.

## algorithms-L1-04-hash-maps-sets-q04

```yaml
id: algorithms-L1-04-hash-maps-sets-q04
format: fill-blank
difficulty: 2
tags: [two-sum, complement, hash-map]
source: https://wiki.python.org/moin/TimeComplexity
last-verified: 2026-09-26
status: verified
```

### Stem

Complete the one-pass hash-map two-sum: for each element, look up the value
that would complete the pair.

### Code

```python
def two_sum(nums, target):
    seen = {}                    # value -> index
    for i, x in enumerate(nums):
        need = ____
        if need in seen:
            return (seen[need], i)
        seen[x] = i
    return None
```

### Answer

`target - x` — accepted variants: `target-x`

### Why

The pair (a, b) satisfies a + b = target exactly when b = target − a; storing
seen values in a dict turns "have I met my complement?" into an O(1) average
lookup, making the whole scan O(n) instead of the O(n²) all-pairs check.

## algorithms-L1-04-hash-maps-sets-q05

```yaml
id: algorithms-L1-04-hash-maps-sets-q05
format: predict-output
difficulty: 2
tags: [go-maps, comma-ok, zero-value]
source: https://go.dev/blog/maps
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
    m := map[string]int{"a": 1}
    v, ok := m["b"]
    fmt.Println(v, ok)
}
```

### Answer

`0 false`

### Why

Fetching an absent key from a Go map returns the value type's zero value —
0 for int — never a panic (Go blog, "Go maps in action"). The two-value
"comma ok" form is how you distinguish "stored zero" from "missing": `ok` is
false here because "b" was never set.

## algorithms-L1-04-hash-maps-sets-q06

```yaml
id: algorithms-L1-04-hash-maps-sets-q06
format: what-breaks
difficulty: 2
tags: [go-maps, iteration-order]
source: https://go.dev/blog/maps
last-verified: 2026-09-26
status: verified
```

### Stem

A Go service formats a report by ranging over a map and writing entries in
loop order. A snapshot test pins the exact output string. What happens across
test runs?

### Scenario

```go
for k, v := range settings {          // settings is a map[string]int
    fmt.Fprintf(w, "%s=%d\n", k, v)   // snapshot test pins this output
}
```

### Options

- A) The test passes consistently — Go maps iterate in sorted key order
- B) The test passes consistently — Go maps iterate in key-insertion order
- C) The test is flaky — Go's map iteration order is not specified and varies
  run to run, so the lines come out in different orders
- D) The code fails to compile — ranging over a map requires sorted keys

### Answer

C

### Why

"When iterating over a map with a range loop, the iteration order is not
specified and is not guaranteed to be the same from one iteration to the
next" (Go blog, "Go maps in action") — the runtime deliberately randomizes it
so programs can't accidentally depend on it. Deterministic output requires
extracting the keys, sorting them, then indexing the map.

### Why not

- A) Sorted iteration is a sorted-tree-map property (or something you build
  yourself); Go's hash map has no ordering.
- B) Insertion-order iteration is a *Python 3.7+ dict* guarantee; Go
  explicitly refuses to promise any order.
- D) `range` over a map is perfectly legal Go; the problem is behavioral, not
  syntactic.

## algorithms-L1-04-hash-maps-sets-q07

```yaml
id: algorithms-L1-04-hash-maps-sets-q07
format: predict-output
difficulty: 1
tags: [sets, dedupe, trace]
source: https://docs.python.org/3/library/stdtypes.html
last-verified: 2026-09-26
status: verified
```

### Stem

What does this program print?

### Code

```python
nums = [1, 2, 2, 3, 3, 3]
s = set(nums)
print(len(s), sorted(s))
```

### Answer

`3 [1, 2, 3]`

### Why

A set stores each distinct value once, so constructing one from a list is the
idiomatic O(n)-average dedupe; the three distinct values survive. `sorted(s)`
is needed for a stable display because sets themselves have no defined order.

## algorithms-L1-04-hash-maps-sets-q08

```yaml
id: algorithms-L1-04-hash-maps-sets-q08
format: debug-snippet
difficulty: 2
tags: [dict-iteration, mutation]
source: https://docs.python.org/3/library/stdtypes.html
last-verified: 2026-09-26
status: verified
```

### Stem

This cleanup function raises `RuntimeError: dictionary changed size during
iteration` whenever there is something to delete. What is the correct
diagnosis?

### Code

```python
def drop_zeros(d):
    for k in d:
        if d[k] == 0:
            del d[k]
    return d
```

### Options

- A) Deleting keys while iterating the same dict is forbidden; fix: iterate
  over a snapshot, e.g. `for k in list(d):`
- B) Dicts can only be shrunk via comprehension; `del` never works on dict
  entries
- C) The loop variable `k` becomes stale after a delete; fix: re-fetch keys
  each iteration with `d.keys()`
- D) `del d[k]` is invalid syntax for dicts; fix: `d.pop(k)`

### Answer

A

### Why

A dict may not change size while a live iterator walks it — the stdtypes docs
warn that "iterating views while adding or deleting entries in the dictionary
may raise a RuntimeError", and CPython raises it on the next step. Iterating `list(d)` snapshots the keys first, so deletions
touch the dict but not the sequence being iterated. A dict comprehension
building the survivors is the other idiomatic fix.

### Why not

- B) `del` works fine on dict entries outside iteration; the constraint is
  about concurrent modification, not the operator.
- C) `d.keys()` is a live *view* over the same dict — it raises the identical
  RuntimeError; the fix must materialize a copy.
- D) `del d[k]` is the standard deletion statement; `pop` would fail the same
  way inside this loop.

## algorithms-L1-04-hash-maps-sets-q09

```yaml
id: algorithms-L1-04-hash-maps-sets-q09
format: mcq
difficulty: 2
tags: [hash-collisions, worst-case]
source: https://wiki.python.org/moin/TimeComplexity
last-verified: 2026-09-26
status: verified
```

### Stem

A hash map's lookups are O(1) on average. What is the standard worst-case
lookup bound, and what causes it?

### Options

- A) O(1), because a good hash function guarantees distinct slots for
  distinct keys, even at full load
- B) O(n), when many keys collide into the same bucket and must be probed one
  by one
- C) O(log n), because buckets are kept as balanced trees in all
  implementations
- D) O(n log n), because the table re-sorts on every resize

### Answer

B

### Why

If the hash function funnels many keys to the same bucket — adversarial input
or a terrible hash — lookup degenerates to scanning those colliding entries:
O(n) (Python wiki lists dict operations as O(n) amortized worst case). Good
hash functions and resizing keep this rare, which is why the *expected* cost
stays O(1).

### Why not

- A) Hash functions map an unbounded key space into finitely many slots —
  collisions are unavoidable in principle (pigeonhole), only manageable.
- C) Treeified buckets are a specific mitigation in some implementations
  (e.g. Java 8 HashMap), not a universal guarantee you can assume.
- D) Hash tables never sort; resizing rehashes in O(n), and that cost is
  amortized across insertions, not a lookup bound.

## algorithms-L1-04-hash-maps-sets-q10

```yaml
id: algorithms-L1-04-hash-maps-sets-q10
format: mcq
difficulty: 2
tags: [python-dict, insertion-order]
source: https://docs.python.org/3/library/stdtypes.html
last-verified: 2026-09-26
status: verified
```

### Stem

In modern Python (3.7+), what order does `list(d.keys())` return for a dict
`d`?

### Options

- A) Ascending sorted order of the keys
- B) An unspecified order that varies between runs
- C) Descending order of access frequency
- D) The order keys were first inserted

### Answer

D

### Why

Since Python 3.7 the language guarantees dicts preserve insertion order
(stdtypes: "Dictionaries preserve insertion order"); updating an existing
key's value keeps its original position. This is a Python-specific guarantee
— hash maps in general (e.g. Go) promise no order at all.

### Why not

- A) Sorted iteration requires `sorted(d)`; hashing does not keep keys
  sorted.
- B) That describes Go maps (and pre-3.6 CPython); relying on it in reverse —
  assuming *no* order in Python — leads to unnecessary OrderedDict imports.
- C) Frequency-ordered structures (LFU caches) exist, but dicts never reorder
  on access.

## algorithms-L1-04-hash-maps-sets-q11

```yaml
id: algorithms-L1-04-hash-maps-sets-q11
format: order-steps
difficulty: 2
tags: [hash-table, lookup, internals]
source: https://en.wikipedia.org/wiki/Hash_table
last-verified: 2026-09-26
status: verified
```

### Stem

Put the steps of a hash-table lookup `d[key]` in execution order.

### Steps

- A) Compare the stored key(s) at that slot with the query key for equality,
  probing further on collision
- B) Compute `hash(key)`
- C) Return the value associated with the matching key (or raise/return
  missing)
- D) Reduce the hash to a slot index (e.g. modulo table size)

### Answer

B, D, A, C

### Why

Hash → index → verify → fetch. The equality check at the slot is why keys need
both `__hash__` *and* `__eq__`: the hash only narrows the search to a slot;
equality confirms the match among possible colliders.

## algorithms-L1-04-hash-maps-sets-q12

```yaml
id: algorithms-L1-04-hash-maps-sets-q12
format: mcq
difficulty: 2
tags: [frozenset, hashable, dict-keys]
source: https://docs.python.org/3/library/stdtypes.html
last-verified: 2026-09-26
status: verified
```

### Stem

You need a *set of values* to act as a single dictionary key (e.g. caching by
a group of tags, ignoring order). Which Python type does the job?

### Options

- A) `dict` with the values as keys
- B) `frozenset`
- C) `set`
- D) `list` (sorted first)

### Answer

B

### Why

`frozenset` is the immutable, hashable twin of `set` (stdtypes): it has
set semantics — order-insensitive equality — plus a stable hash, so
`d[frozenset(tags)]` works and two tag groups with the same members hit the
same entry.

### Why not

- A) Dicts are also mutable/unhashable, and nesting one as a key confuses
  container with key.
- C) A plain `set` is mutable and therefore unhashable — TypeError as a dict
  key.
- D) Lists are unhashable regardless of sorting; a sorted *tuple* would work
  but requires the sort and isn't order-insensitive by nature.
