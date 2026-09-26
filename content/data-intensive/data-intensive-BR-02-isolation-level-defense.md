---
lesson: data-intensive-BR-02-isolation-level-defense
title: "Isolation level choice: defend it"
skill: data-intensive
track: transactions
level: BR
status: verified
version-pin: "DDIA 2nd ed. (O'Reilly, March 2026)"
question-count: 10
updated: 2026-09-26
---

## data-intensive-BR-02-isolation-level-defense-q01

```yaml
id: data-intensive-BR-02-isolation-level-defense-q01
format: mcq
difficulty: 4
tags: [serializable, invariants, team-scale]
source: https://www.postgresql.org/docs/17/transaction-iso.html
last-verified: 2026-09-26
status: verified
```

### Stem

A clinic-scheduling app on PostgreSQL 17 has a dozen cross-row invariants (no double
booking, one lead per shift, room capacity), 40 developers, and modest load. You set
every transaction to `SERIALIZABLE` instead of hand-placed `FOR UPDATE` locks. Which
argument best defends that?

### Options

- A) `SERIALIZABLE` makes each transaction wait for the ones before it, so
  no anomaly can happen and no application code ever has to handle errors
- B) `SERIALIZABLE` is faster than `READ COMMITTED` with explicit locks, because
  PostgreSQL skips row locking completely for serializable transactions
- C) Explicit locks cannot protect invariants that span rows, because
  `FOR UPDATE` only locks rows in one table and these invariants span tables
- D) A transaction that is correct run alone stays correct in any mix, or
  it fails; no developer has to find every conflicting pair of transactions

### Answer

D

### Why

The docs: "if you can demonstrate that a single transaction, as written, will do the
right thing when run by itself, you can have confidence that it will do the right
thing in any mix of Serializable transactions, even without any information about
what those other transactions might do, or it will not successfully commit." Explicit
locking works only if every code path, forever, locks the right premise. The price is
"a generalized way of handling serialization failures (which always return with an
SQLSTATE value of '40001')." Retries concentrate where every transaction
read-modify-writes one row, so a hot row is best removed from the premise: derive the
value from the underlying rows or split it, and keep `SERIALIZABLE` for the rest.

### Why not

- A) SSI does not serialize execution; it aborts, and code must retry.
- B) Writes still take row locks; SSI adds tracking overhead, not a shortcut.
- C) `FOR UPDATE` can lock rows in several tables; the risk is forgetting it.

### Probe

One invariant sits on a single hot row that every booking touches, and 40001 retries
climb. What do you change for that row without giving up `SERIALIZABLE` elsewhere?

## data-intensive-BR-02-isolation-level-defense-q02

```yaml
id: data-intensive-BR-02-isolation-level-defense-q02
format: what-breaks
difficulty: 5
tags: [serializable, mixed-isolation, write-skew]
source: https://www.postgresql.org/docs/17/transaction-iso.html
last-verified: 2026-09-26
status: verified
trap: true
```

### Stem

The on-call app sets `default_transaction_isolation = 'serializable'`, but a legacy
batch job still opens its transactions with `ISOLATION LEVEL REPEATABLE READ`. Alice
(serializable) and the batch job (repeatable read) each take a doctor off call at
once. What happens on PostgreSQL 17?

### Scenario

```sql
-- T1 (SERIALIZABLE):     count on-call -> 2; take alice off call; COMMIT
-- T2 (REPEATABLE READ):  count on-call -> 2; take bob off call;   COMMIT
```

### Options

- A) T2 fails with 40001, because PostgreSQL applies serializable checks to
  every transaction once the server's default level is serializable
- B) Both commit and nobody is on call: SSI only guarantees serializability
  among transactions that all run at `SERIALIZABLE`
- C) T1 fails with 40001, because the serializable transaction always loses
  a conflict with a transaction that runs at a lower isolation level
- D) T2 waits for T1 to commit and then re-runs its count, because a mixed
  pair falls back to row locks on everything that the two of them read

### Answer

B

### Why

The docs promise that "any set of successfully committed concurrent Serializable
transactions will have the same effect as if they were run one at a time." A
Repeatable Read transaction takes no predicate locks, so its reads create no
rw-dependencies for SSI to see. The run: both committed and 0 doctors were on call.
One unprotected path voids the invariant. An explicit `BEGIN ISOLATION LEVEL` overrides
any default, but a trigger can refuse writes: in a test, a `BEFORE` trigger checking
`current_setting('transaction_isolation')` rejected the repeatable-read update with
`writes to doctors require SERIALIZABLE` and let the serializable one through.

