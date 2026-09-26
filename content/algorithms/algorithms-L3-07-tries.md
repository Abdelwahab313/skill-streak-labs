---
lesson: algorithms-L3-07-tries
title: Tries
skill: algorithms
track: trees-graphs
level: L3
status: verified
version-pin: "none (timeless; snippets Python 3.12)"
question-count: 12
updated: 2026-09-26
---

## algorithms-L3-07-tries-q01

```yaml
id: algorithms-L3-07-tries-q01
format: mcq
difficulty: 3
tags: [trie, big-o, lookup]
source: https://cp-algorithms.com/string/aho_corasick.html
last-verified: 2026-09-26
status: verified
```

### Stem

A trie holds n words with total length S. What does the cost of looking up a
single key of length m depend on?

### Options

- A) Only m — one node transition per character, regardless of n or S
- B) S — the whole stored character mass may be touched in the worst case
- C) log n — the trie halves the candidate set at each level
- D) m · log n — a binary search among siblings at each of m levels

### Answer

A

### Why

Lookup walks one edge per character of the query key (cp-algorithms builds
the trie exactly this way for Aho-Corasick: each vertex is a prefix, each
edge one character). The number and size of *other* stored words never
enters — that independence from n is the trie's core selling point over
comparison-based structures.

### Why not

- B) Only the path spelled by the query is touched; unrelated branches are
  never visited.
- C) log n is the balanced-BST mental model; a trie discriminates by
  character position, not by comparisons that halve a set.
- D) Sibling lookup is O(1) with an array or hash of children — there is no
  per-level binary search in the standard structure.

## algorithms-L3-07-tries-q02

```yaml
id: algorithms-L3-07-tries-q02
format: predict-output
difficulty: 3
tags: [trie, end-of-word, membership]
source: https://cp-algorithms.com/string/aho_corasick.html
last-verified: 2026-09-26
status: verified
```

### Stem

What does this program print?

### Code

```python
def insert(root, word):
    node = root
    for ch in word:
        node = node.setdefault(ch, {})
    node["$"] = True

def has_word(root, word):
    node = root
    for ch in word:
        if ch not in node:
            return False
        node = node[ch]
    return "$" in node

root = {}
for w in ["car", "card", "care"]:
    insert(root, w)
print(has_word(root, "car"), has_word(root, "ca"))
```

### Answer

`True False`

### Why

"car" was inserted, so its final node carries the `"$"` terminal marker —
True. "ca" exists as a *path* (it is a prefix of all three words) but no
insert ever ended there, so its node has children `r` and no `"$"` — False.
The terminal marker is what separates "stored word" from "prefix of a stored
word".

## algorithms-L3-07-tries-q03

```yaml
id: algorithms-L3-07-tries-q03
format: mcq
difficulty: 3
tags: [trie, memory, children-representation]
source: https://cp-algorithms.com/string/aho_corasick.html
last-verified: 2026-09-26
status: verified
```

### Stem

For a lowercase-ASCII trie, what is the tradeoff between storing children as
a fixed 26-slot array versus a hash map per node?

### Options

- A) The array supports only static tries; hash-map children are required to
  insert after construction
- B) The hash map makes lookups O(log σ) per character while the array is
  O(1)
- C) The array gives O(1) transitions with no hashing but wastes memory on
  sparse nodes; the hash map is compact but hashes every step
- D) The array cannot represent the end-of-word flag, so it needs an extra
  parallel structure the hash map avoids by storing a terminal key

### Answer

C

### Why

cp-algorithms uses exactly the fixed-array layout (`next[v][ch]`) for speed:
a transition is one indexed load. The price is 26 slots per node even when
one child exists — deep sparse tries can waste most of their memory. A dict
per node allocates only actual children but adds hashing and cache misses to
every step. It is a pure speed-vs-space call, not a capability difference.

### Why not

- A) Both representations insert dynamically; arrays just pre-reserve the
  slots.
