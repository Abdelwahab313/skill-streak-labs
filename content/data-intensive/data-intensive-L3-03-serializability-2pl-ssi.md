---
lesson: data-intensive-L3-03-serializability-2pl-ssi
title: Serializability: serial execution, 2PL, SSI
skill: data-intensive
track: transactions
level: L3
status: verified
version-pin: "DDIA 2nd ed. (O'Reilly, March 2026)"
question-count: 12
updated: 2026-09-26
---

## data-intensive-L3-03-serializability-2pl-ssi-q01

```yaml
id: data-intensive-L3-03-serializability-2pl-ssi-q01
format: mcq
difficulty: 3
tags: [serial-execution, stored-procedures, voltdb]
source: https://docs.voltactivedata.com/UsingVoltDB/IntroHowVoltDBWorks.php
last-verified: 2026-09-26
status: verified
```

### Stem

VoltDB runs each partition's transactions one at a time on a single thread and
still gets high throughput. What shape of transaction makes that work?

### Options

- A) Interactive transactions that hold a connection open while the client
  thinks, because the thread can switch to the next client's queries
- B) Stored procedures that touch data in one partition, so each runs to the
  end on its partition's thread with no locks and no client waits
- C) Long analytic scans across all partitions, because one thread per
  partition reads its data without any contention from other readers
- D) Transactions that each lock the rows they need up front, so that the
  single thread never has to wait on another thread's row locks at all

### Answer

B

### Why

The docs: when procedures are "single-partitioned (meaning they operate on data
within a single partition) the server process executes the procedure by itself,"
and "By using serialized processing, VoltDB ensures transactional consistency
without the overhead of locking, latching, and transaction logs." A transaction
that waited on client round trips would stall the whole partition.

### Why not

- A) Client think time would block every other transaction on that thread.
- C) Cross-partition work needs a coordinator and is the slow path.
- D) Serial execution needs no locks at all; one thread runs at a time.

## data-intensive-L3-03-serializability-2pl-ssi-q02

```yaml
id: data-intensive-L3-03-serializability-2pl-ssi-q02
format: what-breaks
difficulty: 4
tags: [serial-execution, multi-partition, scaling]
source: https://docs.voltactivedata.com/UsingVoltDB/IntroHowVoltDBWorks.php
last-verified: 2026-09-26
status: verified
```

### Stem

A team moves a transfer service onto a serially executing, partitioned store,
partitioned by account id. Most transfers move money between two accounts that
live in different partitions. They double the partition count. What breaks?

### Scenario

```text
partitions: 8 -> 16
transfers touching 2 partitions: ~90%
expected: ~2x throughput
```

### Options

- A) Nothing: each partition runs its own thread, so doubling the partitions
  doubles throughput for every transfer, whichever accounts it touches
- B) Transfers start to see lost updates, since two partitions running in
  parallel can each apply a different transfer to the same account
- C) Throughput barely rises: most transfers are multi-partition and need a
  coordinator across partitions, so they do not run in parallel alone
- D) Throughput falls to that of a single node, because the store switches
  to one global lock whenever it has more partitions than CPU cores

### Answer

C

### Why

The near-linear scaling holds "for a suitably partitioned schema." The docs:
"When a procedure does require data from multiple partitions, one node acts as a
coordinator and hands out the necessary work to the other nodes," which makes
multi-partition transactions slower. Serial execution scales with partitions only
when most transactions stay inside one partition.

### Why not

- A) The per-partition speedup applies to single-partition procedures only.
- B) Transactional integrity is maintained across partitions; the cost is speed,
  not correctness.
- D) The docs describe coordination, not a switch to a global lock.

## data-intensive-L3-03-serializability-2pl-ssi-q03

```yaml
id: data-intensive-L3-03-serializability-2pl-ssi-q03
format: mcq
difficulty: 3
tags: [two-phase-locking, predicate-locks, phantoms]
source: https://arxiv.org/abs/1208.4179
last-verified: 2026-09-26
status: verified
```

### Stem

What does strict two-phase locking (S2PL) require of a transaction so that it is
serializable, phantoms included?

### Options

- A) It locks every object it reads or writes and keeps each lock until it
  commits; searches take predicate or index-range locks
- B) It locks every object it writes until it commits, but it reads from a
  snapshot, so its reads never have to wait on any other transaction
- C) It locks every object it reads or writes, and it releases each lock as
  soon as the statement that took the lock has finished running
- D) It takes one lock on each table it touches for the whole transaction,
  because row locks alone cannot stop another writer from inserting

