---
lesson: postgres-L4-03-ha-patroni-pgbouncer
title: "HA: Patroni & PgBouncer"
skill: postgres
track: replication-ha
level: L4
status: verified
version-pin: "PostgreSQL 16/17"
question-count: 12
updated: 2026-09-26
---

## postgres-L4-03-ha-patroni-pgbouncer-q01

```yaml
id: postgres-L4-03-ha-patroni-pgbouncer-q01
format: mcq
difficulty: 4
tags: [patroni, leader-lock, dcs]
source: https://patroni.readthedocs.io/en/latest/
last-verified: 2026-09-26
status: verified
```

### Stem

How does a Patroni cluster decide who the primary is at any given moment?

### Options

- A) A static priority list in `patroni.yml` fixes the failover order
- B) The node with the highest WAL position is automatically primary at all times
- C) The current primary holds a leader key with a TTL in the DCS and must keep renewing it; if the key expires, the remaining nodes hold an election
- D) Each Patroni agent heartbeats the others directly and a simple majority votes on leadership, with no external storage needed to arbitrate the result

### Answer

C

### Why

Patroni delegates consensus to the DCS: leadership is possession of a leader key with a TTL. A healthy primary renews it every loop; a crashed or partitioned one lets it expire, after which eligible replicas race to acquire it (subject to lag checks) and the winner promotes. The database follows the DCS state, not the other way round.

### Why not

- A) Tags can bias or forbid promotion (`nofailover`), but there is no static ordered list, and leadership is dynamic.
- B) WAL position is an *eligibility criterion* during elections, not a standing leadership rule.
- D) Patroni agents are not a consensus system themselves; safety comes from the DCS's consensus (Raft/ZAB).

## postgres-L4-03-ha-patroni-pgbouncer-q02

```yaml
id: postgres-L4-03-ha-patroni-pgbouncer-q02
format: mcq
difficulty: 4
tags: [patroni, switchover, failover]
source: https://patroni.readthedocs.io/en/latest/patronictl.html
last-verified: 2026-09-26
status: verified
```

### Stem

Kernel patching requires moving the primary role to a replica tonight with zero data loss. Which patronictl operation is designed for this, as opposed to its emergency counterpart?

### Options

- A) `patronictl failover` — it is strictly the safer of the two
- B) `patronictl switchover` — a planned, coordinated handover that requires a healthy leader, can be scheduled, and demotes the old primary cleanly
- C) `patronictl reinit` on the target replica
- D) `patronictl restart` on the primary — Patroni promotes someone while it is down

### Answer

B

### Why

Switchover is the planned path: the current leader participates, shuts down cleanly (no lost transactions), and the chosen candidate promotes — it can even be scheduled for a maintenance window. Failover is the manual emergency lever for when the leader is already gone and does not require one to exist.

### Why not

- A) Failover exists for emergencies; used on a live cluster it accepts the async-replication data-loss window instead of coordinating a clean demotion.
- C) `reinit` wipes and re-syncs a broken replica from the primary — the opposite direction of role movement.
- D) A restart just restarts PostgreSQL under the same role; brief unavailability, no role change.

## postgres-L4-03-ha-patroni-pgbouncer-q03

```yaml
id: postgres-L4-03-ha-patroni-pgbouncer-q03
format: cloze-config
difficulty: 4
tags: [pgbouncer, pool-mode]
source: https://www.pgbouncer.org/config.html
last-verified: 2026-09-26
status: verified
```

### Stem

A Rails fleet opens 3000 client connections but the database should see at most a few dozen, with server connections returned to the pool the moment each transaction commits. Complete the `pgbouncer.ini` line.

### Config

```ini
[pgbouncer]
pool_mode = ____
```

### Answer

`transaction`

### Why

`pool_mode = transaction` releases the server connection back to the pool when the transaction finishes, so thousands of mostly-idle clients multiplex over few backends. `session` (the default) holds a server per client for the whole session — no multiplexing win for idle-but-connected apps; `statement` releases after every statement and forbids multi-statement transactions.

