---
lesson: data-intensive-L1-04-replication-log-methods
title: What goes in the replication log
skill: data-intensive
track: replication-sharding
level: L1
status: verified
version-pin: "DDIA 2nd ed. (O'Reilly, March 2026)"
question-count: 12
updated: 2026-09-26
---

## data-intensive-L1-04-replication-log-methods-q01

```yaml
id: data-intensive-L1-04-replication-log-methods-q01
format: mcq
difficulty: 2
tags: [statement-based-replication, nondeterminism]
source: https://dev.mysql.com/doc/refman/8.4/en/replication-sbr-rbr.html
last-verified: 2026-09-26
status: verified
```

### Stem

A MySQL 8.4 source replicates in statement format and runs
`UPDATE sessions SET token = UUID() WHERE user_id = 7`. What goes wrong on
the replicas?

### Options

- A) Each replica re-runs the statement and calls `UUID()` itself, so the
  `token` it stores differs from the value the source stored
- B) Replicas reject the statement with an error, because functions are not
  allowed in statements sent through the binary log to a replica
- C) Replicas apply it correctly but only after a delay, since function calls
  must first be resolved by the source through a separate round trip
- D) Nothing goes wrong: the source writes the generated UUID into the
  statement text before it is sent, so replicas copy that value

### Answer

A

### Why

Statement-based replication ships the SQL text, and every replica executes
it again. MySQL lists `UUID()` among functions that "cannot be replicated
properly" in statement format, because each execution returns a new value.
Row-based logging avoids this by logging the value that was actually
written.

### Why not

- B) Functions are allowed; MySQL only warns that the statement "is not safe
  to log in statement format."
- C) There is no resolution round trip; the replica evaluates the function
  locally.
- D) Rewriting the statement text with literal values is not what statement
  format does; logging the resulting value is what row format is for.

## data-intensive-L1-04-replication-log-methods-q02

```yaml
id: data-intensive-L1-04-replication-log-methods-q02
format: what-breaks
difficulty: 2
tags: [statement-based-replication, limit, divergence]
source: https://dev.mysql.com/doc/refman/8.4/en/replication-sbr-rbr.html
last-verified: 2026-09-26
status: verified
```

### Stem

A nightly job on a MySQL 8.4 source running `binlog_format=STATEMENT` issues
`DELETE FROM jobs WHERE done = 1 LIMIT 1000`. What breaks over time?

### Scenario

About 50,000 rows match `done = 1` each night. The statement has no
`ORDER BY`.

### Options

- A) The job fails every night on the source, since `LIMIT` cannot be used
  in a `DELETE` when statement-based logging is enabled on the source
- B) Replica lag grows each night, because deleting with a `LIMIT` forces
  every replica into a slow full scan that the source avoids
- C) Replicas may delete a different 1,000 rows than the source did, so
  their data silently drifts away from the source
- D) Only disk usage grows, because the binary log now stores every one of
  the 50,000 matching rows, not just the 1,000 deleted ones

### Answer

C

### Why

MySQL: "DELETE and UPDATE statements that use a LIMIT clause without an ORDER
BY are nondeterministic." Which 1,000 of the 50,000 rows
come first depends on each server's execution plan and physical order, so a
replica re-running the SQL can pick different rows.

### Why not

- A) The statement runs; MySQL issues a warning, not an error.
- B) Scan cost is similar on source and replica; the real risk is
  correctness, not speed.
- D) Statement format logs the SQL text, not rows; row images are what row
  format writes.

## data-intensive-L1-04-replication-log-methods-q03

```yaml
id: data-intensive-L1-04-replication-log-methods-q03
format: mcq
difficulty: 1
tags: [row-based-replication, binlog]
source: https://dev.mysql.com/doc/refman/8.4/en/binary-log-formats.html
last-verified: 2026-09-26
status: verified
```

### Stem

In row-based logging, the default in MySQL 8.4, what does the source write to
the binary log for each change?

### Options

- A) The SQL statement text, plus the session variables a replica needs in
  order to re-execute the statement with the same result
- B) The raw bytes of every data page the statement modified, so that a
  replica can copy each of those pages over its own copy
- C) A checksum of each affected table taken after the change, so that a
  replica can detect drift and then fetch any rows it is missing
- D) Events that describe how individual table rows were affected, with the
  values that were actually written to each of those rows

### Answer

D

### Why