### Answer

A

### Why

Ports and Grittner: "In S2PL, transactions acquire locks on all objects they read
or write, and hold those locks until the transaction commits. To prevent phantoms,
these locks must be predicate locks, usually implemented using index-range locks."
Readers block writers and writers block readers, which is where 2PL's cost comes
from.

### Why not

- B) That is snapshot isolation, which permits write skew.
- C) Releasing locks early breaks the two-phase rule and allows anomalies.
- D) Table locks are serializable but far coarser than required; index-range
  locks cover the predicate without locking the table.

## data-intensive-L3-03-serializability-2pl-ssi-q04

```yaml
id: data-intensive-L3-03-serializability-2pl-ssi-q04
format: predict-output
difficulty: 4
tags: [two-phase-locking, deadlock, write-skew]
source: https://dev.mysql.com/doc/refman/8.4/en/innodb-transaction-isolation-levels.html
last-verified: 2026-09-26
status: verified
trap: true
```

### Stem

The on-call write-skew test runs on MySQL 8.4 InnoDB at `SERIALIZABLE` with
autocommit off. Both doctors read a count of 2, then A updates, then B updates.
What happens?

### Code

```sql
-- A: SELECT count(*) FROM doctors WHERE on_call AND shift = 1234;   -- 2
-- B: SELECT count(*) FROM doctors WHERE on_call AND shift = 1234;   -- 2
-- A: UPDATE doctors SET on_call = 0 WHERE name = 'alice';
-- B: UPDATE doctors SET on_call = 0 WHERE name = 'bob';
-- A: COMMIT;
```

### Options

- A) Both updates run and both transactions commit, because each updates a
  different row and InnoDB only checks for conflicts on rows being written
- B) B's update succeeds at once, and A's commit fails with a serialization
  error at commit time, because A was the first of the two to read the rows
- C) Both updates wait on each other forever, until `innodb_lock_wait_timeout`
  expires and both transactions are rolled back with a lock wait timeout
- D) A's update blocks on B's shared locks; B's update then closes a cycle,
  InnoDB rolls B back with error 1213, and A commits with 1 doctor on call

### Answer

D

### Why

At `SERIALIZABLE`, InnoDB turns each plain `SELECT` into `SELECT ... FOR SHARE`, so
both transactions hold shared locks on the rows they counted. Each update needs an
exclusive lock the other's shared lock blocks: a deadlock that InnoDB detects and
breaks by rolling back one transaction. This is 2PL preventing write skew by
blocking. The run left 1 doctor on call.

### Why not

- A) Under 2PL, reads take locks, so the writes conflict with the other's reads.
- B) Failing at commit time is how optimistic schemes such as SSI behave, not 2PL.
- C) InnoDB's deadlock detector breaks the cycle at once; it does not wait for
  the timeout.

### Verified-output

```text
A update blocked: True
{'B': "(1213, 'Deadlock found when trying to get lock; try restarting transaction')", 'A': 'committed after 1.0s'}
mysql SERIALIZABLE on_call = 1
```

docker mysql:8.4 (8.4.5), driven from python:3.12-slim with PyMySQL

## data-intensive-L3-03-serializability-2pl-ssi-q05

```yaml
id: data-intensive-L3-03-serializability-2pl-ssi-q05
format: mcq
difficulty: 3
tags: [innodb, for-share, autocommit]
source: https://dev.mysql.com/doc/refman/8.4/en/innodb-transaction-isolation-levels.html
last-verified: 2026-09-26
status: verified
```

### Stem

On MySQL 8.4 at `SERIALIZABLE`, a reporting script runs single plain `SELECT`s with
autocommit on. They never block behind writers. Why?

### Options

- A) With autocommit on, InnoDB silently runs the session at Read Committed,
  the level that never takes read locks for its plain `SELECT` statements
- B) Plain `SELECT`s at `SERIALIZABLE` always read the last committed version,
  and only `SELECT ... FOR UPDATE` statements ever take read locks there
- C) Each `SELECT` is its own read-only transaction, so InnoDB can serve it
  as a consistent nonlocking read; with autocommit off it would lock
- D) The script's user lacks the privilege to take shared locks, so InnoDB
  falls back to reading from the undo log without taking any lock

### Answer

C

### Why

The MySQL manual: InnoDB "implicitly converts all plain SELECT statements to SELECT
... FOR SHARE if autocommit is disabled. If autocommit is enabled, the SELECT is its
own transaction. It therefore is known to be read only and can be serialized if
performed as a consistent (nonlocking) read and need not block for other
transactions." Multi-statement transactions are where 2PL's read locks appear.

