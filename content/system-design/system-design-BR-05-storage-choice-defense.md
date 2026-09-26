---
lesson: system-design-BR-05-storage-choice-defense
title: "Storage choice: defend it"
skill: system-design
track: data-storage
level: BR
status: verified
version-pin: none
question-count: 10
updated: 2026-09-26
---

## system-design-BR-05-storage-choice-defense-q01

```yaml
id: system-design-BR-05-storage-choice-defense-q01
format: mcq
difficulty: 4
tags: [postgres-default, boring-technology, choice-method]
source: https://www.postgresql.org/docs/current/mvcc-intro.html
last-verified: 2026-09-26
status: verified
```

### Stem

Constraints: new product, uncertain access patterns, ~50 GB year-one
data, 3-person team, transactional requirements around money. You
chose a single PostgreSQL instance over a polyglot NoSQL stack.
Which argument best defends it?

### Options

- A) A relational schema never needs migrations later
- B) ACID transactions cover the money invariants for free, one
  system minimizes the team's operational surface, 50 GB fits
  comfortably on one relational node — and *unknown* access
  patterns favor the model with ad-hoc query flexibility (SQL,
  indexes addable after the fact) over stores that demand
  access-pattern commitment up front
- C) PostgreSQL is faster than every NoSQL store at every workload — its
  cost-based planner, mature B-tree indexes, and in-memory buffer cache
  outperform key-value and document stores on point reads, range scans,
  and write throughput alike, so choosing it is simply choosing the
  fastest engine available, and the team never needs a second datastore
  however the product's access patterns evolve
- D) NoSQL databases cannot store financial data safely

### Answer

B

### Why

Every constraint points the same way: transactional money wants
ACID; a 3-person team can't operate five datastores; the data is
tiny by modern standards; and key-partitioned stores (DynamoDB,
Cassandra) require knowing your queries *at design time* — the one
thing a new product lacks. The senior tell is matching the choice to
the *uncertainty profile*, and pre-committing the exit criteria:
which metrics (write saturation, table sizes, specific query shapes)
would justify adding a second store later.

### Why not

- A) Schema evolution is constant; the defense is Postgres handles
  it with tooling, not that it never happens.
- C) Universally-faster claims are false for any store; single-node
  Postgres loses plenty of specialized benchmarks — that's not why
  it wins here.
- D) NoSQL stores hold financial data at many banks; the issue is
  which invariants the *application* must then enforce itself.

### Probe

Eighteen months later, one endpoint needs 30k writes/s of
append-only telemetry. Does this falsify the original choice —
and what precisely do you do?

## system-design-BR-05-storage-choice-defense-q02

```yaml
id: system-design-BR-05-storage-choice-defense-q02
format: what-breaks
difficulty: 5
tags: [dynamodb, access-patterns, query-flexibility]
source: https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/bp-general-nosql-design.html
last-verified: 2026-09-26
status: verified
```

### Stem

A team picks DynamoDB for their e-commerce catalog "for scale",
modeling items with `product_id` as partition key. Six months later,
product asks for: filter by category + price range, sorted by
rating, plus a merchandiser's ad-hoc reporting dashboard. What
breaks?

### Scenario

DynamoDB queries efficiently only through partition key (plus sort
key conditions) and pre-built secondary indexes. AWS's own design
guidance: "you shouldn't start designing your schema for DynamoDB
until you know the questions it will need to answer."

### Options

- A) Adding one GSI per new query restores full flexibility forever —
  each global secondary index re-keys the table around a new attribute,
  so category-plus-price filters, rating sorts, and every question the
  merchandiser's dashboard asks can each get a dedicated index, and
  DynamoDB keeps answering all of them at single-digit-millisecond
  latency as the catalog grows
- B) The dashboard works because scans are free below 1 TB
- C) None of the new queries route through the key design — each
  becomes a full-table scan or demands another GSI, and ad-hoc
  reporting has no index-per-question escape at all; the store
  optimized for known-access-patterns-at-scale was chosen for a
  workload whose patterns weren't known, inverting its core contract
- D) DynamoDB throttles the new queries but serves them correctly
  and cheaply

### Answer

C

### Why

DynamoDB's deal is explicit in AWS's design guidance: enumerate your
questions first, shape keys and indexes to answer exactly those, and
receive unlimited horizontal scale in return. Query flexibility is
what you paid with. Evolving-requirement products break against this
— each new question is a schema project (GSI with its own capacity
and backfill) or a scan (cost and latency scale with table size, not
result size). The standard remediations: relational store while
patterns settle, or DynamoDB for the settled hot paths plus
replicated data in an analytics store for the ad-hoc tail.

