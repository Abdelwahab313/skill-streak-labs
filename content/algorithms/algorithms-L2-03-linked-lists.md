---
lesson: algorithms-L2-03-linked-lists
title: Linked lists
skill: algorithms
track: linked-hash-structures
level: L2
status: verified
version-pin: "none (timeless; snippets Python 3.12, Go 1.27)"
question-count: 12
updated: 2026-09-26
---

## algorithms-L2-03-linked-lists-q01

```yaml
id: algorithms-L2-03-linked-lists-q01
format: mcq
difficulty: 2
tags: [linked-list, insertion, big-o]
source: https://en.wikipedia.org/wiki/Linked_list
last-verified: 2026-09-26
status: verified
```

### Stem

What is the cost of inserting a new element at the *head* of a singly linked
list of n nodes?

### Options

- A) O(n) — the list must be traversed to verify uniqueness before the new
  head is linked
- B) O(n) — all nodes must be shifted one position
- C) O(1) — point the new node at the old head and update the head reference
- D) O(log n) — the list must be rebalanced

### Answer

C

### Why

Head insertion is two pointer writes (`new.next = head; head = new`),
independent of n — the linked list's headline advantage over arrays, which
pay O(n) shifting for front insertion. The trade: the list gives up O(1)
indexed access to get it.

### Why not

- A) Plain lists don't enforce uniqueness; nothing requires traversal.
- B) Shifting is an *array* cost — contiguous storage is exactly what a
  linked list doesn't have.
- D) Rebalancing belongs to trees; a list has no balance invariant.

## algorithms-L2-03-linked-lists-q02

```yaml
id: algorithms-L2-03-linked-lists-q02
format: mcq
difficulty: 2
tags: [linked-list, indexing, big-o]
source: https://en.wikipedia.org/wiki/Linked_list
last-verified: 2026-09-26
status: verified
```

### Stem

What is the cost of reading the element at position i in a singly linked
list?

### Options

- A) O(1) — nodes are addressable by index arithmetic
- B) O(log n) — the list is searched by halving
- C) O(1) amortized — positions are cached after first access, like a lookup
  table
- D) O(i) — the list must be walked node by node from the head

### Answer

D

### Why

Nodes live at scattered heap addresses connected only by `next` pointers, so
reaching position i means following i pointers from the head. No random
access — the mirror image of the array trade-off (arrays: O(1) index, O(n)
front-insert).

### Why not

- A) Index arithmetic requires contiguous storage; linked nodes have no
  computable addresses.
- B) Halving needs jumping to a middle — impossible without random access
  (that's why binary search doesn't help on linked lists).
- C) Standard lists keep no position cache; every access re-walks.

## algorithms-L2-03-linked-lists-q03

```yaml
id: algorithms-L2-03-linked-lists-q03
format: predict-output
difficulty: 2
tags: [linked-list, deletion, bypass, trace]
source: https://en.wikipedia.org/wiki/Linked_list
last-verified: 2026-09-26
status: verified
```

### Stem

What does this program print?

### Code

```python
class Node:
    def __init__(self, val, nxt=None):
        self.val = val
        self.next = nxt

head = Node(1, Node(2, Node(3)))
head.next = head.next.next      # bypass a node

cur, out = head, []
while cur:
    out.append(cur.val)
    cur = cur.next
print(out)
```

### Answer

`[1, 3]`

### Why

`head.next = head.next.next` re-routes node 1's pointer around node 2,
straight to node 3 — deletion by bypass, O(1) once you stand at the
*predecessor* of the victim. Node 2 becomes unreachable (and garbage
collected in Python); traversal sees 1 → 3.

## algorithms-L2-03-linked-lists-q04

```yaml
id: algorithms-L2-03-linked-lists-q04
format: fill-blank
difficulty: 3
tags: [linked-list, reversal]
source: https://en.wikipedia.org/wiki/Linked_list
last-verified: 2026-09-26
status: verified
```

### Stem

Complete the iterative in-place reversal: each node's pointer must be turned
to face the portion already reversed.

### Code

```python
def reverse(head):
    prev = None
    cur = head
    while cur:
        nxt = cur.next
        cur.next = ____
        prev = cur
        cur = nxt
    return prev
```

### Answer

`prev`

### Why

The loop maintains: `prev` heads the already-reversed prefix, `cur` heads the
untouched suffix. Turning `cur.next` to `prev` grafts the current node onto
the reversed part; `nxt` was saved first because that pointer is about to be
overwritten. When `cur` runs off the end, `prev` is the new head — O(n) time,
O(1) space.

## algorithms-L2-03-linked-lists-q05

```yaml
id: algorithms-L2-03-linked-lists-q05
format: debug-snippet
difficulty: 3
tags: [linked-list, pointer-order, self-loop]
source: https://en.wikipedia.org/wiki/Linked_list
last-verified: 2026-09-26
status: verified
```

### Stem

After calling `insert_after(p, x)`, every traversal of the list hangs in an
infinite loop at the new node. What went wrong?

### Code