## postgres-L4-03-ha-patroni-pgbouncer-q04

```yaml
id: postgres-L4-03-ha-patroni-pgbouncer-q04
format: what-breaks
difficulty: 5
tags: [pgbouncer, prepared-statements, transaction-pooling]
source: https://www.pgbouncer.org/config.html
last-verified: 2026-09-26
status: verified
```

### Stem

An app using named protocol-level prepared statements is moved behind PgBouncer in transaction mode (with prepared-statement tracking disabled, `max_prepared_statements = 0`). What starts failing, and why?

### Scenario

Client prepares `stmt1` in one transaction, executes it again some transactions later.

### Options

- A) All queries fail immediately, because with tracking disabled PgBouncer rejects every protocol-level PREPARE at parse time rather than forwarding it on to the server backend
- B) Intermittent `prepared statement "stmt1" does not exist` errors — each transaction may land on a different server connection, where the statement was never prepared
- C) Statements execute but return rows from other clients' statements with the same name
- D) PgBouncer transparently re-prepares everything, so nothing fails but latency doubles

### Answer

B

### Why

In transaction pooling, session state does not follow the client: a statement prepared on server connection X is unknown on server connection Y, so re-execution fails only when the pool hands the client a different backend — the intermittency is the signature. Modern PgBouncer (1.21+) can fix this by tracking protocol-level prepared statements and re-preparing them per server connection when `max_prepared_statements` is above 0 (the current default is 200); `SET`, `LISTEN`, advisory locks and other session state remain broken in transaction mode.

### Why not

- A) Preparing and executing within one transaction works fine; failures need a connection swap, hence not immediate or universal.
- C) Statement names are scoped per server session; cross-client bleed-through is not the failure mode.
- D) Transparent re-preparing is exactly the opt-in 1.21+ feature — disabled in this scenario.

## postgres-L4-03-ha-patroni-pgbouncer-q05

```yaml
id: postgres-L4-03-ha-patroni-pgbouncer-q05
format: cloze-config
difficulty: 5
tags: [patroni, maximum-lag-on-failover]
source: https://patroni.readthedocs.io/en/latest/replication_modes.html
last-verified: 2026-09-26
status: verified
```

### Stem

In asynchronous mode, replicas more than ~1MB of WAL behind must never be promoted, bounding data loss on failover. Complete the Patroni DCS configuration key.

### Config

```yaml
bootstrap:
  dcs:
    ttl: 30
    loop_wait: 10
    ____: 1048576
```

### Answer

`maximum_lag_on_failover`

### Why

`maximum_lag_on_failover` (bytes) caps how far behind a replica may be and still take part in leader election: it bounds the transactions lost when an async primary dies. Patroni's docs note the real loss bound is this value *plus* writes during the last TTL seconds, since lag is checked against the DCS-reported position, which updates once per loop.

## postgres-L4-03-ha-patroni-pgbouncer-q06

```yaml
id: postgres-L4-03-ha-patroni-pgbouncer-q06
format: command-recall
difficulty: 4
tags: [patroni, pause, maintenance]
source: https://patroni.readthedocs.io/en/latest/pause.html
last-verified: 2026-09-26
status: verified
```

### Stem

You need to do manual surgery on PostgreSQL (e.g. restart it by hand) without Patroni "fixing" things or triggering a failover. Which patronictl command puts the cluster `batman` into maintenance mode?

### Answer

`patronictl pause batman` (accepted: `patronictl -c /etc/patroni.yml pause batman`; resume with `patronictl resume batman`)

### Why

Pause mode stops Patroni from managing the PostgreSQL instances — it will not promote, demote, or restart anything while paused, which is exactly what manual maintenance needs. Forgetting to `resume` afterwards silently leaves the cluster without automatic failover.

## postgres-L4-03-ha-patroni-pgbouncer-q07

```yaml
id: postgres-L4-03-ha-patroni-pgbouncer-q07
format: order-steps
difficulty: 4
tags: [pgbouncer, pause-resume, restart]
source: https://www.pgbouncer.org/usage.html
last-verified: 2026-09-26
status: verified
```

