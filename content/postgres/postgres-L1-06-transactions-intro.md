---
lesson: postgres-L1-06-transactions-intro
title: Transactions intro
skill: postgres
track: architecture-config
level: L1
status: verified
version-pin: "PostgreSQL 16/17"
question-count: 12
updated: 2026-09-26
---

## postgres-L1-06-transactions-intro-q01

```yaml
id: postgres-L1-06-transactions-intro-q01
format: mcq
difficulty: 1
tags: [transactions, atomicity]
source: https://www.postgresql.org/docs/17/tutorial-transactions.html
last-verified: 2026-09-26
status: verified
```

### Stem

Inside a `BEGIN ... COMMIT` block you have run three UPDATEs, then issue `ROLLBACK`. What is the state of the database afterwards?

### Options

- A) All three updates are cancelled — as if the transaction never ran
- B) The first two updates persist; only the last is undone
- C) The updates persist unless another session was reading the table
- D) The updates persist but stay invisible to other sessions

### Answer

A

### Why

Transactions are atomic: from the point of view of other transactions the work either happens completely or not at all, and issuing `ROLLBACK` instead of `COMMIT` cancels all updates made so far in the transaction.

### Why not

- B) Partial undo exists only via savepoints (`ROLLBACK TO`); plain ROLLBACK is all-or-nothing.
- C) Concurrent readers never change rollback semantics.
- D) Uncommitted-but-kept is not a state PostgreSQL has; rollback discards the changes entirely.

## postgres-L1-06-transactions-intro-q02

```yaml
id: postgres-L1-06-transactions-intro-q02
format: mcq
difficulty: 2
tags: [autocommit, implicit-transaction]
source: https://www.postgresql.org/docs/17/tutorial-transactions.html
last-verified: 2026-09-26
status: verified
```

### Stem

You run a single `UPDATE` with no `BEGIN` before it. How does PostgreSQL execute it transactionally?

### Options

- A) Outside any transaction, so it cannot be rolled back by the server either
- B) It joins whatever transaction the previous statement started
- C) It stays uncommitted until you issue an explicit COMMIT later
- D) With an implicit BEGIN and (if successful) COMMIT wrapped around the statement

### Answer

D

### Why

PostgreSQL treats every SQL statement as executed within a transaction: without an explicit BEGIN, each individual statement gets an implicit BEGIN and, if it succeeds, an implicit COMMIT — this is the autocommit behavior.

### Why not

- A) Nothing runs outside a transaction in PostgreSQL; even single statements are atomic.
- B) A completed statement's implicit transaction is closed; statements do not silently chain.
- C) That would be autocommit *off* (a psql/driver-side feature); the server default commits immediately.

## postgres-L1-06-transactions-intro-q03

```yaml
id: postgres-L1-06-transactions-intro-q03
format: fill-blank
difficulty: 1
tags: [savepoints, transactions]
source: https://www.postgresql.org/docs/17/tutorial-transactions.html
last-verified: 2026-09-26
status: verified
```

### Stem

Fill the blank so the second UPDATE can later be undone without abandoning the whole transaction.

### Code

```sql
BEGIN;
UPDATE accounts SET balance = balance - 100.00 WHERE name = 'Alice';
____ my_savepoint;
UPDATE accounts SET balance = balance + 100.00 WHERE name = 'Bob';
ROLLBACK TO my_savepoint;
COMMIT;
```

### Answer

`SAVEPOINT` (accepted: `savepoint`)

### Why

`SAVEPOINT name` marks a point inside a transaction; `ROLLBACK TO name` discards only the changes made after that mark while keeping the transaction (and earlier changes) alive.

## postgres-L1-06-transactions-intro-q04

```yaml
id: postgres-L1-06-transactions-intro-q04
format: mcq
difficulty: 2
tags: [savepoints, rollback-to]
source: https://www.postgresql.org/docs/17/tutorial-transactions.html
last-verified: 2026-09-26
status: verified
```

### Stem

After executing `ROLLBACK TO my_savepoint`, what is the status of `my_savepoint` itself?

### Options

- A) It is released, but only after the next successful statement
- B) It converts into a new implicit savepoint at the current position
- C) It remains defined, so you can roll back to it again
- D) It is consumed — a second ROLLBACK TO it raises an error

### Answer

C

### Why

The docs state that after rolling back to a savepoint, "it continues to be defined, so you can roll back to it several times" — useful for retry loops within a transaction. Only `RELEASE SAVEPOINT` (or transaction end) removes it.

### Why not

