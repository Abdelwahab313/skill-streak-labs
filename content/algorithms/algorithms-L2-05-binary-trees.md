---
lesson: algorithms-L2-05-binary-trees
title: Binary trees
skill: algorithms
track: trees-graphs
level: L2
status: verified
version-pin: "none (timeless; snippets Python 3.12)"
question-count: 12
updated: 2026-09-26
---

## algorithms-L2-05-binary-trees-q01

```yaml
id: algorithms-L2-05-binary-trees-q01
format: predict-output
difficulty: 2
tags: [inorder-traversal, bst, trace]
source: https://en.wikipedia.org/wiki/Tree_traversal
last-verified: 2026-09-26
status: verified
```

### Stem

What does this program print?

### Code

```python
class Node:
    def __init__(self, val, left=None, right=None):
        self.val, self.left, self.right = val, left, right

root = Node(8, Node(3, Node(1), Node(6)), Node(10, None, Node(14)))

def inorder(t):
    return inorder(t.left) + [t.val] + inorder(t.right) if t else []

print(inorder(root))
```

### Answer

`[1, 3, 6, 8, 10, 14]`

### Why

The tree is a valid BST, and inorder traversal (left, node, right) of a BST
emits keys in ascending sorted order (Wikipedia, Tree traversal): the recursion exhausts everything
smaller than a node before printing it, then everything larger.

## algorithms-L2-05-binary-trees-q02

```yaml
id: algorithms-L2-05-binary-trees-q02
format: mcq
difficulty: 2
tags: [traversal-order, bst]
source: https://en.wikipedia.org/wiki/Tree_traversal
last-verified: 2026-09-26
status: verified
```

### Stem

Which traversal of a binary search tree visits the keys in ascending sorted
order?

### Options

- A) Postorder (left, right, node)
- B) Preorder (node, left, right)
- C) Level-order (top to bottom, left to right)
- D) Inorder (left, node, right)

### Answer

D

### Why

The BST property says every key in the left subtree is smaller and every key
in the right subtree is larger than the node's key; visiting left-node-right
therefore emits smaller keys, then the key, then larger keys — sorted output
by induction.

### Why not

- A) Postorder emits the root last — the deletion/free order, not sorted
  order.
- B) Preorder emits the root first — useful for serializing/copying a tree,
  not for sorted output.
- C) Level-order follows depth, which is unrelated to key order in a BST.

## algorithms-L2-05-binary-trees-q03

```yaml
id: algorithms-L2-05-binary-trees-q03
format: predict-output
difficulty: 2
tags: [preorder-traversal, trace]
source: https://en.wikipedia.org/wiki/Tree_traversal
last-verified: 2026-09-26
status: verified
```

### Stem

Given `root = Node(8, Node(3, Node(1), Node(6)), Node(10, None, Node(14)))`
(`Node(val, left=None, right=None)`), what does this print?

### Code

```python
def preorder(t):
    return [t.val] + preorder(t.left) + preorder(t.right) if t else []

print(preorder(root))
```

### Answer

`[8, 3, 1, 6, 10, 14]`

### Why

Preorder visits node before children: 8, then the whole left subtree
(3, then its children 1, 6), then the right subtree (10, then its only child
14). This root-first order is why preorder is the standard serialization
order — the first element always identifies the subtree root.

## algorithms-L2-05-binary-trees-q04

```yaml
id: algorithms-L2-05-binary-trees-q04
format: fill-blank
difficulty: 2
tags: [level-order, bfs, python-deque]
source: https://docs.python.org/3/library/collections.html#collections.deque
last-verified: 2026-09-26
status: verified
```

### Stem

Fill in the container class so this level-order traversal runs in O(n)
rather than O(n²).

### Code

```python
import collections

def level_order(root):
    out, q = [], collections.____([root])
    while q:
        node = q.popleft()
        out.append(node.val)
        if node.left: q.append(node.left)
        if node.right: q.append(node.right)
    return out
```

### Answer

`deque` — accepted variants: none

### Why

BFS needs a FIFO queue: `deque` gives O(1) `popleft` and `append` (the docs
guarantee approximately O(1) pops from both ends). Using a plain `list` with
`pop(0)` would shift every remaining element on each dequeue — O(n) per pop,
O(n²) overall.

## algorithms-L2-05-binary-trees-q05

```yaml
id: algorithms-L2-05-binary-trees-q05
format: debug-snippet
difficulty: 3
tags: [bst-validation, range-propagation]
source: https://en.wikipedia.org/wiki/Binary_search_tree
last-verified: 2026-09-26
status: verified
```

### Stem

This BST validator accepts the invalid tree
`Node(10, Node(5), Node(15, Node(6), None))` — the 6 sits in 10's right
subtree but is smaller than 10. What is the bug?

### Code

```python
def is_bst(t):
    if t is None:
        return True
    if t.left and t.left.val >= t.val:
        return False
    if t.right and t.right.val <= t.val:
        return False
    return is_bst(t.left) and is_bst(t.right)
```

