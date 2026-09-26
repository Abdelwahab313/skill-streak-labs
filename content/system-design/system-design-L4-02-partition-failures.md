---
lesson: system-design-L4-02-partition-failures
title: Partition failure modes
skill: system-design
track: scalability-availability
level: L4
status: verified
version-pin: none
question-count: 12
updated: 2026-09-26
---

## system-design-L4-02-partition-failures-q01

```yaml
id: system-design-L4-02-partition-failures-q01
format: mcq
difficulty: 4
tags: [fencing-tokens, distributed-locks]
source: https://martin.kleppmann.com/2016/02/08/how-to-do-distributed-locking.html
last-verified: 2026-09-26
status: verified
```

### Stem

Kleppmann's critique of Redlock argues a distributed lock alone cannot
protect a resource, and proposes fencing tokens. What is the fencing
token mechanism?

### Options

- A) Locks are made permanent so they can never expire under a paused
  client
- B) The lock service issues a monotonically increasing number with
  each lock grant; the protected resource rejects requests carrying a
  token lower than the highest it has seen — so a paused stale
  lockholder's writes are refused
- C) The client re-checks lock ownership immediately before each write
- D) The lock is renewed by a background heartbeat thread every few seconds, so
  as long as the client process is alive its lease never lapses and no
  second client can ever acquire the lock while the first still believes
  it holds it

### Answer

B

### Why

The failure the token solves: client A holds a lease-based lock, stalls
(GC pause, packet loss, swap), the lease expires, client B acquires the
lock and proceeds — then A wakes and writes, corrupting B's work. No
lock-side fix helps, because A cannot know it stalled *before acting*.
Fencing moves enforcement to the storage side: monotonic tokens
(33, 34, …) let the resource refuse 33's late write after seeing 34.
The requirement — the protected system must check tokens — is exactly
what makes "just use a lock service" insufficient.

### Why not

- A) Non-expiring locks convert every client crash into a permanent
  outage of the resource.
- C) The check-then-write gap is another race — A can be paused between
  the check and the write.
- D) A paused process misses its own heartbeats; the pause *is* the
  problem.

## system-design-L4-02-partition-failures-q02

```yaml
id: system-design-L4-02-partition-failures-q02
format: what-breaks
difficulty: 5
tags: [asymmetric-partition, heartbeats, gray-failure]
source: https://dl.acm.org/doi/10.1145/3102980.3103005
last-verified: 2026-09-26
status: verified
```

### Stem

A network fault lets node A send to node B but drops all traffic from
B to A (an asymmetric partition). Both nodes run a heartbeat-based
failure detector. What breaks?

### Scenario

A and B are peers in a replication cluster. Heartbeats flow
one-directionally: B receives A's, A never receives B's. Each node acts
on its own detector's verdict.

### Options

- A) Heartbeats are unaffected because TCP retransmits dropped packets
- B) Both nodes correctly detect the fault and pause together — each sees
  its peer's heartbeats turn irregular, so they converge on the same
  verdict, stop serving replicated writes, and wait for an operator
  before either one attempts a failover
- C) The nodes reach contradictory conclusions — A declares B dead
  while B considers A healthy — so recovery actions (failover,
  re-replication) fire on one side while the "dead" node keeps
  operating and receiving traffic from third parties
- D) The partition heals itself once A stops sending

### Answer

C

### Why

Failure detectors infer remote state from received messages, and an
asymmetric fault feeds the two detectors different evidence — a
disagreement no local logic can resolve. This is a gray-failure
pattern — the "Gray Failure" paper's differential observability, where
"the system's failure detectors may not notice problems even when
applications are afflicted by them" — and it
is why robust designs route recovery decisions through a quorum-backed
arbiter (a consensus service) rather than letting each node act on its
own view — one authoritative verdict instead of two contradictory ones.

### Why not

- A) TCP retransmission cannot cross a fault that drops *all* B→A
  packets — connections from B stall and die; and A's detector counts
  missing heartbeats regardless.
- B) Symmetric awareness is precisely what asymmetry destroys.
- D) Nothing about A ceasing to send restores the B→A path.

