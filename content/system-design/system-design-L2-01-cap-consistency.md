---
lesson: system-design-L2-01-cap-consistency
title: CAP & consistency models
skill: system-design
track: data-storage
level: L2
status: verified
version-pin: none
question-count: 12
updated: 2026-09-26
---

## system-design-L2-01-cap-consistency-q01

```yaml
id: system-design-L2-01-cap-consistency-q01
skill: system-design
level: L2
lesson: system-design-L2-01-cap-consistency
format: mcq
difficulty: 2
tags: [cap-theorem, partitions]
source: https://www.infoq.com/articles/cap-twelve-years-later-how-the-rules-have-changed/
last-verified: 2026-09-26
status: verified
```

### Stem

When does the CAP theorem actually force a system to choose between
consistency and availability?

### Options

- A) Only during leader elections
- B) Only when the system spans more than one region
- C) Only while a network partition is happening
- D) At all times, as a permanent two-of-three menu

### Answer

C

### Why

Brewer's own retrospective ("CAP Twelve Years Later") stresses that the
tradeoff is *per partition*: absent partitions a system can provide both
consistency and availability, and when a partition occurs it must sacrifice
one. Reading CAP as "pick 2 of 3 forever" is the misreading he explicitly
corrects.

### Why not

- A) Leader elections are one consequence of partitions in some designs, not
  the scope of the theorem.
- B) Partitions happen within a datacenter too (switch failures, GC pauses,
  dropped links).
- D) The "2-of-3 menu" framing is the popular but wrong version — P is not
  optional in a distributed system, and the C/A choice applies only under
  partition.

## system-design-L2-01-cap-consistency-q02

```yaml
id: system-design-L2-01-cap-consistency-q02
skill: system-design
level: L2
lesson: system-design-L2-01-cap-consistency
format: mcq
difficulty: 3
tags: [linearizability, cap-theorem, definitions]
source: https://martin.kleppmann.com/2015/05/11/please-stop-calling-databases-cp-or-ap.html
last-verified: 2026-09-26
status: verified
```

### Stem

What does the "C" in the CAP theorem formally mean?

### Options

- A) Reads always go to the primary
- B) All replicas eventually converge to the same value
- C) The ACID consistency property — all constraints hold after each
  transaction
- D) Linearizability — every operation appears to take effect atomically at
  some point between its start and end, consistent with real-time order

### Answer

D

### Why

In Gilbert and Lynch's proof (the formalization of CAP), consistency means
linearizability — a very strong recency guarantee about single-object reads
and writes. Kleppmann's essay highlights how much confusion comes from
overloading the word: CAP-consistency is neither ACID-consistency nor
eventual convergence.

### Why not

- A) Primary-only reads are one implementation tactic, not a definition.
- B) Eventual convergence is *eventual consistency* — far weaker than what
  CAP's proof assumes.
- C) ACID's C is about integrity constraints within one database — same
  letter, unrelated concept.

## system-design-L2-01-cap-consistency-q03

```yaml
id: system-design-L2-01-cap-consistency-q03
skill: system-design
level: L2
lesson: system-design-L2-01-cap-consistency
format: what-breaks
difficulty: 3
tags: [cap-theorem, ca-claim, partitions]
source: https://martin.kleppmann.com/2015/05/11/please-stop-calling-databases-cp-or-ap.html
last-verified: 2026-09-26
status: verified
```

### Stem

A vendor claims their distributed database is "CA — consistent and
available, we just don't do partitions". A switch fails between its two
nodes. What breaks?

### Scenario

Two nodes replicate synchronously and both accept reads and writes. A
network fault splits them; clients can still reach both nodes, but the nodes
cannot reach each other.

### Options

- A) The network only — databases are above the network layer
- B) The claim — each node must either refuse operations (losing
  availability) or serve them independently (losing consistency); "opting
  out" of partitions was never possible
- C) Nothing — clients can still reach both nodes, so reads and writes keep
  succeeding on whichever node a client contacts, and synchronous
  replication simply resumes once the switch recovers
- D) Only write latency — reads are unaffected by partitions

### Answer

B

### Why

Partitions are a fact of networks, not a feature toggle: message loss and
delay will happen. When they do, a node that can't coordinate with its peer
must choose — block/refuse (consistent, unavailable) or proceed solo
(available, divergent). "CA distributed system" describes behavior that
evaporates at the first fault, which is Kleppmann's core objection to the
label.