The MySQL docs: "In row-based logging (the default), the source writes events
to the binary log that indicate how individual table rows are affected."
Shipping resulting row values instead of SQL removes nondeterminism, because
the replica never re-evaluates `UUID()`, `NOW()` or a `LIMIT`.

### Why not

- A) That is statement-based logging.
- B) Page-level byte shipping is physical replication (PostgreSQL WAL
  streaming), not MySQL's row format.
- C) Checksums detect drift after the fact; they are not a replication log.

## data-intensive-L1-04-replication-log-methods-q04

```yaml
id: data-intensive-L1-04-replication-log-methods-q04
format: what-breaks
difficulty: 2
tags: [row-based-replication, log-volume, bulk-updates]
source: https://dev.mysql.com/doc/refman/8.4/en/replication-sbr-rbr.html
last-verified: 2026-09-26
status: verified
```

### Stem

On a MySQL 8.4 source with the default row-based logging, a migration runs one
`UPDATE orders SET region = 'eu'` over 40 million rows. What breaks?

### Scenario

The statement text is 35 bytes long. The binary log and replicas were sized
for normal OLTP traffic.

### Options

- A) The migration is logged as one 35-byte statement, so nothing changes
  for replicas, which just re-run it at their own pace later on
- B) The binary log grows by a row event for each of the 40 million changed
  rows, and replicas lag while they receive and apply them
- C) Replicas skip the update, because row-based logging only records
  single-row statements that name a primary key in the `WHERE`
- D) The source switches itself to statement logging for any update that
  touches more than a million rows, and warns in the error log

### Answer

B

### Why

The docs list row format's main cost: "If the statement changes many rows,
row-based replication may write significantly more data to the binary log."
Every changed row becomes an
event, so one short statement can produce gigabytes of log that every replica
must pull and apply.

### Why not

- A) That is how statement format would log it; row format records each row
  change.
- C) Row format logs every affected row, whatever the `WHERE` clause looks
  like.
- D) Only `MIXED` switches formats, and it switches toward row for unsafe
  statements, never away from it based on row counts.

## data-intensive-L1-04-replication-log-methods-q05

```yaml
id: data-intensive-L1-04-replication-log-methods-q05
format: cloze-config
difficulty: 2
tags: [binlog-format, mixed, mysql]
source: https://dev.mysql.com/doc/refman/8.4/en/binary-log-formats.html
last-verified: 2026-09-26
status: verified
```

### Stem

Fill in the MySQL 8.4 binary log format that logs statements by default but
switches to row-based logging for statements that are unsafe to replay.

### Config

```ini
# my.cnf
[mysqld]
binlog_format = ____
```

### Answer

`MIXED` (accepted: `mixed`)

### Why

"With mixed logging, statement-based logging is used by default, but the
logging mode switches automatically to row-based in certain cases." It keeps
the compact log of statement format for safe statements and pays for row
events only where replay could diverge.

## data-intensive-L1-04-replication-log-methods-q06

```yaml
id: data-intensive-L1-04-replication-log-methods-q06
format: what-breaks
difficulty: 2
tags: [physical-replication, wal-shipping, major-versions]
source: https://www.postgresql.org/docs/17/warm-standby.html
last-verified: 2026-09-26
status: verified
```

### Stem

For a zero-downtime upgrade, a team adds a PostgreSQL 17 streaming standby to
their PostgreSQL 16 primary, planning to fail over to it. What breaks?

### Scenario

Streaming replication ships WAL records, which describe changes to on-disk
pages.

### Options

- A) The plan fails: WAL describes changes in a major version's own on-disk
  format, so a standby of another major version cannot apply it
- B) It works, but the standby lags more than usual, because it has to
  convert each WAL record from the 16 format into the 17 format first
- C) It works for tables but not for indexes, which have to be rebuilt on
  the 17 standby after the team fails over to it
- D) It works once both servers turn on TLS, since the streaming protocol
  refuses unencrypted connections between different major versions

### Answer

A

### Why

The docs: "log shipping between servers running different major PostgreSQL
release levels is not possible." Physical replication is byte-level; it
assumes the standby lays out pages exactly as the primary does. Logical
replication, which ships row changes, is the tool for crossing major
versions.

### Why not

- B) No WAL conversion exists between major versions.
- C) Tables are stored in pages too; nothing in the WAL stream is
  version-portable.
- D) TLS is independent of version compatibility.

## data-intensive-L1-04-replication-log-methods-q07