- B) A hash map transition is expected O(1), not O(log σ) — that would be a
  sorted-map (BST) child representation.
- D) A terminal flag is one boolean per node in either layout.

## algorithms-L3-07-tries-q04

```yaml
id: algorithms-L3-07-tries-q04
format: fill-blank
difficulty: 3
tags: [trie, insertion, python]
source: https://docs.python.org/3/library/stdtypes.html#dict.setdefault
last-verified: 2026-09-26
status: verified
```

### Stem

Fill in the dict method so that insertion descends into the child node for
`ch`, creating it only when missing.

### Code

```python
def insert(root, word):
    node = root
    for ch in word:
        node = node.____(ch, {})
    node["$"] = True
```

### Answer

`setdefault` — accepted variants: none

### Why

`dict.setdefault(key, default)` returns the existing value if the key is
present, otherwise inserts `default` and returns it (Python stdtypes docs) —
exactly "get child or create child" in one step. Plain `get(ch, {})` would
return a fresh dict *without linking it into the trie*, silently dropping
every inserted word.

## algorithms-L3-07-tries-q05

```yaml
id: algorithms-L3-07-tries-q05
format: debug-snippet
difficulty: 3
tags: [trie, end-of-word, false-positive]
source: https://cp-algorithms.com/string/aho_corasick.html
last-verified: 2026-09-26
status: verified
```

### Stem

This spell-checker reports "cart" → miss correctly, but claims "ca" is a
word after inserting only "cat". What is the bug?

### Code

```python
def contains(root, word):
    node = root
    for ch in word:
        if ch not in node:
            return False
        node = node[ch]
    return True          # suspicious
```

### Options

- A) Descent mutates `node`, so repeated queries corrupt the trie; the walk
  needs a copy of each node
- B) The loop should iterate over `reversed(word)` — tries are built from the
  last character inward
- C) `ch not in node` misses children stored under the terminal key; the test
  must exclude `"$"` explicitly on every step
- D) It returns True for any *prefix* of a stored word; it must check the
  terminal marker on the final node

### Answer

D

### Why

Walking the full query without falling off the trie only proves the query is
a *prefix* of some stored word — every proper prefix of "cat" walks
successfully. Membership needs the extra bit "a word ends here": return
`"$" in node` (or the equivalent flag). This is the single most common trie
bug because prefix-lookup and word-lookup share the identical descent loop.

### Why not

- A) The walk only reads dict entries; rebinding the local `node` mutates
  nothing.
- B) Standard tries key on prefixes, front-to-back; a suffix trie is a
  different (deliberate) structure.
- C) `"$"` never matches a query character, so it can't cause false
  positives on the path — the problem is the return, not the descent.

## algorithms-L3-07-tries-q06

```yaml
id: algorithms-L3-07-tries-q06
format: what-breaks
difficulty: 4
tags: [trie, memory, shared-prefixes]
source: https://cp-algorithms.com/string/aho_corasick.html
last-verified: 2026-09-26
status: verified
```

### Stem

An autocomplete service stores 10 million English words in a trie and is
happy with its memory footprint. The team reuses the same trie to index
10 million 64-character random hex request-ids. What happens?

### Scenario

```text
Before: keys = English words   (heavy prefix sharing)
After:  keys = 64-char random hex ids (near-zero prefix sharing)
```

### Options

- A) Inserts start failing once branching exceeds the 26-way fan-out
  assumption
- B) Memory explodes: with almost no shared prefixes the trie stores ~one
  node per character — ~640M nodes, each with per-node overhead — while
  lookups stay O(64)
- C) Lookups degrade to O(n) because random keys unbalance the trie
- D) The trie silently drops keys that collide on their first 16 characters

### Answer

B

### Why

A trie's memory is proportional to the number of *distinct prefixes* stored.
English words share heavily (thousands of words hang off "con", "pre",
"inter"…), so nodes are amortized across keys. Random ids share almost
nothing: each key contributes ~64 fresh nodes, and per-node overhead (dict
or child array, in any language) multiplies that. The structure still
*works* — lookups remain O(key length) — it just costs an order of
magnitude more memory than a hash set holding the same ids, which is the
right structure once prefix queries aren't needed.