```python
def insert_after(p, val):
    n = Node(val)
    p.next = n
    n.next = p.next
```

### Options

- A) Inserting after `p` requires also updating the node *before* `p`
- B) Wrong write order: `p.next = n` ran first, so `n.next = p.next` points
  the new node at itself; fix: assign `n.next` before `p.next`
- C) `Node(val)` must be created with an explicit `next=None` or it aliases
  the previous node
- D) `insert_after` needs to return `n`, otherwise the node is garbage
  collected mid-traversal, leaving a dangling reference the loop keeps
  revisiting

### Answer

B

### Why

Line order is the whole algorithm: the old successor must be captured into
`n.next` while `p.next` still holds it. Writing `p.next = n` first destroys
the only reference to the rest of the list *and* makes the second line read
back `n` itself — `n.next = n`, a self-cycle that turns every traversal into
an infinite loop.

### Why not

- A) In a *singly* linked list, inserting after p touches only p and the new
  node; predecessors are irrelevant.
- C) A default of `None` (as in the usual Node class) is fine; the alias is
  created by the assignment order, not construction.
- D) `p.next = n` keeps the node reachable from the list; Python won't
  collect it, and GC has nothing to do with the hang.

## algorithms-L2-03-linked-lists-q06

```yaml
id: algorithms-L2-03-linked-lists-q06
format: mcq
difficulty: 2
tags: [cycle-detection, floyd, fast-slow]
source: https://en.wikipedia.org/wiki/Cycle_detection
last-verified: 2026-09-26
status: verified
```

### Stem

Floyd's tortoise-and-hare walks a linked list with a slow pointer (1 step)
and a fast pointer (2 steps). How does it decide whether the list contains a
cycle?

### Options

- A) If the fast pointer ever equals the slow pointer, there is a cycle; if
  fast reaches the end (None), there is none
- B) It marks each visited node and stops at the first already-marked one
- C) It counts nodes and compares the count to the list's stored length
- D) If the fast pointer reaches the end in fewer than n/2 steps, there is a
  cycle, because the cycle shortened its path to the tail

### Answer

A

### Why

In a cycle both pointers eventually orbit the same loop, and the gap between
them shrinks by one node per step (relative speed 1), forcing a meeting; in an
acyclic list the fast pointer simply falls off the end (Wikipedia, cycle
detection — Floyd's algorithm). O(n) time, O(1) space — no marking, no
counting.

### Why not

- B) Marking visited nodes (or a visited set) is the O(n)-*space*
  alternative; Floyd's point is avoiding it.
- C) Linked lists carry no trustworthy stored length, and a cycle makes
  counting non-terminating.
- D) The fast pointer *never* reaches an end if there's a cycle — early
  termination signals the opposite.

## algorithms-L2-03-linked-lists-q07

```yaml
id: algorithms-L2-03-linked-lists-q07
format: predict-output
difficulty: 2
tags: [fast-slow, middle, trace]
source: https://en.wikipedia.org/wiki/Cycle_detection
last-verified: 2026-09-26
status: verified
```

### Stem

What does this program print? (`Node` is the usual `val`/`next` class.)

### Code

```python
head = Node(1, Node(2, Node(3, Node(4, Node(5)))))
slow = fast = head
while fast and fast.next:
    slow = slow.next
    fast = fast.next.next
print(slow.val)
```

### Answer

`3`

### Why

The hare moves two nodes per step, the tortoise one: when fast exhausts the
5-node list (1→3→5, then `fast.next` is None), slow has covered half the
distance and stands on the middle node, 3. One pass, no length computation —
the standard "find the middle" idiom.

## algorithms-L2-03-linked-lists-q08

```yaml
id: algorithms-L2-03-linked-lists-q08
format: what-breaks
difficulty: 3
tags: [linked-list, indexed-loop, quadratic]
source: https://en.wikipedia.org/wiki/Linked_list
last-verified: 2026-09-26
status: verified
```

### Stem

A utility library exposes a linked list with `get(i)` (walks from the head).
A new report loops over the list by index. It ships after passing tests on
100-element lists. What happens on the production list of 1,000,000
elements?

### Scenario

```python
for i in range(linked.size()):
    process(linked.get(i))     # get(i) walks i nodes from the head
```

### Options

- A) It works fine — `get(i)` results are memoized by any reasonable library
- B) The loop does 1 + 2 + … + n pointer hops — O(n²), roughly 5×10¹¹ steps
  here — so the report effectively never finishes; fix: traverse once via
  node pointers (or an iterator)
- C) It finishes in O(n log n) because later gets reuse earlier partial walks
- D) It crashes with a stack overflow, since `get` recurses i levels deep

### Answer

B

### Why

Each `get(i)` restarts from the head and walks i nodes, so the loop sums to
n(n−1)/2 hops — the hidden-quadratic trap of putting an O(i) accessor inside
an O(n) loop. Sequential access is what linked lists are *good* at, but only
through a running node pointer; index-style iteration silently discards that
advantage.

### Why not

