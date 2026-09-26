---
lesson: data-intensive-L1-05-acid-guarantees
title: What ACID actually promises
skill: data-intensive
track: transactions
level: L1
status: verified
version-pin: "DDIA 2nd ed. (O'Reilly, March 2026)"
question-count: 12
updated: 2026-09-26
---

## data-intensive-L1-05-acid-guarantees-q01

```yaml
id: data-intensive-L1-05-acid-guarantees-q01
format: mcq
difficulty: 1
tags: [atomicity, abort, all-or-nothing]
source: https://www.postgresql.org/docs/17/tutorial-transactions.html
last-verified: 2026-09-26
status: verified
```

### Stem

What does the "A" (atomicity) in ACID guarantee about a transaction that fails
partway through?

### Options

- A) Its statements run one at a time with no other transaction running
  alongside, so no partial state is ever visible to other clients
- B) Each of its individual writes is applied as a single indivisible disk
  write, so that no one row can ever be left half-updated on disk
- C) None of its writes take effect: the database discards everything it did,
  so the client can safely retry the whole transaction
- D) The writes that succeeded before the failure are kept, and the client
  is told which statement failed so it can resume from that point

### Answer

C

### Why

PostgreSQL's tutorial: a transaction bundles steps into "a single,
all-or-nothing operation," and "if some failure occurs that prevents the
transaction from completing, then none of the steps affect the database at
all." Atomicity is about abortability on failure, not about concurrency;
that is isolation's job.

### Why not

- A) This describes isolation (serial execution), a separate letter of ACID.
- B) Torn-write protection is a storage concern handled by the WAL; atomicity
  is about groups of writes.
- D) Keeping partial work is exactly what atomicity rules out.

## data-intensive-L1-05-acid-guarantees-q02

```yaml
id: data-intensive-L1-05-acid-guarantees-q02
format: predict-output
difficulty: 2
tags: [atomicity, aborted-transaction, commit]
source: https://www.postgresql.org/docs/17/tutorial-transactions.html
last-verified: 2026-09-26
status: verified
trap: true
```

### Stem

In `psql` on PostgreSQL 17, `items` has a primary key on `id` and starts empty.
What does the server reply to the final `COMMIT`?

### Code

```sql
BEGIN;
INSERT INTO items VALUES (1);
INSERT INTO items VALUES (1);   -- ERROR: duplicate key value
COMMIT;
```

### Answer

`ROLLBACK`

### Why

The error puts the transaction in an aborted state. A `COMMIT` cannot turn an
aborted transaction into a committed one, so PostgreSQL rolls it back and says
so; a following `SELECT count(*) FROM items` returns `0`. The first, valid
insert is discarded with the rest: all or nothing.

### Verified-output

```text
BEGIN
INSERT 0 1
ERROR:  duplicate key value violates unique constraint "items_pkey"
DETAIL:  Key (id)=(1) already exists.
ROLLBACK
```

docker postgres:17 (PostgreSQL 17.11)

## data-intensive-L1-05-acid-guarantees-q03

```yaml
id: data-intensive-L1-05-acid-guarantees-q03
format: predict-output
difficulty: 2
tags: [dirty-write, row-locks, read-committed]
source: https://www.postgresql.org/docs/17/transaction-iso.html
last-verified: 2026-09-26
status: verified
```

### Stem

On PostgreSQL 17 at the default Read Committed, session A has updated a row and
not committed. Session B, with a 2-second lock timeout, updates the same row.
What does B get?

### Code

```sql
-- session A
BEGIN;
UPDATE acct SET balance = 400 WHERE id = 1;
-- session B
SET lock_timeout = '2s';
UPDATE acct SET balance = 300 WHERE id = 1;
```

### Answer

`ERROR: canceling statement due to lock timeout` (SQLSTATE 55P03)

### Why

B may not overwrite A's uncommitted value, which would be a dirty write; "the
would-be updater will wait for the first updating transaction to commit or roll
back." Without the timeout B would simply wait for A. Row locks held until
commit are how even the weakest PostgreSQL level prevents dirty writes.

### Verified-output

```text
SET
ERROR:  canceling statement due to lock timeout
CONTEXT:  while updating tuple (0,3) in relation "acct"
```

docker postgres:17 (PostgreSQL 17.11), session B

## data-intensive-L1-05-acid-guarantees-q04

```yaml
id: data-intensive-L1-05-acid-guarantees-q04
format: mcq
difficulty: 2
tags: [dirty-write, isolation, anomalies]
source: https://arxiv.org/abs/cs/0701157
last-verified: 2026-09-26
status: verified
```