- A) Release is never automatic per-statement; it is explicit or at transaction end.
- B) The savepoint stays at its original position; no repositioning happens.
- D) Consumed-on-use is how some other databases behave; PostgreSQL keeps the savepoint.

## postgres-L1-06-transactions-intro-q05

```yaml
id: postgres-L1-06-transactions-intro-q05
format: predict-output
difficulty: 2
tags: [savepoints, rollback-to]
source: https://www.postgresql.org/docs/17/tutorial-transactions.html
last-verified: 2026-09-26
status: verified
```

### Stem

Alice's balance starts at 500. What is it after this block commits?

### Code

```sql
BEGIN;
UPDATE accounts SET balance = balance - 100 WHERE name = 'Alice';
SAVEPOINT sp;
UPDATE accounts SET balance = balance - 100 WHERE name = 'Alice';
ROLLBACK TO sp;
COMMIT;
```

### Options

- A) 400
- B) 300
- C) 500
- D) The COMMIT fails because a rollback occurred in the block

### Answer

A

### Why

`ROLLBACK TO sp` undoes only work done *after* the savepoint — the second debit — while the first debit (before the savepoint) survives and is committed: 500 − 100 = 400.

### Why not

- B) 300 ignores the rollback entirely; the second debit was discarded.
- C) 500 assumes ROLLBACK TO undid the whole transaction; that is plain ROLLBACK's job.
- D) Partial rollback leaves the transaction healthy; COMMIT proceeds normally.

## postgres-L1-06-transactions-intro-q06

```yaml
id: postgres-L1-06-transactions-intro-q06
format: mcq
difficulty: 2
tags: [visibility, isolation]
source: https://www.postgresql.org/docs/17/tutorial-transactions.html
last-verified: 2026-09-26
status: verified
```

### Stem

Transaction A has executed several updates but not yet committed. What can a concurrent transaction B see of A's work?

### Options

- A) Each update becomes visible to B as soon as A executes it
- B) Nothing — A's updates become visible to B only when A commits, all at once
- C) B blocks on any table A has touched until A commits, then reads the new versions
- D) B sees A's updates only on tables B has not yet read

### Answer

B

### Why

Updates made by an open transaction are invisible to other transactions until it completes, "whereupon all the updates become visible simultaneously" — atomic visibility is half of what transactions guarantee.

### Why not

- A) Reading uncommitted data (dirty reads) is impossible in PostgreSQL at any isolation level.
- C) MVCC means readers do not block on writers; B simply sees the old versions.
- D) Visibility rules are uniform; reading order does not create exceptions.

## postgres-L1-06-transactions-intro-q07

```yaml
id: postgres-L1-06-transactions-intro-q07
format: command-recall
difficulty: 1
tags: [rollback, transactions]
source: https://www.postgresql.org/docs/17/tutorial-transactions.html
last-verified: 2026-09-26
status: verified
```

### Stem

You are inside a transaction block and want to discard every change made since `BEGIN`. Which command do you run?

### Answer

`ROLLBACK;` (accepted: `ABORT;`)

### Why

`ROLLBACK` cancels all updates made in the current transaction and ends the block; `ABORT` is its synonym.

## postgres-L1-06-transactions-intro-q08

```yaml
id: postgres-L1-06-transactions-intro-q08
format: what-breaks
difficulty: 2
tags: [visibility, uncommitted-data]
source: https://www.postgresql.org/docs/17/tutorial-transactions.html
last-verified: 2026-09-26
status: verified
```

### Stem

A nightly batch job opens one transaction, inserts rows for an hour, then commits at the end. Meanwhile an operator keeps refreshing a dashboard query and reports "the job is inserting nothing". What is actually happening?

### Scenario

Dashboard queries run in their own (separate) transactions while the batch transaction is still open.

### Options

- A) The inserts are failing silently and rolling back row by row
- B) The job's inserts are invisible to other transactions until its single big commit
- C) The dashboard's connection is stuck on a stale snapshot from before the job started
- D) The dashboard is blocked by the job's locks and shows cached data

### Answer

B

### Why

An open transaction's changes are invisible to every other transaction until commit, then appear simultaneously — so an hour-long single transaction looks like "nothing happening, then everything at once" from outside. Committing in batches is the usual fix for progress visibility.

### Why not

- A) Failed inserts would abort the batch transaction loudly, not silently skip rows.
- C) Each new dashboard query takes a fresh snapshot (Read Committed); staleness across queries is not the mechanism.
- D) MVCC readers are not blocked by writers; the query runs fine and correctly sees no committed rows.