### Why not

- A) The default level does not override an explicit `REPEATABLE READ`.
- C) Nothing aborts; the dangerous structure is invisible without T2's reads.
- D) PostgreSQL never falls back to lock-based serializability.

### Probe

You cannot touch the batch job's code this quarter. What can you do in the database
to stop it running below `SERIALIZABLE`?

### Verified-output

```text
mixed: ['SER committed', 'RR committed'] on_call = 0
```

docker postgres:17 (PostgreSQL 17.11), driven from python:3.12-slim with psycopg2

## data-intensive-BR-02-isolation-level-defense-q03

```yaml
id: data-intensive-BR-02-isolation-level-defense-q03
format: predict-output
difficulty: 4
tags: [contention, retries, atomic-updates]
source: https://www.postgresql.org/docs/17/transaction-iso.html
last-verified: 2026-09-26
status: verified
```

### Stem

Eight workers each increment one counter 50 times on PostgreSQL 17: first as a
read-modify-write at `SERIALIZABLE` with retries, then as `UPDATE ... SET v = v + 1`
at `READ COMMITTED`. Both end at 400. Roughly how many retries does each need?

### Code

```python
print("SERIALIZABLE read-modify-write: final=%d retries=%d" % contention(SER, False))
print("READ COMMITTED atomic update:   final=%d retries=%d" % contention(RC, True))
```

### Options

- A) About 400 retries each, because every increment has to be retried once
  at either level before it can see the value left by the previous worker
- B) Zero at both levels, because the retries only happen when two workers
  touch different rows, which never happens with a single shared counter
- C) About 1,800 at `SERIALIZABLE` and none at `READ COMMITTED`, where the
  atomic update waits for the row lock and then applies to the new value
- D) None at `SERIALIZABLE` and about 1,800 at `READ COMMITTED`, because the
  weaker level detects the conflict late and has to abort more often

### Answer

C

### Why

At `SERIALIZABLE`, two read-modify-writes of the same row conflict and one fails with
40001 (the run: 1,823 retries for 400 increments). At `READ COMMITTED`, `v = v + 1`
waits on the row lock and re-reads the committed value, so it never fails. Use
`SERIALIZABLE` for invariants you cannot state as one atomic statement; hot counters
should be atomic updates. When a total must stay exact, stop updating it per order: sum
the order rows when read, or spread it over several counter rows that are summed.

### Why not

- A) The atomic update needs no retries at all.
- B) Same-row conflicts are exactly what makes serializable retry.
- D) The two levels' behaviors are the other way round.

### Probe

The hot row is a per-day revenue total that must match the sum of orders exactly at
`SERIALIZABLE`. How do you remove the hotspot without losing that guarantee?

### Verified-output

```text
SERIALIZABLE read-modify-write: final=400 retries=1823
READ COMMITTED atomic update:   final=400 retries=0
```

docker postgres:17 (PostgreSQL 17.11), 8 threads × 50 increments, python:3.12-slim with psycopg2

## data-intensive-BR-02-isolation-level-defense-q04

```yaml
id: data-intensive-BR-02-isolation-level-defense-q04
format: what-breaks
difficulty: 5
tags: [mysql, repeatable-read, lost-update]
source: https://dev.mysql.com/doc/refman/8.4/en/innodb-consistent-read.html
last-verified: 2026-09-26
status: verified
trap: true
```

### Stem

A service ported from PostgreSQL to MySQL 8.4 keeps its read-modify-write counter
at `REPEATABLE READ`, relying on the 40001 errors that PostgreSQL raised to catch lost
updates. Two sessions interleave as below. What happens on InnoDB?

### Scenario

```sql
-- A: SELECT value FROM counters WHERE id = 1;          -- 10
-- B: SELECT value FROM counters WHERE id = 1;          -- 10
-- A: UPDATE counters SET value = 11 WHERE id = 1; COMMIT;
-- B: UPDATE counters SET value = 11 WHERE id = 1; COMMIT;
```

### Options

- A) B's update fails with a serialization error, exactly as in PostgreSQL,
  because both engines define `REPEATABLE READ` by the same SQL standard
- B) B's update blocks until a lock timeout, because InnoDB keeps A's row
  lock after commit to protect B's snapshot from the change that A made
- C) B's commit fails with a deadlock error, because InnoDB detects that the
  two transactions read the same row before either of them wrote to it
- D) Both commit and the value ends at 11: InnoDB's snapshot covers plain
  `SELECT`s, while `UPDATE` acts on the latest committed row with no error