### Why not

- A) Hex needs 16-way fan-out; children maps grow to whatever the alphabet
  is. Nothing fails.
- C) Trie depth is key length, never key count — there is no "unbalancing"
  to suffer.
- D) Tries have no collisions; every distinct key gets a distinct path.

## algorithms-L3-07-tries-q07

```yaml
id: algorithms-L3-07-tries-q07
format: mcq
difficulty: 3
tags: [trie, prefix-count, augmentation]
source: https://cp-algorithms.com/string/aho_corasick.html
last-verified: 2026-09-26
status: verified
```

### Stem

You must answer "how many stored words start with prefix p" in O(|p|). What
augmentation of a plain trie achieves it?

### Options

- A) Run a DFS from the node p reaches, counting terminal markers on demand
- B) Keep a pass-through counter on each node, incremented by every insert
  whose key passes that node; the query walks p and reads the final node's
  counter
- C) Store at each node a list of all words below it and return the list's
  length
- D) Keep a global word count and divide it by the node's depth at query
  time

### Answer

B

### Why

Each insert touches exactly the |word| nodes on its path, so incrementing a
per-node counter costs O(1) extra per character. The counter at node p then
equals the number of inserted words having p as a prefix, read in O(|p|).
This is the standard "augment each node with subtree info you can maintain
on the way down" pattern.

### Why not

- A) Correct but O(subtree size) per query — precisely what the O(|p|)
  requirement rules out.
- C) Correct answers, catastrophic cost: total list storage is O(S²)-ish and
  inserts touch every ancestor's list.
- D) Depth says nothing about how many keys pass through a node.

## algorithms-L3-07-tries-q08

```yaml
id: algorithms-L3-07-tries-q08
format: predict-output
difficulty: 3
tags: [trie, prefix-count, trace]
source: https://cp-algorithms.com/string/aho_corasick.html
last-verified: 2026-09-26
status: verified
```

### Stem

What does this program print?

### Code

```python
def insert(root, word):
    node = root
    for ch in word:
        node = node.setdefault(ch, {"#": 0})
        node["#"] += 1

def count_prefix(root, prefix):
    node = root
    for ch in prefix:
        if ch not in node:
            return 0
        node = node[ch]
    return node["#"]

root = {}
for w in ["apple", "app", "ape", "bat"]:
    insert(root, w)
print(count_prefix(root, "ap"))
```

### Answer

`3`

### Why

"apple", "app" and "ape" each pass through the node for prefix "ap",
bumping its `"#"` counter to 3; "bat" branches off at the root and never
touches it. The query just walks a-p and reads the counter — no traversal
of the subtree.

## algorithms-L3-07-tries-q09

```yaml
id: algorithms-L3-07-tries-q09
format: order-steps
difficulty: 3
tags: [trie, insertion, trace]
source: https://cp-algorithms.com/string/aho_corasick.html
last-verified: 2026-09-26
status: verified
```

### Stem

A trie already contains "car". Put the steps of inserting "cat" in
execution order.

### Steps

- A) At the `a` node, look up child `t`: missing — allocate a fresh node and
  link it under `t`
- B) At the root, follow the existing child `c`
- C) Mark the `t` node with the end-of-word flag
- D) At the `c` node, follow the existing child `a`

### Answer

B, D, A, C

### Why

Insertion reuses the shared prefix "ca" — both transitions already exist
from inserting "car" — and only allocates where the new word diverges (the
`t` child). The terminal flag lands on the last node, recording that a word
(not just a prefix) ends there. Shared-prefix reuse is exactly why the trie
beats storing each word separately.

## algorithms-L3-07-tries-q10

```yaml
id: algorithms-L3-07-tries-q10
format: mcq
difficulty: 4
tags: [trie, hash-set, structure-choice]
source: https://cp-algorithms.com/string/aho_corasick.html
last-verified: 2026-09-26
status: verified
```