## system-design-L4-02-partition-failures-q03

```yaml
id: system-design-L4-02-partition-failures-q03
format: mcq
difficulty: 4
tags: [quorum, even-clusters, tiebreaker]
source: https://etcd.io/docs/v3.5/faq/
last-verified: 2026-09-26
status: verified
```

### Stem

Why does a 4-node consensus cluster tolerate the same number of node
failures as a 3-node cluster, per etcd's own guidance?

### Options

- A) The fourth node acts as a hot spare that joins on failure
- B) Quorum for 4 nodes is 3, so both tolerate exactly one failure —
  the fourth node adds no fault tolerance while increasing the number
  of machines that can fail and the replication overhead
- C) Four nodes split into two pairs, doubling tolerance
- D) Even clusters elect two leaders for redundancy

### Answer

B

### Why

Majority quorum of N is floor(N/2)+1: three of four, two of three —
each tolerates one loss. Worse, in a 2/2 partition *neither* side of
the even cluster has quorum, so the whole cluster stalls, whereas an
odd cluster always leaves one side with a majority. This is why
consensus deployments use odd sizes (3, 5), and why the etcd FAQ
states an even member count buys nothing but risk.

### Why not

- A) All members vote; consensus has no standby role (learners aside,
  which don't vote at all).
- C) Quorum is a global majority, not per-pair arithmetic.
- D) Consensus protocols exist to guarantee at most one leader per
  term; two leaders is the failure, not a feature.

## system-design-L4-02-partition-failures-q04

```yaml
id: system-design-L4-02-partition-failures-q04
format: what-breaks
difficulty: 5
tags: [split-brain, cross-facility-failover, real-incident]
source: https://github.blog/news-insights/company-news/oct21-post-incident-analysis/
last-verified: 2026-09-26
status: verified
```

### Stem

GitHub's October 2018 incident began with a 43-second connectivity loss
between their US East Coast network hub and primary US East Coast
datacenter.
Orchestrator, their MySQL failover system, reacted. What broke (per
GitHub's post-incident analysis)?

### Scenario

Before the cut, East Coast primaries were taking writes. During the 43
seconds, the failover system — whose quorum lived on the other side of
the cut — promoted West Coast replicas to primaries. Applications on
both coasts could still run.

### Options

- A) Writes landed on both coasts' databases: seconds of East Coast
  writes never replicated west before promotion, so after the blip the
  two sides held divergent data that could not be reconciled by simply
  re-pointing — recovery took over 24 hours of restores and replays
- B) Orchestrator correctly classified the blip as transient and made no
  topology changes — its detector requires a datacenter to stay
  unreachable well past 43 seconds before promoting anything, so the East
  Coast primaries kept their role and replication simply caught up once
  the link returned
- C) The 43-second outage simply paused all writes until connectivity
  returned
- D) Only read replicas were affected; primaries were untouched

### Answer

A

### Why

A transient partition looked, to a quorum on the far side, identical
to "East Coast is down" — so automation did what it was built to do,
promoting replicas that were missing the last seconds of
un-replicated writes. Both sides then accepted writes for the same
databases: split-brain via *correctly functioning* failover automation.
GitHub's analysis is a canonical lesson that failover aggressiveness
must be weighed against partition ambiguity — automation cannot
distinguish a dead datacenter from an unreachable one, and the cost of
guessing wrong is divergence, the hardest state to recover from.

### Why not

- B) Orchestrator *did* act; treating a 43-second blip as a datacenter
  death is the documented trigger.
- C) Nothing paused writes — both sides remained live, which is the
  disaster.
- D) Primary topology is exactly what changed — cross-country
  promotion of replicas to primaries.

## system-design-L4-02-partition-failures-q05

```yaml
id: system-design-L4-02-partition-failures-q05
format: what-breaks
difficulty: 4
tags: [minority-partition, quorum-loss, write-availability]
source: https://etcd.io/docs/v3.5/op-guide/failures/
last-verified: 2026-09-26
status: verified
```

### Stem

A 5-node etcd cluster is split 3/2 by a partition. An application
instance can reach only the 2-node side. What breaks for it, and what
keeps working?

