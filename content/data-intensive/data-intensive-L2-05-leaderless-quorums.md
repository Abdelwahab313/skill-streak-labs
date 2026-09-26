---
lesson: data-intensive-L2-05-leaderless-quorums
title: Leaderless replication & quorums
skill: data-intensive
track: replication-sharding
level: L2
status: verified
version-pin: "DDIA 2nd ed. (O'Reilly, March 2026)"
question-count: 12
updated: 2026-09-26
---

## data-intensive-L2-05-leaderless-quorums-q01

```yaml
id: data-intensive-L2-05-leaderless-quorums-q01
format: mcq
difficulty: 2
tags: [quorum, overlap, read-write-sets]
source: https://www.allthingsdistributed.com/files/amazon-dynamo-sosp2007.pdf
last-verified: 2026-09-26
status: verified
```

### Stem

A Dynamo-style store runs with N=3, W=2, R=2. Why does a read that starts after
a write succeeded normally return that write?

### Options

- A) The write is not acknowledged until all three replicas hold it, and W=2
  only sets how many replicas must reply before the coordinator retries
- B) The coordinator routes each read to the replica that took the latest
  write, since it keeps a record of which replica acknowledged it first
- C) Any 2 replicas read and any 2 written share at least one replica, since
  2 + 2 > 3, so the read reaches a copy that holds the write
- D) Replicas forward each write to all their peers before replying, so any
  two replicas that answer a read already agree on its latest value

### Answer

C

### Why

The Dynamo paper: "Setting R and W such that R + W > N yields a quorum-like
system." With 3 replicas, two sets of size 2 cannot be disjoint, so at least one
replica in the read set saw the write, and the reader keeps the newest version
it receives.

### Why not

- A) W=2 means the write succeeds after two acknowledgements; the third
  replica may still lack it.
- B) Leaderless coordinators do not track a "latest" replica; overlap does
  the work.
- D) Replicas do not synchronously forward writes before replying; they can
  disagree, which is why the reader compares versions.

## data-intensive-L2-05-leaderless-quorums-q02

```yaml
id: data-intensive-L2-05-leaderless-quorums-q02
format: fill-blank
difficulty: 2
tags: [quorum-arithmetic, replication-factor]
source: https://cassandra.apache.org/doc/5.0/cassandra/architecture/dynamo.html
last-verified: 2026-09-26
status: verified
```

### Stem

A keyspace has replication factor 5, and writes are acknowledged by 3 replicas.
Fill in the smallest read count that still overlaps every successful write.

### Code

```text
RF = 5
W  = 3
R  = ____    # smallest R with W + R > RF
```

### Answer

`3`

### Why

Cassandra's docs state the rule as "W + R > RF." 3 + 2 = 5 is not greater than
5, so two replicas could be exactly the two the write missed; 3 + 3 = 6 > 5
forces an overlap. With RF 5, W 3 and R 3, the system tolerates two unavailable
replicas for both reads and writes.

## data-intensive-L2-05-leaderless-quorums-q03

```yaml
id: data-intensive-L2-05-leaderless-quorums-q03
format: what-breaks
difficulty: 2
tags: [quorum, stale-reads, consistency-levels]
source: https://cassandra.apache.org/doc/5.0/cassandra/architecture/dynamo.html
last-verified: 2026-09-26
status: verified
```

### Stem

To cut latency, a team runs a Cassandra 5.0 table with RF=3 and uses `ONE` for
both writes and reads. What breaks?

### Scenario

Replicas occasionally fall behind by a few hundred milliseconds under load.

### Options

- A) Writes start failing whenever any replica is slow, since `ONE` needs the
  slowest replica to respond before a write is acknowledged to the client
- B) A read can reach a replica the write has not yet reached and return the
  old value, even right after that write was acknowledged
- C) Nothing, since each replica forwards writes to the others before it
  answers reads, which keeps every replica in step with the other two
- D) Reads return errors when replicas disagree, since `ONE` refuses to
  answer if it finds that more than one version of the row exists

### Answer

B

### Why

1 + 1 is not greater than 3, so the one replica that acknowledged the write and
the one that serves the read can differ. Cassandra's docs: writes are visible to
later reads only "when the read consistency level contains enough nodes to
guarantee a quorum intersection with the write consistency level."

