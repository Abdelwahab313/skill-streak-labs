---
lesson: data-intensive-L2-06-weak-isolation-anomalies
title: Weak isolation: lost updates & write skew
skill: data-intensive
track: transactions
level: L2
status: verified
version-pin: "DDIA 2nd ed. (O'Reilly, March 2026)"
question-count: 12
updated: 2026-09-26
---

## data-intensive-L2-06-weak-isolation-anomalies-q01

```yaml
id: data-intensive-L2-06-weak-isolation-anomalies-q01
format: mcq
difficulty: 2
tags: [lost-update, read-modify-write, anomalies]
source: https://arxiv.org/abs/cs/0701157
last-verified: 2026-09-26
status: verified
```

### Stem

"A Critique of ANSI SQL Isolation Levels" names the lost update (P4). Which
pattern produces it?

### Options

- A) T1 reads a value that T2 has written but not committed, and T2 then rolls
  back, so T1 has acted on a value that did not exist in the database
- B) T1 reads a value, T2 updates it and commits, then T1 writes a new value
  computed from its earlier read and commits, erasing T2's change
- C) T1 reads the same row twice and gets two different committed values,
  because T2 changed the row and committed between T1's two reads
- D) T1 counts the rows that match a condition, T2 inserts a new matching row,
  and T1's second count returns one more row than its first did

### Answer

B

### Why

The paper: "transaction T1 reads a data item and then T2 updates the data item
(possibly based on a previous read), then T1 (based on its earlier read value)
updates the data item and commits," written `r1[x]...w2[x]...w1[x]...c1`. Any
application-level read-modify-write cycle (counters, JSON documents, wiki pages)
has this shape.

### Why not

- A) That is a dirty read (P1), which involves uncommitted data.
- C) That is a non-repeatable read (P2); no write is lost.
- D) That is a phantom (P3), about sets of rows matching a predicate.

## data-intensive-L2-06-weak-isolation-anomalies-q02

```yaml
id: data-intensive-L2-06-weak-isolation-anomalies-q02
format: predict-output
difficulty: 2
tags: [lost-update, read-committed, postgresql]
source: https://www.postgresql.org/docs/17/transaction-iso.html
last-verified: 2026-09-26
status: verified
trap: true
```

### Stem

Two sessions on PostgreSQL 17 at Read Committed each increment a counter in
application code, interleaved as shown. The counter starts at 10. What is its
final value?

### Code

```sql
-- T1: BEGIN; SELECT value FROM counters WHERE id = 1;   -- 10
-- T2: BEGIN; SELECT value FROM counters WHERE id = 1;   -- 10
-- T1: UPDATE counters SET value = 11 WHERE id = 1; COMMIT;
-- T2: UPDATE counters SET value = 11 WHERE id = 1; COMMIT;
SELECT value FROM counters WHERE id = 1;
```

### Answer

`11`

### Why

Both transactions commit without error, and one increment is lost. Read
Committed only guarantees each statement sees committed data; T2's `UPDATE`
waits for T1, then overwrites with a value computed from its stale read. The
verified run on PostgreSQL 17.11 ended at 11.

### Verified-output

```text
11
```

docker postgres:17 (PostgreSQL 17.11), psql -tA

## data-intensive-L2-06-weak-isolation-anomalies-q03

```yaml
id: data-intensive-L2-06-weak-isolation-anomalies-q03
format: predict-output
difficulty: 3
tags: [lost-update, repeatable-read, serialization-failure]
source: https://www.postgresql.org/docs/17/transaction-iso.html
last-verified: 2026-09-26
status: verified
```

### Stem

The same interleaving as a plain read-modify-write, but both sessions use
`REPEATABLE READ` on PostgreSQL 17. What happens at T2's `UPDATE`?

### Code

```sql
-- T1: BEGIN ISOLATION LEVEL REPEATABLE READ; SELECT value ... ;  -- 10
-- T2: BEGIN ISOLATION LEVEL REPEATABLE READ; SELECT value ... ;  -- 10
-- T1: UPDATE counters SET value = 11 WHERE id = 1; COMMIT;
-- T2: UPDATE counters SET value = 11 WHERE id = 1;
```

### Options

- A) It succeeds and the final value is 12, because Repeatable Read re-reads
  the row before updating it and applies T2's increment on top of T1's
- B) It succeeds and the final value is 11, because Repeatable Read only
  keeps T2's reads stable and does not check T2's writes against T1's
- C) It fails with `ERROR: could not serialize access due to concurrent
  update` (SQLSTATE 40001); the value stays 11 and T2 must retry
- D) It blocks forever, since T1's commit leaves a lock on the row that T2
  keeps waiting on until an administrator terminates one of them

### Answer

C

### Why

