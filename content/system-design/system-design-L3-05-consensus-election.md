---
lesson: system-design-L3-05-consensus-election
title: Consensus & leader election
skill: system-design
track: scalability-availability
level: L3
status: verified
version-pin: "none (Raft paper; etcd v3.6 FAQ; Chubby OSDI'06 — verified 2026-09-18)"
question-count: 12
updated: 2026-09-26
---

## system-design-L3-05-consensus-election-q01

```yaml
id: system-design-L3-05-consensus-election-q01
format: mcq
difficulty: 3
tags: [quorum, cluster-sizing]
source: https://etcd.io/docs/v3.6/faq/
last-verified: 2026-09-26
status: verified
```

### Stem

A platform team wants to grow their 3-node etcd cluster to 4 nodes "for
more fault tolerance". What does the fourth node change?

### Options

- A) Fault tolerance rises to 2 failures like a 5-node cluster, since any
  2 of the 4 members can still acknowledge each other's writes
- B) Reads and writes both get faster from the added capacity
- C) Fault tolerance stays at 1 failure — quorum rises from 2 to 3 —
  while write latency worsens slightly from replicating to more members
- D) The cluster splits into two 2-node voting groups

### Answer

C

### Why

Quorum is majority: ⌊n/2⌋+1. For n=4 that's 3, so losing 2 nodes still
kills the cluster — the same tolerance as n=3, with strictly more
replication work per write. This is why consensus clusters run odd sizes
(etcd FAQ: "fault tolerance is worse... exactly the same number of nodes
may fail without losing quorum" when adding to an odd cluster).

### Why not

- A) Two-failure tolerance needs a quorum survivable by 3 members —
  that's n=5.
- B) Consensus writes get *slower* with more members; only reads can
  scale, and linearizable reads still involve the leader.
- D) Raft-based systems maintain one voting configuration; no such split
  occurs.

## system-design-L3-05-consensus-election-q02

```yaml
id: system-design-L3-05-consensus-election-q02
format: fill-blank
difficulty: 3
tags: [quorum, fault-tolerance]
source: https://raft.github.io/raft.pdf
last-verified: 2026-09-26
status: verified
```

### Stem

Complete the failure-tolerance rule for majority-quorum consensus.

### Code

```
A cluster of 2f+1 members tolerates f member failures.
So a 5-member Raft cluster keeps operating with up to ____ members down.
```

### Answer

`2` (accepted: `two`)

### Why

With 5 members, a majority quorum is 3; the cluster commits entries and
elects leaders as long as 3 members can communicate, so 2 can be lost
(Raft paper: a cluster of 2f+1 tolerates f failures; etcd's FAQ table
matches — 3→1, 5→2, 7→3).

## system-design-L3-05-consensus-election-q03

```yaml
id: system-design-L3-05-consensus-election-q03
format: mcq
difficulty: 3
tags: [raft-election, split-vote]
source: https://raft.github.io/raft.pdf
last-verified: 2026-09-26
status: verified
```

### Stem

Raft randomizes each server's election timeout within a range (e.g.,
150–300 ms) instead of using one fixed value. What does the randomness
prevent?

### Options

- A) Two leaders being elected in the same term
- B) Clock drift between servers corrupting the log order, since entries
  are stamped with each server's local wall-clock time on arrival
- C) Repeated split votes: with a fixed timeout, all followers become
  candidates simultaneously and split the vote round after round
- D) Followers timing out during normal leader operation

### Answer

C

### Why

If timeouts fire together, candidates split the vote, nobody reaches a
majority, and the cycle repeats; randomization staggers candidacy so one
server usually times out first, solicits votes, and wins before rivals
wake (Raft §5.2). Same-term dual leaders are prevented separately by the
one-vote-per-term rule.

### Why not

- A) The majority-vote-per-term rule guarantees that regardless of
  timeout values.
- B) Raft explicitly avoids depending on synchronized clocks; log order
  comes from terms and indexes.
- D) Heartbeats reset timeouts; randomness doesn't change that
  mechanism.

## system-design-L3-05-consensus-election-q04

