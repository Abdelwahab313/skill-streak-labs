---
lesson: data-intensive-L3-02-conflict-resolution-crdts
title: Multi-leader conflicts, version vectors & CRDTs
skill: data-intensive
track: replication-sharding
level: L3
status: verified
version-pin: "DDIA 2nd ed. (O'Reilly, March 2026)"
question-count: 12
updated: 2026-09-26
---

## data-intensive-L3-02-conflict-resolution-crdts-q01

```yaml
id: data-intensive-L3-02-conflict-resolution-crdts-q01
format: mcq
difficulty: 3
tags: [siblings, semantic-reconciliation, dynamo]
source: https://www.allthingsdistributed.com/files/amazon-dynamo-sosp2007.pdf
last-verified: 2026-09-26
status: verified
```

### Stem

In Dynamo, a `get()` sometimes returns several versions of one object instead of
one. When does the store hand that choice back to the application?

### Options

- A) Whenever the replicas that answered the read disagree about the value,
  even when one version's clock already contains the other's history
- B) Whenever fewer than R replicas answer the read in time, so the store
  cannot tell which of the answers it did get is the most recent one
- C) Whenever two versions carry different wall-clock timestamps and the
  newest timestamp came from a node whose clock is known to be skewed
- D) Only when the versions' vector clocks show that neither descends from
  the other, so the store cannot pick one without losing changes

### Answer

D

### Why

The paper: "Most of the time, new versions subsume the previous version(s), and the
system itself can determine the authoritative version (syntactic reconciliation)."
Only when branches are causally concurrent does "the client ... perform the
reconciliation in order to collapse multiple branches of data evolution back into
one (semantic reconciliation)."

### Why not

- A) If one clock dominates the other, the older version is simply forgotten.
- B) Too few replies makes the read fail; it does not create siblings.
- C) Dynamo orders versions by vector clocks, not wall-clock timestamps.

## data-intensive-L3-02-conflict-resolution-crdts-q02

```yaml
id: data-intensive-L3-02-conflict-resolution-crdts-q02
format: predict-output
difficulty: 3
tags: [version-vectors, concurrency, causality]
source: https://www.allthingsdistributed.com/files/amazon-dynamo-sosp2007.pdf
last-verified: 2026-09-26
status: verified
```

### Stem

These are the clocks of versions D3 and D4 from the Dynamo paper's example. What
does this print?

### Code

```python
def compare(a, b):
    nodes = a.keys() | b.keys()
    le = all(a.get(n, 0) <= b.get(n, 0) for n in nodes)
    ge = all(a.get(n, 0) >= b.get(n, 0) for n in nodes)
    if le and ge: return "equal"
    if le: return "a before b"
    if ge: return "b before a"
    return "concurrent"

D3 = {"Sx": 2, "Sy": 1}
D4 = {"Sx": 2, "Sz": 1}
print(compare(D3, D4))
```

### Answer

`concurrent`

### Why

D3 has an `Sy` update that D4 lacks and D4 has an `Sz` update that D3 lacks, so
neither vector is less than or equal to the other everywhere. The paper: a node
"that is aware of D3 and receives D4 will find that there is no causal relation
between them... Both versions of the data must be kept."

### Verified-output

```text
concurrent
```

docker python:3.12-slim (Python 3.12.14)

## data-intensive-L3-02-conflict-resolution-crdts-q03

```yaml
id: data-intensive-L3-02-conflict-resolution-crdts-q03
format: what-breaks
difficulty: 3
tags: [siblings, union-merge, deletes]
source: https://www.allthingsdistributed.com/files/amazon-dynamo-sosp2007.pdf
last-verified: 2026-09-26
status: verified
trap: true
```

### Stem

A cart service stores each cart as a set and resolves siblings by taking the union
of all versions. During a partition, the user removes the pen on one replica while
adding a cup on another. What does the merged cart contain?

### Scenario

```python
v1 = {"book", "pen"}
x = v1 - {"pen"}          # replica X: user removes the pen
y = v1 | {"cup"}          # replica Y, concurrently: user adds a cup
print(sorted(x | y))      # client merges the two siblings by union
```