Under Repeatable Read, a transaction cannot modify a row changed by another
transaction that committed after its snapshot; PostgreSQL raises "could not
serialize access due to concurrent update." Snapshot isolation thereby detects
the lost update, which the Critique notes Snapshot Isolation "does not permit."
The run produced exactly this error with the value left at 11.

### Why not

- A) Re-reading and reapplying is Read Committed's behavior for a
  single-statement `UPDATE`; Repeatable Read aborts instead.
- B) Silent overwrite is the Read Committed outcome from the previous item.
- D) Locks are released at commit; T2's update fails rather than waits.

### Verified-output

```text
psql:/tmp/t2.sql:5: ERROR:  could not serialize access due to concurrent update
```

docker postgres:17 (PostgreSQL 17.11), T2 session

## data-intensive-L2-06-weak-isolation-anomalies-q04

```yaml
id: data-intensive-L2-06-weak-isolation-anomalies-q04
format: debug-snippet
difficulty: 2
tags: [atomic-update, lost-update, read-committed]
source: https://www.postgresql.org/docs/17/transaction-iso.html
last-verified: 2026-09-26
status: verified
```

### Stem

Under concurrent traffic on PostgreSQL 17 at Read Committed, this like-counter
undercounts. Which change fixes it without changing the isolation level?

### Code

```python
cur.execute("SELECT likes FROM posts WHERE id = %s", (post_id,))
likes = cur.fetchone()[0]
cur.execute("UPDATE posts SET likes = %s WHERE id = %s", (likes + 1, post_id))
conn.commit()
```

### Options

- A) Do the increment in the database with `UPDATE posts SET likes = likes + 1
  WHERE id = %s`, so each update reads the latest committed value itself
- B) Wrap the `SELECT` and the `UPDATE` in one explicit transaction block,
  since statements inside one transaction cannot be interleaved by others
- C) Add an index on `posts.id`, since the undercount comes from the slow
  `SELECT`, which widens the window in which two requests can race
- D) Retry the `UPDATE` whenever it affects zero rows, since a lost increment
  shows up as an update that matched no row because of the other writer

### Answer

A

### Why

At Read Committed, an `UPDATE` that finds its row changed by a concurrent
transaction waits, then re-evaluates against the newly committed version, so
`likes = likes + 1` builds on the other increment. In the verified run two
concurrent atomic increments from 10 ended at 12, while the read-modify-write
version ended at 11.

### Why not

- B) The code already runs in one transaction (psycopg2 opens one
  implicitly); at Read Committed that does not stop the interleaving.
- C) Faster queries shrink the window but cannot close it.
- D) The losing update still matches its row; it overwrites rather than
  missing, so nothing signals the loss.

## data-intensive-L2-06-weak-isolation-anomalies-q05

```yaml
id: data-intensive-L2-06-weak-isolation-anomalies-q05
format: mcq
difficulty: 2
tags: [select-for-update, explicit-locking, lost-update]
source: https://www.postgresql.org/docs/17/explicit-locking.html
last-verified: 2026-09-26
status: verified
```

### Stem

Both sessions change their read to `SELECT value FROM counters WHERE id = 1 FOR
UPDATE` and keep the read-modify-write logic. Why does the lost update go away
on PostgreSQL 17?

### Options

- A) `FOR UPDATE` switches the transaction to Serializable, so the database
  aborts whichever of the two transactions is the second one to commit
- B) `FOR UPDATE` makes the database re-run the rest of the transaction each
  time the locked row changes, merging the two increments into one
- C) `FOR UPDATE` copies the row into the transaction's own snapshot, so each
  transaction computes its new value from a private and stable copy
- D) The second `SELECT ... FOR UPDATE` waits for the first transaction to end,
  then returns the updated row, so its computation starts from 11

### Answer

D

### Why

The docs: `FOR UPDATE` locks the rows "as though for update," and "SELECT FOR
UPDATE will wait for a concurrent transaction that has run any of those commands
on the same row, and will then lock and return the updated row." The reads are
serialized, so the verified run ended at 12.

### Why not

- A) The isolation level does not change; the lock alone orders the two
  transactions.
- B) Nothing is re-run; the second transaction simply starts its work later,
  from the new value.
- C) A private stable copy is exactly what causes lost updates; the lock
  returns the latest committed row.

## data-intensive-L2-06-weak-isolation-anomalies-q06

```yaml
id: data-intensive-L2-06-weak-isolation-anomalies-q06
format: what-breaks
difficulty: 3
tags: [write-skew, snapshot-isolation, invariants]
source: https://arxiv.org/abs/cs/0701157
last-verified: 2026-09-26
status: verified
```

### Stem

A rota app requires at least one doctor on call per shift. Alice and Bob, the
only two on call, both press "go off call" at the same moment. Each request runs
the code below at `REPEATABLE READ` on PostgreSQL 17. What breaks?

### Scenario