### Stem

"A Critique of ANSI SQL Isolation Levels" argues every isolation level must
forbid dirty writes (P0). What is a dirty write?

### Options

- A) Transaction T2 overwrites a value that T1 has written but not yet
  committed or rolled back, so a later rollback leaves no right answer
- B) Transaction T2 reads a value that T1 has written but not yet committed,
  and then goes on to use that value in its own calculations
- C) Two transactions read the same value, and both then write new values
  computed from it, so one of the two updates is silently lost
- D) A write reaches the page cache but not the disk before a crash, so the
  database later reads back a stale version of the written value

### Answer

A

### Why

The paper defines P0 as "Transaction T1 modifies a data item. Another
transaction T2 then further modifies that data item before T1 performs a
COMMIT or ROLLBACK. If T1 or T2 then performs a ROLLBACK, it is unclear what
the correct data value should be." Without preventing it, rollback itself
stops being well defined.

### Why not

- B) That is a dirty read (P1): reading uncommitted data, not overwriting it.
- C) That is a lost update (P4), which involves committed writes based on a
  stale read.
- D) That is a durability failure; "dirty" in isolation refers to uncommitted
  data, not unflushed pages.

## data-intensive-L1-05-acid-guarantees-q05

```yaml
id: data-intensive-L1-05-acid-guarantees-q05
format: what-breaks
difficulty: 2
tags: [dirty-read, aborted-transactions, reports]
source: https://www.postgresql.org/docs/17/transaction-iso.html
last-verified: 2026-09-26
status: verified
```

### Stem

A database that really allows dirty reads runs a nightly report while a
transfer transaction is mid-flight. The transfer then hits an error and rolls
back. What breaks?

### Scenario

The transfer had already debited account A by 500 and was about to credit
account B when it failed.

### Options

- A) The report blocks until the transfer finishes, because dirty reads force
  readers to wait on every row that has an uncommitted change
- B) The report sees the credit to B but not the debit to A, because dirty
  reads show uncommitted writes in reverse order
- C) The report fails with a serialization error, since the database cannot
  let a read depend on a transaction that later aborts
- D) The report counts A's debit, a value that was not committed, so its
  totals include money that left A and did not arrive anywhere

### Answer

D

### Why

PostgreSQL's docs define a dirty read as "a transaction reads data written by
a concurrent uncommitted transaction." Once that transaction rolls back, the
report has used a state that never existed. Preventing this is the minimum any
isolation level above read uncommitted provides.

### Why not

- A) Waiting on uncommitted rows is how some systems prevent dirty reads,
  not a consequence of allowing them.
- B) The credit was never written; the report can only see writes that
  actually happened, in the order they happened.
- C) Aborting readers on a dirty dependency is what stricter levels do; a
  level that allows dirty reads does not check.

## data-intensive-L1-05-acid-guarantees-q06

```yaml
id: data-intensive-L1-05-acid-guarantees-q06
format: what-breaks
difficulty: 2
tags: [durability, write-cache, power-loss]
source: https://www.postgresql.org/docs/17/wal-reliability.html
last-verified: 2026-09-26
status: verified
```

### Stem

A PostgreSQL 17 server with `fsync = on` and `synchronous_commit = on` stores its
WAL on a consumer SSD with a volatile write-back cache and no power-loss
protection. The building loses power. What can break?

### Scenario

The OS reported every WAL flush as complete before each commit was acknowledged.

### Options

- A) Nothing: `fsync = on` means every acknowledged commit is on stable
  media, whatever caching the drive itself does after the flush request
- B) Acknowledged commits can be lost, or worse: the drive's cache "will lose
  its contents in a power failure" although the OS saw the write succeed
- C) Only transactions still running at the moment of the outage are lost,
  which is exactly what the atomicity guarantee already promises in any case
- D) The server refuses to start until the SSD's cache is rebuilt, since
  PostgreSQL detects that the cache was emptied and pauses recovery

### Answer

B

### Why

Durability is only as good as the weakest layer that claims a write is safe.
PostgreSQL's reliability docs: write-back caches "can be a reliability hazard
because the memory in the disk controller cache is volatile," and "many
solid-state drives (SSD) also have volatile write-back caches." A commit
acknowledged from such a cache was never really durable.

### Why not

- A) `fsync` asks the OS to flush; a drive that acknowledges from volatile
  cache defeats it.