### Why not

- A) The database's guarantees are defined *over* an unreliable network;
  it doesn't get to ignore the layer it runs on.
- C) Client reachability is exactly what makes it dangerous: both sides can
  accept conflicting writes.
- D) Reads are equally implicated — serving a read without coordination may
  return stale/divergent data.

## system-design-L2-01-cap-consistency-q04

```yaml
id: system-design-L2-01-cap-consistency-q04
skill: system-design
level: L2
lesson: system-design-L2-01-cap-consistency
format: mcq
difficulty: 2
tags: [eventual-consistency, convergence]
source: https://www.allthingsdistributed.com/2008/12/eventually_consistent.html
last-verified: 2026-09-26
status: verified
```

### Stem

What does eventual consistency actually promise about a replicated data
item?

### Options

- A) If no new updates are made, all replicas will eventually return the
  same, last-updated value
- B) Each client always sees its own writes
- C) Updates are applied in the same order on every replica
- D) Reads become consistent within a fixed 500 ms window

### Answer

A

### Why

Werner Vogels' definition: the storage system guarantees that *if no new
updates are made*, eventually all accesses return the last updated value.
There is no bound on "eventually", and nothing is promised about what reads
return while updates are still propagating — those gaps are what the
stronger client-centric models (read-your-writes, monotonic reads) patch.

### Why not

- B) Read-your-writes is a separate, stronger guarantee — eventual
  consistency alone doesn't include it.
- C) Same-order application everywhere is closer to sequential consistency /
  state machine replication.
- D) No time bound exists in the model; the inconsistency window depends on
  load, replica count and failures.

## system-design-L2-01-cap-consistency-q05

```yaml
id: system-design-L2-01-cap-consistency-q05
skill: system-design
level: L2
lesson: system-design-L2-01-cap-consistency
format: mcq
difficulty: 2
tags: [read-your-writes, session-guarantees]
source: https://jepsen.io/consistency/models/read-your-writes
last-verified: 2026-09-26
status: verified
```

### Stem

A user saves a setting and, on the next page load, sees the new value —
guaranteed, every time, for their own session. Which consistency model is
the *minimum* that provides this?

### Options

- A) Monotonic reads
- B) Read your writes
- C) Linearizability
- D) Eventual consistency

### Answer

B

### Why

Read-your-writes guarantees that once a process has written a value, its own
subsequent reads observe that write (or something newer). It says nothing
about what *other* users see — which is why it's cheap: it can be provided
by session stickiness or write-tracking without global coordination.

### Why not

- A) Monotonic reads only prevents going *backwards* across that session's
  reads; it doesn't force the session's own write to appear.
- C) Linearizability gives this and far more (real-time recency for
  everyone) — correct but not minimal.
- D) Eventual consistency permits the user to read their own stale data —
  exactly the bug being prevented.

## system-design-L2-01-cap-consistency-q06

```yaml
id: system-design-L2-01-cap-consistency-q06
skill: system-design
level: L2
lesson: system-design-L2-01-cap-consistency
format: what-breaks
difficulty: 2
tags: [replica-lag, read-your-writes, ux]
source: https://jepsen.io/consistency/models/read-your-writes
last-verified: 2026-09-26
status: verified
```

### Stem

Writes go to a primary; reads go to load-balanced replicas. A user posts a
comment and the page immediately re-fetches the thread. What breaks?

### Scenario

A forum writes to the primary database and serves reads from three
asynchronous replicas, chosen round-robin. Replication lag is typically
50–500 ms. Posting a comment triggers an immediate read of the thread.

### Options

- A) Other users see the comment before the author does, deterministically
- B) The primary rejects the read for consistency reasons
- C) The user's own comment is often missing from the refreshed page — the
  read hit a replica that hasn't applied the write yet
- D) The comment is permanently lost on two of three replicas

### Answer

C

### Why

Round-robin replica reads provide no session guarantee: the read races
replication and violates read-your-writes, which users interpret as "my post
vanished" (and often re-post, creating duplicates). Standard fixes: route a
session's reads after a write to the primary for a lag window, pin the
session to one replica, or wait on a replication token/LSN.

### Why not

- A) Other users hit the same lagging replicas; nothing orders the author
  last deterministically.