### Scenario

The application uses etcd for configuration watches, service
discovery reads, and acquiring leases for leader election. The
partition lasts ten minutes.

### Options

- A) All operations work but with higher latency
- B) The 2-node side keeps full service using its local copies
- C) Reads fail on the minority side, but writes and lease requests are
  queued durably by the two reachable members and applied in order once
  the partition heals — so configuration changes and leader elections
  are merely delayed by the ten-minute outage, never rejected or lost
- D) Everything requiring quorum fails on the minority side: writes,
  lease grants/renewals, and linearizable reads all error or hang;
  only serializable (possibly stale) local reads remain — and leases
  held by minority-side clients expire, dropping their leaderships

### Answer

D

### Why

The minority cannot commit anything — no writes, no lease keepalives,
no linearizable reads (which require confirming leadership via
quorum). Per etcd's failure documentation, the majority side continues
unharmed and the minority recovers on healing. The subtle production
consequence: minority-side clients holding election leases lose them
by *inability to renew*, so leadership migrates to majority-side
clients — correct behavior, but a surprise to services that assumed
"my etcd being slow" couldn't cost them leadership.

### Why not

- A) Quorum operations don't degrade to slow on the minority side —
  they cannot complete at all.
- B) Serving full service without quorum would be split-brain; etcd
  refuses by design.
- C) etcd rejects rather than queues; clients own their retries.

## system-design-L4-02-partition-failures-q06

```yaml
id: system-design-L4-02-partition-failures-q06
format: mcq
difficulty: 4
tags: [jepsen, network-reality, partition-frequency]
source: https://github.com/aphyr/partitions-post
last-verified: 2026-09-26
status: verified
```

### Stem

"The Network is Reliable" (Bailis & Kingsbury) compiles
evidence about network partitions in real deployments. What is its
central claim?

### Options

- A) Partitions are not rare edge cases — switch failures, firmware
  bugs, misconfiguration, and overload produce them routinely in real
  networks, so systems must be designed and tested for partition
  behavior rather than assuming it away
- B) Partitions only occur between geographic regions, never within a
  datacenter
- C) Modern datacenter networks have made partitions effectively
  impossible — redundant Clos fabrics, multipath routing, and sub-second
  link failover mean every host always keeps a live path, so partition
  handling can safely be deprioritized in system design
- D) TCP eliminates partitions at the transport layer

### Answer

A

### Why

The paper is a catalog of documented partition incidents — cloud
providers, datacenter operators, and postmortems — assembled precisely
to rebut "our network is reliable enough to ignore CAP". Its design
consequence: partition tolerance is not optional (the fault will
happen), so the real decision is which guarantees to keep when it
does, decided per subsystem and tested with fault injection rather
than discovered in production.

### Why not

- B) Top-of-rack switch failures and single-host NIC faults partition
  *within* datacenters — several catalogued incidents are exactly this.
- C) The paper exists because this belief persists and is false.
- D) TCP runs over the network; it cannot deliver bytes across a path
  that drops them — connections stall and reset.

## system-design-L4-02-partition-failures-q07

```yaml
id: system-design-L4-02-partition-failures-q07
format: what-breaks
difficulty: 5
tags: [timeout-ambiguity, retries, partial-failure]
source: https://aws.amazon.com/builders-library/challenges-with-distributed-systems/
last-verified: 2026-09-26
status: verified
```

### Stem

During a partial network failure, a client's "transfer $100" request
to a payment service times out. The client's code treats timeout as
failure and shows "transfer failed — please retry". What breaks?

### Scenario

The request may have been dropped before reaching the service, dropped
inside its processing, or executed with the *response* dropped. The
service has no idempotency mechanism. Users retry as instructed.

### Options

- A) Nothing — timeouts always mean the request never executed
- B) The bank's ledger rejects duplicate amounts automatically
- C) TCP guarantees the request either fully executed or fully didn't —
  the connection only completes once the server has processed the bytes,
  so a timeout proves the transfer never committed and the user's retry
  is the only transfer that will actually go through