### Options

- A) `['book', 'cup']`, because the union keeps the newest action for each
  item and the removal on X happened after the pen was first added
- B) `['book', 'cup', 'pen']`, because the pen is still in Y's sibling, and
  a union cannot tell a removed item from one that was never there
- C) `['book', 'pen']`, because the union keeps only items present in both
  siblings, and the cup exists only in the sibling written on Y
- D) The merge raises an error, because the siblings disagree about the pen
  and a union requires both versions to hold the same set of items

### Answer

B

### Why

A plain set has no record of removals, so the union resurrects the pen. The Dynamo
paper accepts this for carts: "an 'add to cart' operation is never lost. However,
deleted items can resurface." Keeping removals needs removal markers or a set CRDT
that tracks which adds a remove has seen. The run printed `['book', 'cup', 'pen']`.

### Why not

- A) A set carries no per-item history to order the actions by.
- C) That is an intersection, which would lose the cup the user added.
- D) Union is defined for any two sets; nothing checks for disagreement.

### Verified-output

```text
['book', 'cup', 'pen']
```

docker python:3.12-slim (Python 3.12.14)

## data-intensive-L3-02-conflict-resolution-crdts-q04

```yaml
id: data-intensive-L3-02-conflict-resolution-crdts-q04
format: predict-output
difficulty: 3
tags: [g-counter, idempotence, state-based-crdt]
source: https://arxiv.org/abs/1603.01529
last-verified: 2026-09-26
status: verified
```

### Stem

A grow-only counter replicates by shipping its whole state. Replica r1 has counted
3 events and r2 has counted 2. r2's state arrives at r1 twice. What does this print?

### Code

```python
def merge(a, b):
    return {k: max(a.get(k, 0), b.get(k, 0)) for k in a.keys() | b.keys()}

r1 = {"r1": 3}
r2 = {"r2": 2}
r1 = merge(r1, r2)
r1 = merge(r1, r2)        # the same state arrives a second time
print(sum(r1.values()))
```

### Options

- A) `7`, because the second delivery adds r2's two events to the total
  once more, which is why the state must be sent exactly once
- B) `3`, because merging keeps only the entry of the replica doing the
  merge, and r2's events count only once r2 merges r1's state
- C) `5`, because the merge takes the maximum per replica entry, so a
  duplicate delivery of the same state leaves the counter unchanged
- D) `6`, because the merge takes the maximum of the two replica totals and
  then doubles it, once for each of the two replicas in the system

### Answer

C

### Why

The paper defines the G-Counter join as "the point-wise maximum of the maps," and
a join is "commutative, associative, and idempotent." That is why state-based CRDTs
work "under message loss, duplication, reordering, and temporary network
partitioning." Operation-based increments are not idempotent and need
exactly-once delivery instead.

### Why not

- A) That would be a sum-based merge, which double-counts on redelivery.
- B) The merge covers the keys of both maps, so r2's entry is included.
- D) Nothing doubles; the value is the sum of per-replica entries.

### Verified-output

```text
5
```

docker python:3.12-slim (Python 3.12.14)

## data-intensive-L3-02-conflict-resolution-crdts-q05

```yaml
id: data-intensive-L3-02-conflict-resolution-crdts-q05
format: debug-snippet
difficulty: 4
tags: [pn-counter, g-counter, decrements]
source: https://arxiv.org/abs/1603.01529
last-verified: 2026-09-26
status: verified
trap: true
```

### Stem

A like-counter built on a max-merge grow-only counter handles "unlike" by
decrementing the local entry. After a sync, unlikes vanish: this prints 5, not 4.
Which change fixes it?

### Code

```python
def merge(a, b):
    return {k: max(a.get(k, 0), b.get(k, 0)) for k in a.keys() | b.keys()}

likes_r1 = {"r1": 5}
likes_r2 = dict(likes_r1)        # r2 has synced: {"r1": 5}
likes_r1["r1"] -= 1              # an "unlike" handled on r1
print(sum(merge(likes_r1, likes_r2).values()))
```