- B) The read never went to the primary — that's the design being tested.
- D) Async replicas converge; the write arrives everywhere shortly — it's a
  visibility race, not loss.

## system-design-L2-01-cap-consistency-q07

```yaml
id: system-design-L2-01-cap-consistency-q07
skill: system-design
level: L2
lesson: system-design-L2-01-cap-consistency
format: mcq
difficulty: 2
tags: [monotonic-reads, session-guarantees]
source: https://jepsen.io/consistency/models/monotonic-reads
last-verified: 2026-09-26
status: verified
```

### Stem

A user refreshes a feed and sees 12 notifications, refreshes again and sees
9 — three "disappeared". Which consistency guarantee, had it held, would
have prevented this?

### Options

- A) Monotonic reads
- B) Write-your-reads durability
- C) At-least-once delivery
- D) Referential integrity

### Answer

A

### Why

Monotonic reads guarantees a process that has observed some state never
observes an *earlier* state afterwards — reads only move forward. The
symptom here is two successive reads served by replicas at different
positions in replication, the canonical monotonic-reads violation; pinning a
session to one replica is the classic fix.

### Why not

- B) Not a real consistency model — a distractor assembled from adjacent
  vocabulary.
- C) Delivery semantics belong to messaging systems, not read consistency.
- D) Referential integrity is about foreign-key validity, not about time
  appearing to run backwards.

## system-design-L2-01-cap-consistency-q08

```yaml
id: system-design-L2-01-cap-consistency-q08
skill: system-design
level: L2
lesson: system-design-L2-01-cap-consistency
format: what-breaks
difficulty: 3
tags: [linearizability, quorum, availability]
source: https://jepsen.io/consistency/models/linearizable
last-verified: 2026-09-26
status: verified
```

### Stem

A linearizable, quorum-based store spans five nodes. A partition isolates
two of them. What breaks for clients connected to the minority side?

### Scenario

A coordination store (etcd-style: linearizable reads and writes via majority
quorum, 5 nodes) is split 3/2 by a network partition. Some clients can only
reach the 2-node side.

### Options

- A) They get full service with slightly stale data
- B) Their reads and writes fail or hang — the minority side cannot form a
  quorum, and linearizability forbids it from answering independently
- C) The two nodes form their own independent cluster automatically
- D) Only writes fail; linearizable reads continue to be served from each
  minority node's local state, since reading cannot violate any ordering
  guarantee

### Answer

B

### Why

Jepsen states that linearizability "cannot be totally or sticky
available": under a partition some nodes cannot make progress. Answering from the minority could
return values the majority has already superseded. So the minority refuses —
this is choosing C over A, and it's the correct behavior for locks, leases
and leader election, where a stale answer is worse than no answer.

### Why not

- A) "Full service, stale data" is what an eventually consistent system
  would do — the opposite choice.
- C) Auto-forming a second authoritative cluster is split-brain, the failure
  quorums exist to prevent.
- D) A linearizable *read* served from local minority state could be stale,
  violating the guarantee — reads need quorum too.

## system-design-L2-01-cap-consistency-q09

```yaml
id: system-design-L2-01-cap-consistency-q09
skill: system-design
level: L2
lesson: system-design-L2-01-cap-consistency
format: order-steps
difficulty: 3
tags: [quorum, replication, strong-reads]
source: https://cassandra.apache.org/doc/latest/cassandra/architecture/dynamo.html
last-verified: 2026-09-26
status: verified
```

### Stem

A Dynamo-style store uses N=3 replicas with W=2, R=2 (so R+W > N). Order the
steps of a read that must observe the latest successful write.

### Steps

- A) The coordinator sends the read to the replicas holding the key
- B) A client sends the read request to a coordinator node
- C) The coordinator waits for R=2 replicas to respond
- D) The most recent version among the responses is selected (and stale
  replicas can be repaired)
- E) The value is returned to the client

### Answer

B, A, C, D, E

### Why

With R+W > N, every read quorum overlaps every write quorum in at least one
replica, so at least one of the R responses carries the latest acknowledged
write; the coordinator picks the newest version and can read-repair the
lagging replica. Tunable consistency is exactly this arithmetic — drop to
R=1 and the overlap (and the guarantee) disappears.

## system-design-L2-01-cap-consistency-q10