### Answer

D

### Why

The MySQL manual: "The snapshot of the database state applies to SELECT statements
within a transaction, not necessarily to DML statements." B's `UPDATE` sees A's
commit and overwrites it without complaint. The run: both committed, final 11. The
same level name gives different guarantees across engines, so the defense must name
the engine's behavior, not the level. On InnoDB, either an atomic `SET value = value +
1` or a `SELECT ... FOR UPDATE` before the update stops the loss; for a counter the
atomic update is simpler and holds the lock for less time.

### Why not

- A) The standard sets minimums; PostgreSQL's first-committer-wins check is its own.
- B) Locks are released at commit.
- C) Plain `SELECT`s take no locks at this level, so there is no cycle.

### Probe

You must keep InnoDB at `REPEATABLE READ`. Which two changes to the code each stop the
lost update, and which one would you choose for this counter?

### Verified-output

```text
mysql RR: committed final = 11
```

docker mysql:8.4 (8.4.5), driven from python:3.12-slim with PyMySQL

## data-intensive-BR-02-isolation-level-defense-q05

```yaml
id: data-intensive-BR-02-isolation-level-defense-q05
format: what-breaks
difficulty: 4
tags: [serializable, unique-constraints, retry-loops]
source: https://www.postgresql.org/docs/17/transaction-iso.html
last-verified: 2026-09-26
status: verified
```

### Stem

Signup runs at `SERIALIZABLE` on PostgreSQL 17 and retries on 40001. A new admin tool
inserts users directly, without first checking whether the name exists. When both
race on `ann`, what does the signup path see?

### Scenario

```text
A (signup):  SELECT 1 FROM users WHERE name = 'ann'; INSERT ... 'ann'; COMMIT
B (admin):   INSERT INTO users VALUES ('ann');   -- no prior check
```

### Options

- A) Both inserts succeed, because at `SERIALIZABLE` the unique index checks
  are deferred until commit and only the last commit's row is kept
- B) The admin insert fails with `23505 duplicate key`, not 40001, so code that
  retries only on 40001 shows users a raw constraint error
- C) The signup fails with 40001 and succeeds on retry, since serializable
  mode converts every constraint conflict into a serialization failure
- D) Both transactions block each other until the deadlock detector aborts
  the admin insert, which the admin tool then retries with a new name

### Answer

B

### Why

The docs: "it is possible to see unique constraint violations caused by conflicts with
overlapping Serializable transactions even after explicitly checking," and "This can
be avoided by making sure that all Serializable transactions that insert potentially
conflicting keys explicitly check if they can do so first." In the run, when both
checked first the loser got 40001; when B skipped the check it got `23505 duplicate
key value violates unique constraint "users_pkey"`. Retrying on 23505 is only useful
if the retried code re-checks and answers "name taken"; a blind retry repeats the
error, and swallowing it hides a real duplicate.

### Why not

- A) Unique checks are immediate here; the second insert waits and then fails.
- C) Conversion to 40001 needs the read-first protocol, which B skipped.
- D) B waits on A's uncommitted key, then fails; there is no deadlock.

### Probe

Should the retry wrapper also retry 23505? When is that safe, and when does it hide a
real duplicate?

### Verified-output

```text
{'B': '23505 duplicate key value violates unique constraint "users_pkey"'}
```

docker postgres:17 (PostgreSQL 17.11); with both sides checking first, the loser got `40001 could not serialize access due to read/write dependencies among transactions`

## data-intensive-BR-02-isolation-level-defense-q06

```yaml
id: data-intensive-BR-02-isolation-level-defense-q06
format: mcq
difficulty: 4
tags: [ssi, two-phase-locking, long-reports]
source: https://arxiv.org/abs/1208.4179
last-verified: 2026-09-26
status: verified
```

### Stem

A workload mixes short order writes with 30-minute reconciliation reports that read
most of the orders table. Both must be serializable. You chose PostgreSQL's SSI over a
2PL engine's `SERIALIZABLE`. Which argument best defends it?

### Options

- A) Under 2PL the report's shared locks block writers on rows it has read for
  30 minutes; SSI readers never block writers, conflicts end in aborts
- B) SSI never aborts read-only transactions, so the reports are guaranteed
  to finish, while 2PL would abort them whenever a writer touches their rows
- C) 2PL cannot give serializability for reads that span a whole table, so
  only SSI can make the report's totals match the orders it has scanned
- D) SSI takes the report's snapshot at commit time rather than at start, so
  the report includes every order written during its 30-minute run

### Answer

A

### Why

Ports and Grittner: in S2PL "transactions acquire locks on all objects they read or
write, and hold those locks until the transaction commits," while SSI "allows some
rw-conflicts as long as they do not form a dangerous structure" and its SIREAD locks
never block. A long report under 2PL stalls every writer that touches rows it has read. Under SSI the
report can still be aborted or cause aborts; `SERIALIZABLE READ ONLY DEFERRABLE` waits for
a safe snapshot and then runs with no predicate locks and no risk of either.

### Why not

- B) Read-only transactions can still be aborted unless they are deferrable.
- C) 2PL with predicate or index-range locks is serializable.
- D) Snapshots are taken at the transaction's first query, not at commit.

### Probe

Under SSI the report still risks causing aborts or being aborted at minute 29. How do
you make it both unabortable and harmless to writers?

## data-intensive-BR-02-isolation-level-defense-q07

```yaml
id: data-intensive-BR-02-isolation-level-defense-q07
format: what-breaks
difficulty: 4
tags: [hot-standby, serializable, read-replicas]
source: https://www.postgresql.org/docs/17/hot-standby.html
last-verified: 2026-09-26
status: verified
```

### Stem

To offload the primary, a team moves the "check room availability" step of booking to
a PostgreSQL 17 hot standby, then writes the booking on the primary, all under their
`SERIALIZABLE` helper. What breaks?

### Scenario

```python
with standby_conn:                      # helper does BEGIN ISOLATION LEVEL SERIALIZABLE
    free = check_availability(room, slot)