- A) Memoizing positional lookups on a mutable list is unsound and not
  something to assume; the stated implementation walks from the head.
- C) Plain `get(i)` calls share no state between calls; no partial-walk reuse
  exists unless you build it.
- D) The described `get` walks iteratively — a loop of pointer hops uses no
  extra stack; the failure is time, not depth.

## algorithms-L2-03-linked-lists-q09

```yaml
id: algorithms-L2-03-linked-lists-q09
format: mcq
difficulty: 3
tags: [doubly-linked, deletion]
source: https://en.wikipedia.org/wiki/Doubly_linked_list
last-verified: 2026-09-26
status: verified
```

### Stem

You hold a direct reference to a node somewhere in the middle of a list and
must delete that node. Why does a *doubly* linked list make this O(1) while a
singly linked list makes it O(n)?

### Options

- A) Doubly linked nodes are stored contiguously, so deletion is a memory
  copy
- B) A doubly linked list keeps a hash index from node to position
- C) Deletion must rewire the predecessor's next pointer; a doubly linked
  node carries a `prev` link to reach it instantly, a singly linked list must
  walk from the head to find it
- D) Singly linked lists must rebuild the entire list after any deletion

### Answer

C

### Why

Unlinking node x means `x.prev.next = x.next` (and `x.next.prev = x.prev`).
The doubly linked node carries both neighbors — this is exactly why LRU
caches pair a hash map with a doubly linked list. In a singly linked list the
predecessor is unreachable from x, so an O(n) walk from the head must find
it first.

### Why not

- A) Linked lists (of either kind) are non-contiguous by definition; no
  copying is involved in unlinking.
- B) No hash index exists inside the list; when you *add* one externally
  (LRU pattern), it maps keys to nodes, and the O(1) unlink still relies on
  `prev`.
- D) Deletion only touches the neighbors; the rest of the list is untouched
  in both variants.

## algorithms-L2-03-linked-lists-q10

```yaml
id: algorithms-L2-03-linked-lists-q10
format: order-steps
difficulty: 3
tags: [reversal, trace]
source: https://en.wikipedia.org/wiki/Linked_list
last-verified: 2026-09-26
status: verified
```

### Stem

Trace the iterative reversal (`prev`/`cur`, saving `nxt` each round) of the
list 1 → 2 → 3. Put the states in chronological order.

### Steps

- A) Node 1's next is turned to None; prev = 1, cur = node 2
- B) Node 3's next is turned to node 2; cur becomes None — return prev
  (node 3)
- C) Initialize prev = None, cur = node 1
- D) Node 2's next is turned to node 1; prev = 2, cur = node 3

### Answer

C, A, D, B

### Why

Each iteration flips exactly one arrow to point backwards, growing the
reversed prefix by one node: None←1, then None←1←2, then None←1←2←3. The old
head (1) correctly ends as the tail pointing at None because `prev` started
as None.

## algorithms-L2-03-linked-lists-q11

```yaml
id: algorithms-L2-03-linked-lists-q11
format: predict-output
difficulty: 2
tags: [go, container-list, trace]
source: https://pkg.go.dev/container/list
last-verified: 2026-09-26
status: verified
```

### Stem

What does this Go program print?

### Code

```go
package main

import (
    "container/list"
    "fmt"
)

func main() {
    l := list.New()
    l.PushBack(2)
    l.PushFront(1)
    l.PushBack(3)
    for e := l.Front(); e != nil; e = e.Next() {
        fmt.Print(e.Value, " ")
    }
}
```

### Answer

`1 2 3 `

### Why

`container/list` is a doubly linked list: `PushBack` appends at the tail,
`PushFront` prepends at the head. After the three calls the order is
1, 2, 3, and the canonical `Front()`/`Next()` loop walks head to tail.
(`e.Value` is an `any` — a real program type-asserts it.)

## algorithms-L2-03-linked-lists-q12

```yaml
id: algorithms-L2-03-linked-lists-q12
format: mcq
difficulty: 2
tags: [linked-list, memory-overhead]
source: https://en.wikipedia.org/wiki/Linked_list
last-verified: 2026-09-26
status: verified
```

### Stem

Compared with storing n small values in an array, what is the main *memory*
cost of a singly linked list of the same values?

### Options

- A) Each node duplicates the value for safety
- B) The list must reserve double capacity for growth, like a dynamic array,
  so half the reserved nodes sit empty
- C) The head pointer grows with the length of the list
- D) Every element also stores a pointer (plus per-node allocation overhead),
  often larger than the value itself

### Answer

D

### Why

Each node carries the payload *plus* a next pointer (8 bytes on 64-bit) plus
allocator/object overhead — for small values the bookkeeping dominates the
data. Scattered nodes also lose the cache locality of a contiguous array,
which is the time-side echo of the same layout difference.

### Why not

- A) No duplication occurs; one value lives in one node.
- B) Over-allocation is the *dynamic array's* strategy; linked lists allocate
  exactly per node — that's their point.
- C) The head is a single fixed-size pointer regardless of length.
