---
lesson: postgres-L3-08-streaming-replication
title: Streaming replication
skill: postgres
track: replication-ha
level: L3
status: verified
version-pin: "PostgreSQL 16/17"
question-count: 12
updated: 2026-09-26
---

## postgres-L3-08-streaming-replication-q01

```yaml
id: postgres-L3-08-streaming-replication-q01
format: cloze-config
difficulty: 3
tags: [standby-setup, primary-conninfo]
source: https://www.postgresql.org/docs/17/warm-standby.html
last-verified: 2026-09-26
status: verified
```

### Stem

Fill in the standby-side parameter that tells the WAL receiver how to connect to the primary for streaming replication.

### Config

```ini
____ = 'host=10.0.0.5 port=5432 user=replicator password=...'
```

### Answer

primary_conninfo

### Why

`primary_conninfo` holds the libpq connection string the standby uses to stream WAL from the primary (the role needs the `REPLICATION` attribute and a matching pg_hba.conf entry). Together with a `standby.signal` file it is the core of standby configuration; `primary_slot_name` optionally pins the standby to a replication slot.

## postgres-L3-08-streaming-replication-q02

```yaml
id: postgres-L3-08-streaming-replication-q02
format: mcq
difficulty: 3
tags: [standby-signal, standby-mode]
source: https://www.postgresql.org/docs/17/warm-standby.html
last-verified: 2026-09-26
status: verified
```

### Stem

In PostgreSQL 12+ (including 16/17), what makes a freshly restored data directory start up as a *standby* that continuously applies WAL, rather than as an ordinary primary?

### Options

- A) Starting the server with `postgres --standby`
- B) The presence of `primary_conninfo` alone is sufficient
- C) A `standby.signal` file present in the data directory at server start
- D) `standby_mode = on` in recovery.conf

### Answer

C

### Why

A server enters standby mode if a `standby.signal` file exists in the data directory when it starts; it then applies WAL continuously from the archive (`restore_command`) and/or streaming (`primary_conninfo`), and stays in recovery until promoted. (`pg_basebackup -R` creates the signal file and connection settings for you.)

### Why not

- A) No such command-line flag exists.
- B) Without the signal file the server performs crash recovery and opens read-write as a primary — `primary_conninfo` is then ignored, a classic broken-failover foot-gun.
- D) `recovery.conf` (with `standby_mode`) is the pre-v12 mechanism; the file's presence now blocks startup entirely.

## postgres-L3-08-streaming-replication-q03

```yaml
id: postgres-L3-08-streaming-replication-q03
format: mcq
difficulty: 4
tags: [asynchronous-replication, data-loss, rpo]
source: https://www.postgresql.org/docs/17/warm-standby.html
last-verified: 2026-09-26
status: verified
```

### Stem

A primary with default streaming replication (asynchronous) suffers a sudden, unrecoverable crash. What can happen to transactions that committed on the primary just before the crash?

### Options

- A) They are recovered automatically from the standby's own WAL archive
- B) Nothing — commit on the primary implies receipt on the standby
- C) They exist on the standby but remain invisible until `pg_promote()` replays them
- D) Some may be lost on the standby — WAL is shipped after commit, so transactions not yet sent are gone if the standby is promoted

### Answer

D

### Why

With asynchronous replication there is a window for data loss: commit returns once WAL is flushed locally, and records are shipped afterwards (typically sub-second lag). Transactions not yet streamed when the primary dies are absent from the promoted standby. Eliminating that window is what synchronous replication (`synchronous_standby_names` + `synchronous_commit`) buys — at the price of commit latency.

### Why not

- A) The standby archives only WAL it received; the missing tail was never anywhere but the dead primary.
- B) That guarantee is exactly what async mode does *not* provide; it's the definition of synchronous replication.
- C) The standby cannot replay WAL it never received; promotion replays only what is available locally/in the archive.

## postgres-L3-08-streaming-replication-q04