### Options

- A) Keep two grow-only counters, one for likes and one for unlikes, and
  report the likes total minus the unlikes total after merging both
- B) Replace `max` with `min` in the merge, so that a decrement on any one
  replica wins against the older and higher value held on the others
- C) Send the unlike as an operation to every replica instead of shipping
  state, so that each replica subtracts one from its own copy of r1
- D) Record the time of each change next to each entry and let the merge
  keep the entry with the newest time instead of the higher count

### Answer

A

### Why

The max-merge only works because entries only grow; a decrement looks like an old
state and loses. The paper's PNCounter composes "two grow-only counters" and
computes the value "by subtracting the decrements from the increments." The fixed
version printed 4.

### Why not

- B) With `min`, every increment would lose to an older state instead.
- C) Operations need exactly-once, causal delivery, the guarantee a state-based
  counter is chosen to avoid.
- D) Newest-wins per entry loses concurrent updates to the same entry, which is
  last-write-wins with its usual data loss.

## data-intensive-L3-02-conflict-resolution-crdts-q06

```yaml
id: data-intensive-L3-02-conflict-resolution-crdts-q06
format: mcq
difficulty: 3
tags: [join-semilattice, convergence, state-based-crdt]
source: https://arxiv.org/abs/1603.01529
last-verified: 2026-09-26
status: verified
```

### Stem

Two replicas of a state-based CRDT exchange states over a network that drops,
duplicates and reorders messages. Why do they still converge once updates stop?

### Options

- A) Each replica applies received states in the order of their sender's
  sequence numbers and discards any state that arrives with a gap
- B) A replica that detects a duplicated state asks the sender to resend a
  fresh copy, which removes duplicates before any merge happens at all
- C) The replicas elect one of themselves as the leader for each key, and
  the other replicas copy that leader's state when the partition heals
- D) The merge is a join that is commutative, associative and idempotent,
  so any order and any number of repeats of the same states give one result

### Answer

D

### Why

The paper: a state-based CRDT's state is a join-semilattice, whose join "is
designed to be commutative, associative, and idempotent," and updates are
inflations. So "if mutations stop being issued and anti-entropy proceeds, all
replicas eventually converge to the same state." No ordering or deduplication layer
is needed.

### Why not

- A) Ordering by sequence number is what op-based designs need; state merges
  do not care about order.
- B) Duplicates are harmless because the join is idempotent.
- C) CRDTs are leaderless; every replica accepts writes locally.

## data-intensive-L3-02-conflict-resolution-crdts-q07

```yaml
id: data-intensive-L3-02-conflict-resolution-crdts-q07
format: predict-output
difficulty: 4
tags: [add-wins-set, dots, causal-context]
source: https://arxiv.org/abs/1603.01529
last-verified: 2026-09-26
status: verified
```

### Stem

A shared list is an add-wins set. Offline, user A removes `milk` while user B
concurrently re-adds `milk`. After the replicas join, what prints?

### Code

```python
# add-wins set: element -> set of dots; context = every dot ever seen
def join(s1, c1, s2, c2):
    out = {}
    for e in s1.keys() | s2.keys():
        a, b = s1.get(e, set()), s2.get(e, set())
        dots = (a & b) | (a - c2) | (b - c1)
        if dots: out[e] = dots
    return out, c1 | c2

base, ctx = {"milk": {("A", 1)}}, {("A", 1)}
sa, ca = {}, set(ctx)                                  # A removes milk
sb, cb = {"milk": {("B", 1)}}, ctx | {("B", 1)}        # B re-adds milk
print(sorted(join(sa, ca, sb, cb)[0]))
```

### Options

- A) `[]`, because A's remove saw the `milk` entry and so discards every dot
  for `milk` from the joined state, whichever replica added it
- B) `['milk']`, because B's new dot `("B", 1)` is absent from A's context,
  so A's remove never saw it and the join keeps that dot
