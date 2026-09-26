---
lesson: postgres-L3-04-pitr-wal
title: WAL & point-in-time recovery
skill: postgres
track: administration
level: L3
status: verified
version-pin: "PostgreSQL 16/17"
question-count: 12
updated: 2026-09-26
---

## postgres-L3-04-pitr-wal-q01

```yaml
id: postgres-L3-04-pitr-wal-q01
format: cloze-config
difficulty: 3
tags: [wal-archiving, archive-command]
source: https://www.postgresql.org/docs/17/continuous-archiving.html
last-verified: 2026-09-26
status: verified
```

### Stem

Fill in the parameter that tells PostgreSQL how to copy each completed WAL segment to the archive (the docs' own Unix example is shown).

### Config

```ini
____ = 'test ! -f /mnt/server/archivedir/%f && cp %p /mnt/server/archivedir/%f'
```

### Answer

archive_command

### Why

`archive_command` is the shell command run once per completed WAL segment (alternatively an `archive_library` module can be configured). It must return zero only when the segment is safely archived; together with `wal_level = replica` and `archive_mode = on` it forms the continuous-archiving setup.

## postgres-L3-04-pitr-wal-q02

```yaml
id: postgres-L3-04-pitr-wal-q02
format: mcq
difficulty: 4
tags: [archive-command, failure-modes, pg-wal]
source: https://www.postgresql.org/docs/17/continuous-archiving.html
last-verified: 2026-09-26
status: verified
```

### Stem

The archive destination goes offline for a day, so `archive_command` keeps returning nonzero. What does PostgreSQL do during that day?

### Options

- A) Retries the failed segment periodically while `pg_wal/` fills with unarchived segments; if that filesystem fills up, the server PANICs
- B) Pauses all write transactions until the archive is reachable again
- C) Skips the segments that failed and moves on to archiving newer ones as they close, leaving a gap in the archived WAL sequence behind it
- D) Falls back to writing segments directly into the base-backup directory

### Answer

A

### Why

A nonzero exit tells PostgreSQL the file was not archived, so it retries periodically until success and must retain every unarchived segment — `pg_wal/` grows without bound, and a full `pg_wal` filesystem causes a PANIC shutdown. This is why archive failure alerts and `pg_wal` disk headroom are first-class monitoring items.

### Why not

- B) Writes continue normally — the pressure shows up as disk usage, not blocked transactions, which is what makes the failure sneaky.
- C) Skipping would leave an unrecoverable hole in the archive; the whole design guarantees a gapless WAL sequence.
- D) There is no such fallback path; base backups and WAL archiving are separate mechanisms.

## postgres-L3-04-pitr-wal-q03

```yaml
id: postgres-L3-04-pitr-wal-q03
format: cloze-config
difficulty: 3
tags: [wal-level, configuration]
source: https://www.postgresql.org/docs/17/runtime-config-wal.html
last-verified: 2026-09-26
status: verified
```

### Stem

Fill in the minimum `wal_level` value that writes enough WAL for archiving and streaming replication (it is also the default in PostgreSQL 16/17).

### Config

```ini
wal_level = ____
```

### Answer

replica

### Why

`wal_level = replica` (the default since v10) writes enough WAL to support WAL archiving, PITR, and physical replication. `minimal` writes only crash-recovery WAL and cannot feed an archive or standby; `logical` adds the extra information needed for logical decoding on top of `replica`.

## postgres-L3-04-pitr-wal-q04

```yaml
id: postgres-L3-04-pitr-wal-q04
format: order-steps
difficulty: 4
tags: [pitr, recovery-procedure]
source: https://www.postgresql.org/docs/17/continuous-archiving.html
last-verified: 2026-09-26
status: verified
```

### Stem

An accidental bulk `DELETE` was committed at 14:31. Order the point-in-time recovery to just before it (base backup and WAL archive both exist).

### Steps