### Why not

- A) GSIs answer *anticipated* single questions (bounded per table,
  each with write-amplification cost); ad-hoc reporting is an
  unbounded question stream.
- B) Scans bill by data read; nothing about 1 TB is free.
- D) Scans aren't throttled-but-fine — they read the entire table
  per query; cost and latency are the breakage.

### Probe

You add a nightly export to a warehouse for the dashboard. The
merchandiser now complains morning numbers are stale by up to 24
hours. What are the escalation options and their costs?

## system-design-BR-05-storage-choice-defense-q03

```yaml
id: system-design-BR-05-storage-choice-defense-q03
format: what-breaks
difficulty: 4
tags: [search, inverted-index, wrong-tool]
source: https://www.elastic.co/docs/manage-data/data-store/index-basics
last-verified: 2026-09-26
status: verified
```

### Stem

Product search ("running shoes red waterproof", typo-tolerant,
relevance-ranked, faceted) is implemented as SQL `LIKE '%term%'`
queries against the products table. It's slow and the results are
bad. What breaks structurally, and what do you defend?

### Scenario

The catalog holds 20M products. Search traffic is 40% of all
queries. `LIKE '%…%'` patterns cannot use B-tree indexes; ranking is
ad hoc; typos return nothing.

### Options

- A) Users should be trained to spell correctly and use exact terms
- B) Adding more read replicas makes LIKE queries fast enough
- C) The products table should move entirely into the search engine —
  making it the system of record means inventory, prices, and product
  details are written once, to the store that already tokenizes, stems,
  fuzzes, and ranks them, which removes the sync pipeline, eliminates
  indexing lag between two systems, and lets every product page read
  from one authoritative place instead of two
- D) Relevance search is an inverted-index problem — tokenization,
  stemming, fuzzy matching, scoring (BM25-family), facet
  aggregations — that B-tree-oriented engines don't provide via
  LIKE; the defense is a dedicated search index (Elasticsearch-class)
  fed asynchronously from the source-of-truth database, accepting
  seconds of indexing lag and a second system to operate

### Answer

D

### Why

The breakage is a *data-model* mismatch, not a tuning gap:
leading-wildcard LIKE forces full scans, and even indexed exact
matching provides none of the linguistics or ranking that make
search feel like search. The defensible architecture keeps ownership
split — database as source of truth (transactions, constraints),
search index as a derived, rebuildable read model (CDC or outbox-fed)
— and names its costs: eventual consistency between them
(new product appears in search seconds later) and the operational
weight of an index cluster. Postgres full-text search is the honest
middle option to mention for smaller scale.

### Why not

- A) Requirements don't negotiate; typo tolerance and ranking are
  the feature.
- B) Replicas multiply capacity for the same wrong algorithm — each
  scan is still O(table).
- C) Making the search index the system of record trades away
  transactional integrity and easy rebuilds — deriving the index
  keeps mistakes recoverable.

### Probe

A product's price changes; for 8 seconds, search shows the old
price and the product page shows the new one. Product calls it a
bug. Defend the lag or eliminate it — what does each cost?

## system-design-BR-05-storage-choice-defense-q04

```yaml
id: system-design-BR-05-storage-choice-defense-q04
format: what-breaks
difficulty: 4
tags: [redis-primary, durability, cache-vs-store]
source: https://redis.io/docs/latest/operate/oss_and_stack/management/persistence/
last-verified: 2026-09-26
status: verified
```

### Stem

A startup keeps shopping carts *only* in Redis ("it has
persistence") with default RDB snapshotting. A node crashes between
snapshots. What breaks, and what was the category error?

### Scenario

RDB snapshots run every 5 minutes. AOF is not enabled. Carts are
written on every user action and read at checkout. The crash loses
the delta since the last snapshot.

### Options

- A) Minutes of cart mutations vanish — snapshot persistence bounds
  loss by the snapshot interval, and even AOF's default fsync policy
  (everysec) can lose about a second; the category error is
  assigning system-of-record duty to a store whose durability knobs
  were designed around cache-grade guarantees, when the data's loss
  tolerance was never actually decided
- B) Carts are worthless data, so the design was fine
- C) Redis refuses writes between snapshots, so no data existed to
  lose
- D) Nothing breaks — RDB makes Redis fully durable: each snapshot writes
  the complete dataset to disk, and on restart Redis replays its
  in-memory write buffer on top of the latest snapshot, so carts mutated
  between snapshots are recovered with everything else, and the crash
  costs only the few seconds of downtime while the restarted node
  reloads its snapshot file

