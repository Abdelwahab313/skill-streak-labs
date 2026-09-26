---
lesson: postgres-L2-06-backup-restore
title: Backup & restore basics
skill: postgres
track: administration
level: L2
status: verified
version-pin: "PostgreSQL 16/17"
question-count: 12
updated: 2026-09-26
---

## postgres-L2-06-backup-restore-q01

```yaml
id: postgres-L2-06-backup-restore-q01
format: mcq
difficulty: 2
tags: [pg-dump, consistency, locking]
source: https://www.postgresql.org/docs/17/app-pgdump.html
last-verified: 2026-09-26
status: verified
```

### Stem

`pg_dump` runs against a busy production database for two hours. What do concurrent writers experience, and what does the dump contain?

### Options

- A) Only reads are allowed; pg_dump takes an exclusive database lock
- B) Writers proceed normally; the dump is a consistent snapshot of the database as of when pg_dump started
- C) Writers proceed; the dump copies tables one at a time, so it mixes data from different points in time per table
- D) Writes block for the duration; the dump reflects the end time

### Answer

B

### Why

pg_dump makes consistent backups even while the database is in use — it does not block other users, and dumps represent a snapshot of the database at the time pg_dump began (it runs in a single transaction using a stable snapshot).

### Why not

- A) pg_dump takes only ACCESS SHARE locks, which conflict only with ACCESS EXCLUSIVE (DROP TABLE, TRUNCATE, most ALTER TABLE forms).
- C) Per-table inconsistency is what naive table-by-table copying gives; pg_dump's snapshot prevents it.
- D) Blocking writes for backups is the mysqldump-without-single-transaction mental model, not pg_dump's.

## postgres-L2-06-backup-restore-q02

```yaml
id: postgres-L2-06-backup-restore-q02
format: mcq
difficulty: 3
tags: [pg-dumpall, roles, globals]
source: https://www.postgresql.org/docs/17/backup-dump.html
last-verified: 2026-09-26
status: verified
```

### Stem

After restoring a `pg_dump` of the application database onto a new cluster, every `ALTER ... OWNER TO app_user` in the dump fails. What was missed?

### Options

- A) The dump was taken without the `--owner` flag, so ownership information was stripped from the archive
- B) Roles and other cluster-wide objects are not in a per-database dump; they must come from `pg_dumpall -g` (or full pg_dumpall)
- C) pg_restore must be run while connected as the app_user role itself, since ownership statements can only assign objects to the current role
- D) Ownership can only be restored from a physical base backup

### Answer

B

### Why

pg_dump dumps a single database and never includes cluster-wide objects: roles and tablespaces live in the cluster's global catalogs and are dumped by pg_dumpall — `pg_dumpall -g` (globals only) is the standard companion to per-database dumps.

### Why not

- A) There is no `--owner` dump option to forget; ownership statements are emitted by default (`--no-owner` suppresses them).
- C) Restores typically run as superuser precisely so ownership can be assigned to *other* roles — but those roles must exist first.
- D) Logical restore handles ownership fine once the roles exist; physical backup is unrelated.

## postgres-L2-06-backup-restore-q03

```yaml
id: postgres-L2-06-backup-restore-q03
format: command-recall
difficulty: 2
tags: [pg-dump, custom-format]
source: https://www.postgresql.org/docs/17/app-pgdump.html
last-verified: 2026-09-26
status: verified
```

### Stem

Give the command to dump database `mydb` in the custom archive format to a file named `mydb.dump`.

### Answer

`pg_dump -Fc -f mydb.dump mydb` (accepted: `pg_dump -Fc mydb > mydb.dump`, `pg_dump --format=custom --file=mydb.dump mydb`, flag order variants)

### Why

`-Fc` selects the custom format — compressed by default, and the most flexible input for pg_restore, enabling selective and parallel restore. Plain `pg_dump mydb` would emit an SQL script instead, which pg_restore cannot read.

## postgres-L2-06-backup-restore-q04

```yaml
id: postgres-L2-06-backup-restore-q04
format: mcq
difficulty: 2
tags: [pg-restore, formats, psql]
source: https://www.postgresql.org/docs/17/app-pgrestore.html
last-verified: 2026-09-26
status: verified
```

### Stem