- A) Configure recovery in postgresql.conf: `restore_command = 'cp /archive/%f %p'` and `recovery_target_time = '... 14:30:00'`
- B) Stop the server and move the damaged cluster aside; restore the data directory from the base backup
- C) Start the server and watch the logs as it replays archived WAL until the target time is reached
- D) Create the `recovery.signal` file in the cluster data directory

### Answer

B, A, D, C (accepted: B, D, A, C — the recovery settings and `recovery.signal` may be put in place in either order before starting)

### Why

PITR always starts from a restored base backup — you cannot "rewind" a live cluster. `restore_command` tells the startup process how to fetch archived segments, `recovery_target_time` tells it where to stop, and the presence of `recovery.signal` is what puts the server into targeted archive recovery rather than a normal start.

## postgres-L3-04-pitr-wal-q05

```yaml
id: postgres-L3-04-pitr-wal-q05
format: mcq
difficulty: 4
tags: [recovery-signal, archive-recovery]
source: https://www.postgresql.org/docs/17/continuous-archiving.html
last-verified: 2026-09-26
status: verified
```

### Stem

In PostgreSQL 12+ (including 16/17), what makes a starting server enter archive recovery instead of a normal startup?

### Options

- A) Setting `recovery_mode = on` in postgresql.conf
- B) Starting the postmaster with `pg_ctl start -m recovery`
- C) A `recovery.conf` file in the data directory containing at least a valid `restore_command` entry pointing at the WAL archive
- D) A file named `recovery.signal` present in the cluster data directory (recovery settings now live in postgresql.conf)

### Answer

D

### Why

Since v12, recovery parameters (`restore_command`, `recovery_target_*`) are ordinary postgresql.conf settings, and the *trigger* is the `recovery.signal` file (or `standby.signal` for a standby). The server deletes `recovery.signal` when recovery completes.

### Why not

- A) No such GUC exists; recovery is signaled by file presence, not a parameter.
- B) `pg_ctl` modes (`smart`/`fast`/`immediate`) apply to *stop*; there is no recovery start mode.
- C) `recovery.conf` was the pre-12 mechanism; its presence now prevents startup — muscle memory from older runbooks is exactly the trap.

## postgres-L3-04-pitr-wal-q06

```yaml
id: postgres-L3-04-pitr-wal-q06
format: cloze-config
difficulty: 4
tags: [recovery-target, pitr]
source: https://www.postgresql.org/docs/17/runtime-config-wal.html
last-verified: 2026-09-26
status: verified
```

### Stem

Fill in the parameter that stops WAL replay at a specific timestamp during point-in-time recovery.

### Config

```ini
restore_command = 'cp /mnt/server/archivedir/%f %p'
____ = '2026-09-17 14:30:00+00'
```

### Answer

recovery_target_time

### Why

`recovery_target_time` halts replay at the given timestamp; siblings include `recovery_target_xid`, `recovery_target_lsn`, `recovery_target_name` (a named restore point), and `recovery_target = 'immediate'`. Only one recovery target may be set; `recovery_target_inclusive` controls whether replay stops just after (default) or just before commits at the exact target.

## postgres-L3-04-pitr-wal-q07

```yaml
id: postgres-L3-04-pitr-wal-q07
format: mcq
difficulty: 4
tags: [timelines, recovery]
source: https://www.postgresql.org/docs/17/continuous-archiving.html
last-verified: 2026-09-26
status: verified
```

### Stem

Why does PostgreSQL create a *new timeline* whenever an archive recovery completes?

### Options

- A) Because the WAL segment names generated after recovery would otherwise collide with files laid down by the base backup, and the server cannot tell the two generations apart
- B) To let streaming replicas distinguish primary from standby servers
- C) So WAL generated after the recovery cannot overwrite the original timeline's archived WAL, keeping the option to re-recover to a point on the old history
- D) To reset the transaction ID counter to zero safely

### Answer

C

### Why

