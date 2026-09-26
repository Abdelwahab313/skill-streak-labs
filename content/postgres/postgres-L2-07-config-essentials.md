---
lesson: postgres-L2-07-config-essentials
title: postgresql.conf essentials
skill: postgres
track: architecture-config
level: L2
status: verified
version-pin: "PostgreSQL 16/17"
question-count: 12
updated: 2026-09-26
---

## postgres-L2-07-config-essentials-q01

```yaml
id: postgres-L2-07-config-essentials-q01
format: mcq
difficulty: 2
tags: [shared-buffers, restart]
source: https://www.postgresql.org/docs/17/runtime-config-resource.html
last-verified: 2026-09-26
status: verified
```

### Stem

When does a change to `shared_buffers` take effect?

### Options

- A) After the next checkpoint
- B) After `SELECT pg_reload_conf();`
- C) Only after a server restart
- D) Immediately for new connections

### Answer

C

### Why

`shared_buffers` sizes the shared memory region allocated at server start; its parameter context is `postmaster`, so it can only be set at server start — editing the file or using ALTER SYSTEM stages the change, but a restart applies it.

### Why not

- A) Checkpoints flush dirty buffers; they never resize the buffer pool.
- B) Reload (SIGHUP) re-reads the files but cannot apply `postmaster`-context parameters; shared memory cannot be resized on reload.
- D) Shared memory is cluster-wide, not per-connection.

## postgres-L2-07-config-essentials-q02

```yaml
id: postgres-L2-07-config-essentials-q02
format: mcq
difficulty: 3
tags: [work-mem, memory]
source: https://www.postgresql.org/docs/17/runtime-config-resource.html
last-verified: 2026-09-26
status: verified
```

### Stem

`work_mem = 64MB` is set. What exactly is 64MB the limit for?

### Options

- A) Each connection, totalled across all its queries
- B) Each individual sort or hash operation — one query can run several such operations at once
- C) The whole server's total sort memory
- D) Each query, totalled across all its operations

### Answer

B

### Why

`work_mem` is the base amount a single query *operation* (sort, hash table, etc.) may use before spilling to temp files. A complex query with several sorts and hash joins can consume several multiples of it concurrently — which is why sizing it as "RAM ÷ connections" undershoots the real worst case.

### Why not

- A) Per-connection budgeting is a pooler-level concept, not what this GUC does.
- C) A global cap is what other databases offer; PostgreSQL has no shared sort-memory pool.
- D) There is no per-query cap; assuming one is the standard way servers get overcommitted.

## postgres-L2-07-config-essentials-q03

```yaml
id: postgres-L2-07-config-essentials-q03
format: cloze-config
difficulty: 2
tags: [shared-buffers, defaults]
source: https://www.postgresql.org/docs/17/runtime-config-resource.html
last-verified: 2026-09-26
status: verified
```

### Stem

Fill in the stock default value of this parameter (the value a fresh initdb-generated postgresql.conf typically ships, assuming the platform supports it).

### Config

```conf
shared_buffers = ____
```

### Answer

`128MB`

### Why

The default is typically 128MB — deliberately conservative so PostgreSQL starts on small machines. On a dedicated server the docs suggest starting around 25% of system RAM, so leaving the default in place is one of the most common untuned-server findings.

## postgres-L2-07-config-essentials-q04

```yaml
id: postgres-L2-07-config-essentials-q04
format: predict-output
difficulty: 2
tags: [work-mem, defaults, show]
source: https://www.postgresql.org/docs/17/runtime-config-resource.html
last-verified: 2026-09-26
status: verified
```

### Stem

On a stock, untuned server, what does this print?

### Code

```sql
SHOW work_mem;
```

### Answer

`4MB`

### Why

`work_mem` defaults to four megabytes; psql shows memory GUCs with their unit, so the value prints as `4MB`. Every sort or hash exceeding it spills to disk temp files — visible in EXPLAIN ANALYZE as "Sort Method: external merge".

## postgres-L2-07-config-essentials-q05

```yaml
id: postgres-L2-07-config-essentials-q05
format: mcq
difficulty: 2
tags: [effective-cache-size, planner]
source: https://www.postgresql.org/docs/17/runtime-config-query.html
last-verified: 2026-09-26
status: verified
```

### Stem

What does raising `effective_cache_size` from 4GB to 48GB actually change on the server?

