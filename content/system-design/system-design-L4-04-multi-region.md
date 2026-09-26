---
lesson: system-design-L4-04-multi-region
title: Multi-region architecture
skill: system-design
track: scalability-availability
level: L4
status: verified
version-pin: none
question-count: 12
updated: 2026-09-26
---

## system-design-L4-04-multi-region-q01

```yaml
id: system-design-L4-04-multi-region-q01
format: mcq
difficulty: 4
tags: [active-passive, active-active, topology]
source: https://docs.aws.amazon.com/whitepapers/latest/disaster-recovery-workloads-on-aws/disaster-recovery-options-in-the-cloud.html
last-verified: 2026-09-26
status: verified
```

### Stem

What is the fundamental operational difference between active-passive
and active-active multi-region topologies?

### Options

- A) Active-passive serves all traffic from one region and fails over
  to a standby (paying RTO and failover risk); active-active serves
  from all regions continuously (paying data-conflict and
  consistency complexity every day)
- B) Active-passive replicates data; active-active does not need to
- C) Active-active requires exactly two regions; active-passive scales
  to more
- D) Active-active is always cheaper because standby capacity is
  eliminated — every region serves live traffic, so the idle warm-standby
  fleet that active-passive pays for simply disappears from the monthly
  bill with no headroom trade-off

### Answer

A

### Why

The topologies distribute risk differently: active-passive
concentrates it into the failover event — an untested standby, DNS
propagation, and promotion sequencing all activate at the worst moment
— while active-active amortizes it into everyday engineering (write
conflicts, cross-region consistency, per-region capacity for
failover absorption). AWS's DR options whitepaper frames this as the
spectrum from backup-restore through pilot light and warm standby to
multi-site active-active, trading RTO/RPO against cost and complexity.

### Why not

- B) Both replicate; active-active additionally replicates in
  *multiple directions*.
- C) Region counts are independent of the activity model.
- D) Active-active regions must each carry headroom to absorb another
  region's traffic on failure — capacity is not eliminated, it is
  spread.

## system-design-L4-04-multi-region-q02

```yaml
id: system-design-L4-04-multi-region-q02
format: mcq
difficulty: 4
tags: [latency-floor, speed-of-light, sync-replication]
source: https://www.cs.cornell.edu/projects/ladis2009/talks/dean-keynote-ladis2009.pdf
last-verified: 2026-09-26
status: verified
```

### Stem

A team wants synchronous replication between us-east and eu-west
(~80 ms round trip) "so both regions are always consistent". What
does physics impose on every write?

### Options

- A) The latency appears only during failures
- B) Nothing measurable — fiber optic links carry data at the speed of
  light, so the us-east to eu-west hop adds only a few extra milliseconds and
  synchronous writes stay close to their usual local commit latency
- C) Each synchronously replicated write pays at least the ~80 ms
  cross-region round trip before acknowledgment — a latency floor no
  software optimization can remove, turning 5 ms local commits into
  ~85 ms ones
- D) Only reads are affected by cross-region distance

### Answer

C

### Why

Synchronous means the acknowledgment waits for the remote region, and
the remote region is an ocean away: the speed of light in fiber sets
a hard floor (Jeff Dean's latency table lists "Send packet
CA->Netherlands->CA" at 150,000,000 ns; the floor scales with distance). This single
number drives most multi-region designs toward asynchronous
replication plus bounded staleness, regional write affinity, or
consensus protocols that place quorums to keep the common path short.
Choosing sync-across-oceans is choosing that floor for every write,
knowingly.

### Why not

- A) The round trip is paid on every successful write in steady state.
- B) Fiber carries light at ~2/3 c; distance is exactly what it
  cannot erase.
- D) Writes bear the synchronous wait; reads can stay local.

## system-design-L4-04-multi-region-q03

```yaml
id: system-design-L4-04-multi-region-q03
format: what-breaks
difficulty: 5
tags: [global-tables, last-writer-wins, conflicts]
source: https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/V2globaltables_HowItWorks.html
last-verified: 2026-09-26
status: verified
```

### Stem

An inventory system uses DynamoDB global tables in the default
multi-Region eventual consistency (MREC) mode, with last-writer-wins
conflict resolution, across two regions. Two
customers buy the last unit simultaneously, one through each region.
What breaks?