- C) The risk extends to acknowledged commits, which is exactly what makes it
  a durability failure.
- D) PostgreSQL cannot see inside the drive's cache; it recovers from
  whatever the disk actually holds.

## data-intensive-L1-05-acid-guarantees-q07

```yaml
id: data-intensive-L1-05-acid-guarantees-q07
format: what-breaks
difficulty: 2
tags: [durability, asynchronous-commit, data-loss]
source: https://www.postgresql.org/docs/17/wal-async-commit.html
last-verified: 2026-09-26
status: verified
```

### Stem

A team sets `synchronous_commit = off` on PostgreSQL 17 to cut commit latency.
The server then crashes under load. What breaks?

### Scenario

`fsync` is left `on`. The client code treats every acknowledged commit as
permanent.

### Options

- A) The database may come back corrupted, with some tables holding half of a
  transaction's writes, so it has to be restored from a backup
- B) The last few acknowledged transactions may be lost, but the database
  recovers to a consistent state without any half-applied work
- C) Nothing is lost, because the WAL writer flushes each commit record to
  disk before the next transaction is allowed to begin running
- D) Only uncommitted transactions are lost, which is the same result as with
  `synchronous_commit = on` for this workload and crash

### Answer

B

### Why

The docs: the server "returns success as soon as the transaction is logically
completed, before the WAL records it generated have actually made their way to
disk," so "the most recent transactions may be lost." But "the risk ... is of
data loss, not data corruption"; transactions replay in commit order. The
window is at most three times `wal_writer_delay`.

### Why not

- A) Corruption is the risk of `fsync = off`, not of asynchronous commit.
- C) Not waiting for that flush is the entire point of the setting.
- D) Acknowledged commits are exactly what can be lost, which is the
  surprise for client code that trusts the acknowledgement.

## data-intensive-L1-05-acid-guarantees-q08

```yaml
id: data-intensive-L1-05-acid-guarantees-q08
format: what-breaks
difficulty: 2
tags: [multi-object-transactions, denormalization, atomicity]
source: https://www.postgresql.org/docs/17/tutorial-transactions.html
last-verified: 2026-09-26
status: verified
```

### Stem

An inbox service inserts a message row and then, as a separate autocommit
statement, increments `unread_count` on the user row. What breaks?

### Scenario

The service process sometimes crashes or loses its connection between the two
statements.

### Options

- A) Nothing lasting: the database notices the two related writes and rolls
  back the first one as soon as it sees that the second did not arrive
- B) The counter is incremented twice for some messages, since the insert is
  retried automatically after the service loses its connection
- C) Some users end up with a message that the counter does not include, and
  the counter stays wrong until something rebuilds it from scratch
- D) The message insert blocks, because the database holds it back until the
  related counter update is committed by the same client session

### Answer

C

### Why

Each autocommit statement is its own transaction, so a crash between them
leaves the first committed and the second never run. Wrapping both in one
`BEGIN ... COMMIT` gives the all-or-nothing guarantee: "if some failure occurs
that prevents the transaction from completing, then none of the steps affect
the database at all."

### Why not

- A) The database has no idea the two statements belong together unless they
  share a transaction.
- B) Nothing retries the insert automatically; the failure mode is a missing
  increment, not a doubled one.
- D) Separate transactions never wait on each other's future statements.

## data-intensive-L1-05-acid-guarantees-q09

```yaml
id: data-intensive-L1-05-acid-guarantees-q09
format: mcq
difficulty: 2
tags: [isolation, serializability, definitions]
source: https://www.postgresql.org/docs/17/transaction-iso.html
last-verified: 2026-09-26
status: verified
```

### Stem

In its strongest, textbook sense, what does the "I" (isolation) in ACID
promise about concurrent transactions?

### Options

- A) Each transaction sees the most recent committed value of every row at the
  moment it reads it, whichever replica ends up serving the read
- B) Transactions do not wait for one another, since each one works on its own
  private copy of the data and merges it back in at commit time
- C) Each transaction is guaranteed to finish, since the database resolves
  conflicts by delaying rather than aborting the transactions involved
- D) The result is as if the transactions had run one after another, serially,
  even though the database actually ran them concurrently

### Answer

D

### Why

That is serializability; PostgreSQL's Serializable level "emulates serial
transaction execution for all committed transactions; as if transactions had
been executed one after another, serially, rather than concurrently." Most
databases, PostgreSQL included, default to a weaker level, so "isolated" in
practice usually means much less.

### Why not

- A) A recency guarantee across replicas is linearizability, a different
  property from isolation.