### Why not

- A) `ONE` waits for the fastest single replica, not the slowest.
- C) Replicas do not synchronously forward writes; background mechanisms
  (hints, read repair, anti-entropy) catch them up later.
- D) A read at `ONE` asks a single replica, so it has nothing to compare and
  returns whatever that replica holds.

## data-intensive-L2-05-leaderless-quorums-q04

```yaml
id: data-intensive-L2-05-leaderless-quorums-q04
format: mcq
difficulty: 3
tags: [quorum, latency, tail-latency]
source: https://www.allthingsdistributed.com/files/amazon-dynamo-sosp2007.pdf
last-verified: 2026-09-26
status: verified
```

### Stem

With N=3, why would a Dynamo-style deployment choose W=2 rather than W=3?

### Options

- A) W=3 would make writes use three times the disk space, since each replica
  then stores its own separate copy of the value together with a hint
- B) W=2 lets the store skip anti-entropy repair, since two acknowledged
  copies are enough to rebuild the third replica on demand at read time
- C) W=3 would break the quorum rule, since R + W must equal N exactly for the
  read and write sets to overlap in exactly one of the replicas
- D) A write finishes when the two fastest replicas reply, so one slow or
  down replica neither delays nor blocks writes, at the cost of lag

### Answer

D

### Why

The paper: "the latency of a get (or put) operation is dictated by the slowest
of the R (or W) replicas. For this reason, R and W are usually configured to be
less than N, to provide better latency." W=3 would make every write wait for
the slowest replica and fail if any replica is down.

### Why not

- A) All three replicas store the value either way; W only decides how many
  acknowledgements the write waits for.
- B) The third replica still needs catching up; anti-entropy and read repair
  remain necessary.
- C) The rule is R + W > N; more overlap is allowed.

## data-intensive-L2-05-leaderless-quorums-q05

```yaml
id: data-intensive-L2-05-leaderless-quorums-q05
format: what-breaks
difficulty: 3
tags: [sloppy-quorum, hinted-handoff, overlap]
source: https://www.allthingsdistributed.com/files/amazon-dynamo-sosp2007.pdf
last-verified: 2026-09-26
status: verified
```

### Stem

A Dynamo-style store with N=3, W=2, R=2 uses a sloppy quorum. During a partition,
a write for key `k` is accepted by two nodes outside `k`'s home replicas. What
can happen to a quorum read of `k` from two home replicas?

### Scenario

The partition heals shortly after; hints have not been delivered yet.

### Options

- A) The read can miss the write: both successful write nodes were stand-ins,
  so R + W > N no longer forces an overlap with the home replicas
- B) The read is refused until the hints are delivered, since the home
  replicas can see that a hinted write for the key is still pending
- C) The read returns the write, since the stand-in nodes forward any read of
  `k` to the home replicas until they have handed their hints over
- D) The read returns both versions, since a sloppy quorum marks each version
  with the node that took it and returns all of them as siblings

### Answer

A

### Why

Dynamo "does not enforce strict quorum membership and instead it uses a sloppy
quorum; all read and write operations are performed on the first N healthy nodes
from the preference list, which may not always be the first N nodes." The
overlap argument assumes both quorums come from the same N nodes; stand-ins
break it until hinted handoff delivers the write "upon detecting that A has
recovered."

### Why not

- B) Home replicas do not know about hints held elsewhere; nothing blocks the
  read.
- C) Stand-ins hold hinted replicas in "a separate local database"; they do
  not intercept reads to the home nodes.
- D) Siblings arise from concurrent versions a reader actually receives; here
  the read never reaches the new version.

## data-intensive-L2-05-leaderless-quorums-q06

```yaml
id: data-intensive-L2-05-leaderless-quorums-q06
format: mcq
difficulty: 2
tags: [read-repair, anti-entropy, cassandra]
source: https://cassandra.apache.org/doc/5.0/cassandra/managing/operating/read_repair.html
last-verified: 2026-09-26
status: verified
```

### Stem

A Cassandra 5.0 coordinator serves a `QUORUM` read and finds that the replicas it
asked disagree. What does read repair do, and what is its limit?

### Options

- A) It marks the stale replica as down and routes around it, and a full
  repair job later rebuilds that replica from the other replicas' data