### Scenario

Both regional writes decrement stock from 1 to 0 and create an order.
Replication propagates both writes each way. DynamoDB global tables
reconcile concurrent writes to the same item by last-writer-wins
(documented behavior, checked 2026-09-19).

### Options

- A) Global tables serialize the writes through a home region,
  preventing the race
- B) Stock goes to -1, which the application can detect synchronously
- C) The second write is rejected with a conflict error in its region —
  global tables detect that the item was already changed in the other
  region, so one customer's checkout fails cleanly, stock never drops
  below zero, and the application simply retries that purchase against
  the fresh stock value
- D) Both regional writes succeed locally — both customers get order
  confirmations for one unit; LWW then silently reconciles the stock
  item to one of the writes, and no error is ever raised — the
  oversell must be detected and compensated at the application layer

### Answer

D

### Why

Multi-active replication with LWW is availability-first by design:
each region accepts writes on its local view, conflicts are resolved
after the fact by timestamp, and the losing write vanishes without
notification. Constraint-type invariants ("stock ≥ 0", uniqueness)
cannot be enforced this way — they need single-writer semantics for
the constrained item (route all writes for a SKU to one home region),
a strongly consistent transactional store, or a business model that
absorbs violations (oversell + apology). Choosing LWW *is* choosing
that constraint enforcement moves to compensation.

### Why not

- A) MREC global tables (version 2019.11.21) accept writes in every
  replica Region; there is no home region to serialize through.
- B) Each region saw 1→0 against its own replica; the conflicting
  decrement isn't applied twice — one write *replaces* the other.
- C) No global tables error occurs; both writes are locally valid and
  locally committed.

## system-design-L4-04-multi-region-q04

```yaml
id: system-design-L4-04-multi-region-q04
format: mcq
difficulty: 5
tags: [spanner, truetime, external-consistency]
source: https://static.googleusercontent.com/media/research.google.com/en//archive/spanner-osdi2012.pdf
last-verified: 2026-09-26
status: verified
```

### Stem

Spanner offers externally consistent (linearizable) transactions
across continents. What is the mechanism, and what does it cost (per
the 2012 paper)?

### Options

- A) A single global master orders all transactions
- B) TrueTime exposes clock uncertainty as an interval, and Spanner
  assigns commit timestamps then waits out the uncertainty ("commit
  wait") before making results visible — global ordering bought with
  GPS/atomic-clock infrastructure and added commit latency
- C) Vector clocks track causality without any waiting
- D) Perfectly synchronized clocks eliminate uncertainty entirely — GPS
  and atomic references keep every Spanner server on exactly the same
  time, so commit timestamps can be compared directly across continents
  with no waiting step and no added commit latency at all

### Answer

B

### Why

TrueTime's API returns [earliest, latest] bounds on "now"; by waiting
until a transaction's timestamp is definitely in the past everywhere,
Spanner guarantees timestamp order matches real-time order without
global coordination on every commit. The costs are stated plainly in
the paper: special time infrastructure keeping uncertainty small
(milliseconds), and commit-wait latency proportional to that
uncertainty. The design lesson: even Google couldn't beat physics —
they *measured* the uncertainty and paid it explicitly.

### Why not

- A) A global master is the bottleneck-and-SPOF design Spanner exists
  to avoid; ordering is decentralized via time.
- C) Vector clocks capture causality but cannot provide the real-time
  ("external") ordering guarantee Spanner promises.
- D) Perfect synchronization is physically impossible; TrueTime's
  contribution is honest *bounds*, not perfection.

## system-design-L4-04-multi-region-q05

```yaml
id: system-design-L4-04-multi-region-q05
format: what-breaks
difficulty: 4
tags: [aurora-global, rpo, failover]
source: https://docs.aws.amazon.com/AmazonRDS/latest/AuroraUserGuide/aurora-global-database.html
last-verified: 2026-09-26
status: verified
```

### Stem

A financial app runs Aurora Global Database: writes in us-east-1,
asynchronous storage-level replication (typically under a second) to
a secondary region. us-east-1 fails hard, and the team promotes the
secondary. What breaks?

### Scenario