```yaml
id: postgres-L3-08-streaming-replication-q04
format: mcq
difficulty: 4
tags: [synchronous-commit, remote-apply]
source: https://www.postgresql.org/docs/17/warm-standby.html
last-verified: 2026-09-26
status: verified
```

### Stem

With synchronous replication configured, which `synchronous_commit` setting guarantees that after a commit returns, the transaction is already *visible to queries running on the synchronous standby*?

### Options

- A) `local`
- B) `remote_write`
- C) `remote_apply`
- D) `on`

### Answer

C

### Why

`remote_apply` makes each commit wait until the synchronous standby reports it has *replayed* the transaction, making it visible to standby queries — the only setting that gives read-your-writes on a read replica. It is also the slowest, since replay lags flush.

### Why not

- A) `local` waits only for the primary's own flush; the standby is not involved at all.
- B) `remote_write` waits only for the standby to write to its OS (not flushed) — weaker than `on`.
- D) `on` waits for the standby to *flush* the WAL to disk — durable there, but not yet replayed/visible.

## postgres-L3-08-streaming-replication-q05

```yaml
id: postgres-L3-08-streaming-replication-q05
format: what-breaks
difficulty: 4
tags: [replication-slots, wal-retention, disk-full]
source: https://www.postgresql.org/docs/17/warm-standby.html
last-verified: 2026-09-26
status: verified
```

### Stem

A standby was decommissioned months ago, but its physical replication slot on the primary was never dropped. What breaks, and how?

### Scenario

```sql
SELECT slot_name, active FROM pg_replication_slots;
--  old_standby_slot | f      -- inactive since June
```

### Options

- A) The primary refuses new write transactions once the slot is 24h stale
- B) The primary retains every WAL segment the dead slot still "needs"; `pg_wal` grows until its filesystem fills and the server PANICs — unless `max_slot_wal_keep_size` caps it
- C) Replication to remaining standbys stops, since slots are shared
- D) Nothing — inactive slots are garbage-collected automatically once they fall more than `wal_keep_size` behind the insert position, so a slot for a decommissioned standby cleans itself up quietly

### Answer

B

### Why

A slot's whole guarantee is that the primary will not remove WAL segments until the slot's consumer has received them — and an abandoned slot never advances, so retention is unbounded. The docs warn slots "can cause the server to retain so many WAL segments that they fill up the space allocated for pg_wal"; `max_slot_wal_keep_size` bounds the damage by invalidating over-budget slots. Monitoring `pg_replication_slots` for inactive slots is a standard check.

### Why not

- A) There is no write-refusal tied to slot staleness; the failure arrives via the full disk (PANIC), which is worse.
- C) Each standby uses its own slot; one stale slot only affects disk, not other streams.
- D) Slots are deliberately *not* auto-dropped — surviving disconnection is their purpose; `wal_keep_size` is the slot-free alternative, not a cleanup timer.

## postgres-L3-08-streaming-replication-q06

```yaml
id: postgres-L3-08-streaming-replication-q06
format: cloze-config
difficulty: 4
tags: [synchronous-replication, quorum]
source: https://www.postgresql.org/docs/17/warm-standby.html
last-verified: 2026-09-26
status: verified
```

### Stem

Fill in the primary-side parameter that turns on synchronous replication and selects which standbys commits must wait for (here: any 2 of the 3 named standbys, quorum-style).

### Config

```ini
____ = 'ANY 2 (s1, s2, s3)'
```

### Answer

synchronous_standby_names

### Why

A non-empty `synchronous_standby_names` enables synchronous replication. `ANY n (...)` is quorum-based — commit waits for at least n of the listed standbys; `FIRST n (...)` is priority-based, waiting for the n highest-priority connected standbys. The names must match the standbys' `application_name` in `primary_conninfo`.

## postgres-L3-08-streaming-replication-q07

```yaml
id: postgres-L3-08-streaming-replication-q07
format: command-recall
difficulty: 3
tags: [promotion, failover]
source: https://www.postgresql.org/docs/17/warm-standby.html
last-verified: 2026-09-26
status: verified
```

