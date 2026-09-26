---
lesson: data-intensive-L3-04-linearizability
title: Linearizability vs serializability
skill: data-intensive
track: consistency-consensus
level: L3
status: verified
version-pin: "DDIA 2nd ed. (O'Reilly, March 2026)"
question-count: 12
updated: 2026-09-26
---

## data-intensive-L3-04-linearizability-q01

```yaml
id: data-intensive-L3-04-linearizability-q01
format: mcq
difficulty: 3
tags: [linearizability, serializability, definitions]
source: https://www.bailis.org/blog/linearizability-versus-serializability/
last-verified: 2026-09-26
status: verified
```

### Stem

A design doc says "our store is serializable, so it is linearizable." Which pairing
of each guarantee with its scope and ordering is right?

### Options

- A) Linearizability covers transactions over many objects in any total
  order; serializability covers single operations on one object in real time
- B) Both cover transactions over many objects; linearizability adds only
  durability, so that a completed write survives a crash of the leader
- C) Linearizability covers single operations on one object in real-time
  order; serializability covers transactions in some total order, not real time
- D) Both cover single operations on one object; serializability adds only
  a rule that every client sees the writes in the order it issued them

### Answer

C

### Why

Bailis: linearizability is "a guarantee about single operations on single objects"
with "a real-time (i.e., wall-clock) guarantee," while serializability is about
transactions over "one or more objects" and "does not—by itself—impose any
real-time constraints." Neither implies the other; strict serializability is both.

### Why not

- A) It swaps the two definitions.
- B) Durability is a separate property; linearizability is about ordering.
- D) Per-client order is a session guarantee, not serializability.

## data-intensive-L3-04-linearizability-q02

```yaml
id: data-intensive-L3-04-linearizability-q02
format: what-breaks
difficulty: 4
tags: [serializability, real-time, strict-serializability]
source: https://jepsen.io/consistency/models/serializable
last-verified: 2026-09-26
status: verified
trap: true
```

### Stem

A database guarantees serializability but not strict serializability. Alice's
transaction renames her profile and commits. Seconds later, Bob's read-only
transaction starts and loads her profile. What may happen?

### Scenario

```text
t=0  T1 (Alice): UPDATE profiles SET name = 'Al' WHERE id = 7; COMMIT  -> ok
t=5  T2 (Bob):   SELECT name FROM profiles WHERE id = 7                  -> ?
```

### Options

- A) Bob must see `Al`, because serializability orders every transaction by
  the time it commits, and T1's commit came first in real time
- B) Bob may see the old name, because serializability only needs some
  total order, and placing T2 before T1 is an allowed serial order
- C) Bob's transaction aborts with a serialization failure, because the
  database detects that it read data older than T1's committed write
- D) Bob may see a mix of old and new columns, because serializability lets
  a read-only transaction see part of a committed transaction's writes

### Answer

B

### Why

Jepsen: serializability "does not impose any real-time, or even per-process
constraints. If process A completes write w, then process B begins a read r, r is
not necessarily guaranteed to observe w." Bailis: a serializable database "could
order T2 before T1." Forbidding that takes strict serializability.

### Why not

- A) Ordering by real commit time is the strict-serializability addition.
- C) A stale but serializable order is valid; nothing aborts.
- D) Serializability keeps transactions atomic; partial visibility is not allowed.

## data-intensive-L3-04-linearizability-q03

```yaml
id: data-intensive-L3-04-linearizability-q03
format: predict-output
difficulty: 3
tags: [linearizability, histories, concurrency]
source: https://jepsen.io/consistency/models/linearizable
last-verified: 2026-09-26
status: verified
```

### Stem

This brute-force checker looks for a sequential order of register operations that
respects real time. A read overlaps a write and returns the old value. What does it
print?

### Code

```python
from itertools import permutations

def linearize(history, initial=0):
    # op = (name, kind, value, start, end); a register with read/write
    for order in permutations(history):
        pos = {op[0]: i for i, op in enumerate(order)}
        if any(pos[a[0]] > pos[b[0]] for a in history for b in history
               if a[4] < b[3]):                    # a ended before b began
            continue
        reg, ok = initial, True
        for name, kind, value, start, end in order:
            if kind == "w": reg = value
            elif value != reg: ok = False; break
        if ok: return [op[0] for op in order]
    return None

h = [("W", "w", 1, 0, 5),     # write x=1, from t=0 to t=5
     ("R", "r", 0, 1, 2)]     # read overlaps the write, returns 0
print(linearize(h))
```

### Answer

`['R', 'W']`

### Why

Operations that overlap in time may take effect in either order, so the read can be
placed before the write and return 0. Jepsen: every operation appears to take place
"in some order, consistent with the real-time ordering of those operations," and
real-time order only constrains operations where one completes before the other
begins.

