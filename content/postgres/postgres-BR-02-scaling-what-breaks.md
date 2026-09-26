---
lesson: postgres-BR-02-scaling-what-breaks
title: "Scaling: what breaks"
skill: postgres
track: replication-ha
level: BR
status: verified
version-pin: "PostgreSQL 16/17"
question-count: 10
updated: 2026-09-26
---

## postgres-BR-02-scaling-what-breaks-q01

```yaml
id: postgres-BR-02-scaling-what-breaks-q01
format: what-breaks
difficulty: 4
tags: [read-replica, stale-reads, async-replication]
source: https://www.postgresql.org/docs/17/warm-standby.html
last-verified: 2026-09-26
status: verified
```

### Stem

To offload a primary at 80% CPU, all GET-request queries are routed to two streaming replicas (default async replication, typical lag 50–500ms). Deploy goes fine; then support tickets arrive: "I posted a comment and it vanished when the page reloaded." What broke?

### Scenario

Write goes to the primary, the app redirects, and the very next read for the same user lands on a replica.

### Options

- A) The replicas are silently rejecting the comment INSERTs and the writes are lost
- B) Read-your-writes is gone: async standbys apply WAL after the primary commits, so a read that races the replication stream sees the pre-write snapshot — correctness was traded away, not just freshness
- C) Streaming replication only ships committed rows once per checkpoint, so lag is minutes, not milliseconds
- D) Connection pooling is caching stale query results at the pooler layer

### Answer

B

### Why

With asynchronous streaming replication, commit on the primary does not wait for standbys; the docs are explicit that standby data may lag behind. Any architecture that writes then immediately reads through a different node inherits that gap. Fixes are policy, not tuning: pin a session to the primary for N seconds after its own write, route by request type, or make the specific read wait for the standby to replay past the write's LSN. Making all commits wait via synchronous replication with `synchronous_commit = remote_apply` also closes it — at a latency price paid by every write, which is the probe's tradeoff.

### Why not

- A) Hot standbys reject writes loudly (read-only transaction errors); the app writes to the primary, so nothing is lost — just not yet visible.
- C) Streaming replication ships WAL continuously as generated, not per-checkpoint; typical lag is sub-second, which is exactly why the bug is intermittent.
- D) PgBouncer and friends do not cache result sets; the staleness lives in the standby's replay position.

### Probe

You add "read from primary for 5 seconds after a user's own write." A user posts, and a *different* user refreshing the thread still doesn't see it for a moment. Is that acceptable, and what consistency model are you now offering?

## postgres-BR-02-scaling-what-breaks-q02

```yaml
id: postgres-BR-02-scaling-what-breaks-q02
format: mcq
difficulty: 5
tags: [hot-standby-feedback, vacuum, query-cancellation]
source: https://www.postgresql.org/docs/17/hot-standby.html
last-verified: 2026-09-26
status: verified
```

### Stem

Analysts run 30–60 minute queries on a streaming replica; they keep dying with "canceling statement due to conflict with recovery" once replay hits `max_standby_streaming_delay`. The primary is update-heavy and autovacuum is already busy. Which argument best defends enabling `hot_standby_feedback` here, against the alternative of just raising the delay?

### Options

- A) Feedback stops the conflicts at the source — the standby's xmin tells the primary's VACUUM to keep rows those queries still need — whereas raising the delay lets the replica fall arbitrarily far behind for every consumer
- B) Feedback compresses the WAL stream so replay finishes before the delay expires
- C) Feedback makes the standby's queries take priority locks on the primary, pausing autovacuum entirely
- D) Feedback is free: it changes nothing about the primary's vacuum behavior or storage and only annotates the standby's own snapshots, so unlike a longer delay there is no measurable cost on either server to weigh against enabling it

### Answer

A

### Why