### Why not

- A) The isolation level does not change; the statement is simply read-only.
- B) With autocommit off, plain reads do take shared locks at this level.
- D) Lock acquisition is not a privilege; the behavior follows from autocommit.

## data-intensive-L3-03-serializability-2pl-ssi-q06

```yaml
id: data-intensive-L3-03-serializability-2pl-ssi-q06
format: what-breaks
difficulty: 4
tags: [next-key-locks, gap-locks, phantoms]
source: https://dev.mysql.com/doc/refman/8.4/en/innodb-locking.html
last-verified: 2026-09-26
status: verified
trap: true
```

### Stem

The double-booking check runs on MySQL 8.4 InnoDB at its default `REPEATABLE READ`,
with an index on `(room, slot)`. Both users' `SELECT ... FOR UPDATE` return 0 rows,
then both insert. What happens?

### Scenario

```sql
SELECT * FROM bookings WHERE room = 101 AND slot = 9 FOR UPDATE;  -- 0 rows (A, then B)
INSERT INTO bookings VALUES (101, 9, :me);                        -- A, then B
COMMIT;
```

### Options

- A) Both inserts succeed and the room is double-booked, since an empty
  result gives `FOR UPDATE` no row to lock, just as in PostgreSQL
- B) A's insert waits on B's gap lock; B's insert then deadlocks, InnoDB
  rolls B back with error 1213, and exactly one booking is committed
- C) B's `SELECT ... FOR UPDATE` waits for A to commit, then sees A's booking
  and returns one row, so B's application code never runs its insert
- D) Both inserts fail with a duplicate-key error, because the gap lock on
  the empty range acts as a unique constraint on `(room, slot)` values

### Answer

B

### Why

The manual: InnoDB "uses next-key locks for searches and index scans, which
prevents phantom rows," and a gap lock stops others "from inserting a value... into
column t.c1, whether or not there was already any such value." Gap locks do not
conflict with each other, so both `SELECT`s succeed, but each insert is blocked by
the other's gap lock. The run ended with 1 booking after a 1213 deadlock.

### Why not

- A) That is PostgreSQL's behavior, which has no gap locks; InnoDB locks the
  empty range.
- C) Gap locks are "purely inhibitive" and do not conflict with other gap
  locks, so B's read does not wait.
- D) The index is not unique; the conflict is a lock wait, not a key violation.

### Verified-output

```text
A rows 0
B rows 0
A insert blocked: True
{'B': "(1213, 'Deadlock found when trying to get lock; try restarting transaction')", 'A': 'committed'}
mysql RR bookings for 101 = 1
```

docker mysql:8.4 (8.4.5), driven from python:3.12-slim with PyMySQL

## data-intensive-L3-03-serializability-2pl-ssi-q07

```yaml
id: data-intensive-L3-03-serializability-2pl-ssi-q07
format: mcq
difficulty: 4
tags: [ssi, rw-antidependency, false-positives]
source: https://arxiv.org/abs/1208.4179
last-verified: 2026-09-26
status: verified
```

### Stem

Serializable Snapshot Isolation does not search the full dependency graph for
cycles. What pattern does it check for, and what does that cost?

### Options

- A) A transaction with both an incoming and an outgoing rw-antidependency;
  some such structures are not part of a cycle, so some aborts are false
- B) Any rw-antidependency between two concurrent transactions; aborting at
  the first one is exact, so SSI never aborts a serializable execution
- C) Two transactions writing the same row; the later writer is aborted, so
  SSI prevents lost updates but can still let write skew through at commit
- D) A cycle of three or more write-write conflicts; finding those needs a
  full graph search, so SSI checks only every hundredth transaction

### Answer

A

### Why

Ports and Grittner: SSI "checks for a 'dangerous structure' of two adjacent
rw-antidependency edges. If any transaction has both an incoming rw-antidependency
and an outgoing one, SSI aborts one of the transactions involved." It "may have
false positives because not every dangerous structure is part of a cycle," in
exchange for a cheaper check than cycle testing.

### Why not

- B) SSI allows single rw-conflicts; S2PL and classic OCC are the ones that
  prevent them all.
- C) Write-write detection is snapshot isolation's first-committer-wins; SSI
  adds read tracking on top to stop write skew.
- D) SSI checks every serializable transaction, and it tracks rw edges only.

## data-intensive-L3-03-serializability-2pl-ssi-q08