### Stem

PostgreSQL needs a restart for a `shared_buffers` change, and clients connected through PgBouncer should experience a stall — not errors. Order the steps.

### Steps

- A) Connect to the PgBouncer admin console (`psql -p 6432 pgbouncer`)
- B) Issue `PAUSE;` and wait for it to complete
- C) Restart PostgreSQL
- D) Issue `RESUME;`

### Answer

A, B, C, D

### Why

`PAUSE` waits for each server connection to be released under the pool mode (in transaction pooling, the running transaction completes), disconnects from the servers, and makes new client activity wait instead of failing; with no server connections open, PostgreSQL can restart safely. `RESUME` releases the queued work onto fresh backend connections. Clients see added latency, not connection errors — the core PgBouncer zero-downtime-restart pattern.

## postgres-L4-03-ha-patroni-pgbouncer-q08

```yaml
id: postgres-L4-03-ha-patroni-pgbouncer-q08
format: mcq
difficulty: 5
tags: [patroni, watchdog, split-brain]
source: https://patroni.readthedocs.io/en/latest/watchdog.html
last-verified: 2026-09-26
status: verified
```

### Stem

Patroni's leader-key mechanism has a hole: the Patroni process itself can hang (or lose the DCS) while its PostgreSQL keeps accepting writes past the lock TTL. What closes this hole?

### Options

- A) The DCS sends a kill signal to the stale primary over SSH
- B) PostgreSQL itself checks the DCS before every commit
- C) Replicas notice the missing leader key and refuse further replication from the stale primary within the TTL, which starves it of acknowledgements and forces its writes to stop
- D) A watchdog device that Patroni keeps petting; if Patroni cannot guarantee demotion in time, the watchdog resets the node before the leader key expires elsewhere

### Answer

D

### Why

The watchdog (e.g. Linux `softdog`, `/dev/watchdog`) is the self-fencing layer: Patroni arms it while leader and refreshes it each cycle, so a hung or DCS-blind Patroni leads to a machine reset *before* the TTL lets another node promote. Without it, a wedged leader can produce split-brain — two nodes accepting writes.

### Why not

- A) The DCS is a passive key-value store; it fences nothing and has no execution path onto the nodes.
- B) PostgreSQL is DCS-unaware by design; Patroni is the only bridge, which is why Patroni's own liveness must be fenced.
- C) Stopping replication does not stop the stale primary from confirming client writes — that is precisely the split-brain damage.

## postgres-L4-03-ha-patroni-pgbouncer-q09

```yaml
id: postgres-L4-03-ha-patroni-pgbouncer-q09
format: debug-snippet
difficulty: 5
tags: [pgbouncer, session-state, search-path]
source: https://www.pgbouncer.org/features.html
last-verified: 2026-09-26
status: verified
```

### Stem

After moving behind PgBouncer with the config below, a multi-tenant app intermittently reads *other tenants' tables*. Why?

### Code

```ini
[pgbouncer]
pool_mode = transaction

; app code, once per connection at checkout:
;   SET search_path TO tenant_42;
;   ... later transactions rely on it
```

### Options

- A) PgBouncer strips SET commands for security
- B) Transaction pooling reorders queued transactions to maximize backend utilization, so a client's `SET search_path` can be applied after the very queries it was supposed to precede
- C) `search_path` is reset to `public` after every statement by PgBouncer
- D) `SET search_path` is session state; in transaction pooling the next transaction can run on a different server connection carrying some *other* client's last `search_path`

### Answer

D

### Why

In transaction mode, clients must not use session-based features: each transaction may get a different backend, and session-level `SET` sticks to the *backend*, not the client — so state leaks between clients sharing the pool. Fixes: schema-qualify everything, use `SET LOCAL` inside each transaction, or accept session pooling. This is a correctness (tenant-isolation) bug, not a performance one.

### Why not