The docs name both remedies and their prices. `hot_standby_feedback` "prevents VACUUM from removing recently-dead rows and so cleanup conflicts do not occur" — targeted at exactly this conflict class — while its documented cost is that "this will delay cleanup of dead rows on the primary, which may result in undesirable table bloat." Raising `max_standby_streaming_delay` instead trades replica freshness: replay stalls up to the delay for *all* users of that replica. On an update-heavy primary already straining vacuum, feedback's bloat cost is real — which is why the honest defense names it, and why a 6-hour query (the probe) changes the answer: at that point a dedicated replica with a huge delay, or a logical copy, beats holding the primary's xmin for six hours.

### Why not

- B) Feedback sends the standby's xmin upstream; it does not touch WAL volume or replay speed.
- C) No locks cross the replication link; feedback influences VACUUM's cutoff, it does not pause it.
- D) The whole point of the tradeoff is that it *does* change the primary: dead rows accumulate there for the duration of standby queries.

### Probe

The analytics team now wants a single 6-hour query. Does your defense of hot_standby_feedback survive, and what would you offer instead?

## postgres-BR-02-scaling-what-breaks-q03

```yaml
id: postgres-BR-02-scaling-what-breaks-q03
format: what-breaks
difficulty: 4
tags: [connections, process-per-backend, pgbouncer]
source: https://www.postgresql.org/docs/17/connect-estab.html
last-verified: 2026-09-26
status: verified
```

### Stem

A microservices fleet scales to 400 pods, each holding a pool of 15 direct database connections. `max_connections` is raised to 6500 to accommodate them. Most connections are idle at any instant, yet the database server degrades badly. What breaks?

### Scenario

6000+ mostly-idle direct connections to one PostgreSQL 16 primary, no external pooler.

### Options

- A) PostgreSQL caps usable connections at 1000 internally regardless of the setting
- B) TCP keepalive traffic from 6000 sockets saturates the network interface
- C) Idle connections keep holding ACCESS SHARE locks on every table they have ever touched, so with thousands open, any ALTER TABLE, REINDEX or VACUUM FULL queues behind them forever, and ordinary queries then pile up in the lock queue behind the waiting DDL until the server stalls
- D) Each connection is a full server process: thousands of backends cost per-process memory, context-switch overhead, and snapshot/lock bookkeeping that grows with backend count — idle connections are not free; a pooler should multiplex them onto tens of backends

### Answer

D

### Why

PostgreSQL implements a "process per user" model in which the postmaster "spawns a new backend process every time a connection is requested" — so 6000 connections are 6000 OS processes with per-backend memory, and shared structures (proc array, lock manager, snapshot computation) that every transaction scans grow with the backend count. This is precisely the case for PgBouncer-style pooling: transaction pooling lets thousands of client connections share a few dozen server backends sized to what the hardware can actually run concurrently. What transaction pooling sacrifices is session state — session-level SET, LISTEN/NOTIFY, advisory locks, session-scoped prepared statements — which is the probe.

### Why not

- A) No such internal cap exists; the setting is honored, which is exactly the problem.
- B) Keepalive traffic is trivial; the cost is on the database host, not the wire.
- C) Truly idle connections hold no table locks; "idle in transaction" sessions do — a real but different pathology.

### Probe

You insert PgBouncer in transaction-pooling mode. Name two application behaviors that silently break, and what you do about each.

## postgres-BR-02-scaling-what-breaks-q04

```yaml
id: postgres-BR-02-scaling-what-breaks-q04
format: what-breaks
difficulty: 5
tags: [xmin-horizon, long-transactions, bloat]
source: https://www.postgresql.org/docs/17/routine-vacuuming.html
last-verified: 2026-09-26
status: verified
```

### Stem

A nightly analytics job opens one transaction and reads for 5 hours, on the primary. During those hours, OLTP tables with heavy update churn balloon in size, even though autovacuum runs on them repeatedly and reports success. Why does vacuum stop helping?

### Scenario