### Answer

A

### Why

Redis's own persistence documentation is candid: with RDB "you should
be prepared to lose the latest minutes of data"; AOF with `everysec`
means "you can only lose one second worth of writes"; `always` costs
throughput. The bar-raiser move is upstream of the knobs: classify
the data first. If cart loss is acceptable (session-grade), Redis
alone is defensible — *say so and accept the incident quietly*. If
carts are revenue-bearing state (abandoned-cart pipelines say yes),
the pattern is durable store as truth with Redis as the speed layer.
The failure was skipping the classification, not choosing Redis.

### Why not

- B) Cart contents drive checkout conversion and recovery emails —
  the business had priced them, the architecture hadn't.
- C) Redis acknowledges writes to memory immediately — that's its
  point; the acknowledged-but-unsnapshotted delta is what dies.
- D) The persistence docs themselves bound RDB's loss window;
  "fully durable" contradicts the vendor.

### Probe

The CTO says "just turn on AOF always-fsync, problem solved." What
did checkout latency just inherit, and is the trade right for
*this* data?

## system-design-BR-05-storage-choice-defense-q05

```yaml
id: system-design-BR-05-storage-choice-defense-q05
format: what-breaks
difficulty: 4
tags: [time-series, retention, specialized-stores]
source: https://www.postgresql.org/docs/current/ddl-partitioning.html
last-verified: 2026-09-26
status: verified
```

### Stem

IoT telemetry (2M points/minute, queried as recent-window
aggregates, 90-day retention) is landing in a plain relational table
with one row per point and nightly `DELETE` jobs for expiry. Nine
months in, what has broken?

### Scenario

The table holds hundreds of billions of rows. Indexes exceed RAM.
Nightly deletes of ~3B rows/day of expired data run for hours,
bloating and stalling replication. Dashboards aggregate over the
last hour.

### Options

- A) The fix is more RAM until indexes fit again
- B) Relational databases cannot store timestamps efficiently
- C) The only problem is the nightly delete's scheduling; move it to
  weekends
- D) Every part of the design fights the workload's shape:
  point-per-row ingest churns B-trees built for mutable records,
  row-wise deletes are the most expensive possible retention
  mechanism, and window aggregates re-scan raw points; time-series
  shapes want append-optimized storage, time-partitioning (retention
  = drop partition, a metadata operation), and rollup/downsampling —
  via a TSDB or partitioned-and-rolled-up relational schema

### Answer

D

### Why

Time-series is the clearest case where workload shape should pick
the storage machinery: writes are append-only and time-ordered,
reads aggregate windows, and *expiry is a first-class operation*.
Partitioning by time converts the catastrophic daily delete into
dropping the expired partition — in PostgreSQL, `DROP TABLE` or
`ALTER TABLE DETACH PARTITION`, which the docs call "far faster than a
bulk operation" and which "entirely avoid the VACUUM overhead caused by
a bulk DELETE" — that
single transformation, available even without leaving PostgreSQL
(native partitioning or Timescale-style extensions), fixes the worst
symptom; columnar/compressed storage and continuous rollups then
attack ingest and query cost. Naming the in-Postgres path matters:
the defense is shape-matching, not vendor-hopping.

### Why not

- A) RAM defers the index-churn symptom while delete-based retention
  and raw-point scans keep compounding.
- B) Timestamps store fine; the access *pattern*, not the type, is
  mismatched.
- C) A weekend 21B-row delete is the same pathology with worse blast
  timing.

### Probe

Compliance now wants raw (non-downsampled) data for 7 years, "just
in case". Where does that live, and what query capability do you
tell them they're giving up on the cold tail?

## system-design-BR-05-storage-choice-defense-q06

```yaml
id: system-design-BR-05-storage-choice-defense-q06
format: mcq
difficulty: 5
tags: [consistency-requirements, constraint-flip]
source: https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/V2globaltables_HowItWorks.html
last-verified: 2026-09-26
status: verified
```

### Stem

You defended an eventually-consistent multi-region store for a
social product's user profiles. Which single requirement change
would most decisively flip the storage decision toward a
strongly-consistent (single-writer or consensus-based) design?

### Options

- A) Profiles gain a globally unique, user-visible @handle that can
  be claimed and traded
- B) Profile pages must load 20% faster in all regions, including for
  users far from any primary region
- C) Profile data volume grows 10x
- D) Users can now upload larger avatars

### Answer

A

### Why