### Options

- A) `t.left and ...` skips the check when the child's value is 0 (falsy
  node values short-circuit)
- B) The comparisons should be strict (`>` and `<`), not `>=` and `<=`
- C) The recursion is missing a check that left and right subtree heights
  differ by at most 1
- D) It only compares each node with its immediate children; the BST
  property constrains a node against *all* ancestors — pass down a
  (low, high) range instead

### Answer

D

### Why

The BST invariant is subtree-wide: every key in the right subtree of 10 must
exceed 10, however deep it sits. Local parent-child checks pass here because
6 < 15 (fine locally) while violating the ancestor bound. The standard fix
threads bounds: `check(t, lo, hi)` narrows `lo` when descending right and
`hi` when descending left (the BST property is stated over entire
subtrees, not children).

### Why not

- A) `t.left` tests the node object, not its value — a Node holding 0 is
  still truthy.
- B) The comparisons `>=`/`<=` correctly reject duplicate keys; strictness
  is not the issue — scope is.
- C) Height balance is an AVL/red-black concern; an unbalanced tree can be a
  perfectly valid BST.

## algorithms-L2-05-binary-trees-q06

```yaml
id: algorithms-L2-05-binary-trees-q06
format: mcq
difficulty: 2
tags: [bst-search, tree-height, big-o]
source: https://en.wikipedia.org/wiki/Binary_search_tree
last-verified: 2026-09-26
status: verified
```

### Stem

What is the worst-case cost of searching a binary search tree with n nodes
and height h?

### Options

- A) O(log n) for any BST, since each comparison discards half the remaining
  keys
- B) O(h) — and h ranges from ⌊log₂ n⌋ (balanced) up to n − 1 (degenerate)
- C) O(n) for any BST, since every node may need to be examined
- D) O(h log n), one logarithmic probe per level

### Answer

B

### Why

Search follows one root-to-leaf path, doing O(1) work per node — O(h) total
(Wikipedia: BST operation cost "is linear with respect to the height of the
tree"). The catch is that h is a property of the *shape*, not of n:
a balanced tree gives h ≈ log₂ n, a chain gives h = n − 1. "BST = O(log n)"
is only true with a balancing guarantee.

### Why not

- A) The half-discard argument needs balance; in a chain each comparison
  discards exactly one node.
- C) Search never examines more than one path; O(n) is the worst *shape*,
  not the cost formula.
- D) Multiplies two bounds that describe the same descent; there is one probe
  per level, each O(1).

## algorithms-L2-05-binary-trees-q07

```yaml
id: algorithms-L2-05-binary-trees-q07
format: what-breaks
difficulty: 3
tags: [bst-degeneration, sorted-input]
source: https://en.wikipedia.org/wiki/Binary_search_tree
last-verified: 2026-09-26
status: verified
```

### Stem

A service builds an unbalanced BST index by inserting records as they
arrive. A data migration replays records ordered by key. What happens to the
index?

### Scenario

```python
for key in sorted(keys):     # migration replays in key order
    bst_insert(root, key)    # plain BST, no rebalancing
```

### Options

- A) The tree degenerates into a linked list: each insert goes right of the
  previous maximum, so height becomes n and every operation degrades to
  O(n)
- B) The BST property is violated and lookups return wrong records
- C) The recursion in insert overflows immediately on the second insert
- D) Inserts start failing once the tree exceeds ⌊log₂ n⌋ levels

### Answer

A

### Why

Sorted insertion is the adversarial case for a plain BST: every new key is
the largest so far and becomes the right child of the current deepest node,
producing a right-spine chain of height n − 1 (the Θ(log n) average-case
bounds assume a well-mixed insertion order; sorted order is the opposite,
and the worst case degrades to a singly linked list). Lookups, inserts and deletes all become linear scans; this is
exactly the failure self-balancing trees (AVL, red-black) exist to prevent.

### Why not

- B) The structure stays a *correct* BST — results remain right, only slow.
  Correct-but-linear is what makes this failure easy to miss in tests.
- C) Stack overflow from recursive insert on a long chain is possible at
  large n, but not "immediately on the second insert" — and iterative
  insert avoids it while still being O(n).
- D) Nothing enforces a height limit in a plain BST; inserts happily deepen
  the chain.

## algorithms-L2-05-binary-trees-q08

```yaml
id: algorithms-L2-05-binary-trees-q08
format: predict-output
difficulty: 3
tags: [tree-height, recursion, edge-convention]
source: https://en.wikipedia.org/wiki/Tree_(abstract_data_type)
last-verified: 2026-09-26
status: verified
```

### Stem

Given `root = Node(8, Node(3, Node(1), Node(6)), Node(10, None, Node(14)))`
(`Node(val, left=None, right=None)`), what does this print?

### Code

```python
def height(t):
    if t is None:
        return -1
    return 1 + max(height(t.left), height(t.right))

print(height(root))
```

### Answer

`2`

### Why