- D) Response-lost timeouts were actually successes, so user retries
  create double transfers — timeout is not failure, it is *unknown
  outcome*, and only an idempotency mechanism (or a status-check
  endpoint) can convert unknown into safe

### Answer

D

### Why

The AWS Builders' Library's core framing of distributed systems: a
remote call has multiple failure points (request lost, server crashed
mid-work, reply lost), and the client cannot distinguish them — the
defining epistemic gap of distributed computing. Treating "unknown" as
"didn't happen" and soliciting retries is how duplicate side effects
are manufactured at scale. Correct handling: idempotency keys on the
mutation, or query-before-retry, and UX that says "we're confirming
your transfer" rather than "failed".

### Why not

- A) The response-dropped case falsifies this — work completed, client
  never learned.
- B) Two $100 transfers between the same accounts is a legitimate
  pattern; ledgers cannot guess intent.
- C) TCP delivers a byte stream while connected; it offers no
  application-level transaction semantics across a broken connection.

## system-design-L4-02-partition-failures-q08

```yaml
id: system-design-L4-02-partition-failures-q08
format: what-breaks
difficulty: 4
tags: [cascading-failure, retry-amplification, partition-recovery]
source: https://sre.google/sre-book/addressing-cascading-failures/
last-verified: 2026-09-26
status: verified
```

### Stem

A 30-second partition isolates a backend from its callers. The callers
queue and retry aggressively. The partition heals. What breaks *at
healing time*?

### Scenario

During the partition, callers accumulated timed-out requests and
scheduled retries. The backend is sized for steady-state load with 30%
headroom. All callers' retry queues release when connectivity returns.

### Options

- A) TCP slow-start spreads the wave out harmlessly
- B) The backend rejects the first requests it cannot handle and the
  queues then drain gracefully — each rejection signals callers to slow
  down, so the stored retries trickle back over the next few minutes at a
  rate the 30% headroom comfortably absorbs
- C) Nothing — healing restores exactly the pre-partition state
- D) The healed backend is hit by the accumulated retry wave — a
  multiple of normal load — pushing it into overload; requests slow,
  time out, generate more retries, and the system can stay down long
  after the network is fine (a metastable failure)

### Answer

D

### Why

The partition converts steady load into stored load, and healing
releases it at once into a system with 1.3x headroom. Google's SRE
book chapter on cascading failures describes the trap and its
countermeasures: retry budgets and exponential backoff with jitter
(cap the stored energy) — "Always use randomized exponential backoff when
scheduling retries" — and load shedding at the server (survive the
wave). The signature of
metastable failure is exactly this — the trigger is gone, but
retry-amplified load sustains the outage.

### Why not

- A) Slow-start paces bytes per connection; thousands of connections
  each starting a retry is the wave itself.
- B) Graceful draining requires the mechanisms (shedding, backoff)
  the scenario lacks.
- C) The network state is restored; the *workload* state (queued
  retries) is not.

## system-design-L4-02-partition-failures-q09

```yaml
id: system-design-L4-02-partition-failures-q09
format: mcq
difficulty: 4
tags: [partition-strategy, per-subsystem-choice]
source: https://www.infoq.com/articles/cap-twelve-years-later-how-the-rules-have-changed/
last-verified: 2026-09-26
status: verified
```

### Stem

Brewer's "CAP Twelve Years Later" argues for how systems should handle
partitions in practice. Which summary matches?

### Options

- A) Choose CP or AP once, at design time, for the whole system
- B) Prevent partitions with redundant network paths, making the
  choice unnecessary
- C) Detect the partition, enter an explicit partition mode that
  limits some operations (per-operation choice of consistency vs
  availability), and run recovery/compensation when it heals — rather
  than one global CP-or-AP stance
- D) Always choose availability, since revenue depends on uptime

### Answer

C

### Why

The retrospective's practical contribution is partition *management*:
the tradeoff is per-operation, not per-system (a shopping cart can
stay available for adds while checkout becomes unavailable), and the
partition's lifecycle has three phases — detect, operate degraded with
an intent log, recover (merge state, compensate for mistakes). This
reframes CAP from a label on databases to a runbook for the interval
when coordination is impossible.