```yaml
id: data-intensive-L1-04-replication-log-methods-q07
format: mcq
difficulty: 2
tags: [logical-replication, replication-identity, upgrades]
source: https://www.postgresql.org/docs/17/logical-replication.html
last-verified: 2026-09-26
status: verified
```

### Stem

Which PostgreSQL mechanism can replicate from a version 16 server to a version
17 server, and why does it work across versions?

### Options

- A) Streaming replication in synchronous mode, since waiting for the
  standby's confirmation gives it time to translate each record
- B) File-based WAL archiving, since archived WAL segments are written in
  a portable format that any later major version can replay
- C) Logical replication, since it sends row changes keyed by replication
  identity, not byte-level changes at exact block addresses
- D) `pg_basebackup` taken on 16 and started on 17, since a base backup is a
  logical dump of the tables that the new version will reload

### Answer

C

### Why

The docs define logical replication as replicating "data objects and their
changes, based upon their replication identity (usually a primary key)," in
contrast to physical replication, "which uses exact block addresses and
byte-by-byte replication." Listed use cases include "replicating between
different major versions of PostgreSQL."

### Why not

- A) Synchronous mode changes when commits are acknowledged, not what is
  shipped; it is still physical WAL.
- B) Archived WAL is the same physical format as streamed WAL.
- D) A base backup is a physical copy of the data directory, bound to the
  major version that wrote it.

## data-intensive-L1-04-replication-log-methods-q08

```yaml
id: data-intensive-L1-04-replication-log-methods-q08
format: mcq
difficulty: 2
tags: [logical-decoding, cdc, decoupling]
source: https://www.postgresql.org/docs/17/logicaldecoding-explanation.html
last-verified: 2026-09-26
status: verified
```

### Stem

Why can an external system such as a search indexer consume PostgreSQL's
logical decoding output, when it could not use the physical WAL?

### Options

- A) Logical decoding output is compressed, which makes it small enough
  for external systems to fetch over the network in real time
- B) Logical decoding turns WAL into row-level changes that make sense
  without knowledge of the database's internal storage state
- C) Physical WAL is encrypted with a server-only key, while logical
  decoding output is written as plain text that anyone can read
- D) Physical WAL contains only committed transactions, and indexers need
  to see uncommitted changes too, which only logical decoding shows

### Answer

B

### Why

The docs: logical decoding extracts "all persistent changes to a database's
tables into a coherent, easy to understand format which can be interpreted
without detailed knowledge of the database's internal state." Decoupling the
log from the storage engine is what makes change data capture possible.

### Why not

- A) Size is not the barrier; meaning is. Physical WAL describes page
  changes that only the same PostgreSQL version can interpret.
- C) WAL is not encrypted by default in PostgreSQL; the difference is
  format, not access.
- D) Visibility of uncommitted work is not the difference; the physical WAL
  is unusable outside PostgreSQL because it describes pages, not rows.

## data-intensive-L1-04-replication-log-methods-q09

```yaml
id: data-intensive-L1-04-replication-log-methods-q09
format: predict-output
difficulty: 2
tags: [logical-decoding, test-decoding, row-images]
source: https://www.postgresql.org/docs/17/test-decoding.html
last-verified: 2026-09-26
status: verified
```

### Stem

On PostgreSQL 17 with `wal_level=logical`, row `(1, 100)` already exists. What
line does the slot emit for the update, between `BEGIN` and `COMMIT`?

### Code

```sql
SELECT pg_create_logical_replication_slot('s1', 'test_decoding');
UPDATE accounts SET balance = balance - 10 WHERE id = 1;
SELECT data FROM pg_logical_slot_get_changes('s1', NULL, NULL);
```

### Options

- A) `UPDATE accounts SET balance = balance - 10 WHERE id = 1`
- B) `table public.accounts: UPDATE: balance[integer]:-10 WHERE id = 1`
- C) `heap page 0 of public.accounts: tuple 1 replaced, 32 bytes changed`
- D) `table public.accounts: UPDATE: id[integer]:1 balance[integer]:90`

### Answer

D

### Why

Logical decoding reports the row as it is after the change, with column
names, types and values: the statement's arithmetic has already been applied.
That is the property that makes it safe to replay elsewhere, unlike a
statement.

### Why not

- A) That is statement-based replication; logical decoding never emits the
  original SQL.
- B) Mixes row format with statement logic; the plugin emits resulting
  values, not deltas.
- C) Page-level detail is what physical WAL holds; logical decoding exists to
  hide it.

### Verified-output