```yaml
id: data-intensive-L3-03-serializability-2pl-ssi-q08
format: predict-output
difficulty: 3
tags: [siread-lock, predicate-locks, postgresql]
source: https://www.postgresql.org/docs/17/transaction-iso.html
last-verified: 2026-09-26
status: verified
```

### Stem

Inside a PostgreSQL 17 `SERIALIZABLE` transaction, the on-call count runs against a
table with no index on `shift`. What does `pg_locks` show for the transaction's
predicate lock?

### Code

```sql
BEGIN ISOLATION LEVEL SERIALIZABLE;
SELECT count(*) FROM doctors WHERE on_call AND shift = 1234;
SELECT locktype, relation::regclass, mode FROM pg_locks WHERE mode = 'SIReadLock';
```

### Options

- A) No rows, because `SERIALIZABLE` in PostgreSQL takes predicate locks
  only at commit time, when it checks for conflicts with other writers
- B) One `tuple` lock per row that matched, because predicate locks cover
  just the two doctors whose rows the count actually returned to it
- C) One `page` lock for the index page on `shift`, because PostgreSQL builds
  a temporary index to hold the predicate for any unindexed search
- D) One `relation` lock on `doctors`, because a sequential scan reads the
  whole table and must lock all of it to catch any matching insert

### Answer

D

### Why

The docs: predicate locks "show up in the pg_locks system view with a mode of
SIReadLock," their granularity "will depend on the plan used by the query," and "A
sequential scan will always necessitate a relation-level predicate lock." The run
showed `relation | doctors | SIReadLock`.

### Why not

- A) SIRead locks are taken as data is read and often held past commit.
- B) Tuple locks come from index scans that touch specific rows.
- C) PostgreSQL does not build indexes for predicates; without one it locks the
  relation.

### Verified-output

```text
 locktype | relation |    mode    
----------+----------+------------
 relation | doctors  | SIReadLock
(1 row)
```

docker postgres:17 (PostgreSQL 17.11), psql

## data-intensive-L3-03-serializability-2pl-ssi-q09

```yaml
id: data-intensive-L3-03-serializability-2pl-ssi-q09
format: debug-snippet
difficulty: 4
tags: [ssi, false-positives, indexes]
source: https://www.postgresql.org/docs/17/transaction-iso.html
last-verified: 2026-09-26
status: verified
trap: true
```

### Stem

On PostgreSQL 17 at `SERIALIZABLE`, two transactions each count and update a
different shift of a 20,000-row `rota` table. They share no rows, yet T2 fails with
40001 every time. Which change stops the failures?

### Code

```sql
CREATE TABLE rota (id serial PRIMARY KEY, name text, on_call bool, shift int);
-- T1: SELECT count(*) FROM rota WHERE on_call AND shift = 1;
-- T2: SELECT count(*) FROM rota WHERE on_call AND shift = 20000;
-- T1: UPDATE rota SET on_call = false WHERE shift = 1;
-- T2: UPDATE rota SET on_call = false WHERE shift = 20000;
-- T1: COMMIT;  T2: COMMIT;   -- ERROR: could not serialize access ... (40001)
```

### Options

- A) Add `FOR UPDATE` to both counts, so that each transaction locks the rows
  it counted and the two can no longer raise a serialization error
- B) Raise `max_pred_locks_per_transaction`, so that PostgreSQL has room to
  track each transaction's reads at the row level instead of the table
- C) Create an index on `rota(shift)`, so the counts use index scans and take
  narrow predicate locks that miss the other transaction's rows
- D) Run T2 at `REPEATABLE READ` while T1 stays at `SERIALIZABLE`, so that only
  one of the two transactions takes part in the dependency tracking

### Answer

C

### Why

Without an index, each count is a sequential scan, which "will always necessitate a
relation-level predicate lock," so each update conflicts with the other's read and
SSI sees a dangerous structure: a false positive. With an index on `shift`, the run
showed page-level SIRead locks and both transactions committed.

### Why not

- A) Row locks do not change the relation-level SIRead locks that cause the abort.
- B) That helps when locks are promoted for lack of memory; a sequential scan
  locks the whole relation regardless.
- D) Mixing levels removes T2's protection, which trades the false positive for
  real anomalies.

### Verified-output

```text
no index ['relation'] ['T1 committed', 'T2 40001 could not serialize access due to read/write dependencies among transactions']
index ['page'] ['T1 committed', 'T2 committed']
```

docker postgres:17 (PostgreSQL 17.11), driven from python:3.12-slim with psycopg2