### Options

- A) The kernel page cache reserved for PostgreSQL immediately grows to 48GB, evicting cached pages belonging to other processes
- B) Only the planner's assumption about available disk cache — making index scans look cheaper; no memory is allocated
- C) Shared memory grows by 44GB at the next restart
- D) Each backend may now cache up to 48GB of pages

### Answer

B

### Why

`effective_cache_size` is purely a planner estimate of how much of the database can live in combined shared-buffer and OS cache; a higher value makes index scans more likely to be chosen. It reserves and allocates nothing.

### Why not

- A) PostgreSQL cannot reserve kernel cache; the GUC only describes it to the planner.
- C) Allocation is `shared_buffers`' job; this parameter has no memory footprint.
- D) No per-backend cache exists beyond its normal buffer usage.

## postgres-L2-07-config-essentials-q06

```yaml
id: postgres-L2-07-config-essentials-q06
format: what-breaks
difficulty: 3
tags: [work-mem, memory-exhaustion]
source: https://www.postgresql.org/docs/17/runtime-config-resource.html
last-verified: 2026-09-26
status: verified
```

### Stem

To fix slow report sorts, an admin raises `work_mem` cluster-wide on a 32GB server that regularly runs 200 concurrent queries. What breaks?

### Scenario

`ALTER SYSTEM SET work_mem = '512MB';` + reload, on a busy OLTP+reporting mixed workload.

### Options

- A) Queries slow down because larger sort buffers are always slower
- B) Nothing changes until the next restart, since work_mem is a postmaster-context parameter read only at startup — the reports stay slow in the meantime
- C) Memory exhaustion under load — concurrent queries' sorts and hashes can each take 512MB, invoking the OOM killer or failing allocations
- D) Sessions above the 200th refuse to connect

### Answer

C

### Why

The docs warn exactly this: several running sessions can execute sort/hash operations concurrently, so total memory used can be many multiples of `work_mem`. 200 queries × even one 512MB sort apiece dwarfs 32GB. The safe pattern is a modest global value plus per-session/per-role raises for the reporting workload.

### Why not

- A) In-memory sorts are faster; the failure mode is exhaustion, not slower sorting.
- B) `work_mem` is `user`-context; reload/SET applies it immediately — which is precisely the danger.
- D) Connection admission is `max_connections`' job; memory pressure kills processes instead.

## postgres-L2-07-config-essentials-q07

```yaml
id: postgres-L2-07-config-essentials-q07
format: fill-blank
difficulty: 2
tags: [pg-reload-conf, sighup]
source: https://www.postgresql.org/docs/17/config-setting.html
last-verified: 2026-09-26
status: verified
```

### Stem

Complete the statement so the configuration change is applied to the running server without a restart (the parameter is reload-safe).

### Code

```sql
ALTER SYSTEM SET log_min_duration_statement = '250ms';
SELECT ____();
```

### Answer

`pg_reload_conf` (accepted: `pg_reload_conf()` if the parens are typed into the blank)

### Why

`pg_reload_conf()` signals the postmaster (like `pg_ctl reload`) to re-read configuration files, applying every changed parameter that is not fixed at server start (`log_min_duration_statement` is `superuser` context, so reload covers it). ALTER SYSTEM alone only writes the value; nothing re-reads it until a reload or restart.

## postgres-L2-07-config-essentials-q08

```yaml
id: postgres-L2-07-config-essentials-q08
format: mcq
difficulty: 2
tags: [alter-system, auto-conf]
source: https://www.postgresql.org/docs/17/config-setting.html
last-verified: 2026-09-26
status: verified
```

### Stem

Where does `ALTER SYSTEM SET ...` record the new value, and how does that interact with postgresql.conf?

### Options

- A) In `postgresql.auto.conf`, which is read after postgresql.conf and therefore overrides it
- B) In `postgresql.auto.conf`, which is consulted only when postgresql.conf lacks the parameter
- C) In postgresql.conf itself, rewriting the matching line in place
- D) In the pg_settings catalog table, bypassing files entirely

### Answer

A

### Why

ALTER SYSTEM writes to `postgresql.auto.conf` in the data directory; that file is always read last, so its settings override manual edits in postgresql.conf. The file carries a header warning not to edit it by hand.

### Why not