```yaml
id: system-design-L3-05-consensus-election-q04
format: what-breaks
difficulty: 3
tags: [quorum-loss, availability]
source: https://etcd.io/docs/v3.6/faq/
last-verified: 2026-09-26
status: verified
```

### Stem

A 3-member etcd cluster backs a service-discovery system. Two members
sit in one rack, which loses power.

### Scenario

What state is the surviving member in?

### Options

- A) It automatically reconfigures itself into a 1-member cluster
- B) It cannot form a quorum: writes (and linearizable reads) fail until
  a majority is restored, but it will not serve divergent data
- C) It continues alone as leader with full read/write service
- D) It serves writes locally and reconciles when the rack returns

### Answer

B

### Why

Consensus buys safety during exactly this event: with 1 of 3 members, no
majority exists, so the survivor refuses to commit — unavailability is
the designed behavior, split-brain the prevented one (etcd FAQ: the
cluster operates only while a member quorum is established). Rack-aware
placement of the 3 members is the operational fix.

### Why not

- A) Membership changes are themselves log entries needing quorum — a
  minority can't self-reconfigure (that would *be* split-brain).
- C) Leading requires votes from a majority; one of three is not it.
- D) "Accept now, reconcile later" is the Dynamo-style AP choice;
  consensus systems refuse instead.

## system-design-L3-05-consensus-election-q05

```yaml
id: system-design-L3-05-consensus-election-q05
format: order-steps
difficulty: 3
tags: [raft-election, terms]
source: https://raft.github.io/raft.pdf
last-verified: 2026-09-26
status: verified
```

### Stem

Order the events when a Raft follower stops hearing from its leader.

### Steps

- A) The follower's election timeout expires with no heartbeat
- B) It increments the current term and becomes a candidate
- C) It votes for itself and sends RequestVote to all peers
- D) A majority grants their vote for this term
- E) It becomes leader and immediately sends heartbeats to suppress new
  elections

### Answer

A, B, C, D, E

### Why

The term increment (B) precedes vote requests so voters can compare
candidacies; a majority (D) is required so at most one leader exists per
term; and instant heartbeats (E) reset everyone's timers before another
timeout fires (Raft §5.2).

## system-design-L3-05-consensus-election-q06

```yaml
id: system-design-L3-05-consensus-election-q06
format: mcq
difficulty: 4
tags: [log-completeness, election-restriction]
source: https://raft.github.io/raft.pdf
last-verified: 2026-09-26
status: verified
```

### Stem

During a Raft election, a voter compares the candidate's last log entry
(term, then index) with its own and refuses to vote for a candidate whose
log is less up-to-date. What does this restriction guarantee?

### Options

- A) The longest log always wins the election, which minimizes how many
  entries ever have to be truncated during log repair afterwards
- B) Elections always finish in a single round
- C) Followers with stale logs are removed from the cluster
- D) Any elected leader already holds every committed entry, so leaders
  don't need to fetch missing committed data from followers

### Answer

D

### Why

A committed entry lives on a majority; a candidate must win a majority of
votes; the up-to-date check forces those two majorities to intersect at a
voter that would reject any candidate missing the entry. Data therefore
only flows leader→follower, which keeps the protocol simple (Raft §5.4.1,
Leader Completeness).

### Why not

- A) "Longest" is not the criterion — term dominates index, and a long
  log of stale-term entries loses.
- B) Round count is governed by timeout randomization, not the voting
  rule.
- C) Stale followers stay members; the leader repairs their logs with
  AppendEntries backtracking.

## system-design-L3-05-consensus-election-q07

```yaml
id: system-design-L3-05-consensus-election-q07
format: what-breaks
difficulty: 4
tags: [stale-leader, stale-reads]
source: https://raft.github.io/raft.pdf
last-verified: 2026-09-26
status: verified
```

### Stem

A Raft-backed configuration store lets the leader answer reads directly
from its local state without contacting the cluster. A network partition
isolates the current leader; the majority side elects a new leader and
applies new writes.

### Scenario

Clients that can still reach the old leader keep reading from it. What
breaks?

### Options