`vacuum verbose` during the window shows large numbers of "dead but not yet removable" tuples on the hot tables.

### Options

- A) The analytics reads promote pages into shared_buffers, and vacuum skips any buffered page
- B) The old transaction's snapshot pins the xmin horizon: VACUUM may only remove dead tuples older than the oldest live snapshot, so five hours of update churn piles up as unremovable dead tuples until the job commits — instance-wide, not just tables the job reads
- C) Autovacuum is blocked by the analytics transaction's table locks: each worker waits on the tables the job holds open, gives up when its lock wait times out, and still logs the run as completed, so the reported successes are hollow while dead tuples keep piling up on the busy OLTP tables
- D) Vacuum removes the tuples but the file cannot shrink while any transaction is open

### Answer

B

### Why

Dead tuples are removable only when no live snapshot could still see them; one long-lived snapshot holds that horizon back for the whole cluster's tables, whether or not the job ever reads them. Vacuum runs, finds the dead tuples, and must leave them ("dead but not yet removable"), so churn accumulates as bloat and, in indexed hot tables, as HOT-chain breakdown. Chunking the job's reads into shorter transactions, or moving it off the primary, releases the horizon. Moving it to a standby only truly helps if `hot_standby_feedback` is off — with feedback on, the standby exports the same xmin to the primary and you've relocated the symptom, not cured it. That is the probe's trap.

### Why not

- A) No such buffer-based skip rule exists; vacuum's visibility decisions are transactional, not cache-based.
- C) Plain SELECTs take ACCESS SHARE, which does not block vacuum; and autovacuum reports what it actually did.
- D) File truncation is a minor endgame detail; the failure here is that tuples cannot even be marked removable.

### Probe

The job moves to a streaming replica that has hot_standby_feedback enabled. What happens to primary bloat during the 5-hour run, and why?

## postgres-BR-02-scaling-what-breaks-q05

```yaml
id: postgres-BR-02-scaling-what-breaks-q05
format: what-breaks
difficulty: 5
tags: [wraparound, autovacuum, xid]
source: https://www.postgresql.org/docs/17/routine-vacuuming.html
last-verified: 2026-09-26
status: verified
```

### Stem

Write volume triples after a product launch. Autovacuum, tuned conservatively years ago, falls further behind each week. Logs begin warning that the database's oldest xid is aging, and an ops engineer repeatedly kills the "runaway" `autovacuum: VACUUM ... (to prevent wraparound)` process because it "hogs I/O". Where does this road end?

### Scenario

`datfrozenxid` age climbing steadily; anti-wraparound autovacuums killed on sight for weeks.

### Options

- A) Nothing dramatic: transaction IDs are 128-bit in modern releases, so wraparound is theoretical
- B) The oldest tables silently lose their most recently written rows once the counter wraps
- C) At the wraparound safety threshold PostgreSQL refuses to assign new transaction IDs, so every write fails until old tables are frozen — an unscheduled write outage; killing the anti-wraparound vacuums removed the only thing preventing it
- D) PostgreSQL switches the database into a degraded append-only mode — inserts keep working but updates and deletes are rejected — until the next scheduled maintenance window runs a full freeze and quietly restores normal operation without an outage

### Answer

C

### Why

XIDs are 32-bit and compared circularly; rows must be frozen before their xid age approaches ~2 billion. The docs describe the escalation: warnings as the limit nears, then, with fewer than three million XIDs left, the system refuses to assign new XIDs — read-only transactions still run, but every write fails until a VACUUM freezes old tuples. Anti-wraparound autovacuum is the mechanism that prevents ever getting there; unlike ordinary autovacuum, it "is not automatically interrupted" by conflicting lock requests, precisely because it must finish. The right response to "it hogs I/O" is tuning cost limits, not killing it: `relfrozenxid` advances only when a vacuum completes its pass over every page that might hold unfrozen XIDs, so a killed run leaves the age climbing and the next run must scan and index-vacuum again — the probe's point.