- B) "Last read wins" applies unconditionally, not just for missing parameters — a real source of "my postgresql.conf edit does nothing" confusion.
- C) postgresql.conf is never touched by the server — that is what keeps hand-managed config safe.
- D) pg_settings is a view over the live settings, not a storage location.

## postgres-L2-07-config-essentials-q09

```yaml
id: postgres-L2-07-config-essentials-q09
format: mcq
difficulty: 3
tags: [pg-settings, context]
source: https://www.postgresql.org/docs/17/view-pg-settings.html
last-verified: 2026-09-26
status: verified
```

### Stem

`SELECT context FROM pg_settings WHERE name = 'max_connections';` returns `postmaster`. What does that tell you operationally?

### Options

- A) The parameter can only change with a server restart
- B) It reloads with SIGHUP but new values apply to new backends only
- C) Only the postmaster process reads it; backends ignore it
- D) It may be changed per-session by superusers

### Answer

A

### Why

The `context` column encodes when a setting can change: `postmaster` means fixed at server start — restart required. Checking `pg_settings.context` before planning a change tells you whether you need a maintenance window.

### Why not

- B) That is the `backend` context: reloaded values affect only subsequently-launched sessions.
- C) Context describes changeability, not readership.
- D) That is the `superuser` context (e.g. many logging GUCs).

## postgres-L2-07-config-essentials-q10

```yaml
id: postgres-L2-07-config-essentials-q10
format: cloze-config
difficulty: 2
tags: [wal-level, replication]
source: https://www.postgresql.org/docs/17/runtime-config-wal.html
last-verified: 2026-09-26
status: verified
```

### Stem

Fill in the default value of this parameter — the level that writes enough WAL for streaming replication and pg_basebackup (logical decoding needs the higher setting).

### Config

```conf
wal_level = ____
```

### Answer

`replica`

### Why

`replica` is the default since PostgreSQL 10 and suffices for physical replication and WAL archiving; `logical` adds the extra information logical decoding needs; `minimal` writes least but forfeits archive/replica capability (and requires max_wal_senders = 0).

## postgres-L2-07-config-essentials-q11

```yaml
id: postgres-L2-07-config-essentials-q11
format: order-steps
difficulty: 3
tags: [shared-buffers, change-procedure]
source: https://www.postgresql.org/docs/17/config-setting.html
last-verified: 2026-09-26
status: verified
```

### Stem

Order the steps for safely raising `shared_buffers` on a production server.

### Steps

- A) Restart the server in the maintenance window
- B) Confirm the parameter requires a restart: check `context` in pg_settings
- C) Stage the new value: `ALTER SYSTEM SET shared_buffers = '4GB';`
- D) Verify the running value with `SHOW shared_buffers;`

### Answer

B, C, A, D

### Why

Checking `pg_settings.context` first tells you a reload will *not* apply this change, so a window is needed; ALTER SYSTEM stages the value in postgresql.auto.conf; only the restart applies it; and SHOW confirms the running server actually picked it up (a typo'd unit or overridden file surfaces here).

## postgres-L2-07-config-essentials-q12

```yaml
id: postgres-L2-07-config-essentials-q12
format: debug-snippet
difficulty: 3
tags: [max-connections, restart, pending-restart]
source: https://www.postgresql.org/docs/17/view-pg-settings.html
last-verified: 2026-09-26
status: verified
```

### Stem

After these commands, SHOW still reports 100. Why?

### Code

```sql
ALTER SYSTEM SET max_connections = 500;
SELECT pg_reload_conf();
SHOW max_connections;   -- still 100
```

### Options

- A) SHOW reports the boot-time value by design; the change is already live
- B) pg_reload_conf() only reloads postgresql.conf, never postgresql.auto.conf
- C) ALTER SYSTEM failed silently because 500 exceeds the platform limit
- D) `max_connections` is postmaster-context: the staged value sits in postgresql.auto.conf until a full restart applies it

### Answer

D

### Why

Connection slots are sized in shared memory at server start, so `max_connections` cannot change on reload. The value is correctly staged; `pg_settings.pending_restart` becomes true for it, and the restart applies it. Reload succeeding is not evidence the parameter took effect.

### Why not

- A) SHOW reflects the live effective value; for reloadable GUCs it changes immediately.
- B) Reload re-reads all config files, including the auto file — the parameter's context is the blocker.
- C) ALTER SYSTEM validates and errors loudly on bad values.