Uniqueness is the canonical invariant that eventual consistency
cannot enforce: two regions accepting the same handle concurrently
is unresolvable after the fact without breaking a promise to one
user (the same reason custom URL aliases need a serialized claim path).
Bios, avatars,
display names — merge-tolerant, last-write-wins-tolerant — were
what made the eventually-consistent choice sound. The bar-raiser
skill is instant recognition of which requirement *category* each
change falls into: invariant-bearing (flips the decision) versus
capacity/latency (tunes within it). A precise answer scopes the
strong consistency to handle-claiming alone, keeping the rest of
the profile system as it was.

### Why not

- B) Latency improvements favor *more* regional serving — the
  eventually-consistent design's strength.
- C) Volume is a scaling knob in either consistency model.
- D) Avatar size is a blob-storage sizing question, orthogonal to
  consistency.

### Probe

Implement handle-claiming with the smallest possible
strongly-consistent footprint. What exactly is in that footprint,
and what happens to claims during its region's outage?

## system-design-BR-05-storage-choice-defense-q07

```yaml
id: system-design-BR-05-storage-choice-defense-q07
format: what-breaks
difficulty: 5
tags: [polyglot-persistence, operational-cost, sync-drift]
source: https://microservices.io/patterns/data/database-per-service.html
last-verified: 2026-09-26
status: verified
```

### Stem

An architect ships the "right tool for every job": Postgres (orders),
DynamoDB (sessions), Elasticsearch (search), Redis (cache), Cassandra
(events), Neo4j (recommendations) — for a 12-engineer company. Two
years later, what has broken?

### Scenario

Each store was individually well-matched to its workload. The team
runs, upgrades, backs up, monitors, and secures six systems. Product
data is copied between four of them by custom sync jobs.

### Options

- A) The problem is only that Neo4j was chosen; five stores would
  have been fine
- B) The operational and consistency bill dwarfs the per-workload
  wins: six systems' worth of expertise, upgrades, backup/restore
  drills and on-call across 12 engineers, plus N sync pipelines
  whose drift produces the worst bug class ("search says X, orders
  say Y") — per-store optimality summed into system-level
  pessimality; the defense standard is: every additional store must
  pay for its *operational* cost, not just win its benchmark
- C) Nothing — right-tool-per-job is definitionally correct at any
  scale
- D) Sync drift is impossible when using managed cloud services

### Answer

B

### Why

Storage choices compound: each store is a competence the team must
staff (restore drills, upgrade paths, failure modes, security
patching), and each *pair* of stores holding related data is a
consistency seam needing sync, monitoring, and reconciliation. At
12 engineers, six stores means nobody is expert in anything and
every incident crosses a seam. The mature heuristic — a default
store that's good-enough for most jobs, plus specialized stores
admitted one at a time when a workload *measurably* breaks the
default — optimizes the system, including its humans, rather than
each workload in isolation.

### Why not

- A) The count and the seams, not any single choice, are the
  disease; five stores with four sync pipes has the same shape.
- C) The principle silently assumes operational capacity is free;
  the scenario's constraint (12 engineers) is exactly where it
  isn't.
- D) Managed services remove hardware toil, not the cross-store
  consistency problem — sync logic is yours either way.

### Probe

You inherit this stack. Which store do you decommission first, and
what evidence do you gather before proposing it?

## system-design-BR-05-storage-choice-defense-q08

```yaml
id: system-design-BR-05-storage-choice-defense-q08
format: order-steps
difficulty: 4
tags: [selection-method, requirements-first]
source: https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/bp-general-nosql-design.html
last-verified: 2026-09-26
status: verified
```

### Stem

Order the defensible method for choosing a datastore for a new
workload — the sequence a bar-raiser wants to hear.

### Steps

- A) Characterize the data and workload: shape, size and growth,
  read/write ratio, access patterns and their certainty
- B) Extract the invariants and guarantees: transactions,
  uniqueness, durability class, consistency needs, retention
- C) Check whether the team's existing default store meets A and B
  with headroom
- D) Only if it can't: evaluate specialized stores against the
  *specific* failing requirement, pricing in operational cost and
  data-sync seams
- E) Document the choice with its assumptions and the metric
  thresholds that would trigger revisiting it

### Answer

A, B, C, D, E

### Why

The order encodes three principles: requirements before brands
(A, B), incumbent before novelty (C — the burden of proof sits on
the *new* store, which must pay its operational cost), and reversibility
(E — assumptions written down with tripwires, so the revisit is
triggered by metrics instead of pain). Interviews fail candidates
who start at D ("I'd use Cassandra") because the sequence, not the
pick, demonstrates judgment — most storage-choice failures are a case
study of one of these steps being skipped.