### Why not

- A) XIDs remain 32-bit in PostgreSQL 16/17; freezing exists precisely because wraparound is real.
- B) The protective refusal of new XIDs exists to prevent any such visibility loss; data is not silently dropped.
- D) No insert-only degraded mode exists — inserts need XIDs too; the actual stop is refusing new XIDs, and it lasts until someone vacuums.

### Probe

Explain why repeatedly killing an anti-wraparound autovacuum is strictly worse than letting it finish once, even measured purely in I/O spent.

## postgres-BR-02-scaling-what-breaks-q06

```yaml
id: postgres-BR-02-scaling-what-breaks-q06
format: mcq
difficulty: 5
tags: [synchronous-commit, failover, durability]
source: https://www.postgresql.org/docs/17/runtime-config-wal.html
last-verified: 2026-09-26
status: verified
```

### Stem

An async-replicated pair fails over during an incident and loses ~2 seconds of committed transactions, which finance escalates. The proposal on the table: `synchronous_standby_names` set, `synchronous_commit = remote_apply`, one synchronous standby in another AZ (~1.5ms RTT). Which constraint, if true, would most strongly flip the decision back toward staying asynchronous?

### Options

- A) The write path's p99 latency budget is already exhausted, and the business can tolerate seconds of loss on failover but not a permanent per-commit latency floor plus write outages whenever the sync standby stalls
- B) The workload is read-heavy at 100:1, so commits are rare
- C) The application already retries failed transactions on reconnect
- D) The standby runs the same PostgreSQL major version

### Answer

A

### Why

`remote_apply` makes every commit wait until the standby has *applied* the WAL (not just flushed it), buying zero-loss failover and read-your-writes on that standby — priced as network RTT plus standby replay time added to each synchronous commit, and, more sharply, a coupling: with a single sync standby down or stalled, commits block. The decision is therefore a business constraint tradeoff — RPO versus latency floor and availability coupling. If seconds of loss are tolerable and latency is not, async (or `remote_write` as a middle rung, or a quorum of sync standbys to soften the coupling) wins. A 100:1 read ratio (B) actually *weakens* the case for staying async, since so few commits pay the price.

### Why not

- B) Rare commits make the synchronous latency price cheap — this argues *for* the proposal, not against it.
- C) Client retries cannot recover transactions the failed-over primary acknowledged and the standby never received — that is the loss class in question.
- D) Version parity is a prerequisite for streaming replication either way; it moves no needle.

### Probe

With one synchronous standby, what happens to the primary's write availability when that standby reboots, and which configuration change softens it without giving up zero data loss?

## postgres-BR-02-scaling-what-breaks-q07

```yaml
id: postgres-BR-02-scaling-what-breaks-q07
format: what-breaks
difficulty: 4
tags: [logical-replication, sequences, failover]
source: https://www.postgresql.org/docs/17/logical-replication-restrictions.html
last-verified: 2026-09-26
status: verified
```

### Stem

A team migrates to a new primary via logical replication: subscriber fully caught up, cutover executed, application pointed at the new server. Reads are perfect. Then every INSERT into tables with `bigint GENERATED ... AS IDENTITY` fails with duplicate key violations. What did logical replication not carry over?

### Scenario

Cutover to a logical-replication subscriber; identity/serial columns across ~40 tables.

### Options

- A) Collation metadata, causing the unique indexes to misorder new keys
- B) The WAL: the subscriber has the rows but no transaction history, so xids collide
- C) Sequence state: sequence data is not replicated — identity/serial sequences on the subscriber still sit at their initial values, so new inserts re-issue ids the copied rows already use; cutover must advance every sequence (setval from max(id)) first
- D) Primary key indexes: logical replication ships heap rows only, so the subscriber's primary-key indexes were left stale during the sync and must be rebuilt with REINDEX after cutover; until they are, every new insert collides with outdated index entries and raises a duplicate key error