The timeline ID is part of WAL segment file names, so post-recovery WAL goes to new file names and never overwrites WAL from the previous history. If your first recovery target was wrong (say, you overshot the mistake), the old timeline's WAL is intact and you can recover again to an earlier point — timelines exist to keep the history tree navigable. By default a later recovery follows the latest timeline (`recovery_target_timeline = 'latest'`).

### Why not

- A) Base backups are data files, not WAL segments; there is no name collision to avoid there.
- B) Standby identity comes from `standby.signal` and connection roles, not timeline numbering.
- D) XID management is completely separate (freezing/wraparound machinery); recovery never resets XIDs to zero.

## postgres-L3-04-pitr-wal-q08

```yaml
id: postgres-L3-04-pitr-wal-q08
format: command-recall
difficulty: 3
tags: [pg-basebackup, base-backup]
source: https://www.postgresql.org/docs/17/app-pgbasebackup.html
last-verified: 2026-09-26
status: verified
```

### Stem

Write the command that takes a base backup of a running cluster into `/backup/base`, streaming the WAL needed for consistency alongside it.

### Answer

`pg_basebackup -D /backup/base -X stream`

(accepted: added `-h`/`-U`/`-P`/`--checkpoint=fast` options; `--wal-method=stream` for `-X stream`; `-Ft` tar format with same flags)

### Why

`pg_basebackup` performs an online base backup over the replication protocol; `-X stream` (the default method in current versions, still worth stating explicitly) streams the WAL generated during the backup into `pg_wal`/`pg_wal.tar` so the backup is self-consistent even if archiving lags. This backup is the starting point for both PITR and new standbys.

## postgres-L3-04-pitr-wal-q09

```yaml
id: postgres-L3-04-pitr-wal-q09
format: what-breaks
difficulty: 4
tags: [pitr, backup-strategy, rpo]
source: https://www.postgresql.org/docs/17/continuous-archiving.html
last-verified: 2026-09-26
status: verified
```

### Stem

A team's backup strategy is a nightly `pg_basebackup` at 02:00 — `archive_mode` was never enabled. At 15:00 someone drops a critical table. What is the best recovery now possible?

### Scenario

```ini
# postgresql.conf on the (now damaged) primary
archive_mode = off
```

### Options

- A) Restore the 02:00 backup and replay the primary's current `pg_wal` contents up to 14:59
- B) Restore to the 02:00 backup state, losing all 13 hours of changes — without archived WAL there is no replay to 14:59
- C) Recover to 14:59 using the `recovery_target_time` parameter alone
- D) Undo the drop by replaying WAL backwards from 15:00

### Answer

B

### Why

PITR = base backup + a continuous, gapless archive of WAL between backup time and target time. With no archive, the only self-contained restore point is the base backup itself: RPO becomes "up to 24 hours", which is the concrete cost of skipping `archive_command`. (`pg_wal` on the primary only retains recent segments and is recycled — it cannot be relied on to bridge 13 hours.)

### Why not

- A) `pg_wal` holds a bounded window of recent segments (recycled after checkpoints per `max_wal_size`/`wal_keep_size`); the 02:00→15:00 sequence is long gone, and any gap makes replay stop.
- C) `recovery_target_time` only tells replay where to *stop* — it cannot conjure the WAL to replay.
- D) WAL is redo-only; PostgreSQL has no backward/undo replay.

## postgres-L3-04-pitr-wal-q10

```yaml
id: postgres-L3-04-pitr-wal-q10
format: mcq
difficulty: 3
tags: [archive-command, placeholders]
source: https://www.postgresql.org/docs/17/continuous-archiving.html
last-verified: 2026-09-26
status: verified
```

### Stem

In an `archive_command` string, what do `%p` and `%f` expand to?

### Options

- A) `%p` = the archive destination path; `%f` = the source file path
- B) `%p` = port of the server; `%f` = full path of the file
- C) `%p` = previous segment name; `%f` = current (final) segment name
- D) `%p` = path name of the file to archive; `%f` = only the file name