- B) It returns every version to the client and lets the application pick one,
  so it only fixes rows once the application has written its choice back
- C) It rewrites every replica of the whole table from the freshest node, so
  it repairs everything, but it is too costly to run on each and every read
- D) It sends the newest version to the stale replicas it read from, but only
  for data that is read, so it cannot replace anti-entropy repair

### Answer

D

### Why

The docs: "If the replicas involved in a read request at the given consistency
level are not consistent a read repair is performed to make replicas involved in
the read request consistent," and read repair "is not an alternative for other
kind of repairs." Rarely read data would stay stale forever without
anti-entropy.

### Why not

- A) A stale replica is not marked down; it is updated.
- B) Returning siblings to the client is Dynamo-style semantic
  reconciliation; Cassandra resolves by timestamp.
- C) Read repair is scoped to the data in the read, not the whole table.

## data-intensive-L2-05-leaderless-quorums-q07

```yaml
id: data-intensive-L2-05-leaderless-quorums-q07
format: mcq
difficulty: 3
tags: [merkle-trees, anti-entropy, replica-sync]
source: https://www.allthingsdistributed.com/files/amazon-dynamo-sosp2007.pdf
last-verified: 2026-09-26
status: verified
```

### Stem

Two Dynamo replicas share a key range with millions of keys, only a few of which
differ. How do Merkle trees let them find those keys cheaply?

### Options

- A) Each node sends the other a full list of its keys with version numbers,
  and a Merkle tree only compresses that list before it is sent over
- B) They compare root hashes; if these differ they compare children, going
  down only into branches whose hashes differ until they reach the keys
- C) Each node signs its whole data set with the tree's root hash, and on a
  mismatch the node with the older signature downloads the other's data
- D) The tree records the time of each write, so the nodes exchange every key
  written after the last time the two of them were known to be in sync

### Answer

B

### Why

The paper: "if the hash values of the root of two trees are equal, then the
values of the leaf nodes in the tree are equal and the nodes require no
synchronization. If not ... the nodes may exchange the hash values of children
and the process continues until it reaches the leaves." Work scales with the
number of differences, not the number of keys.

### Why not

- A) Sending every key is what the tree avoids; it is not a compression step.
- C) Mismatched roots lead to a guided descent, not a bulk download.
- D) Merkle trees hash values; they hold no timestamps or sync points.

## data-intensive-L2-05-leaderless-quorums-q08

```yaml
id: data-intensive-L2-05-leaderless-quorums-q08
format: what-breaks
difficulty: 3
tags: [last-write-wins, concurrent-writes, clock-skew]
source: https://cassandra.apache.org/doc/5.0/cassandra/architecture/dynamo.html
last-verified: 2026-09-26
status: verified
```

### Stem

Two clients update the same Cassandra 5.0 cell at nearly the same moment, both
at `QUORUM`, through coordinators whose clocks differ by 2 seconds. Both writes
are acknowledged. What breaks?

### Scenario

Client B's write happens 500 ms after client A's in real time, but A's
coordinator clock runs 2 seconds ahead.

### Options

- A) Both values are kept as siblings, and the next reader receives both and
  must choose one, since the two writes were concurrent in real time
- B) The second write is rejected, since a `QUORUM` write that conflicts with
  a recent one fails and must be retried by the client that sent it
- C) A's value wins, although B wrote later: the cell keeps the highest
  timestamp, and B's acknowledged write is silently discarded
- D) B's value wins, since `QUORUM` writes are ordered by the order in which
  they reach the majority of replicas, not by their timestamps

### Answer

C

### Why

Cassandra uses a "last-write-wins model where every mutation is timestamped
(including deletes) and then the latest version of data is the 'winning' value."
A's timestamp is 1.5 s larger, so B's write loses on every replica, with no
error to either client. Quorums decide where a write lands, not which of two
concurrent writes survives.

### Why not

- A) Siblings are a Dynamo/Riak-style option; Cassandra resolves by timestamp.
- B) Leaderless writes are not checked for conflicts; both succeed.
- D) Arrival order at replicas plays no part; the timestamp alone decides.

## data-intensive-L2-05-leaderless-quorums-q09