### Verified-output

```text
['R', 'W']
```

docker python:3.12-slim (Python 3.12.14)

## data-intensive-L3-04-linearizability-q04

```yaml
id: data-intensive-L3-04-linearizability-q04
format: predict-output
difficulty: 3
tags: [linearizability, stale-reads, real-time]
source: https://jepsen.io/consistency/models/linearizable
last-verified: 2026-09-26
status: verified
```

### Stem

A client's write of `x = 1` is acknowledged at t=2. Another client starts a read at
t=3 and gets 0. What does the checker print?

### Code

```python
from itertools import permutations

def linearize(history, initial=0):
    # op = (name, kind, value, start, end); a register with read/write
    for order in permutations(history):
        pos = {op[0]: i for i, op in enumerate(order)}
        if any(pos[a[0]] > pos[b[0]] for a in history for b in history
               if a[4] < b[3]):                    # a ended before b began
            continue
        reg, ok = initial, True
        for name, kind, value, start, end in order:
            if kind == "w": reg = value
            elif value != reg: ok = False; break
        if ok: return [op[0] for op in order]
    return None

h = [("W", "w", 1, 0, 2),     # write x=1, from t=0 to t=2
     ("R", "r", 0, 3, 4)]     # read starts at t=3, returns 0
print(linearize(h))
```

### Options

- A) `['R', 'W']`, because the read can still be ordered before the write,
  since the two clients never talked to each other directly
- B) `['W', 'R']`, because the write ended first, and the checker only has to
  find an order that matches the times, not the value that was read
- C) `['R']`, because the checker drops the write, which a read that returns
  the initial value shows had not yet been applied on that replica
- D) `None`, because the write ended before the read began, so the read must
  follow it, and no order then lets the read return 0

### Answer

D

### Why

Jepsen: "if operation A completes before operation B begins, then B should
logically take effect after A." Every order that respects that puts the write
first, and then the read must return 1. The checker found no order and printed
`None`; this is a stale read.

### Why not

- A) Real-time order binds operations whether or not clients communicate.
- B) The checker also replays the register, and a read of 0 after the write fails.
- C) Every operation that completed must appear in the order.

### Verified-output

```text
None
```

docker python:3.12-slim (Python 3.12.14)

## data-intensive-L3-04-linearizability-q05

```yaml
id: data-intensive-L3-04-linearizability-q05
format: what-breaks
difficulty: 4
tags: [linearizability, new-old-inversion, replicas]
source: https://www.bailis.org/blog/linearizability-versus-serializability/
last-verified: 2026-09-26
status: verified
trap: true
```

### Stem

A write of `x = 1` is still in flight to three replicas. Client A reads from a
replica that has it and sees 1. Client B starts its read after A's read returned,
hits a replica that does not, and sees 0. Is the history linearizable?

### Scenario

```python
h = [("W",  "w", 1, 0, 10),   # write x=1, still in flight until t=10
     ("RA", "r", 1, 1, 2),    # client A reads 1
     ("RB", "r", 0, 3, 4)]    # client B starts after A finished, reads 0
print(linearize(h))           # brute-force linearizability checker
```

### Options

- A) Yes: both reads overlap the unfinished write, so each may take effect
  before or after it, whatever the two reads return to their clients
- B) Yes: the two clients read from different replicas, and linearizability
  is only defined for reads that go to the same replica of the data
- C) No: once A's read returned 1, B's later read must return 1 or newer,
  and no order can put the write before RA but after RB
- D) No: a read may never return a value from a write that is still in
  flight, so A's read of 1 is the one that breaks the guarantee

### Answer

C

### Why

Bailis: "Once a read returns a particular value, all later reads should return that
value or the value of a later write." RA must follow W, RB must follow RA, so RB
follows W and cannot return 0. The checker printed `None`. Quorum reads without
read repair before responding can produce this.

### Why not

- A) Each read alone could go either way; together with their real-time order
  they cannot.
- B) Linearizability is about the object as a whole, whatever replica serves it.
- D) A read overlapping a write may return the new value; RA alone is fine.

### Verified-output

```text
None
```

docker python:3.12-slim (Python 3.12.14)

## data-intensive-L3-04-linearizability-q06

```yaml
id: data-intensive-L3-04-linearizability-q06
format: what-breaks
difficulty: 3
tags: [zookeeper, sync, stale-reads]
source: https://zookeeper.apache.org/doc/current/zookeeperProgrammers.html
last-verified: 2026-09-26
status: verified
```

### Stem

Service A sets ZooKeeper znode `/config` from 0 to 1, then calls service B over
HTTP: "config changed, reload." B reads `/config` through its own session on a
different ZooKeeper server. What can B read, and what fixes it?