### Answer

D

### Why

`%p` is replaced by the path name of the segment to archive (relative to the working directory) and `%f` by just the file name — hence the canonical `cp %p /archive/%f`. The same placeholders are used in reverse by `restore_command`, where `%f` is the requested file and `%p` the destination path.

### Why not

- A) Reverses source and destination — the archive *destination* is whatever your command writes to, not a placeholder.
- B) Nothing in archiving placeholders refers to the port; "p for port" is a plausible false expansion.
- C) There is no previous/current pair; each invocation handles exactly one segment.

## postgres-L3-04-pitr-wal-q11

```yaml
id: postgres-L3-04-pitr-wal-q11
format: debug-snippet
difficulty: 4
tags: [archive-command, archive-integrity]
source: https://www.postgresql.org/docs/17/continuous-archiving.html
last-verified: 2026-09-26
status: verified
```

### Stem

Compared with the documented example, what risk does this simplified `archive_command` introduce?

### Code

```ini
archive_command = 'cp %p /mnt/server/archivedir/%f'
```

### Options

- A) `cp` cannot expand `%f`, so archiving fails on every segment
- B) It archives each segment twice, doubling archive storage
- C) It silently overwrites an already-archived segment of the same name — the docs' `test ! -f ... &&` guard exists to refuse overwrites and protect archive integrity
- D) It works identically in practice; the `test ! -f` guard in the documented example is only a performance optimization that skips copying segments already present in the archive

### Answer

C

### Why

The documented example is `test ! -f /mnt/server/archivedir/%f && cp %p ...` precisely so the command *fails* rather than overwrite an existing file — an overwrite could destroy a good archived segment, for example when two different servers are misconfigured to archive into the same directory. Bare `cp` also does not confirm the copy is persisted to storage, which is why real deployments use purpose-built tools (pgBackRest, WAL-G, barman).

### Why not

- A) The placeholders are expanded by PostgreSQL before the shell runs; `cp` sees plain paths.
- B) Each segment is archived once on success; duplication is not the failure mode here.
- D) The guard changes correctness (refuse-vs-overwrite), not speed.

## postgres-L3-04-pitr-wal-q12

```yaml
id: postgres-L3-04-pitr-wal-q12
format: what-breaks
difficulty: 4
tags: [pg-wal, wal-management, data-loss]
source: https://www.postgresql.org/docs/17/wal-intro.html
last-verified: 2026-09-26
status: verified
```

### Stem

`pg_wal/` is eating the disk (archiving has been failing), and an admin frees space the direct way. What breaks?

### Scenario

```bash
cd $PGDATA/pg_wal && rm $(ls | head -50)   # delete the 50 oldest segments
```

### Options

- A) The server refuses all new connections until the files are restored from `pg_xact`
- B) The cluster can be rendered unrecoverable: deleted segments may be needed for crash recovery, are permanently missing from the archive, and any standby or PITR needing them breaks
- C) Nothing — PostgreSQL regenerates missing WAL segments from the heap on demand
- D) Only performance suffers for a while, since WAL segments are just a cache of recently committed work whose contents already live in the heap pages, so nothing durable has been lost

### Answer

B

### Why

WAL is the redo log that guarantees durability: segments still needed since the last checkpoint are required for crash recovery, and unarchived segments are the *only* copy destined for the archive. Hand-deleting them can leave a crashed server unable to reach consistency and puts a permanent gap in the PITR/replication stream. The correct move is to fix archiving (or temporarily set `archive_command = 'true'` to accept the archive loss explicitly) and let PostgreSQL recycle segments itself.

### Why not

- A) `pg_xact` holds transaction status, not WAL contents; no such restore path exists.
- C) WAL is derived from changes as they happen; it can never be regenerated after the fact.
- D) WAL is the durability mechanism itself, not a cache — this belief is how people talk themselves into `rm`.