```text
(s1,0/15AF518)
UPDATE 1
BEGIN 789
table public.accounts: UPDATE: id[integer]:1 balance[integer]:90
COMMIT 789
```

docker postgres:17 (PostgreSQL 17.11), wal_level=logical, psql -tA

## data-intensive-L1-04-replication-log-methods-q10

```yaml
id: data-intensive-L1-04-replication-log-methods-q10
format: order-steps
difficulty: 2
tags: [new-follower, snapshot, catch-up]
source: https://www.postgresql.org/docs/17/logical-replication.html
last-verified: 2026-09-26
status: verified
```

### Stem

Order the steps for bringing a new replica online without locking the leader.

### Steps

- A) The replica asks the leader for every change since that log position
- B) Take a consistent snapshot of the leader, tied to an exact log position
- C) The replica has applied the backlog and now follows live changes
- D) Load the snapshot onto the new replica

### Answer

B, D, A, C

### Why

The snapshot's log position is the handoff point: everything before it is in
the snapshot, everything after it comes from the log, so nothing is missed or
applied twice. PostgreSQL logical replication "typically starts with taking a
snapshot of the data on the publisher database"; then "the changes on the
publisher are sent to the subscriber as they occur in real-time."

## data-intensive-L1-04-replication-log-methods-q11

```yaml
id: data-intensive-L1-04-replication-log-methods-q11
format: what-breaks
difficulty: 2
tags: [statement-based-replication, replica-lag, re-execution]
source: https://dev.mysql.com/doc/refman/8.4/en/replication-sbr-rbr.html
last-verified: 2026-09-26
status: verified
```

### Stem

A MySQL 8.4 source with `binlog_format=STATEMENT` runs a nightly
`INSERT INTO daily_totals SELECT ... GROUP BY ...` that takes 20 minutes of CPU
and writes 300 rows. What happens on the replicas?

### Scenario

Replicas have the same hardware as the source and are otherwise idle at night.

### Options

- A) Replicas receive the 300 result rows within seconds of the commit, since
  statement format ships the rows that an `INSERT ... SELECT` produced
- B) Replicas skip the statement, since an `INSERT ... SELECT` reads only
  tables that the replicas already hold, so there is nothing new to copy
- C) Each replica re-runs the full 20-minute query, so it falls about 20
  minutes behind while the statement executes again on its own data
- D) Replicas apply it at once but mark the table as unsafe, since statement
  format cannot replicate aggregate queries and needs a resync afterwards

### Answer

C

### Why

Statement-based replication ships SQL, so "for complex statements, the
statement must be evaluated and executed on the replica": every replica
repeats the 20 minutes of work and
lags by that much. Row-based logging ships the 300 resulting rows instead,
which is cheap here; the trade-off flips for statements that change millions of
rows.

### Why not

- A) Shipping resulting rows is row format; statement format ships the query
  text.
- B) The statement writes to `daily_totals`, and the replica must apply that
  write by running the statement.
- D) Aggregates replicate correctly in statement format; the cost is
  re-execution time, not correctness.

## data-intensive-L1-04-replication-log-methods-q12

```yaml
id: data-intensive-L1-04-replication-log-methods-q12
format: mcq
difficulty: 2
tags: [logical-decoding, duplicates, idempotent-consumers]
source: https://www.postgresql.org/docs/17/logicaldecoding-explanation.html
last-verified: 2026-09-26
status: verified
```

### Stem

After a PostgreSQL 17 crash and restart, a logical decoding client receives
some changes it had already processed. Why?

### Options

- A) The slot's position is only persisted at checkpoints, so changes after
  the last one can be sent again; clients must handle duplicates
- B) The WAL was corrupted by the crash, and the server re-derives some
  changes from the table pages, which produces extra copies of them
- C) The client connected to the wrong slot after the restart, since slot
  names are reassigned in creation order whenever the server starts
- D) Crash recovery re-executes each committed transaction a second time,
  which writes a second set of WAL records for the slot to decode

### Answer

A

### Why

The docs: "The current position of each slot is persisted only at
checkpoint, so in the case of a crash the slot might return to an earlier
LSN, which will then cause recent changes to be sent again when the server
restarts." Change consumers are
therefore built to be idempotent, or to track the last LSN they applied.

### Why not

- B) Recovery replays WAL; it does not reconstruct changes from pages.
- C) Slot names are unique and persistent across restarts.
- D) Recovery redoes page changes from the WAL once; it does not re-run
  transactions or generate new change records.