```sql
BEGIN ISOLATION LEVEL REPEATABLE READ;
SELECT count(*) FROM doctors WHERE on_call AND shift = 1234;   -- 2
-- app: if count >= 2 then
UPDATE doctors SET on_call = false WHERE name = :me AND shift = 1234;
COMMIT;
```

### Options

- A) One transaction fails with a serialization error, since both of them
  read the same rows, and Repeatable Read blocks any overlap in reads
- B) Both commit and nobody is on call: each saw a count of 2 in its snapshot
  and updated a different row, so no write conflict was ever detected
- C) The second `UPDATE` waits for the first `COMMIT`, then re-runs the count,
  sees 1, and skips its update, so exactly one doctor remains on call
- D) Both commit, but the database's check on the shift count rejects the
  second commit, leaving Alice off call and Bob still on call as a result

### Answer

B

### Why

This is write skew (A5B): "T1 reads x and y... T2 reads x and y, writes x, and
commits. Then T1 writes y. If there were a constraint between x and y, it might
be violated." Snapshot isolation only detects conflicting writes to the same
row; here the rows differ. The verified run ended with 0 doctors on call.

### Why not

- A) Repeatable Read in PostgreSQL does not track read overlaps; only
  Serializable does.
- C) The updates touch different rows, so neither waits, and nothing re-runs
  the application's count.
- D) There is no database constraint on the count; the invariant lives only
  in application code.

## data-intensive-L2-06-weak-isolation-anomalies-q07

```yaml
id: data-intensive-L2-06-weak-isolation-anomalies-q07
format: mcq
difficulty: 3
tags: [write-skew, premise, snapshot-isolation]
source: https://arxiv.org/abs/cs/0701157
last-verified: 2026-09-26
status: verified
```

### Stem

Snapshot isolation catches the lost update on a counter but not the on-call write
skew. What distinguishes the two anomalies?

### Options

- A) Write skew happens only across different tables, while the lost update
  happens within one table, and snapshots are kept separately per table
- B) Write skew involves reads of uncommitted data, which snapshots cannot
  see, while the lost update involves committed data, which they can see
- C) In write skew the transactions write different rows, so there is no
  write-write conflict, but each write rests on a read the other changed
- D) Write skew needs three or more transactions to occur at once, while the
  lost update needs just two, and the checks only compare pairs of them

### Answer

C

### Why

The lost update is `r1[x] w2[x] w1[x]`: both write x, which first-committer-wins
detects. Write skew is `r1[x] r2[y] w1[y] w2[x]`: the writes are disjoint, so a
write-conflict check sees nothing, yet the premise of each decision is stale by
commit. Catching it takes read tracking (Serializable) or explicitly locking or
materializing the premise.

### Why not

- A) Write skew is about which rows are written, not which tables; the
  on-call example uses one table.
- B) Snapshots contain only committed data; write skew needs no dirty reads.
- D) Two transactions suffice, as the on-call example shows.

## data-intensive-L2-06-weak-isolation-anomalies-q08

```yaml
id: data-intensive-L2-06-weak-isolation-anomalies-q08
format: predict-output
difficulty: 3
tags: [write-skew, serializable, ssi]
source: https://www.postgresql.org/docs/17/transaction-iso.html
last-verified: 2026-09-26
status: verified
```

### Stem

The on-call scenario is re-run with both transactions at `SERIALIZABLE` on
PostgreSQL 17. After both try to commit, how many doctors are on call?

### Code

```sql
-- T1 and T2 each: BEGIN ISOLATION LEVEL SERIALIZABLE;
--   SELECT count(*) FROM doctors WHERE on_call AND shift = 1234;  -- 2
--   UPDATE doctors SET on_call = false WHERE name = :me AND shift = 1234;
-- T1: COMMIT;  T2: COMMIT;
SELECT count(*) FROM doctors WHERE on_call;
```

### Answer

`1`

### Why

Serializable tracks what each transaction read with predicate locks and aborts
one of a dangerous pair; in the verified run the loser failed with "could not
serialize access due to read/write dependencies among transactions" (40001).
Its retry sees a count of 1 and leaves Bob on call.

### Verified-output

```text
1
```

docker postgres:17 (PostgreSQL 17.11), psql -tA

## data-intensive-L2-06-weak-isolation-anomalies-q09

```yaml
id: data-intensive-L2-06-weak-isolation-anomalies-q09
format: mcq
difficulty: 2
tags: [read-skew, snapshots, backups]
source: https://arxiv.org/abs/cs/0701157
last-verified: 2026-09-26
status: verified
```

### Stem

At Read Committed, an audit query reads account A, then a transfer moves 100 from
A to B and commits, then the query reads B. The audit total is 100 short. What is
this anomaly, and what prevents it?

### Options

- A) Read skew; a snapshot for the whole transaction (Repeatable Read in
  PostgreSQL) makes both reads see the database as of a single point