Which tool restores a plain-format (`-Fp`) SQL dump, and which restores a custom-format (`-Fc`) archive?

### Options

- A) Plain → psql; custom → pg_restore
- B) Plain → pg_restore; custom → psql
- C) Both → psql, since all dumps are SQL underneath
- D) Both → pg_restore, which auto-detects the format

### Answer

A

### Why

A plain dump is an SQL script, executed by feeding it to psql. pg_restore reads only the non-plain archive formats (custom, directory, tar), from which it reconstructs and runs the SQL itself.

### Why not

- B) Exactly backwards; a common first-restore stumble.
- C) Archive formats are binary/table-of-contents structures, not SQL scripts psql can execute.
- D) pg_restore rejects text dumps explicitly and tells you to use psql — auto-detection across the plain/archive boundary does not exist.

## postgres-L2-06-backup-restore-q05

```yaml
id: postgres-L2-06-backup-restore-q05
format: fill-blank
difficulty: 2
tags: [pg-restore, parallel-restore]
source: https://www.postgresql.org/docs/17/app-pgrestore.html
last-verified: 2026-09-26
status: verified
```

### Stem

Complete the command so the restore runs its longest steps (data load, index builds) on 4 concurrent jobs.

### Code

```sh
pg_restore -d newdb ____ 4 mydb.dump
```

### Answer

`-j` (accepted: `--jobs`, `--jobs=4` replacing `____ 4`)

### Why

`-j njobs` runs the most time-consuming restore steps concurrently, often cutting restore time dramatically on multi-core machines. It requires a custom or directory format archive — one more reason `-Fc` is the default choice for backups.

## postgres-L2-06-backup-restore-q06

```yaml
id: postgres-L2-06-backup-restore-q06
format: what-breaks
difficulty: 2
tags: [pg-restore, plain-format]
source: https://www.postgresql.org/docs/17/app-pgrestore.html
last-verified: 2026-09-26
status: verified
```

### Stem

A runbook says "restore with pg_restore". Tonight's backup was taken with plain `pg_dump mydb > backup.sql`. What happens when the runbook is followed?

### Scenario

`pg_restore -d mydb backup.sql`

### Options

- A) The restore succeeds but silently skips large objects
- B) pg_restore hangs waiting for a table of contents that never arrives
- C) pg_restore converts the script to an archive on the fly and restores it
- D) pg_restore errors immediately: the input is a text-format dump and must be run with psql instead

### Answer

D

### Why

pg_restore only understands the archive (non-plain) formats; given an SQL script it fails fast with `input file appears to be a text format dump. Please use psql.` The fix is `psql -d mydb -f backup.sql` — or standardizing backups on `-Fc`.

### Why not

- A) It does not partially process text input at all.
- B) The failure is an immediate diagnostic, not a hang.
- C) No conversion path exists from script to archive.

## postgres-L2-06-backup-restore-q07

```yaml
id: postgres-L2-06-backup-restore-q07
format: fill-blank
difficulty: 3
tags: [pg-dump, directory-format, parallel-dump]
source: https://www.postgresql.org/docs/17/app-pgdump.html
last-verified: 2026-09-26
status: verified
```

### Stem

Complete the command so the dump itself runs on 8 parallel workers. (Only one output format supports this.)

### Code

```sh
pg_dump ____ -j 8 -f /backups/mydb.dir mydb
```

### Answer

`-Fd` (accepted: `--format=directory`, `-F d`)

### Why

Parallel *dump* (`-j`) is supported only by the directory format, because each worker writes its table's data to its own file in the output directory. Custom format supports parallel restore but not parallel dump.

## postgres-L2-06-backup-restore-q08

```yaml
id: postgres-L2-06-backup-restore-q08
format: fill-blank
difficulty: 2
tags: [pg-dump, schema-only]
source: https://www.postgresql.org/docs/17/app-pgdump.html
last-verified: 2026-09-26
status: verified
```

### Stem

Complete the command so the output contains only object definitions (DDL) — no table data.

### Code

```sh
pg_dump ____ -f schema.sql mydb
```

### Answer

`-s` (accepted: `--schema-only`)

### Why

`-s`/`--schema-only` dumps only the data definitions. Its inverse is `-a`/`--data-only`. (Do not confuse `-s` with `-n`, which selects a *schema* in the namespace sense.)