- A) Split-brain writes: both leaders keep committing conflicting entries
  on their own side of the partition, and the two logs must be manually
  reconciled after it heals
- B) The cluster loses quorum until the old leader rejoins
- C) Stale reads: the deposed leader doesn't know it lost leadership and
  serves pre-partition state, violating linearizability — writes,
  however, still fail safely
- D) Nothing — the old leader steps down the instant the partition forms

### Answer

C

### Why

Commits need a majority, so the old leader can't acknowledge writes — but
serving reads from local state needs nobody's permission, and that's the
hole. Raft's fix is making the leader confirm leadership before serving
reads: exchange heartbeats with a majority first, or use the heartbeat
mechanism as a lease, which "would rely on timing for safety (it assumes
bounded clock skew)" (Raft §8).

### Why not

- A) Write safety is exactly what quorum commit preserves; the minority
  leader's appends never commit.
- B) The majority side has quorum by definition; it proceeds normally.
- D) A leader discovers deposition only via a higher term message — the
  partition delays that discovery; there is no instant signal.

## system-design-L3-05-consensus-election-q08

```yaml
id: system-design-L3-05-consensus-election-q08
format: mcq
difficulty: 4
tags: [commit-rule, figure-8]
source: https://raft.github.io/raft.pdf
last-verified: 2026-09-26
status: verified
```

### Stem

A new Raft leader finds an entry from a *previous* term replicated on a
majority of servers but not marked committed. Why does Raft forbid the
leader from committing it by replica-counting alone?

### Options

- A) A majority-replicated old-term entry can still be overwritten if a
  server with a higher-term log wins a later election; committing it
  early could then roll back a "committed" entry
- B) Previous-term entries belong to the previous leader and need its
  sign-off — the new leader must wait for the old one to rejoin and
  confirm the entry before it can safely be committed
- C) Old-term entries are corrupt until re-checksummed by the new leader
- D) Counting replicas is too slow for old entries

### Answer

A

### Why

The Raft paper's Figure 8 shows the trap: an old-term entry on a majority
can be displaced by a candidate whose log has a later term, so "on a
majority" does not yet mean durable for old terms. The rule: a leader
commits only entries from its *own* term by counting replicas; earlier
entries commit indirectly once a current-term entry above them commits
(§5.4.2).

### Why not

- B) Deposed leaders have no ongoing authority; terms exist precisely to
  supersede them.
- C) There is no checksum step in the protocol; safety is term-logic, not
  integrity checking.
- D) Performance is irrelevant — the counting is forbidden because it's
  unsafe, not slow.

## system-design-L3-05-consensus-election-q09

```yaml
id: system-design-L3-05-consensus-election-q09
format: what-breaks
difficulty: 4
tags: [distributed-locks, fencing]
source: https://static.googleusercontent.com/media/research.google.com/en//archive/chubby-osdi06.pdf
last-verified: 2026-09-26
status: verified
```

### Stem

Workers acquire a distributed lock (with a session lease) before writing
to a shared file server. The file server itself checks nothing — it
trusts that whoever writes holds the lock.

### Scenario

A worker acquires the lock, then hits a long GC pause. Its lease expires,
the lock passes to another worker, and then the first worker wakes and
resumes its write. What happens, and what is the Chubby-style fix?

### Options

- A) The write fails on its own, because the lock service tears down every
  TCP connection the expired worker holds — including the one to the file
  server — the moment its lease lapses, so the resumed write never
  reaches the disk
- B) The stale holder's write lands and corrupts data; fix: pass a lock
  sequencer (lock name, mode, generation number) with each request so
  the file server rejects requests from superseded holders
- C) Both workers' writes serialize correctly since only one lock exists
- D) The lock service detects the pause and blocks the stale write; no
  fix needed

### Answer

B

### Why

The lock service can't intercept traffic between its clients and third
parties, so a paused-then-resumed holder is indistinguishable from a
valid one *at the resource*. Chubby's sequencers make the resource the
enforcement point: servers validate the sequencer's generation and
reject stale holders; for servers that can't check, lock-delay (bounded,
up to a minute) reduces the window (Chubby §2.4).