Returning −1 for the empty tree makes this the *edges* convention: a leaf
gets 1 + max(−1, −1) = 0, and the root here sits 2 edges above the deepest
leaves (8 → 3 → 1). Under the nodes-counted convention (base case 0) the
same tree would report 3 — knowing which convention a codebase uses is the
whole game with height off-by-ones.

## algorithms-L2-05-binary-trees-q09

```yaml
id: algorithms-L2-05-binary-trees-q09
format: order-steps
difficulty: 3
tags: [iterative-inorder, stack]
source: https://en.wikipedia.org/wiki/Tree_traversal
last-verified: 2026-09-26
status: verified
```

### Stem

Put the phases of iterative (stack-based) inorder traversal in order, as
repeated until both the stack is empty and the cursor is None.

### Steps

- A) Push the cursor node and move the cursor to its left child, repeating
  while the cursor is not None
- B) Pop a node from the stack and visit it
- C) Set the cursor to the just-visited node's right child
- D) Initialize an empty stack and set the cursor to the root

### Answer

D, A, B, C

### Why

The stack records the path of deferred ancestors: dive left as deep as
possible (A), visit the deepest pending node (B), then switch to its right
subtree (C) and repeat the dive. This mechanically simulates the recursion's
call stack — the reason the two traversals emit identical sequences.

## algorithms-L2-05-binary-trees-q10

```yaml
id: algorithms-L2-05-binary-trees-q10
format: mcq
difficulty: 3
tags: [bst-delete, inorder-successor]
source: https://en.wikipedia.org/wiki/Binary_search_tree
last-verified: 2026-09-26
status: verified
```

### Stem

Deleting a BST node that has **two children** requires a replacement key.
Which node supplies it?

### Options

- A) The deeper of the two children, to keep the tree balanced
- B) The root of the taller subtree, chosen to minimize rotations
- C) The inorder successor — the right subtree's minimum (or, symmetrically,
  the inorder predecessor)
- D) The right child, whose entire subtree is then reattached beneath the
  left subtree's rightmost node

### Answer

C

### Why

The replacement must preserve order relative to *both* subtrees, which only
the deleted key's inorder neighbors do. The successor (leftmost node of the
right subtree) has no left child by construction, so removing it from its
old position is a trivial one-child case.

### Why not

- A) Plain BST deletion does no balancing; child depth is irrelevant to
  correctness.
- B) Rotations belong to self-balancing trees (AVL/red-black), not to plain
  BST delete.
- D) Wholesale reattaching the right subtree under the left child produces a
  valid but needlessly deepened tree in naive form — and is not the
  standard two-child algorithm; the question asks for the replacement
  *key*.

## algorithms-L2-05-binary-trees-q11

```yaml
id: algorithms-L2-05-binary-trees-q11
format: fill-blank
difficulty: 2
tags: [bst-search, recursion]
source: https://en.wikipedia.org/wiki/Binary_search_tree
last-verified: 2026-09-26
status: verified
```

### Stem

Fill in the child link so BST search descends the correct side.

### Code

```python
def search(t, x):
    if t is None or t.val == x:
        return t
    if x < t.val:
        return search(t.____, x)
    return search(t.right, x)
```

### Answer

`left` — accepted variants: none

### Why

The BST property routes the descent: keys smaller than t.val can only live
in the left subtree, so `x < t.val` must recurse left. One comparison per
level is what gives search its O(h) bound.

## algorithms-L2-05-binary-trees-q12

```yaml
id: algorithms-L2-05-binary-trees-q12
format: mcq
difficulty: 3
tags: [traversal-reconstruction, serialization]
source: https://en.wikipedia.org/wiki/Tree_traversal
last-verified: 2026-09-26
status: verified
```

### Stem

You are given the preorder and inorder sequences of a binary tree with
distinct keys. How is the tree reconstructed?

### Options

- A) Sort the preorder sequence — it becomes the inorder sequence, and the
  tree is rebuilt as a balanced BST by recursively picking middles
- B) Preorder's first element is the root; locate it in inorder to split
  left and right subtrees, then recurse on the two halves
- C) Zip the two sequences pairwise; each pair (preorder[i], inorder[i]) is
  a parent-child edge
- D) Reconstruction requires postorder too, since two sequences leave the
  root ambiguous

### Answer

B

### Why

Preorder emits root-first, so preorder[0] names the root; every key left of
it in inorder belongs to the left subtree and every key right of it to the
right subtree. The subtree sizes then split the rest of preorder, and the
recursion repeats. Distinct keys make the inorder split unambiguous, which is
why (preorder, inorder) determines a unique binary tree.

### Why not

- A) Sorting preorder does yield inorder for a *BST*, but the tree is a
  general binary tree — and rebuilding "balanced" would invent a shape the
  original never had.
- C) Traversal positions don't align pairwise; index i in the two sequences
  generally names unrelated nodes.
- D) The root is *not* ambiguous — preorder hands it to you at position 0;
  it's inorder alone, or preorder paired with postorder, that can leave the
  shape ambiguous.