## postgres-L1-06-transactions-intro-q09

```yaml
id: postgres-L1-06-transactions-intro-q09
format: mcq
difficulty: 2
tags: [commit, warnings]
source: https://www.postgresql.org/docs/17/sql-commit.html
last-verified: 2026-09-26
status: verified
```

### Stem

You issue `COMMIT` when no transaction block is open. What happens?

### Options

- A) It silently starts and commits an empty transaction, with no message
- B) It commits the most recent autocommitted statement a second time
- C) It raises an error and terminates the session
- D) It does no harm but provokes a warning message

### Answer

D

### Why

The COMMIT reference states that issuing COMMIT when not inside a transaction does no harm but provokes a warning (`WARNING: there is no transaction in progress`). Only `COMMIT AND CHAIN` outside a transaction is an outright error.

### Why not

- A) A warning *is* emitted — that is the documented, observable behavior.
- B) Committed work is final; nothing can be "re-committed".
- C) Neither an error nor a disconnect occurs for a bare COMMIT.

## postgres-L1-06-transactions-intro-q10

```yaml
id: postgres-L1-06-transactions-intro-q10
format: debug-snippet
difficulty: 2
tags: [savepoints, rollback-to]
source: https://www.postgresql.org/docs/17/tutorial-transactions.html
last-verified: 2026-09-26
status: verified
```

### Stem

The intent: keep Alice's debit, discard only Bob's credit, then commit. Instead, *all* changes are lost and the final COMMIT emits a "no transaction in progress" warning. What is the fix?

### Code

```sql
BEGIN;
UPDATE accounts SET balance = balance - 100 WHERE name = 'Alice';
SAVEPOINT sp;
UPDATE accounts SET balance = balance + 100 WHERE name = 'Bob';
ROLLBACK;          -- meant to undo only Bob's credit
COMMIT;
```

### Options

- A) Move the SAVEPOINT above Alice's update
- B) Replace `COMMIT` with `COMMIT AND CHAIN`
- C) Replace `ROLLBACK` with `ROLLBACK TO sp`
- D) Replace `ROLLBACK` with `RELEASE SAVEPOINT sp`

### Answer

C

### Why

Plain `ROLLBACK` aborts the entire transaction (losing Alice's debit and ending the block, which is why the trailing COMMIT warns); `ROLLBACK TO sp` undoes only the work after the savepoint and leaves the transaction open to commit.

### Why not

- A) Moving the savepoint changes what would be undone but the full ROLLBACK still kills everything.
- B) AND CHAIN affects what happens after completion; it cannot resurrect a rolled-back transaction.
- D) RELEASE destroys the savepoint but *keeps* Bob's credit — the opposite of undoing it.

## postgres-L1-06-transactions-intro-q11

```yaml
id: postgres-L1-06-transactions-intro-q11
format: order-steps
difficulty: 1
tags: [transactions, transfer-pattern]
source: https://www.postgresql.org/docs/17/tutorial-transactions.html
last-verified: 2026-09-26
status: verified
```

### Stem

Order the statements to transfer $100 from Alice to Bob safely, so a crash mid-way can never leave the money half-moved.

### Steps

- A) `UPDATE accounts SET balance = balance - 100 WHERE name = 'Alice';`
- B) `COMMIT;`
- C) `BEGIN;`
- D) `SELECT balance FROM accounts WHERE name = 'Alice';` (verify funds)
- E) `UPDATE accounts SET balance = balance + 100 WHERE name = 'Bob';`

### Answer

C, D, A, E, B (accepted: C, D, E, A, B — the two UPDATEs may run in either order inside the block)

### Why

Wrapping the check and both updates in one `BEGIN ... COMMIT` block makes them atomic: a crash before COMMIT rolls everything back, so the debit and credit can never be separated — the canonical bank-transfer example from the docs.

## postgres-L1-06-transactions-intro-q12

```yaml
id: postgres-L1-06-transactions-intro-q12
format: fill-blank
difficulty: 1
tags: [commit, transactions]
source: https://www.postgresql.org/docs/17/tutorial-transactions.html
last-verified: 2026-09-26
status: verified
```

### Stem

Fill the blank with the command that makes the transaction's changes permanent and visible to other sessions.

### Code

```sql
BEGIN;
UPDATE accounts SET balance = balance - 100.00 WHERE name = 'Alice';
____;
```

### Answer

`COMMIT` (accepted: `commit`, `END`)

### Why

`COMMIT` ends the transaction block and makes all its updates durable and visible to other transactions simultaneously; `END` is a PostgreSQL synonym.