### Answer

C

### Why

Logical replication replicates row changes on published tables; "Sequence data is not replicated" is a listed restriction — the data in serial/identity columns arrives fine, but the backing sequences never advance on the subscriber. The documented consequence is exactly this scenario: fine for read-only failover, but a switchover to write traffic requires updating sequences to their latest values first. It is the classic silent gap because nothing errors until the first insert.

### Why not

- A) Collations don't reset ids; the duplicate values come from rewound sequences, not misordering.
- B) Subscribers assign their own xids; transaction history does not transfer or collide.
- D) Indexes exist and are maintained on the subscriber throughout; uniqueness is enforced — that is why the inserts *fail* rather than corrupt.

### Probe

Write the one-liner (or the plan) that fixes all ~40 sequences at cutover, and state when in the runbook it must execute relative to stopping writes on the old primary.

## postgres-BR-02-scaling-what-breaks-q08

```yaml
id: postgres-BR-02-scaling-what-breaks-q08
format: what-breaks
difficulty: 4
tags: [hot-row, row-lock, contention]
source: https://www.postgresql.org/docs/17/explicit-locking.html
last-verified: 2026-09-26
status: verified
```

### Stem

An accounts service keeps one `balances` row per merchant. A marketplace's biggest merchant peaks at 800 payments/s, each doing `UPDATE balances SET amount = amount + $1 WHERE merchant_id = $2` inside the payment transaction (which also calls a card processor, ~40ms). Overall DB load is modest, yet that merchant's payments time out. What breaks?

### Scenario

One row, 800 writers/s, each holding its row lock for the life of a ~40ms transaction.

### Options

- A) Row-lock serialization arithmetic: holding the row lock across a 40ms transaction caps that row at ~25 updates/s; 800/s arrive, the queue grows without bound, and timeouts cascade — shrink lock hold time (increment after the external call, or ledger-insert and aggregate later)
- B) The balances row grows a new version on every update, and at 800 updates/s those versions pile up on one heap page until it overflows; each overflow forces a page split and relocates the row, and those splits are where the latency goes — smaller merchants' rows, updated rarely, never reach that limit
- C) The planner degrades to a sequential scan under concurrent update pressure
- D) 800 concurrent updates on one row exhaust max_locks_per_transaction

### Answer

A

### Why

Writers to the same row queue on its row lock, and the lock releases only at transaction end — so throughput for one row is 1/(transaction duration), here ~25/s against 800/s of demand. The queue explodes; everything downstream of the lock waits. The load is not "database load", it is lock service time: either hold the lock briefly (do the UPDATE last, after the 40ms processor call, shrinking hold time to ~1ms) or eliminate the shared row from the hot path (append to a ledger table, apply aggregates asynchronously). This is the same math as the sharded-counter pattern; the probe pushes on the correctness wrinkle of reordering.

### Why not

- B) Old versions don't accrete on one page indefinitely (vacuum/HOT pruning recycles them); latency here is queueing, not page mechanics.
- C) A PK-lookup UPDATE's plan does not degrade with contention; the wait is post-plan, at the lock.
- D) The lock table counts distinct lockable objects, not queued waiters on one row; this limit is not the wall.

### Probe

Moving the balance UPDATE to the last statement before COMMIT shrinks the lock window — but what new failure case does the app now have to handle when the card processor succeeds and the transaction later fails?

## postgres-BR-02-scaling-what-breaks-q09

```yaml
id: postgres-BR-02-scaling-what-breaks-q09
format: order-steps
difficulty: 5
tags: [bloat-recovery, autovacuum-tuning, xmin-horizon]
source: https://www.postgresql.org/docs/17/routine-vacuuming.html
last-verified: 2026-09-26
status: verified
```

### Stem

A 1TB OLTP table is 60% bloat; autovacuum has been losing ground for weeks. The service must stay up. Order the recovery steps so each one can actually work.