## data-intensive-L3-03-serializability-2pl-ssi-q10

```yaml
id: data-intensive-L3-03-serializability-2pl-ssi-q10
format: mcq
difficulty: 4
tags: [read-only-deferrable, safe-snapshots, reporting]
source: https://www.postgresql.org/docs/17/transaction-iso.html
last-verified: 2026-09-26
status: verified
```

### Stem

A nightly report runs for 40 minutes against a busy PostgreSQL 17 database whose
writers all use `SERIALIZABLE`. The report needs a consistent result. Why start it
with `SERIALIZABLE READ ONLY DEFERRABLE`?

### Options

- A) It makes the report read the latest committed rows statement by statement,
  so it sees current data and takes no predicate locks while it runs
- B) It may wait at the start for a safe snapshot, after which it runs with
  no predicate locks and cannot fail or cause serialization failures
- C) It lets the report acquire table locks lazily, so the writers keep
  running until the report reaches their table and briefly waits on them
- D) It defers the conflict checks until the report commits, so the report
  runs at full speed and is only aborted at the end if it saw an anomaly

### Answer

B

### Why

The docs: a deferrable read-only transaction "waits until it can acquire a snapshot
guaranteed to be free from such problems before starting to read any data," and
READ ONLY transactions that establish this "avoid taking any predicate locks." A
40-minute report would otherwise hold SIRead locks and risk failing, or making
writers fail, at the end. A test transaction showed 0 SIRead locks.

### Why not

- A) Statement-level snapshots are Read Committed; the report would be
  inconsistent.
- C) SSI takes no blocking table locks; the only wait is for the safe snapshot.
- D) Deferring the check to the end is exactly the risk this option removes.

## data-intensive-L3-03-serializability-2pl-ssi-q11

```yaml
id: data-intensive-L3-03-serializability-2pl-ssi-q11
format: cloze-config
difficulty: 3
tags: [read-only-deferrable, syntax, postgresql]
source: https://www.postgresql.org/docs/17/sql-set-transaction.html
last-verified: 2026-09-26
status: verified
```

### Stem

Fill in the keyword that makes this PostgreSQL 17 read-only serializable
transaction wait for a safe snapshot before it reads anything.

### Config

```sql
BEGIN ISOLATION LEVEL SERIALIZABLE READ ONLY ____;
SELECT sum(balance) FROM accounts;
COMMIT;
```

### Answer

`DEFERRABLE`

### Why

`DEFERRABLE` only has an effect when the transaction is also `SERIALIZABLE` and
`READ ONLY`. It trades a possible wait at the start for a run with no serialization
failures and no SIRead overhead, which suits long reports and backups.

## data-intensive-L3-03-serializability-2pl-ssi-q12

```yaml
id: data-intensive-L3-03-serializability-2pl-ssi-q12
format: what-breaks
difficulty: 3
tags: [ssi, side-effects, aborts]
source: https://www.postgresql.org/docs/17/transaction-iso.html
last-verified: 2026-09-26
status: verified
```

### Stem

A PostgreSQL 17 handler at `SERIALIZABLE` reads a seat's status, sees it free, and
emails "your seat is confirmed" before it inserts the booking and commits. Under
load, some commits fail with 40001 and are retried. What breaks?

### Scenario

```python
cur.execute("SELECT status FROM seats WHERE id = %s", (seat,))   # 'free'
send_email(user, "confirmed")
cur.execute("INSERT INTO bookings VALUES (%s, %s)", (seat, user))
conn.commit()   # sometimes: SerializationFailure (40001)
```

### Options

- A) Users get confirmation emails for seats they did not get: the read of
  `free` was not valid until commit, and the commit then failed
- B) Nothing breaks: at `SERIALIZABLE` every value a transaction reads stays
  valid as soon as it is read, so an email sent after the read is safe
- C) The retry sends the booking twice, because the failed transaction's
  insert was already committed when the serialization error was raised
- D) The email is held by PostgreSQL until the transaction commits, so any
  email from a failed attempt is discarded along with the transaction

### Answer

A

### Why

The docs: "it is important that any data read from a permanent user table not be
considered valid until the transaction which read it has successfully committed,"
except in deferrable read-only transactions. SSI aborts after the fact, so side
effects must wait until after `COMMIT` returns.

### Why not

- B) Only a deferrable read-only transaction gets that guarantee.
- C) A transaction that fails with 40001 is rolled back; its insert never commits.
- D) The database has no control over an email sent from application code.