- C) `['milk', 'milk']`, because each replica contributes its own entry and
  the join keeps both, so the element shows up once per replica
- D) The result depends on which replica joins first, since a remove and an
  add of one element do not commute and the last one applied wins

### Answer

B

### Why

A remove only deletes the dots it has observed; the join drops a dot only if it is
in the other side's causal context. The paper: "In an add-wins set removals do not
affect elements that have been concurrently added." A remove-wins set is the dual
design, where "a remove-wins set will make removes win."

### Why not

- A) That is remove-wins behavior, which needs a different state layout.
- C) The result maps each element to a set of dots; `milk` appears once.
- D) The join is commutative, so the order of joining does not matter.

### Verified-output

```text
['milk']
```

docker python:3.12-slim (Python 3.12.14)

## data-intensive-L3-02-conflict-resolution-crdts-q08

```yaml
id: data-intensive-L3-02-conflict-resolution-crdts-q08
format: mcq
difficulty: 4
tags: [clock-truncation, vector-clocks, false-conflicts]
source: https://www.allthingsdistributed.com/files/amazon-dynamo-sosp2007.pdf
last-verified: 2026-09-26
status: verified
```

### Stem

Dynamo drops the oldest `(node, counter)` pair once a vector clock reaches about 10
pairs. What does that truncation risk?

### Options

- A) Losing a write outright, since the store discards any version whose
  clock has had pairs removed at the next anti-entropy exchange
- B) Reordering writes, since the remaining pairs get renumbered from zero,
  and an older version can then appear to be newer than it really is
- C) Reporting two versions as concurrent when one really descends from the
  other, which leaves the client extra siblings to reconcile
- D) Rejecting writes, since a client that sends a context with a truncated
  clock is refused until it reads the full clock again from the replicas

### Answer

C

### Why

The paper: truncation "can lead to inefficiencies in reconciliation as the
descendant relationships cannot be derived accurately. However, this problem has
not surfaced in production." Without the dropped pair, the store cannot prove
dominance, so it keeps both versions and asks the client to merge.

### Why not

- A) Versions are kept, not discarded; the cost is extra siblings.
- B) The remaining counters keep their values; nothing is renumbered.
- D) Writes stay available; Dynamo does not reject stale contexts.

## data-intensive-L3-02-conflict-resolution-crdts-q09

```yaml
id: data-intensive-L3-02-conflict-resolution-crdts-q09
format: what-breaks
difficulty: 4
tags: [version-vectors, per-server-entries, lost-updates]
source: https://arxiv.org/abs/1011.5808
last-verified: 2026-09-26
status: verified
trap: true
```

### Stem

A store keeps one version-vector entry per server. Two clients read the same empty
key, then each writes through server `b` without reading the other's write. What
breaks?

### Scenario

```text
C1: get(k) -> {} ; put(k, "v", ctx={}) via b  -> stored with {(b,1)}
C2: get(k) -> {} ; put(k, "w", ctx={}) via b  -> ?
```

### Options

- A) C2's write gets `{(b,2)}`, which claims to include `v`, so `v` is
  silently overwritten even though the two writes were concurrent
- B) C2's write is rejected, because its context `{}` is older than the
  stored `{(b,1)}`, and the client must read again before writing
- C) Both writes are kept as siblings with the clocks `{(b,1)}` and `{(b,1)}`,
  and the next reader has to merge the two values by hand
- D) Nothing breaks: server `b` sees both writes and orders them itself, so
  the later write correctly replaces the earlier one on that server

### Answer

A

### Why

The dotted-version-vectors paper: with per-server entries, "the vector {(b, 2)}
summarizes updates {b1, b2}, which includes the update v of the first client," so
concurrent updates via the same server get linearized and "one concurrent update
was lost." Dynamo "uses one entry per replica node and thus falls into this
category." Per-client entries or dotted version vectors fix it.

### Why not

- B) Rejecting stale contexts is a conditional-write design that "goes against
  the usual policy of write availability"; this store accepts the write.
- C) No per-server vector can express the sibling; the paper shows that as the
  core problem.