### Scenario

```text
A: setData("/config", 1)  -> ok
A -> B (HTTP): "reload"
B: getData("/config")     -> ?
```

### Options

- A) B always reads 1, because every ZooKeeper server applies each write
  before the leader acknowledges it to the client that wrote it
- B) B may read 0, because its server may lag; B should call `sync()` on
  `/config` before its read so its server catches up with the leader
- C) B may read 0, and nothing fixes it short of sending B the new value
  in the HTTP call, since ZooKeeper reads never go through the leader
- D) B's read fails with a session error, because B's session is on a
  different server than A's, and only the writer's server has the data

### Answer

B

### Why

The ZooKeeper guide: it does not guarantee "Simultaneously Consistent Cross-Client
Views... If client A sets the value of a znode /a from 0 to 1, then tells client B
to read /a, client B may read the old value of 0." The fix it gives: "Client B
should call the sync() method from the ZooKeeper API method before it performs its
read." Reads are served locally, so they are not linearizable on their own.

### Why not

- A) Writes commit on a quorum, not on every server.
- C) `sync()` exists for exactly this case.
- D) Any server can serve reads for any session; it may just be behind.

## data-intensive-L3-04-linearizability-q07

```yaml
id: data-intensive-L3-04-linearizability-q07
format: mcq
difficulty: 3
tags: [etcd, serializable-reads, raft]
source: https://etcd.io/docs/v3.6/learning/api_guarantees/
last-verified: 2026-09-26
status: verified
```

### Stem

An etcd 3.6 client switches its range requests from the default consistency to
serializable. What does it gain, and what does it give up?

### Options

- A) It gains atomic multi-key reads; it gives up durability, since a
  serializable read may return a value that the cluster later loses
- B) It gains isolation from concurrent transactions; it gives up the
  total order, since serializable reads are not ordered by revision
- C) It gains watch events with no delay; it gives up linearizable writes,
  since the cluster then applies its writes without running consensus
- D) It gains lower latency by skipping the consensus round; it gives up
  recency, since the member it asks may return data that is stale

### Answer

D

### Why

The docs: "linearized requests must go through the Raft consensus process. To obtain
lower latencies and higher throughput for read requests, clients can configure a
request's consistency mode to serializable, which may access stale data with
respect to quorum." Here "serializable" names a stale-read mode for single reads,
not transaction isolation.

### Why not

- A) The docs: "A read will never return data that has not been made durable."
- B) The name is about reads being served locally, not about isolation.
- C) Writes still go through Raft; only the read path changes.

## data-intensive-L3-04-linearizability-q08

```yaml
id: data-intensive-L3-04-linearizability-q08
format: cloze-config
difficulty: 3
tags: [etcd, etcdctl, consistency-mode]
source: https://etcd.io/docs/v3.6/learning/api_guarantees/
last-verified: 2026-09-26
status: verified
```

### Stem

Fill in the `etcdctl` 3.6 value that asks for a fast read served by the contacted
member, accepting that it may be stale.

### Config

```bash
etcdctl get /feature-flags --consistency=____
```

### Answer

`s`

### Why

`etcdctl get --help` lists `--consistency="l"  Linearizable(l) or Serializable(s)`.
The default `l` goes through Raft; `s` answers from the member's local state. Use
`s` for dashboards, never for a check-then-act decision such as "is the lock free."

### Verified-output

```text
      --consistency="l"			Linearizable(l) or Serializable(s)
```

docker quay.io/coreos/etcd:v3.6.5, `etcdctl get --help`

## data-intensive-L3-04-linearizability-q09

```yaml
id: data-intensive-L3-04-linearizability-q09
format: mcq
difficulty: 4
tags: [composability, linearizability, locality]
source: https://www.bailis.org/blog/linearizability-versus-serializability/
last-verified: 2026-09-26
status: verified
```

### Stem

Two independent stores each give linearizable reads and writes on their own keys.
A service uses both. Why can it treat the pair as one linearizable system, when it
could not do the same with two serializable databases?

### Options

- A) Linearizability is composable: if operations on each object are
  linearizable, all operations in the system are; serializability is not
- B) Linearizable stores share one global clock through their consensus
  layer, while serializable databases each keep their own clock inside
- C) Linearizability applies only to reads, which never conflict between
  stores, while serializability also covers writes across the stores
- D) Linearizable stores forward each request to the other store's leader,
  while serializable databases never talk to one another in any way

### Answer

A

### Why

Bailis: "We say linearizability is composable (or 'local') because, if operations
on each object in a system are linearizable, then all operations in the system are
linearizable," while "Serializability is also not composable." Composability does
not give multi-object atomicity; a transaction spanning both stores still needs a
protocol such as two-phase commit.

### Why not

