---
lesson: postgres-L2-05-isolation-levels
title: Transaction isolation levels
skill: postgres
track: architecture-config
level: L2
status: verified
version-pin: "PostgreSQL 16/17"
question-count: 12
updated: 2026-09-26
---

## postgres-L2-05-isolation-levels-q01

```yaml
id: postgres-L2-05-isolation-levels-q01
format: mcq
difficulty: 2
tags: [isolation-levels, defaults]
source: https://www.postgresql.org/docs/17/transaction-iso.html
last-verified: 2026-09-26
status: verified
```

### Stem

A transaction is started with a plain `BEGIN;` on a stock PostgreSQL install. At which isolation level does it run?

### Options

- A) SERIALIZABLE
- B) REPEATABLE READ
- C) READ COMMITTED
- D) READ UNCOMMITTED

### Answer

C

### Why

READ COMMITTED is PostgreSQL's default isolation level: each statement sees a snapshot of data committed before that statement began.

### Why not

- A) SERIALIZABLE is the SQL standard's *default* mandate, which PostgreSQL deliberately does not follow — a common exam-trap confusion.
- B) REPEATABLE READ must be requested explicitly (or via `default_transaction_isolation`).
- D) READ UNCOMMITTED can be requested but is not the default, and it does not behave as its name suggests anyway.

## postgres-L2-05-isolation-levels-q02

```yaml
id: postgres-L2-05-isolation-levels-q02
format: mcq
difficulty: 2
tags: [read-uncommitted, dirty-read]
source: https://www.postgresql.org/docs/17/transaction-iso.html
last-verified: 2026-09-26
status: verified
```

### Stem

A migration script runs `SET TRANSACTION ISOLATION LEVEL READ UNCOMMITTED;` hoping to see other sessions' uncommitted rows. What does it actually get?

### Options

- A) An error: PostgreSQL rejects READ UNCOMMITTED
- B) True dirty reads, as the SQL standard describes
- C) Dirty reads, but only for rows the same session wrote
- D) READ COMMITTED behavior — dirty reads are impossible in PostgreSQL

### Answer

D

### Why

PostgreSQL implements only three distinct behaviors for the four standard levels: READ UNCOMMITTED is accepted syntactically but behaves exactly like READ COMMITTED, because MVCC never exposes uncommitted data from other transactions.

### Why not

- A) The level name is valid syntax — it is mapped, not rejected.
- B) The standard *permits* dirty reads at this level; PostgreSQL's MVCC design simply never provides them.
- C) A session always sees its own uncommitted changes at every level; that is not a dirty read.

## postgres-L2-05-isolation-levels-q03

```yaml
id: postgres-L2-05-isolation-levels-q03
format: predict-output
difficulty: 2
tags: [defaults, show]
source: https://www.postgresql.org/docs/17/sql-set-transaction.html
last-verified: 2026-09-26
status: verified
```

### Stem

On a freshly initialized cluster with untouched configuration, what value does this print?

### Code

```sql
SHOW default_transaction_isolation;
```

### Answer

`read committed`

### Why

`default_transaction_isolation` controls the level every new transaction starts at, and ships as `read committed`. psql prints the setting's value in lowercase exactly as stored.

## postgres-L2-05-isolation-levels-q04

```yaml
id: postgres-L2-05-isolation-levels-q04
format: fill-blank
difficulty: 2
tags: [set-transaction, repeatable-read]
source: https://www.postgresql.org/docs/17/sql-set-transaction.html
last-verified: 2026-09-26
status: verified
```

### Stem

Complete the command so every SELECT in this transaction sees the same snapshot, even while other sessions commit changes.

### Code

```sql
BEGIN;
SET TRANSACTION ISOLATION LEVEL ____ READ;
-- several reports run here
COMMIT;
```

### Answer

`REPEATABLE` (accepted: `repeatable`)

### Why

REPEATABLE READ takes its snapshot at the transaction's first query and uses it for the whole transaction, so successive reads are mutually consistent. `SET TRANSACTION` must run before any query in the transaction.

## postgres-L2-05-isolation-levels-q05

```yaml
id: postgres-L2-05-isolation-levels-q05
format: mcq
difficulty: 2
tags: [non-repeatable-read, read-committed]
source: https://www.postgresql.org/docs/17/transaction-iso.html
last-verified: 2026-09-26
status: verified
```

### Stem

At READ COMMITTED, a transaction SELECTs a row, another session updates and commits that row, and the first transaction SELECTs it again and sees the new value. What is this anomaly called?