```yaml
id: data-intensive-L2-05-leaderless-quorums-q09
format: mcq
difficulty: 3
tags: [vector-clocks, semantic-reconciliation, shopping-cart]
source: https://www.allthingsdistributed.com/files/amazon-dynamo-sosp2007.pdf
last-verified: 2026-09-26
status: verified
```

### Stem

Dynamo's shopping cart merges divergent versions of a cart when a client reads
them. The paper says an "add to cart" is never lost, but deleted items can
resurface. Why?

### Options

- A) Merging takes the union of the branches, so an item removed in one branch
  but still present in another comes back in the merged cart
- B) Deletes are applied only on the coordinator that received them, and the
  other replicas do not learn of a delete until an anti-entropy pass runs
- C) Vector clocks cannot record deletes, so any version that holds a delete
  looks older than every version that does not, and so it is thrown away
- D) Deleted items are held in a trash list for 10 days, and a read during
  that time merges the trash list back into the cart that it returns

### Answer

A

### Why

When versions branch, "the client must perform the reconciliation in order to
collapse multiple branches of data evolution back into one (semantic
reconciliation)." A union keeps every add, but a delete is just an item's
absence in one branch, which the union cannot tell from "never added." Deletes
need their own markers to survive a merge.

### Why not

- B) Deletes replicate like any write; the problem is the merge function.
- C) Vector clocks record causality between versions of any kind; they do
  not rank deletes as older.
- D) The 10-day window is Cassandra's `gc_grace_seconds` for tombstones, not
  a Dynamo cart mechanism.

## data-intensive-L2-05-leaderless-quorums-q10

```yaml
id: data-intensive-L2-05-leaderless-quorums-q10
format: order-steps
difficulty: 2
tags: [dynamo, write-path, coordinator]
source: https://www.allthingsdistributed.com/files/amazon-dynamo-sosp2007.pdf
last-verified: 2026-09-26
status: verified
```

### Stem

Order the steps of a Dynamo `put()` as the coordinator handles it.

### Steps

- A) Send the new version to the N highest-ranked reachable nodes
- B) Generate the vector clock for the new version
- C) Treat the write as successful once at least W-1 other nodes respond
- D) Write the new version locally

### Answer

B, D, A, C

### Why

The paper: the coordinator "generates the vector clock for the new version and
writes the new version locally," then "sends the new version (along with the new
vector clock) to the N highest-ranked reachable nodes. If at least W-1 nodes
respond then the write is considered successful." The coordinator's own write
counts as one of the W.

## data-intensive-L2-05-leaderless-quorums-q11

```yaml
id: data-intensive-L2-05-leaderless-quorums-q11
format: cloze-config
difficulty: 3
tags: [consistency-levels, quorum-arithmetic, cqlsh]
source: https://cassandra.apache.org/doc/5.0/cassandra/architecture/dynamo.html
last-verified: 2026-09-26
status: verified
```

### Stem

A table has RF=3 and a batch job writes it at `ONE`. In `cqlsh` (Cassandra 5.0),
fill in the read level that still guarantees reads see those writes.

### Config

```sql
CONSISTENCY ____;
SELECT balance FROM accounts WHERE id = 42;
```

### Answer

`ALL`

### Why

With W = 1 and RF = 3, overlap needs R > 2, so all three replicas must answer.
Writing at `ONE` pushes the whole cost of consistency onto reads, and any single
replica outage then fails those reads.

## data-intensive-L2-05-leaderless-quorums-q12

```yaml
id: data-intensive-L2-05-leaderless-quorums-q12
format: predict-output
difficulty: 2
tags: [quorum-read, timestamps, read-repair]
source: https://cassandra.apache.org/doc/5.0/cassandra/managing/operating/read_repair.html
last-verified: 2026-09-26
status: verified
```

### Stem

RF=3 and a read at `QUORUM` is answered by replicas A and B. What value does the
client get, and what does replica A hold afterwards?

### Code

```text
replica  value  write timestamp
A        x=5    100
B        x=7    105
C        x=5    100    (not asked)
```

### Answer

The client gets `x=7`; replica A then holds `x=7` (C is untouched by this read).

### Why

The coordinator keeps the version with the highest timestamp, and because the
replicas it asked disagreed, blocking read repair writes that version back to A
before replying. C was not in the read, so only anti-entropy or a later read that
includes it will fix it.