- B) Private copies merged at commit describe one implementation idea
  (optimistic concurrency); the guarantee is about results, and waiting may
  still happen.
- C) Serializable systems commonly abort transactions to preserve the
  guarantee, as PostgreSQL does with error 40001.

## data-intensive-L1-05-acid-guarantees-q10

```yaml
id: data-intensive-L1-05-acid-guarantees-q10
format: cloze-config
difficulty: 2
tags: [synchronous-commit, durability, latency]
source: https://www.postgresql.org/docs/17/wal-async-commit.html
last-verified: 2026-09-26
status: verified
```

### Stem

One bulk-import session on PostgreSQL 17 may lose its last few commits in a
crash, in exchange for faster commits. Fill in the value.

### Config

```sql
SET synchronous_commit = ____;
```

### Answer

`off`

### Why

With `synchronous_commit = off`, the commit returns before its WAL is flushed.
It can be set per session or per transaction, so a team can trade durability
for latency only where losing the most recent writes is acceptable, and never
risks corruption the way `fsync = off` would.

## data-intensive-L1-05-acid-guarantees-q11

```yaml
id: data-intensive-L1-05-acid-guarantees-q11
format: mcq
difficulty: 2
tags: [read-committed, dirty-reads, dirty-writes]
source: https://www.postgresql.org/docs/17/transaction-iso.html
last-verified: 2026-09-26
status: verified
```

### Stem

Under PostgreSQL 17's Read Committed, which two problems are ruled out?

### Options

- A) Reading data another transaction has not committed, and overwriting a row
  another transaction has changed but not yet committed
- B) Reading a row twice and seeing two different committed values, and a new
  matching row appearing when the same query is run again
- C) Two transactions each reading a value and writing an update based on it,
  and two transactions each changing a different row
- D) Read-only queries ever waiting on writers, and writers ever waiting on
  another writer that has updated the same row first

### Answer

A

### Why

A Read Committed `SELECT` "never sees either uncommitted data," which rules out
dirty reads; and when a row was updated by an uncommitted transaction, "the
would-be updater will wait for the first updating transaction to commit or roll
back," which rules out dirty writes. Everything stronger is left to higher
levels.

### Why not

- B) Non-repeatable reads and phantoms are both possible under Read Committed.
- C) Lost updates and write skew are both possible under Read Committed.
- D) The second half is false: writers do wait on other writers of the same
  row; that wait is how dirty writes are prevented.

## data-intensive-L1-05-acid-guarantees-q12

```yaml
id: data-intensive-L1-05-acid-guarantees-q12
format: debug-snippet
difficulty: 2
tags: [retries, unknown-commit-outcome, idempotence]
source: https://www.postgresql.org/docs/17/functions-info.html
last-verified: 2026-09-26
status: verified
```

### Stem

This payment writer sometimes records a payment twice. Logs show each duplicate
follows a connection drop during `COMMIT`. Which change fixes it on
PostgreSQL 17?

### Code

```python
for attempt in range(3):
    try:
        cur.execute("INSERT INTO payments (order_id, amount) VALUES (%s, %s)",
                    (order_id, amount))
        conn.commit()
        break
    except psycopg2.OperationalError:
        conn = reconnect(); cur = conn.cursor()     # then retry
```

### Options

- A) Retry only after a short sleep, since a dropped connection means the
  server rolled back the transaction, and it just needs time to finish doing
  that
- B) Move `conn.commit()` outside the `try`, since an error raised by the
  commit call itself can safely be ignored once the insert has already run
- C) Wrap the insert in a `SAVEPOINT`, since rolling back to it after the
  drop undoes the half-sent commit and makes the retry run exactly once
- D) Save `pg_current_xact_id()` before committing and, after reconnecting,
  check `pg_xact_status()` for it; retry only if it reports `aborted`

### Answer

D

### Why

When the connection drops during `COMMIT`, the client cannot know whether the
commit happened. PostgreSQL's docs suggest `pg_xact_status` for exactly this:
"to determine whether their transaction committed or aborted after the
application and database server become disconnected while a COMMIT is in
progress." Retrying blindly turns "maybe committed" into "committed twice." A
unique key on `order_id` is the other standard guard.

### Why not

- A) A drop during `COMMIT` does not mean rollback; the commit may have
  completed before the connection failed.
- B) Ignoring the error keeps the uncertainty and skips the retry that is
  needed when the commit really failed.
- C) Savepoints live inside the transaction on the old connection, which is
  gone after the drop.