Replication lag at failure time was ~800 ms of committed
transactions. The team performs a cross-Region failover to the
secondary. Clients are repointed to the new region.

### Options

- A) Aurora replays the missing transactions from client-side buffers —
  the database drivers retain every committed statement until it is
  confirmed replicated, so after promotion they resubmit the lag window
  automatically and the new region ends up with zero data loss
- B) The last ~800 ms of acknowledged transactions are missing in the
  promoted region (RPO > 0) — for a financial ledger those must be
  reconciled from application-level records, and if the old region
  later revives, its extra transactions must not be blindly merged
- C) Nothing — sub-second lag rounds to zero data loss
- D) The promotion fails until the primary region comes back

### Answer

B

### Why

Asynchronous cross-region replication has nonzero RPO by definition —
Aurora's documentation offers a "no data loss" switchover only for a
*healthy* primary; after a primary-Region outage you fail over, and
writes still inside the replication lag are not in the secondary. "Typically under a
second" sounds negligible until multiplied by transaction rate: at
2,000 TPS that is ~1,600 acknowledged-then-lost writes. Financial
systems layer defenses: application-level idempotent replay from an
independent log, reconciliation jobs, and fencing the old region so
its divergent tail becomes a reconciliation input rather than a
second source of truth.

### Why not

- A) Clients received commit acks and discarded state; no such buffer
  exists.
- C) Sub-second lag times high throughput is hundreds-to-thousands of
  transactions — the opposite of zero.
- D) Unplanned failover exists precisely for when the primary cannot
  participate.

## system-design-L4-04-multi-region-q06

```yaml
id: system-design-L4-04-multi-region-q06
format: mcq
difficulty: 4
tags: [write-affinity, home-region, conflict-avoidance]
source: https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/V2globaltables_HowItWorks.html
last-verified: 2026-09-26
status: verified
```

### Stem

How does per-entity write affinity ("home region") let a multi-region
system avoid write conflicts without paying cross-region latency on
every operation?

### Options

- A) Each entity's writes are routed to one designated region
  (e.g. by user residency), making them single-writer and
  conflict-free; reads stay local everywhere via replication, and only
  users writing far from their home region pay cross-region latency
- B) Affinity shards reads, while writes remain multi-master
- C) Write affinity requires synchronous replication to work
- D) All writes go through one global region, eliminating conflicts and
  latency simultaneously — a single writer means nothing ever conflicts,
  and because reads are served from local replicas, users never notice
  the distance to the one designated write region

### Answer

A

### Why

Conflicts require two writers; affinity removes the second one per
entity while keeping the system as a whole multi-region. It exploits
access locality — a user in Frankfurt writes their own data from
Frankfurt — so the common case is local-write, local-read, and the
rare case (traveling user, cross-entity operations) pays the
cross-region trip. It also composes with data-residency law, which
often *mandates* a home region anyway. The failure branch to design
for: home-region outage requires re-homing, which reintroduces
failover machinery per entity group.

### Why not

- B) Inverted — affinity is a *write*-routing discipline.
- C) Affinity works with async replication; single-writer per entity
  is what removes conflicts, not synchrony.
- D) One global write region is a latency tax on every distant user
  and a single regional point of failure — both problems multi-region
  was meant to solve.

## system-design-L4-04-multi-region-q07

```yaml
id: system-design-L4-04-multi-region-q07
format: what-breaks
difficulty: 5
tags: [failover-capacity, static-stability, load-shift]
source: https://aws.amazon.com/builders-library/static-stability-using-availability-zones/
last-verified: 2026-09-26
status: verified
```

### Stem

An active-active service runs in three regions, each autoscaled to
current load (~75% utilization). One region fails; DNS shifts its
third of global traffic to the survivors. What breaks?

### Scenario

Each surviving region must absorb half the failed region's traffic —
a ~50% instant load increase against fleets at 75% utilization.
Autoscaling reacts in minutes; the traffic arrives in seconds. The
failed region's outage is also driving elevated retries.

### Options

- A) Nothing — autoscaling is designed for exactly this
- B) The surviving regions are pushed past capacity before
  autoscaling can react — latency spikes, errors breed retries, and
  the "regional failover" degrades both survivors; static stability
  requires pre-provisioning each region to absorb its failover share
  as if the failure had already happened