### Options

- A) Non-repeatable read
- B) Lost update
- C) Phantom read
- D) Dirty read

### Answer

A

### Why

A non-repeatable read is re-reading data and finding it modified by a transaction that committed in between — exactly what READ COMMITTED's per-statement snapshots allow.

### Why not

- B) A lost update is a write-write anomaly; this scenario has only one writer.
- C) A phantom is a change in *which rows match a search condition*, not a change to an already-read row.
- D) A dirty read would show *uncommitted* data; the other session had committed.

## postgres-L2-05-isolation-levels-q06

```yaml
id: postgres-L2-05-isolation-levels-q06
format: mcq
difficulty: 3
tags: [phantom-read, repeatable-read]
source: https://www.postgresql.org/docs/17/transaction-iso.html
last-verified: 2026-09-26
status: verified
```

### Stem

The SQL standard permits phantom reads at REPEATABLE READ. What does PostgreSQL's REPEATABLE READ actually do with phantoms?

### Options

- A) Prevents them — the transaction-wide snapshot means repeated searches see the same row set
- B) Allows them, matching the standard's anomaly table exactly — phantoms are permitted at this level
- C) Converts them into serialization failures
- D) Prevents them only for indexed searches

### Answer

A

### Why

PostgreSQL's REPEATABLE READ is implemented with a single snapshot for the whole transaction, which is stricter than the standard requires: phantom reads are not possible. The standard defines minimum guarantees; stricter behavior is permitted.

### Why not

- B) Assuming implementation matches the standard's anomaly table row-for-row is the classic mistake this level invites.
- C) Serialization failures at this level come from write conflicts, not from repeated reads.
- D) Snapshot visibility has nothing to do with index usage.

## postgres-L2-05-isolation-levels-q07

```yaml
id: postgres-L2-05-isolation-levels-q07
format: what-breaks
difficulty: 3
tags: [serializable, retry, 40001]
source: https://www.postgresql.org/docs/17/transaction-iso.html
last-verified: 2026-09-26
status: verified
```

### Stem

A team switches its order-processing service to SERIALIZABLE for correctness but changes nothing else. Load testing with concurrent writers begins. What breaks?

### Scenario

`default_transaction_isolation = 'serializable'` deployed; application code has no transaction retry logic.

### Options

- A) Nothing — SERIALIZABLE only affects read-only queries
- B) Transactions intermittently abort with serialization failures (SQLSTATE 40001) that surface to users as errors
- C) Throughput collapses because SERIALIZABLE serializes concurrent writers behind full-table locks on every table they touch
- D) Deadlocks replace all other error types

### Answer

B

### Why

Serializable Snapshot Isolation aborts transactions whose interleaving cannot be reconciled with any serial order, raising SQLSTATE 40001. The documentation is explicit that applications using SERIALIZABLE (and REPEATABLE READ) must be prepared to retry such transactions; without retry logic, correct-but-unlucky transactions become user-visible failures.

### Why not

- A) Read-write and write-write interleavings are exactly what it polices; writers are most affected.
- C) SSI uses predicate locking for conflict *detection*, not blocking table locks; it adds monitoring overhead, not full-table blocking.
- D) Deadlocks remain possible but SSI's signature failure is the serialization abort, which is not a deadlock.

## postgres-L2-05-isolation-levels-q08

```yaml
id: postgres-L2-05-isolation-levels-q08
format: debug-snippet
difficulty: 3
tags: [40001, retry, error-handling]
source: https://www.postgresql.org/docs/17/transaction-iso.html
last-verified: 2026-09-26
status: verified
```

### Stem

This retry wrapper still lets intermittent failures through when the app runs at REPEATABLE READ under concurrent updates. What is wrong?

### Code

```python
def run_tx(conn, work):
    for attempt in range(3):
        try:
            with conn.transaction():
                return work(conn)
        except DeadlockDetected as e:   # SQLSTATE 40P01
            last_error = e
            continue
    raise last_error
```

### Options

- A) The transaction must be reopened at READ COMMITTED for the retry
- B) `continue` skips the rollback, so the session stays in an aborted state and every later attempt fails immediately
- C) Three attempts is too few; PostgreSQL requires at least five
- D) It retries only deadlocks; serialization failures (SQLSTATE 40001) must be caught and retried too

### Answer

D

### Why