## postgres-L2-06-backup-restore-q09

```yaml
id: postgres-L2-06-backup-restore-q09
format: order-steps
difficulty: 3
tags: [restore-procedure, pg-dumpall, globals]
source: https://www.postgresql.org/docs/17/backup-dump.html
last-verified: 2026-09-26
status: verified
```

### Stem

A new empty cluster must receive an application database backed up as `globals.sql` (from `pg_dumpall -g`) and `mydb.dump` (from `pg_dump -Fc`). Order the restore.

### Steps

- A) Run `pg_restore -d mydb mydb.dump`
- B) Restore roles and other globals: `psql -f globals.sql postgres`
- C) Run `ANALYZE` (or let autovacuum analyze) so the planner has statistics
- D) Create the target database: `createdb mydb`

### Answer

B, D, A, C

### Why

Roles must exist before any object can be owned by or granted to them, so globals go first; the database must exist before pg_restore can connect to it; and a freshly restored database has no planner statistics until analyzed — the docs recommend running ANALYZE after a restore.

## postgres-L2-06-backup-restore-q10

```yaml
id: postgres-L2-06-backup-restore-q10
format: mcq
difficulty: 2
tags: [pg-basebackup, physical-backup]
source: https://www.postgresql.org/docs/17/backup-dump.html
last-verified: 2026-09-26
status: verified
```

### Stem

What kind of backup does `pg_basebackup` produce, and at what scope?

### Options

- A) An incremental, per-table diff against the previous backup, containing only the blocks that changed since it was taken
- B) A logical SQL dump of a single database
- C) A physical copy of the whole cluster's data directory — the basis for replicas and point-in-time recovery
- D) A physical copy of one selected database

### Answer

C

### Why

pg_basebackup performs a file-system-level (physical) backup of the entire cluster while it runs. Physical backups cannot select individual databases — that selectivity is pg_dump's domain — and they are what streaming replicas and PITR restore from.

### Why not

- A) PostgreSQL 17 adds incremental *support* via pg_basebackup `--incremental`, but the default and defining behavior is a full base backup, and it is never per-table.
- B) Logical SQL dumps are pg_dump's output; pg_basebackup copies data files.
- D) Physical backup granularity is the cluster; single databases cannot be carved out.

## postgres-L2-06-backup-restore-q11

```yaml
id: postgres-L2-06-backup-restore-q11
format: fill-blank
difficulty: 3
tags: [pg-restore, table-of-contents, selective-restore]
source: https://www.postgresql.org/docs/17/app-pgrestore.html
last-verified: 2026-09-26
status: verified
```

### Stem

Before a selective restore, you want to print the archive's table of contents (every restorable item) without restoring anything. Complete the command.

### Code

```sh
pg_restore ____ mydb.dump
```

### Answer

`-l` (accepted: `--list`)

### Why

`-l` lists the archive's contents; the output can be edited and fed back with `-L` to restore exactly the selected items in the listed order — the mechanism behind fine-grained selective restores.

## postgres-L2-06-backup-restore-q12

```yaml
id: postgres-L2-06-backup-restore-q12
format: mcq
difficulty: 3
tags: [pg-restore, create-database]
source: https://www.postgresql.org/docs/17/app-pgrestore.html
last-verified: 2026-09-26
status: verified
```

### Stem

`pg_restore --create -d postgres mydb.dump` — why is the connection database `postgres` when the goal is to restore `mydb`?

### Options

- A) With `--create`, pg_restore connects to the named database just to issue CREATE DATABASE, then reconnects to the new database for the restore
- B) `postgres` is where the archive's table of contents is stored; pg_restore must read those TOC entries from the maintenance database before it can rebuild `mydb`
- C) `--create` restores everything into `postgres` first and renames the database at the end
- D) It is a typo; `-d` must always name the target database

### Answer

A

### Why

`--create` makes pg_restore emit CREATE DATABASE itself, so the target cannot exist yet — the `-d` database is just a launchpad connection (conventionally `postgres`) from which the target is created, after which the restore proceeds inside it.

### Why not

- B) The table of contents lives in the archive file, not in any database.
- C) No rename occurs; the database is created under its dumped name directly.
- D) With `--create`, pointing `-d` at an existing maintenance database is the documented pattern, not a mistake.