### Steps

- A) Find and eliminate whatever pins the xmin horizon: multi-hour transactions, abandoned "idle in transaction" sessions, stale replication slots
- B) Retune vacuum aggressiveness for this table: per-table autovacuum cost limit/delay so it can keep pace with the write rate
- C) Run a manual VACUUM (not FULL) to clear the removable-dead-tuple backlog and update the visibility map
- D) Reclaim the disk space with an online rewrite (pg_repack), since plain vacuum will leave the file at 1TB
- E) Confirm steady state: dead-tuple counts and table size stable across several days of normal traffic

### Answer

A, B, C, D, E

### Why

Order is forced by dependencies. Until the xmin horizon moves (A), no vacuum — manual or auto — may remove the dead tuples at all, so any earlier step burns I/O for nothing. Retuning (B) before the big manual pass (C) lets both the catch-up vacuum and every future autovacuum run at a sustainable rate. Plain VACUUM (C) marks space reusable but rarely shrinks the file, so the 600GB comes back only via an online rewrite (D) — pg_repack rather than VACUUM FULL, because FULL takes ACCESS EXCLUSIVE for the whole rewrite and violates "stay up". Verification (E) is what proves the root cause (write rate vs vacuum pace) is actually fixed rather than reset.

### Probe

What does pg_repack require in disk headroom and lock behavior at its start and end — and what would you check before running it on a table with heavy trigger traffic?

## postgres-BR-02-scaling-what-breaks-q10

```yaml
id: postgres-BR-02-scaling-what-breaks-q10
format: what-breaks
difficulty: 4
tags: [wal-amplification, indexes, full-page-writes]
source: https://www.postgresql.org/docs/17/runtime-config-wal.html
last-verified: 2026-09-26
status: verified
```

### Stem

An ingest table sustained 30k inserts/s with two indexes. The analytics team adds six more indexes to speed dashboards. Insert throughput drops by half and WAL volume triples, far more than "8 indexes vs 2" seemed to predict. What is the multiplier?

### Scenario

Eight B-tree indexes on a high-rate insert-only table; checkpoints every 5 minutes; `full_page_writes = on` (default).

### Options

- A) The additional indexes disable HOT pruning cluster-wide
- B) B-tree indexes beyond four on one table force synchronous fsync per insert
- C) PostgreSQL rebuilds all eight indexes from scratch at every checkpoint to keep their on-disk copies consistent with the heap; with checkpoints every 5 minutes, each rebuild streams the complete contents of all eight indexes into WAL and competes with the inserts for I/O
- D) Every insert now maintains eight index structures instead of two, and each extra index dirties its own pages — each logged as a full 8kB page image on first modification after a checkpoint, so WAL grows with dirtied-page footprint

### Answer

D

### Why

Index maintenance is per-index, per-row: eight indexes mean eight index-page modifications per insert (plus splits). The nonlinear part is `full_page_writes`: to survive torn pages, the first change to any page after a checkpoint writes the whole page image to WAL rather than a small record — so widening the set of pages you dirty (six more indexes, each with its own leaf-page working set) multiplies full-page images, especially with frequent checkpoints. Remedies follow from the mechanism: drop indexes that don't pay rent, lengthen checkpoint intervals to amortize FPIs, or move dashboard indexes to a replica-fed reporting store. For this insert-only table, HOT is irrelevant (HOT concerns updates), which kills option A and matters for the probe.

### Why not

- A) HOT applies to UPDATEs on the heap; an insert-only workload never had HOT gains to lose (though on update workloads, more indexes genuinely do reduce HOT eligibility).
- B) No index-count threshold changes fsync behavior; WAL flushing policy is independent of index count.
- C) Checkpoints flush dirty pages; they never rebuild indexes.

### Probe

Same eight indexes, but the table were update-heavy instead of insert-only — name the *additional* cost that appears, and the storage parameter that partially mitigates it.