### Probe

Your interviewer says "assume no incumbent — greenfield company."
Which step changes, and what replaces the incumbent-check's
function?

## system-design-BR-05-storage-choice-defense-q09

```yaml
id: system-design-BR-05-storage-choice-defense-q09
format: order-steps
difficulty: 5
tags: [migration, dual-write, cutover]
source: https://vitess.io/docs/reference/vreplication/reshard/
last-verified: 2026-09-26
status: verified
```

### Stem

The storage choice was wrong; 800 GB of live, revenue-bearing data
must move from store A to store B with near-zero downtime. Order
the migration.

### Steps

- A) Build and verify the transform: schema mapping, a bulk backfill
  of existing data into B, and checksummed comparison
- B) Capture ongoing changes (CDC or dual-write with A
  authoritative) so B converges and stays converged
- C) Shadow-read: serve from A while issuing comparison reads to B,
  measuring mismatch rate until it is provably ~zero
- D) Cut reads over to B gradually (canary percentage, then full),
  with instant rollback to A available
- E) Cut writes to B (B becomes authoritative), keep A synced
  backward for a rollback window, then decommission A

### Answer

A, B, C, D, E

### Why

The invariant is a proven rollback path at every stage: backfill
plus change-capture (A, B) achieves convergence without stopping
writes; shadow reads (C) turn "we believe B is correct" into a
measured mismatch rate under real traffic — the step that catches
the transform bugs checksums miss (encoding, timezone, null
semantics); reads before writes (D before E) because read cutover
is instantly reversible while write cutover is the commitment
point. Reverse-syncing after E keeps even that reversible for a
window. Every storage-migration disaster story is one of these
stages skipped.

### Probe

During shadow reads, 0.01% of comparisons mismatch, all in one
legacy field with inconsistent historical encoding. Ship or block?
Defend the call and its blast radius.

## system-design-BR-05-storage-choice-defense-q10

```yaml
id: system-design-BR-05-storage-choice-defense-q10
format: what-breaks
difficulty: 5
tags: [benchmark-trap, workload-mismatch, validation]
source: https://sre.google/sre-book/service-level-objectives/
last-verified: 2026-09-26
status: verified
```

### Stem

A team validates a storage choice with the vendor's benchmark
(sequential bulk loads, uniform random point reads, no failures) and
sees 5x their required throughput. In production the store misses
its latency SLO within a month. What broke in the *validation*, and
what does a defensible one look like?

### Scenario

Production traffic: Zipf-skewed keys (hot partitions), 95:5
read/write with periodic bulk deletes (compaction pressure), p99
latency SLO measured during node failures and rebalances, not just
steady state.

### Options

- A) The store was simply bad; a different vendor's benchmark would
  have predicted production
- B) The team should have benchmarked at exactly production load,
  not above it — running at 5x the required throughput pushed the
  store into an operating regime production never sees, so the headroom
  figure was meaningless; a benchmark calibrated to the real request
  rate, with the same uniform keys and the same steady-state conditions, would
  have predicted the production p99 latency accurately
- C) The benchmark answered a question nobody asked — uniform keys
  hide skew behavior, steady state hides compaction and failure-mode
  latency, and averages hide the p99 the SLO is written against; a
  defensible validation replays *your* workload shape (skew, mix,
  deletes) at above-peak load while injecting the failures you'll
  actually run through (node loss, rebalance), and grades the p99
- D) Benchmarks are useless; only production reveals anything, so
  validation is impossible

### Answer

C

### Why

Storage systems are shape-sensitive: LSM stores stall on
compaction under delete-heavy loads, hot partitions serialize
Zipf-skewed traffic regardless of aggregate capacity, and tail
latency during rebalancing — where SLOs go to die — never appears
in steady-state runs. A benchmark is an experiment, and an
experiment validates a choice only if its conditions match the
claim being made ("meets p99 under our workload, degraded included").
A choice made on requirements must be validated against *those
requirements* — the SRE book's point that averages hide tail latency
applies to benchmarks too — or the choice was decided by marketing.

### Why not

- A) The same vendor-shaped benchmark from another vendor has the
  same blind spots; the method, not the logo, failed.
- B) Above-peak headroom is correct and wasn't the flaw; the *shape*
  and failure conditions were.
- D) Workload replay with fault injection predicts well — teams do
  exactly this (and the discipline of writing down expected numbers
  first catches the gaps).

### Probe

You have two weeks and no production traffic yet (greenfield). What
do you replay in the validation, and how do you keep yourself
honest about the skew assumption?