- A) PgBouncer forwards SET; it just cannot make the result follow the client between backends.
- B) Statement order within a connection is preserved; there is no reordering, only backend reassignment between transactions.
- C) `server_reset_query` runs only in *session* pooling, when a server connection is released; in transaction pooling it is not used — the state persists on the backend, which is the problem.

## postgres-L4-03-ha-patroni-pgbouncer-q10

```yaml
id: postgres-L4-03-ha-patroni-pgbouncer-q10
format: mcq
difficulty: 5
tags: [patroni, synchronous-mode]
source: https://patroni.readthedocs.io/en/latest/replication_modes.html
last-verified: 2026-09-26
status: verified
```

### Stem

With Patroni `synchronous_mode: true` (non-strict), what guarantee do you gain, and what happens when the last synchronous standby dies?

### Options

- A) No standby is promoted unless it provably holds every client-confirmed commit; with no sync candidate left, Patroni disables synchronous replication and the primary keeps accepting unprotected writes
- B) Zero data loss under all circumstances: whenever no synchronous standby exists to confirm a commit, writes simply block until one returns, so durability is never traded away for availability, no matter the cluster state
- C) Reads on replicas become linearizable
- D) Faster failover, since replicas no longer need to replay WAL

### Answer

A

### Why

Synchronous mode makes Patroni promote only a standby known to contain all transactions confirmed to clients — closing the async data-loss window. Availability is preserved by design: with no eligible sync standby, non-strict mode switches the primary back to effectively-async and keeps taking writes without the guarantee. Blocking instead (durability over availability) is what `synchronous_mode_strict: true` chooses.

### Why not

- B) That is strict mode's tradeoff; plain `synchronous_mode` explicitly degrades rather than blocks.
- C) Sync replication is about commit durability; replica reads remain eventually consistent snapshots.
- D) Failover is not faster — commits get slower (round trip to the sync standby); the win is durability.

## postgres-L4-03-ha-patroni-pgbouncer-q11

```yaml
id: postgres-L4-03-ha-patroni-pgbouncer-q11
format: fill-blank
difficulty: 5
tags: [pgbouncer, max-prepared-statements]
source: https://www.pgbouncer.org/config.html
last-verified: 2026-09-26
status: verified
```

### Stem

PgBouncer 1.21+ can make protocol-level prepared statements work in transaction pooling by tracking and re-preparing them per server connection. Complete the setting that enables it.

### Code

```ini
[pgbouncer]
pool_mode = transaction
____ = 200
```

### Answer

`max_prepared_statements`

### Why

With `max_prepared_statements` above 0, PgBouncer tracks protocol-level PREPARE/BIND traffic, rewrites statement names internally, and ensures a client's prepared statements exist on whichever server connection it is given — in transaction and statement modes. The value caps how many statements are kept prepared per server connection.

## postgres-L4-03-ha-patroni-pgbouncer-q12

```yaml
id: postgres-L4-03-ha-patroni-pgbouncer-q12
format: mcq
difficulty: 4
tags: [pgbouncer, pool-sizing]
source: https://www.pgbouncer.org/config.html
last-verified: 2026-09-26
status: verified
```

### Stem

`default_pool_size = 20` is set globally. Two databases (`app`, `analytics`) are each accessed by two roles. Up to how many server connections can PgBouncer open from this setting alone?

### Options

- A) 80 — the limit applies per user/database pair, and there are four pairs
- B) 40 — it applies per database
- C) 20 per PgBouncer process, multiplied by CPU cores
- D) 20 — it is a global cap on server connections

### Answer

A

### Why

`default_pool_size` is "the maximum number of server connections to allow per user/database pair" — each (role, database) combination gets its own pool. Capacity planning against PostgreSQL's `max_connections` must therefore count pools, and the global backstop is `max_db_connections`/`max_user_connections`, not `default_pool_size`.

### Why not

- B) Per-database ignores that each role gets a separate pool to the same database.
- C) PgBouncer "is single-threaded and uses one CPU core per instance"; there is no per-core multiplication (multi-instance setups are an explicit deployment choice).
- D) The global cap misreading is the classic sizing mistake that exhausts `max_connections`.