- B) Linearizable systems share no clock; real-time order is a property of the
  history.
- C) Linearizability covers writes too.
- D) The stores do not coordinate; locality is what makes that unnecessary.

## data-intensive-L3-04-linearizability-q10

```yaml
id: data-intensive-L3-04-linearizability-q10
format: mcq
difficulty: 4
tags: [serializability, pathological-orders, strict-serializability]
source: https://jepsen.io/consistency/models/serializable
last-verified: 2026-09-26
status: verified
```

### Stem

A new store claims serializability. In testing, every read-only transaction returns
the empty initial state, although writes commit. Does that break the claim?

### Options

- A) Yes: serializability requires each transaction to see every write
  that committed before it began, and these reads saw none of them
- B) No: serializable reads may be stale, but only within a bounded window,
  so the claim holds as long as the reads catch up within that window
- C) No: a serializable order may place every read at time 0, before all
  writes; ruling this out takes a real-time model such as strict serializable
- D) Yes: serializability requires each client to see its own earlier
  writes, and the clients that read are the same ones that wrote

### Answer

C

### Why

Jepsen: the total-order requirement "still allows pathological orderings. For
instance, a serializable database can always return the empty state for any reads,
by appearing to execute those reads at time 0." A test that expects fresh reads is
testing strict serializability.

### Why not

- A) Seeing everything committed before start is a real-time property.
- B) Serializability has no staleness bound at all.
- D) Jepsen: "a process can fail to observe its own prior writes, if those writes
  occurred in different transactions."

## data-intensive-L3-04-linearizability-q11

```yaml
id: data-intensive-L3-04-linearizability-q11
format: debug-snippet
difficulty: 4
tags: [etcd, check-then-act, transactions]
source: https://etcd.io/docs/v3.6/learning/api/
last-verified: 2026-09-26
status: verified
trap: true
```

### Stem

Two job schedulers sometimes both run job 42. Each checks the owner key with a
serializable read and claims the job with a plain `put` if the key is missing.
Which change stops the double claim on etcd 3.6?

### Code

```bash
etcdctl get /jobs/42/owner --consistency=s   # empty -> claim it
etcdctl put /jobs/42/owner sched-a
```

### Options

- A) Claim with one `etcdctl txn` whose compare `create("/jobs/42/owner") = "0"`
  guards a put in its success branch
- B) Switch the `get` to `--consistency=l`, so that the check reads the latest
  value through Raft before the scheduler runs the `put` command
- C) Attach a lease to the `put`, so that a stale owner's key expires on its
  own and the other scheduler can take the job over after a while
- D) Read the key again after the `put` and back off if the value read back
  is not the scheduler's own name, since the later writer then owns it

### Answer

A

### Why

The check and the claim must be one atomic step. An etcd transaction's `Compare`
can target `CREATE` (the key's `create_revision`), and a missing key compares as
0. Run twice on etcd 3.6.5, the first such `etcdctl txn` printed `SUCCESS` and the
second `FAILURE`, leaving `sched-a` as owner.

### Why not

- B) A linearizable read is fresh when it runs, but the other scheduler can still
  put between the get and the put.
- C) A lease cleans up after a crashed owner; it does not stop two live claims.
- D) Scheduler A can read back its own name before B's put lands, so both run.

## data-intensive-L3-04-linearizability-q12

```yaml
id: data-intensive-L3-04-linearizability-q12
format: mcq
difficulty: 3
tags: [sequential-consistency, zookeeper, consistency-models]
source: https://jepsen.io/consistency/models/linearizable
last-verified: 2026-09-26
status: verified
```

### Stem

ZooKeeper promises that each client's updates are applied in the order sent and
that a client never sees an older view, even after switching servers. Jepsen names
the model to use "When real-time constraints are not important, but you still want
every process to observe the same total order." Which model is it?

### Options

- A) Linearizability, because every client sees the same order of writes
  and that shared order is all that the model needs to hold
- B) Strict serializability, because ZooKeeper's multi-operation calls give
  atomic transactions over several znodes in one total order
- C) Eventual consistency, because a lagging server may return old data to a
  client until it catches up with the latest writes from the leader
- D) Sequential consistency: one total order that respects each process's
  own order, without requiring agreement with real time

### Answer

D

### Why

Jepsen's linearizability page points to "sequential consistency" for exactly this
case. ZooKeeper's guide lists "Sequential Consistency: Updates from a client will be
applied in the order that they were sent" and a "Single System Image." It drops the
real-time part, which is why a stale cross-client read needs `sync()`.

### Why not

- A) Linearizability also needs real-time order, which ZooKeeper reads lack.
- B) Atomic multi-ops do not add real-time ordering to plain reads.
- C) Eventual consistency gives no total order at all; ZooKeeper does.