if free:
    with primary_conn:                  # separate SERIALIZABLE transaction
        insert_booking(room, slot)
```

### Options

- A) The standby read cannot run serializable at all, and even at a lower level
  the check and the write are two transactions that SSI cannot connect
- B) The booking is rejected on the primary, because a serializable
  transaction there detects that its premise was read on a different host
- C) Nothing: the standby replays every write from the primary, so it runs
  the same SSI checks and the booking stays serializable across both hosts
- D) The standby blocks the read until it has replayed all of the primary's
  WAL, so the check is always current, just slower than on the primary

### Answer

A

### Why

The docs: "The Serializable transaction isolation level is not yet available in hot
standby... An attempt to set a transaction to the serializable isolation level in hot
standby mode will generate an error." Even with a weaker level, the premise was read
in another transaction, on a possibly lagging copy, so the write on the primary is
protected by nothing. The check and the write belong in one serializable transaction
on the primary. Searches can stay on replicas as hints, as long as the booking
transaction re-checks the slot on the primary before inserting.

### Why not

- B) SSI tracks dependencies within one server's transactions only.
- C) Standbys replay WAL; they do not run SSI for their own readers.
- D) Standby reads return whatever has been replayed so far.

### Probe

Availability searches really do overload the primary. Which part can stay on replicas,
and how do you keep the booking safe?

## data-intensive-BR-02-isolation-level-defense-q08

```yaml
id: data-intensive-BR-02-isolation-level-defense-q08
format: what-breaks
difficulty: 4
tags: [skip-locked, job-queues, read-committed]
source: https://www.postgresql.org/docs/17/sql-select.html
last-verified: 2026-09-26
status: verified
```

### Stem

A job table is drained by 32 workers with `SELECT ... FOR UPDATE SKIP LOCKED LIMIT 1`
at `READ COMMITTED`. A reviewer insists everything must be `SERIALIZABLE`. What breaks
if the workers switch?

### Scenario

```sql
BEGIN ISOLATION LEVEL SERIALIZABLE;
SELECT id FROM jobs WHERE state = 'ready' ORDER BY id
  FOR UPDATE SKIP LOCKED LIMIT 1;