- C) The failed region's traffic simply waits until it recovers
- D) DNS refuses to shift more traffic than the survivors can handle

### Answer

B

### Why

AWS's static-stability principle: a system should survive its design
failure mode *without* having to launch new capacity, because
capacity acquisition is itself a dependency that fails or lags during
large events (and everyone else's autoscaler is grabbing instances at
the same moment). For N-region active-active, that means running each
region at no more than (N-1)/N of its capacity — for three regions,
~66% — so the redistribution lands inside existing headroom. The
scenario's 75% autoscaling target is the trap: 75% × 1.5 = 112.5% of
capacity once the failed region's share arrives.

### Why not

- A) Autoscaling's reaction time (minutes) exceeds the failure's
  onset time (seconds); the gap is the outage.
- C) Traffic follows routing immediately; users don't queue for a
  dead region.
- D) DNS-based routing has no feedback about destination capacity —
  it shifts blindly.

## system-design-L4-04-multi-region-q08

```yaml
id: system-design-L4-04-multi-region-q08
format: what-breaks
difficulty: 4
tags: [failover-testing, dns, runbook-rot]
source: https://docs.aws.amazon.com/whitepapers/latest/disaster-recovery-workloads-on-aws/disaster-recovery-options-in-the-cloud.html
last-verified: 2026-09-26
status: verified
```

### Stem

A company maintains a warm-standby region, "tested" once at setup two
years ago. During a real primary-region outage, the failover runbook
is executed. What breaks, and why is it predictable?

### Scenario

Since the last test: 40+ deploys added new services, three new
external dependencies, several IAM and secret changes, and a new
database. The standby was updated ad hoc. Failover is manual, driven
by the two-year-old runbook.

### Options

- A) The failover completes but at double cost
- B) Nothing — warm standby guarantees the region mirrors production
- C) The standby diverged from production incrementally — missing
  secrets, unreplicated new datastores, absent DNS entries, stale
  capacity — and each gap surfaces serially, mid-incident; untested DR
  decays toward nonfunctional because nothing exercised the drift
- D) Only DNS TTLs cause a brief delay; everything else works — the
  standby received every deploy through the same pipeline, so once
  resolvers expire the old records (minutes at typical TTLs), traffic
  lands on a fully functional, current mirror of the production region

### Answer

C

### Why

DR readiness is a perishable property: every production change that
isn't mirrored and re-verified in the standby widens the gap, and the
gap is invisible until failover demands the missing pieces. The AWS
DR whitepaper's operative guidance is that the recovery plan must be
*regularly tested* — game days, periodic drills, and ideally routine
traffic through the standby (which is what quietly converts
warm-standby into active-active, the topology that is "tested" by
every request). A failover path exercised only in disasters will fail
in disasters.

### Why not

- A) Cost overrun is the least of it — functional gaps stop the
  failover outright.
- B) "Warm standby" names an intent; only verification makes it a
  property.
- D) DNS is the *most* rehearsed step; the drifted infrastructure
  behind it is what breaks.

## system-design-L4-04-multi-region-q09

```yaml
id: system-design-L4-04-multi-region-q09
format: mcq
difficulty: 4
tags: [data-residency, compliance, architecture-constraint]
source: https://gdpr-info.eu/chapter-5/
last-verified: 2026-09-26
status: verified
```

### Stem

How do data-residency requirements (e.g. GDPR Chapter V transfer
restrictions, or stricter national localization laws) reshape a
multi-region architecture beyond what performance alone would
dictate?

### Options

- A) They are satisfied automatically by using any large cloud
  provider
- B) They only require encrypting cross-region traffic
- C) They apply to backups but not to live replicas
- D) They pin certain data to regions by *law* rather than by
  latency: partitioning becomes jurisdiction-driven (EU users' data
  homed in EU regions), replication topologies must exclude
  non-compliant destinations, and global features must be redesigned
  to operate over partitioned data

### Answer

D

### Why

Performance-driven placement is a preference; legal placement is a
constraint with penalties. Residency rules invert several defaults:
replication is no longer "everywhere for durability" but "only where
permitted", failover targets must be jurisdiction-compatible (an EU
region failing over to us-east may itself be a violation), and
cross-region features (global search, analytics) must either operate
federated or work on lawfully transferable derivatives. Architects
treat residency as a first-class partitioning dimension — discovered
late, it forces the most expensive kind of re-architecture.