### Why not

- A) Lease expiry doesn't reset unrelated TCP connections to other
  servers.
- C) Mutual exclusion held *at acquisition time* — the violation happens
  because the write executes after the exclusion ended.
- D) The lock service observes lease expiry, not the client's in-flight
  requests elsewhere.

## system-design-L3-05-consensus-election-q10

```yaml
id: system-design-L3-05-consensus-election-q10
format: what-breaks
difficulty: 3
tags: [cluster-sizing, quorum]
source: https://etcd.io/docs/v3.6/faq/
last-verified: 2026-09-26
status: verified
```

### Stem

To save cost, a team deploys etcd as a 2-member cluster, reasoning "one
can fail and the other takes over".

### Scenario

One member crashes. What actually happens?

### Options

- A) The survivor loses quorum (majority of 2 is 2) and the cluster stops
  accepting writes — strictly worse availability than a single node
- B) etcd refuses to start with 2 members in the first place
- C) The survivor is automatically promoted and continues alone
- D) The cluster continues read-write but loses durability guarantees

### Answer

A

### Why

Majority of a 2-member cluster is 2, so tolerance is zero: *either*
member failing halts writes, and the failure probability of "any of two
machines" exceeds that of one machine — negative HA. Consensus HA starts
at 3 members (tolerance 1); even counts add risk without tolerance (etcd
FAQ failure-tolerance table).

### Why not

- B) etcd will happily run 2 members; the mistake is legal, which is why
  it ships to production.
- C) Promotion requires votes from a majority, which the survivor alone
  cannot form.
- D) Consensus systems fail closed — they halt rather than degrade
  guarantees.

## system-design-L3-05-consensus-election-q11

```yaml
id: system-design-L3-05-consensus-election-q11
format: mcq
difficulty: 3
tags: [write-path, performance]
source: https://etcd.io/docs/v3.6/faq/
last-verified: 2026-09-26
status: verified
```

### Stem

Why does adding members to a consensus cluster (3 → 5 → 7) *reduce* write
throughput, and what does etcd's FAQ recommend as the practical ceiling?

### Options

- A) More members means more clients, saturating the leader; no ceiling
- B) Snapshot frequency grows with member count; ceiling 11
- C) Larger clusters elect leaders more often because timeouts collide
  more frequently, pausing writes during each election round; the FAQ's
  recommended ceiling is 9
- D) Every write must replicate to more machines and wait on a larger
  quorum; the FAQ suggests staying at or below 7 members (citing
  Chubby's practice of 5)

### Answer

D

### Why

The leader sends every entry to every member and commits on majority
acknowledgment, so member count multiplies replication fan-out and
raises the quorum the leader must await; fault tolerance grows
sublinearly (3→1, 5→2, 7→3) while cost grows linearly. etcd's FAQ
recommends clusters of at most 7 nodes for this reason.

### Why not

- A) Client count is independent of member count.
- B) Snapshotting is per-member state management, not the scaling
  bottleneck named in the docs.
- C) Election frequency depends on timeouts and failures, not size.

## system-design-L3-05-consensus-election-q12

```yaml
id: system-design-L3-05-consensus-election-q12
format: order-steps
difficulty: 4
tags: [log-replication, commit]
source: https://raft.github.io/raft.pdf
last-verified: 2026-09-26
status: verified
```

### Stem

Order the life of one write in a healthy Raft cluster, from client
request to the client's acknowledgment.

### Steps

- A) The leader appends the command to its own log for the current term
- B) The leader sends AppendEntries carrying the entry to all followers
- C) A majority of servers have the entry in their logs
- D) The leader marks the entry committed and applies it to its state
  machine
- E) The leader responds to the client; followers learn the new commit
  index via subsequent AppendEntries

### Answer

A, B, C, D, E

### Why

The entry is speculative until majority-replicated (C) — acknowledging at
B would let a leader crash lose acked writes. The leader applies before
responding so the client's next read can observe its own write, and
followers commit lazily via the piggybacked leaderCommit index (Raft
§5.3).