```yaml
id: system-design-L2-01-cap-consistency-q10
skill: system-design
level: L2
lesson: system-design-L2-01-cap-consistency
format: what-breaks
difficulty: 3
tags: [dynamodb, strong-reads, cost]
source: https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/HowItWorks.ReadConsistency.html
last-verified: 2026-09-26
status: verified
```

### Stem

To "fix consistency", a team flips every DynamoDB read in their app to
strongly consistent. What breaks or degrades?

### Scenario

A high-traffic service does 50k reads/s against DynamoDB tables and several
global secondary indexes, all with default (eventually consistent) reads.
A one-line config change makes every read strongly consistent.

### Options

- A) Nothing changes except correctness improving
- B) Writes become eventually consistent to compensate
- C) The tables must be dropped and re-created in a dedicated
  strong-consistency mode before the flag takes effect, forcing a full data
  migration and a backfill of every index
- D) Read capacity cost doubles, and every read against a global secondary
  index fails, because GSIs support only eventually consistent reads

### Answer

D

### Why

Strong consistency is priced and constrained: per the DynamoDB docs,
"Eventually consistent reads are half the cost of strongly consistent reads"
(so the switch doubles read cost), and "Strongly consistent reads from a
global secondary index or a DynamoDB stream are not supported". Consistency
level is a per-read decision to spend where it matters, not a
global switch.

### Why not

- A) "Free consistency" ignores the documented cost and GSI limitations.
- B) Read settings don't alter the write path.
- C) Consistency is chosen per request, not a table property.

## system-design-L2-01-cap-consistency-q11

```yaml
id: system-design-L2-01-cap-consistency-q11
skill: system-design
level: L2
lesson: system-design-L2-01-cap-consistency
format: what-breaks
difficulty: 3
tags: [split-brain, leader-election, conflicts]
source: https://www.allthingsdistributed.com/files/amazon-dynamo-sosp2007.pdf
last-verified: 2026-09-26
status: verified
```

### Stem

An availability-first replicated system lets both sides of a partition keep
accepting writes. The partition heals. What breaks?

### Scenario

Two datacenters replicate a user-profile store asynchronously. A WAN cut
lasts 20 minutes; both sides continue serving reads and writes for the same
users. Connectivity returns.

### Options

- A) All data written during the partition is rolled back by design
- B) The datacenters detect the divergence and merge their histories
  automatically with no information loss in all cases, since every write
  carries a unique replica id and sequence number
- C) Conflicting writes to the same keys now exist on both sides — the
  system must resolve them, and naive last-write-wins silently discards one
  side's updates
- D) The healed network re-orders the writes correctly by timestamp

### Answer

C

### Why

Choosing availability during a partition means accepting divergence; the
bill arrives at heal time. Concurrent writes to the same key need a
resolution policy — last-write-wins (drops data, and clock skew makes
"last" a lie), application-level merge, or CRDTs. Leader-election and
fencing exist precisely to prevent two sides believing they may both write
authoritatively.

### Why not

- A) Wholesale rollback would betray the availability promise that justified
  accepting the writes.
- B) Automatic lossless merge of arbitrary conflicting writes is impossible
  in general — something must decide.
- D) Timestamp ordering across partitioned nodes inherits their clock skew;
  the network can't fix causality after the fact.

## system-design-L2-01-cap-consistency-q12

```yaml
id: system-design-L2-01-cap-consistency-q12
skill: system-design
level: L2
lesson: system-design-L2-01-cap-consistency
format: order-steps
difficulty: 3
tags: [failover, leader-election, quorum]
source: https://raft.github.io/raft.pdf
last-verified: 2026-09-26
status: verified
```

### Stem

In a single-leader replicated store with automatic failover, the leader's
host dies. Order the steps that restore safe writes.

### Steps

- A) Followers detect the leader is unresponsive (missed heartbeats/lease
  expiry)
- B) Clients and remaining replicas are redirected to the new leader
- C) A new leader is elected with agreement from a majority of nodes
- D) Write traffic resumes through the new leader
- E) The old leader, if it comes back, discovers the new term/lease and
  steps down instead of accepting writes

### Answer

A, C, B, D, E

### Why

Safe failover is detect → elect (with quorum, so two leaders can't be chosen
concurrently) → redirect → resume, with fencing so a resurrected old leader
can't accept writes on a stale claim. The quorum and the step-down/fencing
are the two ingredients that prevent split-brain; skipping either turns a
crash into data divergence.