UPDATE jobs SET state = 'running' WHERE id = $1;
COMMIT;
```

### Options

- A) Jobs run twice, because `SKIP LOCKED` is ignored at `SERIALIZABLE` and all
  32 workers then select the same first ready job at the same moment
- B) Workers deadlock, because each one holds a row lock that the next worker
  in `id` order needs, and the chain wraps around to the first worker
- C) Workers abort with 40001 over and over: each reads the ready set, others
  change it, and the skipped rows are an inconsistent view by design
- D) Nothing changes, because `SKIP LOCKED` makes every worker read a distinct
  row, so there are no read/write dependencies for SSI to track at all

### Answer

C

### Why

The docs: "Skipping locked rows provides an inconsistent view of the data, so this is
not suitable for general purpose work, but can be used to avoid lock contention with
multiple consumers accessing a queue-like table." Each worker's scan of `state =
'ready'` overlaps rows the others update, forming rw-dependencies that serializable
checking punishes. A queue claim is a one-row operation made safe by the row lock,
which suits `READ COMMITTED`. An invariant such as "balance never below zero" is a
different transaction with a real premise; that transaction is where `SERIALIZABLE`, or
an atomic conditional update, belongs.

### Why not

- A) `SKIP LOCKED` works at any level; the problem is the aborts.
- B) Skipped rows are never waited on, so no wait cycle forms.
- D) Each worker's read covers the predicate, not just the row it keeps.

### Probe

Finishing a job must also debit the customer's balance with a rule "never below zero."
Where does `SERIALIZABLE` belong now?

## data-intensive-BR-02-isolation-level-defense-q09

```yaml
id: data-intensive-BR-02-isolation-level-defense-q09
format: order-steps
difficulty: 4
tags: [serializable-rollout, retries, side-effects]
source: https://www.postgresql.org/docs/17/transaction-iso.html
last-verified: 2026-09-26
status: verified
```

### Stem

Order the rollout of `SERIALIZABLE` into an existing PostgreSQL 17 service that
currently runs at `READ COMMITTED` with hand-placed locks.

### Steps

- A) Set `default_transaction_isolation = 'serializable'` for the service's role
- B) Wrap every transaction in a retry loop that re-runs the whole function on 40001
- C) Move side effects (emails, API calls) to after `COMMIT` succeeds
- D) Remove the explicit `FOR UPDATE` locks that SSI now makes redundant
- E) Watch the serialization failure rate and index the columns that full scans use

### Answer

C, B, A, E, D

### Why

Retries must be safe before failures start: the docs warn that data read "not be
considered valid until the transaction which read it has successfully committed," so
side effects move out first, then the "generalized way of handling serialization
failures" goes in. Only then flip the default. The docs list "Eliminate explicit locks,
SELECT FOR UPDATE, and SELECT FOR SHARE where no longer needed" and note "A sequential
scan will always necessitate a relation-level predicate lock," so tuning follows
observation, and lock removal comes last. A sudden failure rate usually comes from a
hot row that every transaction reads and writes, or from sequential scans taking
relation-level SIRead locks (visible in `pg_locks`).

### Probe

After the flip, one endpoint's failure rate hits 30%. Name two causes you would check
first and what each one looks like.

## data-intensive-BR-02-isolation-level-defense-q10

```yaml
id: data-intensive-BR-02-isolation-level-defense-q10
format: debug-snippet
difficulty: 4
tags: [retry-loops, stale-inputs, serializable]
source: https://www.postgresql.org/docs/17/transaction-iso.html
last-verified: 2026-09-26
status: verified
trap: true
```

### Stem

A transfer at `SERIALIZABLE` retries on 40001 and still overdraws accounts under
load. Which change fixes it?

### Code

```python
balance = fetch_balance(conn, src)            # read in its own transaction

def transfer():
    with conn:                                # BEGIN ISOLATION LEVEL SERIALIZABLE
        if balance < amount:
            raise InsufficientFunds()
        debit(conn, src, amount); credit(conn, dst, amount)

retry_on_40001(transfer)
```

### Options

- A) Retry more times with backoff, since overdrafts only happen when the loop
  gives up early, before a retry has seen the latest committed balance
- B) Run `fetch_balance` at `SERIALIZABLE` too, so that the balance it reads
  outside the retried function comes from a serializable snapshot
- C) Add `FOR UPDATE` to the `debit` statement, so that the row stays locked
  from the debit until the credit completes and the transfer commits
- D) Read the balance inside `transfer`, so every retry re-reads it in the
  same transaction as the debit, which lets SSI see the dependency

### Answer

D

### Why

SSI can only protect reads made inside the serializable transaction. Here the premise
was read earlier, in another transaction, so a retry re-runs the debit with a stale
balance and nothing records the dependency. The docs require that a failed
transaction be retried "until it succeeds," which means re-running the whole unit,
reads included. A value shown to the user is a display hint; the decision re-reads
inside the transaction and may reject what the screen showed.

### Why not

- A) More retries replay the same stale value.
- B) A separate serializable transaction still leaves the premise outside the
  protected one.
- C) Locking the debit does not validate a balance read earlier.

### Probe

`fetch_balance` is also shown to the user before they confirm. How do you use it for
display without letting it leak into the decision?