- B) Lost update; making the transfer use atomic `UPDATE ... SET balance =
  balance - 100` stops the audit from losing the transferred amount
- C) Dirty read; raising the audit to Read Committed, the lowest level that
  hides uncommitted data, ensures it reads only committed balances
- D) Write skew; adding `FOR UPDATE` to the transfer's reads makes it wait
  until the audit has finished before it changes either account row

### Answer

A

### Why

The Critique's A5A: "T1 reads x, and then a second transaction T2 updates x and y
to new values and commits. If now T1 reads y, it may see an inconsistent state."
Read Committed takes a new snapshot per statement, which is how the verified run
saw a row change from 10 to 99 inside one transaction; Repeatable Read returned
10 both times.

### Why not

- B) Nothing is overwritten; the audit only reads.
- C) Both values the audit read were committed; the audit already runs at
  Read Committed.
- D) The transfer's `FOR UPDATE` would not block the audit's plain `SELECT`s,
  which take no row locks.

## data-intensive-L2-06-weak-isolation-anomalies-q10

```yaml
id: data-intensive-L2-06-weak-isolation-anomalies-q10
format: what-breaks
difficulty: 3
tags: [phantoms, write-skew, select-for-update]
source: https://www.postgresql.org/docs/17/explicit-locking.html
last-verified: 2026-09-26
status: verified
```

### Stem

A booking service checks a room slot with `SELECT ... FOR UPDATE` and inserts a
booking if the result is empty, at `REPEATABLE READ` on PostgreSQL 17. Two users
book room 101, slot 9, at the same moment. What breaks?

### Scenario

```sql
SELECT * FROM bookings WHERE room = 101 AND slot = 9 FOR UPDATE;  -- 0 rows
-- app: if no rows then
INSERT INTO bookings VALUES (101, 9, :me);
COMMIT;
```

### Options

- A) The second `SELECT ... FOR UPDATE` waits for the first transaction, then
  sees its booking and returns one row, so only one booking is made
- B) The second `INSERT` fails with a serialization error at Repeatable Read,
  since both transactions inserted into the same table at the same time
- C) Nothing breaks, since `FOR UPDATE` on an empty result takes a range lock
  that covers the room and slot, so the second transaction waits on it
- D) Both insert and commit, so the room is double-booked: `FOR UPDATE` locks
  only rows that exist, and there was no row yet for it to lock

### Answer

D

### Why

`FOR UPDATE` locks "the rows retrieved by the SELECT statement"; with no rows
retrieved, nothing is locked, so both checks pass. This is a phantom causing write
skew; the verified run ended with 2 bookings at Repeatable Read, and with 1 at
Serializable, where the second transaction failed with a serialization error.

### Why not

- A) Waiting would need a lock to wait on; none exists for a missing row.
- B) Repeatable Read raises serialization errors for conflicting updates of
  the same row, not for concurrent inserts.
- C) PostgreSQL's `FOR UPDATE` takes no range or gap locks; predicate
  tracking exists only at Serializable.

## data-intensive-L2-06-weak-isolation-anomalies-q11

```yaml
id: data-intensive-L2-06-weak-isolation-anomalies-q11
format: order-steps
difficulty: 2
tags: [lost-update, histories, p4]
source: https://arxiv.org/abs/cs/0701157
last-verified: 2026-09-26
status: verified
```

### Stem

Order these events so that they form the Critique's lost update history P4.

### Steps

- A) T1 writes x using the value it read earlier
- B) T1 reads x
- C) T1 commits
- D) T2 writes x

### Answer

B, D, A, C

### Why

P4 is `r1[x]...w2[x]...w1[x]...c1`: T1's read comes before T2's write, and T1's
write, based on the stale read, lands after it and commits. Move T2's write
before T1's read and there is no lost update: T1 then builds on T2's value.

## data-intensive-L2-06-weak-isolation-anomalies-q12

```yaml
id: data-intensive-L2-06-weak-isolation-anomalies-q12
format: cloze-config
difficulty: 2
tags: [select-for-update, pessimistic-locking]
source: https://www.postgresql.org/docs/17/explicit-locking.html
last-verified: 2026-09-26
status: verified
```

### Stem

Fill in the locking clause that makes a concurrent read-modify-write of this row
wait for this transaction to finish on PostgreSQL 17.

### Config

```sql
BEGIN;
SELECT balance FROM accounts WHERE id = 42 FOR ____;
UPDATE accounts SET balance = 90 WHERE id = 42;
COMMIT;
```

### Answer

`UPDATE`

### Why

`FOR UPDATE` blocks other transactions' `UPDATE`, `DELETE` and `SELECT ... FOR
UPDATE` on the retrieved rows "until the current transaction ends." A weaker
`FOR SHARE` lets several transactions hold the lock at once, so two of them can
still both read the old balance before either updates it.