REPEATABLE READ aborts update conflicts with `could not serialize access due to concurrent update` — SQLSTATE 40001, a different error class from deadlock (40P01). The documented contract for both stricter levels is: catch serialization failures and retry the whole transaction; a handler that only catches deadlocks misses them.

### Why not

- A) Retrying at the same level is correct and normal; a fresh attempt gets a fresh snapshot.
- B) Leaving the `with` block via an exception rolls the transaction back; session state is fine.
- C) No retry count is mandated; the missing error class is the bug.

## postgres-L2-05-isolation-levels-q09

```yaml
id: postgres-L2-05-isolation-levels-q09
format: cloze-config
difficulty: 2
tags: [default-transaction-isolation, configuration]
source: https://www.postgresql.org/docs/17/sql-set-transaction.html
last-verified: 2026-09-26
status: verified
```

### Stem

Complete the postgresql.conf line so all transactions default to the level that guarantees a single transaction-wide snapshot without full serializability checking.

### Config

```conf
default_transaction_isolation = '____'
```

### Answer

`repeatable read`

### Why

`default_transaction_isolation` sets the level new transactions start with; `'repeatable read'` gives every transaction one consistent snapshot while avoiding SERIALIZABLE's predicate-lock monitoring and higher abort rate.

## postgres-L2-05-isolation-levels-q10

```yaml
id: postgres-L2-05-isolation-levels-q10
format: mcq
difficulty: 3
tags: [read-committed, snapshots]
source: https://www.postgresql.org/docs/17/transaction-iso.html
last-verified: 2026-09-26
status: verified
```

### Stem

What is the snapshot granularity difference between READ COMMITTED and REPEATABLE READ?

### Options

- A) Both levels take their snapshot when BEGIN executes; REPEATABLE READ then refuses to see any commit that lands after that point for the rest of the transaction
- B) READ COMMITTED snapshots per transaction; REPEATABLE READ per statement
- C) READ COMMITTED takes a new snapshot per statement; REPEATABLE READ keeps one snapshot from its first query for the whole transaction
- D) Both snapshot per statement; REPEATABLE READ additionally locks read rows

### Answer

C

### Why

Under READ COMMITTED each statement sees everything committed before *that statement* started, so two identical SELECTs can differ. REPEATABLE READ fixes its snapshot at the first non-transaction-control statement and reuses it, making reads mutually consistent.

### Why not

- A) The snapshot is taken at the first query, not at BEGIN — a subtle but sometimes load-bearing distinction.
- B) Exactly inverted — the granularities are swapped.
- D) REPEATABLE READ is implemented with snapshots, not read locks; readers never block writers.

## postgres-L2-05-isolation-levels-q11

```yaml
id: postgres-L2-05-isolation-levels-q11
format: predict-output
difficulty: 3
tags: [repeatable-read, snapshots]
source: https://www.postgresql.org/docs/17/transaction-iso.html
last-verified: 2026-09-26
status: verified
```

### Stem

`accounts` has 5 rows. Two sessions interleave as annotated. What count does Session A's second SELECT print?

### Code

```sql
-- Session A
BEGIN ISOLATION LEVEL REPEATABLE READ;
SELECT count(*) FROM accounts;   -- prints 5

-- Session B
INSERT INTO accounts VALUES (6, 'new');
COMMIT;                          -- succeeds

-- Session A
SELECT count(*) FROM accounts;   -- prints ?
```

### Answer

`5`

### Why

Session A's snapshot was fixed at its first query; rows committed afterward by other transactions are invisible for the rest of A's transaction. At READ COMMITTED the second SELECT would print 6.

## postgres-L2-05-isolation-levels-q12

```yaml
id: postgres-L2-05-isolation-levels-q12
format: order-steps
difficulty: 3
tags: [serializable, retry, transaction-pattern]
source: https://www.postgresql.org/docs/17/transaction-iso.html
last-verified: 2026-09-26
status: verified
```

### Stem

Order the steps of a correct client-side loop for running business logic at SERIALIZABLE.

### Steps

- A) COMMIT
- B) Run the transaction's reads and writes
- C) On SQLSTATE 40001, roll back and start over from the beginning
- D) BEGIN ISOLATION LEVEL SERIALIZABLE
- E) Return the result once COMMIT succeeds

### Answer

D, B, A, C, E

### Why

The whole transaction — not just the failed statement — must be retried after a serialization failure, because the retry needs a fresh snapshot and a fresh predicate-lock context. Note that even the COMMIT itself can raise 40001 under SSI, which is why the retry check follows the commit attempt.