### Stem

The primary is dead and you must make the standby the new read-write primary. Write the command (either the shell form or the SQL form).

### Answer

`pg_ctl promote -D $PGDATA`

(accepted: `pg_ctl promote`; SQL: `SELECT pg_promote();`)

### Why

`pg_ctl promote` (or the `pg_promote()` SQL function) ends standby mode: the server replays any WAL still available from archive/`pg_wal`, switches to a new timeline, removes `standby.signal`, and begins accepting writes. Before promoting, verify the old primary is truly down and fenced — promoting alongside a live primary creates split-brain.

## postgres-L3-08-streaming-replication-q08

```yaml
id: postgres-L3-08-streaming-replication-q08
format: mcq
difficulty: 4
tags: [replication-slots, wal-keep-size]
source: https://www.postgresql.org/docs/17/warm-standby.html
last-verified: 2026-09-26
status: verified
```

### Stem

Compared with setting a large `wal_keep_size`, what is the advantage of giving each standby a replication slot?

### Options

- A) Slots let a standby request arbitrary historical WAL that has already been recycled on the primary, replaying old segments from the archive on demand, so no retention tuning is ever needed
- B) A slot retains exactly the WAL segments its standby still needs and keeps them across long disconnections, whereas a fixed `wal_keep_size` can be both wasteful and insufficient
- C) Slots compress WAL before sending it to the standby
- D) Slots make replication synchronous without configuration

### Answer

B

### Why

The docs contrast the two directly: `wal_keep_size` reserves a fixed window — such methods "often result in retaining more WAL segments than required" — yet can still be outrun by a long standby outage, while slots "retain only the number of segments known to be needed" and guarantee retention while the standby is disconnected. The cost is the unbounded-retention risk if a slot is abandoned (hence `max_slot_wal_keep_size`).

### Why not

- A) Nothing can resurrect recycled WAL; slots work by *preventing* recycling in the first place.
- C) The streaming protocol is unchanged by slots; no compression is involved.
- D) Synchronicity is controlled by `synchronous_standby_names`/`synchronous_commit`, orthogonal to slots.

## postgres-L3-08-streaming-replication-q09

```yaml
id: postgres-L3-08-streaming-replication-q09
format: debug-snippet
difficulty: 4
tags: [hot-standby, recovery-conflict, query-cancel]
source: https://www.postgresql.org/docs/17/hot-standby.html
last-verified: 2026-09-26
status: verified
```

### Stem

Long analytics queries on a hot standby keep dying with the error below while short queries are fine. What is happening?

### Code

```
ERROR:  canceling statement due to conflict with recovery
DETAIL:  User query might have needed to see row versions that must be removed.
```

### Options

- A) WAL replay conflicts with the standby query's snapshot; after `max_standby_streaming_delay`, replay wins and cancels the query — mitigations: raise that delay or enable `hot_standby_feedback`
- B) `statement_timeout` on the standby is set too low for analytics
- C) The standby has run out of disk space for the temporary files that long analytics queries spill to; the executor kills each one partway through, while short queries stay under the spill threshold and survive
- D) The network to the primary dropped mid-query, invalidating the snapshot

### Answer

A

### Why

The primary vacuums away row versions the standby query still needs; when that cleanup record arrives, the standby must choose between falling behind and killing the query. By default replay pauses up to `max_standby_streaming_delay` (30s), then cancels conflicting queries. `hot_standby_feedback = on` sends the standby's oldest snapshot to the primary so vacuum retains those versions — trading primary-side bloat for standby query stability.

### Why not

- B) `statement_timeout` produces "canceling statement due to statement timeout" — different message, unrelated mechanism.
- C) Temp-file exhaustion raises "could not write to temporary file"-style errors, not recovery conflicts.
- D) Losing the walreceiver connection delays replay; established snapshots remain valid.

## postgres-L3-08-streaming-replication-q10