### Stem

Both a hash set and a trie store the same dictionary. Which query does the
trie answer asymptotically better?

### Options

- A) "How many words are stored in total" — the trie keeps them sorted, so
  counting is one in-order walk from the root
- B) "Remove this exact word" — the trie frees the whole path in O(1)
- C) "Is this exact word present" — the trie avoids computing a hash
- D) "Enumerate all stored words that start with a prefix" — the trie walks
  only the prefix node's subtree

### Answer

D

### Why

A hash function scatters keys deliberately, destroying prefix locality: the
only way to find all words starting with "pre" in a hash set is a full scan.
The trie *is* an index by prefix — descend |p| edges, then output the
subtree, paying only for matches. Exact membership, by contrast, is O(m)
in both structures (hashing the key also reads all m characters).

### Why not

- A) A total count is O(1) in either structure with a size field; sortedness
  is irrelevant to it.
- B) Deletion still walks the m-node path, and shared nodes must *not* be
  freed — it is no cheaper than in a hash set.
- C) Exact lookup is O(m) either way; the hash set is usually faster in
  practice thanks to one contiguous probe versus m pointer hops.

## algorithms-L3-07-tries-q11

```yaml
id: algorithms-L3-07-tries-q11
format: predict-output
difficulty: 4
tags: [trie, dfs, lexicographic-order]
source: https://cp-algorithms.com/string/aho_corasick.html
last-verified: 2026-09-26
status: verified
```

### Stem

What does this program print?

### Code

```python
def insert(root, word):
    node = root
    for ch in word:
        node = node.setdefault(ch, {})
    node["$"] = {}

def words(node, prefix=""):
    out = []
    if "$" in node:
        out.append(prefix)
    for ch in sorted(k for k in node if k != "$"):
        out.extend(words(node[ch], prefix + ch))
    return out

root = {}
for w in ["dog", "do", "dot", "cat"]:
    insert(root, w)
print(words(root))
```

### Answer

`['cat', 'do', 'dog', 'dot']`

### Why

A DFS that visits children in character order emits stored words in
lexicographic order regardless of insertion order — the trie's shape *is*
the sorted order. "do" prints before "dog"/"dot" because a terminal marker
at a node is emitted before descending into its children (shorter word
first, matching dictionary order); "cat" sorts first because `c` < `d` at
the root.

## algorithms-L3-07-tries-q12

```yaml
id: algorithms-L3-07-tries-q12
format: mcq
difficulty: 4
tags: [radix-tree, path-compression, longest-prefix-match]
source: https://en.wikipedia.org/wiki/Radix_tree
last-verified: 2026-09-26
status: verified
```

### Stem

A compressed trie (radix tree / Patricia trie) differs from a plain trie by
merging every chain of single-child nodes into one edge labelled with the
whole substring. What does this buy?

### Options

- A) Node count drops from O(total characters) to O(number of keys), cutting
  memory and pointer-chasing
- B) It makes the structure append-only, enabling lock-free concurrent reads
  while writers only ever add new edges
- C) It removes the need for end-of-word markers
- D) Lookups drop from O(m) to O(log m) via binary search on edge labels

### Answer

A

### Why

In a compressed trie every node is a branch point or the end of a key, so a
radix tree over n keys has O(n) nodes (fewer than 2n + 1) — independent of
key length. That is why IP routing tables and in-memory
indexes use radix trees for longest-prefix match over long sparse keys: the
64-node chain a random id creates in a plain trie collapses to a single
edge. Lookup still reads every character (O(m)); it just does so across far
fewer nodes.

### Why not

- B) Compression is orthogonal to concurrency; radix trees mutate on insert
  like any trie.
- C) A key that is a prefix of another key still needs a terminal mark on an
  internal node.
- D) Characters must still be compared one by one against edge labels; the
  win is constant-factor and memory, not asymptotic lookup depth.