### Why not

- A) Providers offer compliant regions; *your* topology decides
  whether data stays in them.
- B) Encryption in transit doesn't authorize the transfer; the
  *storage and processing location* is regulated.
- C) Replicas are storage; transfer rules don't exempt them, backups
  included.

## system-design-L4-04-multi-region-q10

```yaml
id: system-design-L4-04-multi-region-q10
format: fill-blank
difficulty: 3
tags: [rpo-rto, dr-metrics]
source: https://docs.aws.amazon.com/whitepapers/latest/disaster-recovery-workloads-on-aws/disaster-recovery-options-in-the-cloud.html
last-verified: 2026-09-26
status: verified
```

### Stem

Complete the disaster-recovery metric definition.

### Code

```
RTO bounds how long recovery may take;
RPO bounds how much ____ may be lost, measured in time.
```

### Answer

`data` (accepted: `committed data`, `recent data`, `acknowledged
writes`)

### Why

RPO (recovery point objective) is the maximum tolerable gap between
the last recoverable state and the failure instant — "we can lose at
most 5 minutes of data" — and it directly selects the replication
mechanism: RPO 0 demands synchronous replication (with its latency
floor), minutes permit async streaming, hours permit backups. RTO
selects the topology tier (backup-restore → pilot light → warm
standby → active-active). Every multi-region budget conversation is
these two numbers negotiating with the invoice.

## system-design-L4-04-multi-region-q11

```yaml
id: system-design-L4-04-multi-region-q11
format: order-steps
difficulty: 4
tags: [regional-failover, runbook, sequencing]
source: https://martin.kleppmann.com/2016/02/08/how-to-do-distributed-locking.html
last-verified: 2026-09-26
status: verified
```

### Stem

Order a controlled regional failover for an active-passive system
after the primary region is confirmed unhealthy.

### Steps

- A) Declare the incident and confirm regional failure via signals
  independent of the failing region
- B) Fence the primary: block its writers so it cannot keep mutating
  state during and after the transition
- C) Promote the standby region's datastores and verify data currency
  (measure the replication gap = realized RPO)
- D) Shift traffic to the standby (DNS/global load balancer), watching
  error rates as it ramps
- E) Record the realized RPO/RTO and begin reconciliation of the
  fenced region's divergent tail

### Answer

A, B, C, D, E

### Why

Two orderings carry the safety: confirm-before-acting via
out-of-region signals (a region that merely *looks* dead from inside
is the GitHub-2018 trap), and fence-before-promote so the system
never has two writable primaries. Measuring the replication gap at
promotion (C) turns "we think we lost a little" into a number the
business can act on, and E closes the loop — the fenced region's
unreplicated writes are an input to reconciliation, not garbage.

## system-design-L4-04-multi-region-q12

```yaml
id: system-design-L4-04-multi-region-q12
format: order-steps
difficulty: 4
tags: [migration, single-to-multi-region, incremental]
source: https://docs.aws.amazon.com/whitepapers/latest/disaster-recovery-workloads-on-aws/disaster-recovery-options-in-the-cloud.html
last-verified: 2026-09-26
status: verified
```

### Stem

A single-region product must become multi-region. Order the
incremental rollout that de-risks the migration.

### Steps

- A) Set RTO/RPO targets per data class and choose the topology they
  justify
- B) Replicate data asynchronously to the second region and serve
  read-only traffic from it
- C) Run game-day failover tests against the second region while it
  serves only reads
- D) Enable writes in the second region for a conflict-safe subset
  (home-region-pinned entities)
- E) Expand write scope and make failover routine (periodic
  region evacuation drills)

### Answer

A, B, C, D, E

### Why

Requirements first — topology is a *consequence* of RTO/RPO per data
class, not a starting aesthetic. Reads-first replication (B) delivers
early value (local latency, DR seed) with no conflict risk; testing
while stakes are low (C) builds the muscle before writes raise them;
write enablement starts where conflicts are impossible by
construction (D); and routine evacuation (E) is the end state that
keeps the whole apparatus honest — a failover performed quarterly is
a procedure, one performed never is a hope.