```yaml
id: postgres-L3-08-streaming-replication-q10
format: fill-blank
difficulty: 3
tags: [monitoring, pg-stat-replication, lag]
source: https://www.postgresql.org/docs/17/monitoring-stats.html
last-verified: 2026-09-26
status: verified
```

### Stem

Complete the view — queried **on the primary** — that shows one row per connected standby's WAL sender, including `sent_lsn`, `replay_lsn` and the `write_lag`/`flush_lag`/`replay_lag` columns.

### Code

```sql
SELECT application_name, state, sent_lsn, replay_lsn, replay_lag
FROM ____;
```

### Answer

pg_stat_replication

### Why

`pg_stat_replication` reports each WAL sender's progress and the three lag measures, making it the primary-side source of truth for replication health; the standby-side counterpart for the incoming stream is `pg_stat_wal_receiver`. Lag expressed as LSN distance can be computed with `pg_wal_lsn_diff(pg_current_wal_lsn(), replay_lsn)`.

## postgres-L3-08-streaming-replication-q11

```yaml
id: postgres-L3-08-streaming-replication-q11
format: what-breaks
difficulty: 4
tags: [synchronous-replication, availability, commit-hang]
source: https://www.postgresql.org/docs/17/warm-standby.html
last-verified: 2026-09-26
status: verified
```

### Stem

A two-node cluster runs synchronous replication: `synchronous_standby_names = 'FIRST 1 (s1)'`, `synchronous_commit = on`. Standby `s1` crashes. What happens on the primary?

### Scenario

```
primary:  synchronous_standby_names = 'FIRST 1 (s1)'
standby:  s1  → down
```

### Options

- A) The primary notices the dead standby, automatically downgrades itself to asynchronous mode after a short grace period, and keeps committing without s1, logging a warning for the operator
- B) Only reads are affected; writes buffer locally until s1 reconnects
- C) The primary crashes to protect consistency
- D) Every commit of a write transaction hangs waiting for confirmation — writes are effectively down until s1 returns or an admin empties `synchronous_standby_names`

### Answer

D

### Why

Synchronous commit means exactly what it says: the commit does not return until the synchronous standby confirms. With the only listed standby down, commits block (sessions appear hung in `COMMIT`). This is the availability/durability tradeoff of 2-node sync setups — production topologies use `ANY 1 (s1, s2)`-style quorum with ≥2 standbys, or accept the risk and document the `ALTER SYSTEM SET synchronous_standby_names = ''` + reload escape hatch.

### Why not

- A) PostgreSQL never silently downgrades durability; auto-degrade is a Patroni-layer policy decision, not core behavior.
- B) Reads proceed fine; it is precisely writes (commits) that stall — inverted in this option.
- C) The primary stays up; blocking commits is the designed behavior, not a crash.

## postgres-L3-08-streaming-replication-q12

```yaml
id: postgres-L3-08-streaming-replication-q12
format: order-steps
difficulty: 3
tags: [standby-setup, procedure]
source: https://www.postgresql.org/docs/17/warm-standby.html
last-verified: 2026-09-26
status: verified
```

### Stem

Order the setup of a new streaming standby for an existing primary.

### Steps

- A) Start the standby and watch it enter recovery and begin streaming
- B) On the primary: create a replication role and pg_hba.conf entry, and (optionally) a physical replication slot
- C) Verify on the primary that `pg_stat_replication` shows the standby with `state = 'streaming'` and small lag
- D) Take a base backup onto the standby host, e.g. `pg_basebackup -h primary -U replicator -D $PGDATA -R`
- E) Ensure `standby.signal` exists and `primary_conninfo` (and `primary_slot_name`, if using a slot) are set — `-R` did this for you

### Answer

B, D, E, A, C

### Why

Access first (role, HBA, slot), then the data copy, then the standby configuration that `pg_basebackup -R` writes automatically, then start and verify from the primary's perspective. The verification step is what catches the classic failures: missing HBA entry (`FATAL: no pg_hba.conf entry for replication connection`) or a forgotten signal file (standby opens as a second primary).