- D) Ordering by arrival at one server is the bug: the writes were concurrent.

## data-intensive-L3-02-conflict-resolution-crdts-q10

```yaml
id: data-intensive-L3-02-conflict-resolution-crdts-q10
format: order-steps
difficulty: 3
tags: [read-modify-write, context, siblings]
source: https://www.allthingsdistributed.com/files/amazon-dynamo-sosp2007.pdf
last-verified: 2026-09-26
status: verified
```

### Stem

Order the steps by which a Dynamo client collapses two sibling versions into one.

### Steps

- A) The coordinator increments its own counter in the clock of the new version
- B) The client calls `get()` and receives both siblings plus one context
- C) The client merges the sibling values with application logic
- D) The client calls `put()` with the merged value and the context it read
- E) Replicas discard the siblings whose clocks the new version dominates

### Answer

B, C, D, A, E

### Why

The paper: when branches cannot be reconciled syntactically, a read "will return
all the objects at the leaves, with the corresponding version information in the
context. An update using this context is considered to have reconciled the
divergent versions and the branches are collapsed into a single new version." The
coordinator bumps its own entry, and the old versions are then dominated.

## data-intensive-L3-02-conflict-resolution-crdts-q11

```yaml
id: data-intensive-L3-02-conflict-resolution-crdts-q11
format: predict-output
difficulty: 3
tags: [vector-clocks, reconciliation, dynamo]
source: https://www.allthingsdistributed.com/files/amazon-dynamo-sosp2007.pdf
last-verified: 2026-09-26
status: verified
```

### Stem

A client reads siblings D3 and D4, merges them, and writes the result through node
`Sx`. What clock does the new version D5 carry?

### Code

```python
D3 = {"Sx": 2, "Sy": 1}
D4 = {"Sx": 2, "Sz": 1}
context = {n: max(D3.get(n, 0), D4.get(n, 0)) for n in D3.keys() | D4.keys()}
context["Sx"] += 1                     # Sx coordinates the reconciled write
print(dict(sorted(context.items())))
```

### Answer

`{'Sx': 3, 'Sy': 1, 'Sz': 1}`

### Why

The read's context is the entry-wise maximum of the sibling clocks, `[(Sx, 2),
(Sy, 1), (Sz, 1)]`, and the coordinator increments its own entry, giving the
paper's "[(Sx, 3), (Sy, 1), (Sz, 1)]". D5 now dominates both D3 and D4.

### Verified-output

```text
{'Sx': 3, 'Sy': 1, 'Sz': 1}
```

docker python:3.12-slim (Python 3.12.14)

## data-intensive-L3-02-conflict-resolution-crdts-q12

```yaml
id: data-intensive-L3-02-conflict-resolution-crdts-q12
format: mcq
difficulty: 3
tags: [vector-clocks, preference-list, clock-size]
source: https://www.allthingsdistributed.com/files/amazon-dynamo-sosp2007.pdf
last-verified: 2026-09-26
status: verified
```

### Stem

A Dynamo vector clock gains one entry per node that coordinates a write. Why does it
usually stay small, and when does it grow?

### Options

- A) It stays small because clients merge siblings on every read; it grows
  only when clients skip reconciliation and write without a context
- B) It stays small because entries expire after a fixed period of time; it
  grows only when writes arrive faster than old entries can expire
- C) It stays small because every node shares one global counter; it grows
  only when that counter's owner fails and a new owner starts over
- D) It stays small because the top N nodes of the preference list handle
  most writes; it grows when partitions push writes to other nodes

### Answer

D

### Why

The paper: growth "is not likely because the writes are usually handled by one of
the top N nodes in the preference list. In case of network partitions or multiple
server failures, write requests may be handled by nodes that are not in the top N
nodes in the preference list causing the size of vector clock to grow." Truncation
is the backstop for those cases.

### Why not

- A) Reconciliation collapses siblings; the merged clock keeps every entry.
- B) Entries carry timestamps only to pick which to truncate, not to expire.
- C) There is no global counter; each coordinator has its own entry.