### Why not

- A) The one-global-label view is what the paper explicitly retires.
- B) Redundancy lowers frequency, never to zero — and correlated
  failures (config pushes) cut through redundant paths.
- D) Some operations (uniqueness, payments) are wrong to serve
  available-but-inconsistent; that's why the choice is per-operation.

## system-design-L4-02-partition-failures-q10

```yaml
id: system-design-L4-02-partition-failures-q10
format: fill-blank
difficulty: 4
tags: [quorum-arithmetic, fault-tolerance]
source: https://etcd.io/docs/v3.5/faq/
last-verified: 2026-09-26
status: verified
```

### Stem

Complete the failure-tolerance formula for a majority-quorum cluster
of N members.

### Code

```
tolerated member failures = floor((N - 1) / ____)
```

### Answer

`2` (accepted: `two`)

### Why

Quorum is floor(N/2)+1, leaving floor((N-1)/2) losable members: one of
three, two of five. The formula compresses the whole odd-cluster
argument — going from 3 to 4 members changes tolerance not at all
(both give 1), going from 3 to 5 buys a second failure. It also prices
multi-datacenter layouts: five members split 2/2/1 across three sites
survive any single-site loss; any two-site layout cannot.

## system-design-L4-02-partition-failures-q11

```yaml
id: system-design-L4-02-partition-failures-q11
format: order-steps
difficulty: 4
tags: [partition-lifecycle, degraded-mode, recovery]
source: https://www.infoq.com/articles/cap-twelve-years-later-how-the-rules-have-changed/
last-verified: 2026-09-26
status: verified
```

### Stem

Order the phases of Brewer's partition-management lifecycle for a
system that chooses availability for most operations.

### Steps

- A) Detect the partition (timeouts, failed quorum, health signals)
- B) Enter partition mode: restrict unsafe operations, continue safe
  ones, log intent/operations on both sides
- C) The partition heals; both sides' states and logs become mutually
  reachable
- D) Merge divergent state using the logs (CRDTs, version vectors, or
  application merge rules)
- E) Compensate for mistakes made during the partition (reversals,
  apologies, corrections)

### Answer

A, B, C, D, E

### Why

The lifecycle turns "AP system" from a shrug into a protocol: the
intent logs written during degraded operation (B) are what make merge
(D) tractable, and compensation (E) acknowledges that some
partition-era decisions (overselling limited stock) cannot be merged,
only paid for. Systems that skip B's logging discover at D that they
have divergence with no record of how it arose — last-write-wins and
data loss follow.

## system-design-L4-02-partition-failures-q12

```yaml
id: system-design-L4-02-partition-failures-q12
format: order-steps
difficulty: 5
tags: [failover-decision, quorum-arbiter, fencing]
source: https://martin.kleppmann.com/2016/02/08/how-to-do-distributed-locking.html
last-verified: 2026-09-26
status: verified
```

### Stem

Design a database failover that survives partitions without
split-brain. Order the safeguards as they execute during a suspected
primary failure.

### Steps

- A) Health checks from multiple vantage points report the primary
  unreachable
- B) A quorum-backed arbiter (consensus store) confirms the majority
  view and records the failover decision with a new epoch number
- C) The old primary is fenced: its lease expires or storage/network
  access is revoked, and it must observe the new epoch before ever
  writing again
- D) The most-caught-up replica is promoted and registered under the
  new epoch
- E) Clients discover the new primary via the epoch-aware routing
  layer and resume writes

### Answer

A, B, C, D, E

### Why

Each step closes a specific partition hole: multi-vantage detection
(A) filters asymmetric/local faults; the quorum decision with an epoch
(B) ensures exactly one authoritative failover story even if detectors
disagree; fencing *before* promotion (C before D) guarantees the old
primary cannot accept writes concurrently with the new one (Kleppmann's
fencing-token argument: the storage side must reject the stale epoch);
and epoch-aware routing (E)
prevents clients with stale caches from writing to the fenced node.
Promote-then-fence, the tempting reorder, leaves a two-writer window.
