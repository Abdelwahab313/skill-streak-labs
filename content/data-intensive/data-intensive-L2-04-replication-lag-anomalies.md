---
lesson: data-intensive-L2-04-replication-lag-anomalies
title: Replication lag anomalies
skill: data-intensive
track: replication-sharding
level: L2
status: verified
version-pin: "DDIA 2nd ed. (O'Reilly, March 2026)"
question-count: 12
updated: 2026-09-26
---

## data-intensive-L2-04-replication-lag-anomalies-q01

```yaml
id: data-intensive-L2-04-replication-lag-anomalies-q01
format: mcq
difficulty: 2
tags: [consistent-prefix, session-guarantees, definitions]
source: https://www.microsoft.com/en-us/research/wp-content/uploads/2011/10/ConsistencyAndBaseballReport.pdf
last-verified: 2026-09-26
status: verified
```

### Stem

A replica applies the master's writes strictly in order but may be far behind.
Readers of it may see very old data, yet always a state that existed at the
master at some earlier time. Which guarantee is this?

### Options

- A) Bounded staleness, since the replica applies writes in their original
  order, which on its own keeps each read within a set time of the master
- B) Monotonic reads, since the replica's state only ever moves forward,
  which is all monotonic reads asks of a sequence of reads by any client
- C) Read my writes, since a client that wrote through the master will find
  its own writes somewhere in the ordered sequence the replica applies
- D) Consistent prefix: readers see an ordered sequence of writes starting
  with the first, the master's state at some point in the past

### Answer

D

### Why

Terry's baseball paper: with consistent prefix "a reader is guaranteed to observe
an ordered sequence of writes starting with the first write to a data object...
the reader sees a version of the data store that existed at the master at some
time in the past." It forbids out-of-order states, not staleness.

### Why not

- A) Bounded staleness needs a limit on lag; in-order application says
  nothing about how far behind the replica is.
- B) Monotonic reads is a per-client session property; a client switching
  between such replicas could still go backwards.
- C) The replica may not yet have the client's write, so reads from it can
  miss it.

## data-intensive-L2-04-replication-lag-anomalies-q02

```yaml
id: data-intensive-L2-04-replication-lag-anomalies-q02
format: what-breaks
difficulty: 3
tags: [consistent-prefix, sharding, causality]
source: https://www.microsoft.com/en-us/research/wp-content/uploads/2011/10/ConsistencyAndBaseballReport.pdf
last-verified: 2026-09-26
status: verified
```

### Stem

A chat app stores messages sharded by message id, and each shard replicates
asynchronously on its own. Alice asks a question and Bob answers it seconds
later. What can a third user see?

### Scenario

Alice's message landed on shard 3, Bob's on shard 7. Shard 3's replicas are
lagging.

### Options

- A) Bob's answer before Alice's question, since the two shards' replicas are
  not ordered relative to each other and shard 3 is still behind
- B) Neither message until both shards have caught up, since replicas hold
  back any message whose causal parent has not arrived in the store yet
- C) Both messages in the right order, since each shard applies its writes in
  the order it received them, which also orders writes across the shards
- D) Only Alice's question, since a reply cannot be read before the message
  it replies to is committed on the leader of the other shard

### Answer

A

### Why

Each shard offers a consistent prefix of its own writes, but no order holds
across independent shards, so a reader can see an effect before its cause. The
usual fixes put causally related writes on the same shard (for example, shard
by conversation) or track causal dependencies explicitly.

### Why not

- B) Nothing in plain asynchronous replication tracks causal parents; that
  has to be built.
- C) Per-shard order says nothing about order between shards.
- D) Commit on another shard's leader does not make it visible on this
  shard's lagging replicas.

## data-intensive-L2-04-replication-lag-anomalies-q03

```yaml
id: data-intensive-L2-04-replication-lag-anomalies-q03
format: mcq
difficulty: 2
tags: [monotonic-reads, sticky-routing, implementation]
source: https://jepsen.io/consistency/models/monotonic-reads
last-verified: 2026-09-26
status: verified
```

### Stem

A feed reads from several asynchronous followers, and users complain that
comments appear and then vanish on refresh. What is the usual cheap way to
provide monotonic reads?

### Options

- A) Send every read to the leader, because only the leader can serve a
  sequence of reads that does not go back to an older state of the data
- B) Make replication synchronous to every follower, so that every follower
  holds exactly the same data at every moment and reads do not go back
- C) Route each user's reads to the same follower, for example by a hash of
  the user id, and move them to another only if that follower fails
- D) Add a random delay to each read, so that by the time it is served every
  follower has had time to catch up with the writes it has not applied

### Answer

C

### Why

Jepsen: monotonic reads means "r2 cannot observe a state prior to the writes
which were reflected in r1; intuitively, reads cannot go backwards." One
follower's state
only moves forward, so pinning a user to one follower gives that guarantee
without touching replication. The complaint arises from alternating between a
fresher and a staler follower.

### Why not

- A) Works, but gives up read scaling; it is far more than monotonic reads
  requires.
- B) Synchronous replication to every follower gives stronger guarantees at
  the cost of availability and write latency.
- D) Delays reduce the odds without guaranteeing anything, and every read
  pays for it.

## data-intensive-L2-04-replication-lag-anomalies-q04

```yaml
id: data-intensive-L2-04-replication-lag-anomalies-q04
format: predict-output
difficulty: 2
tags: [monotonic-reads, replica-lag, timelines]
source: https://jepsen.io/consistency/models/monotonic-reads
last-verified: 2026-09-26
status: verified
```

### Stem

A comment was committed on the leader at t=0. A user's two refreshes are sent
to different followers, as shown. Does each read show the comment?

### Code

```text
follower  lag behind leader   read at
F1        1 s                 t=5 s    (first refresh)
F2        10 s                t=6 s    (second refresh)
```

### Answer

First read: comment shown. Second read: comment missing.

### Why

F1 has applied everything up to t=4 s, which includes the comment; F2 has only
reached t=-4 s. The user sees the comment and then sees it vanish, a
monotonic-reads violation even though each follower alone is consistent.

## data-intensive-L2-04-replication-lag-anomalies-q05

```yaml
id: data-intensive-L2-04-replication-lag-anomalies-q05
format: mcq
difficulty: 3
tags: [read-your-writes, cross-device, session-guarantees]
source: https://jepsen.io/consistency/models/read-your-writes
last-verified: 2026-09-26
status: verified
trap: true
```

### Stem

A store guarantees read-your-writes. A user saves a new display name on a
laptop and at once opens the app on a phone. Is the phone guaranteed to show the
new name?

### Options

- A) Yes, since read-your-writes is tied to the user's account, so every
  session of the user sees every write that any of them has made
- B) No, since the guarantee holds per process: the phone is a different
  client, and only the laptop's own later reads must see the write
- C) Yes, if both devices use the same region, since read-your-writes is
  enforced per region and both of these requests land in one region
- D) No, since read-your-writes applies only to reads sent to the leader,
  and a phone app is routed to one of the followers instead

### Answer

B

### Why

Jepsen: "if a process performs a write w, and that same process performs a
subsequent read r, then r must observe w's effects." Another device is another
process. Cross-device consistency needs more, such as routing all of a user's
reads by a server-side record of their last write position.

### Why not

- A) Account-wide visibility is a stronger guarantee than read-your-writes
  provides.
- C) Regions have nothing to do with the definition; it is about which
  process wrote.
- D) The guarantee does not name leaders or followers; it can be met by
  either with the right routing.

## data-intensive-L2-04-replication-lag-anomalies-q06

```yaml
id: data-intensive-L2-04-replication-lag-anomalies-q06
format: cloze-config
difficulty: 3
tags: [bounded-staleness, replay-lag, standby-reads]
source: https://www.postgresql.org/docs/17/functions-admin.html
last-verified: 2026-09-26
status: verified
```

### Stem

A read router sends a query to a PostgreSQL 17 standby only if the data there is
under 5 seconds old. Fill in the function it checks on the standby.

### Config

```sql
SELECT now() - ____() < interval '5 seconds' AS fresh_enough;
```

### Answer

`pg_last_xact_replay_timestamp`

### Why

It returns "the time stamp of the last transaction replayed during recovery,"
that is, when that commit was generated on the primary, so `now()` minus it
approximates how stale the standby's view is. Checking it before each read
turns "usually fresh" into an enforced bound. On an idle primary the value
stops advancing, so the check also reports lag when nothing is being written.

## data-intensive-L2-04-replication-lag-anomalies-q07

```yaml
id: data-intensive-L2-04-replication-lag-anomalies-q07
format: order-steps
difficulty: 3
tags: [read-your-writes, lsn, replica-routing]
source: https://www.postgresql.org/docs/17/functions-admin.html
last-verified: 2026-09-26
status: verified
```

### Stem

Order the steps for read-your-writes on PostgreSQL 17 standbys using WAL
positions (LSNs).

### Steps

- A) If the standby is behind, wait briefly or send the read to the primary
- B) The client keeps that LSN in its session
- C) After the write commits, the app reads `pg_current_wal_lsn()` on the
  primary
- D) Before a read, check the chosen standby's `pg_last_wal_replay_lsn()`
  against the stored LSN

### Answer

C, B, D, A

### Why

`pg_last_wal_replay_lsn()` returns "the last write-ahead log location that has
been replayed during recovery" and only increases, so comparing it with a
position taken after the commit tells you whether this standby can already see
the write. The LSN must come from after the commit: taking it before the commit
record can pass while the change is still invisible.

## data-intensive-L2-04-replication-lag-anomalies-q08

```yaml
id: data-intensive-L2-04-replication-lag-anomalies-q08
format: what-breaks
difficulty: 2
tags: [read-your-writes, time-based-routing, lag-spikes]
source: https://www.postgresql.org/docs/17/warm-standby.html
last-verified: 2026-09-26
status: verified
```

### Stem

An app sends a user's reads to the primary for 60 seconds after that user's
last write, and to asynchronous replicas otherwise. During a bulk backfill,
replica lag reaches 5 minutes. What breaks?

### Scenario

Normal lag is "typically under one second," so 60 seconds seemed generous.

### Options

- A) The primary becomes overloaded, since the rule sends every read in the
  whole system to it for as long as any replica is still lagging behind
- B) Nothing, since replicas refuse to serve reads while they are more than
  60 seconds behind, which sends those reads back to the primary
- C) After the 60 seconds, a user's reads go to replicas that lack the user's
  write, so their edit seems to revert until the replicas catch up
- D) Writes start to fail, because the primary blocks new commits until every
  asynchronous replica is again within 60 seconds of the primary

### Answer

C

### Why

The rule assumes lag is bounded, but asynchronous replication gives no bound:
PostgreSQL's docs call the delay typically under one second "assuming the
standby is powerful enough to keep up with the load." Routing by the write's
log position, not by a timer, survives lag spikes.

### Why not

- A) Only users who wrote in the last 60 seconds go to the primary; the rule
  does not react to lag at all.
- B) PostgreSQL standbys serve reads however far behind they are unless the
  app checks lag.
- D) Asynchronous replicas never hold up commits on the primary.

## data-intensive-L2-04-replication-lag-anomalies-q09

```yaml
id: data-intensive-L2-04-replication-lag-anomalies-q09
format: mcq
difficulty: 3
tags: [read-your-writes, sticky-availability, partitions]
source: https://jepsen.io/consistency/models/read-your-writes
last-verified: 2026-09-26
status: verified
```

### Stem

Jepsen classifies read-your-writes as "sticky available." What does that mean
during a network partition?

### Options

- A) Every node can make progress as long as each client keeps talking to the
  same server; a client moved to another server may miss its writes
- B) Only the side with a majority of nodes can serve requests, so clients
  on the minority side are refused until the partition heals
- C) Every node can make progress for every client, whichever server a
  client uses, since the guarantee needs no coordination between nodes
- D) No node can serve requests until the partition heals, since the
  guarantee requires every node to see every write before any read

### Answer

A

### Why

Jepsen: read-your-writes is "sticky available: if a network partition occurs,
every node can make progress, so long as clients never change which server they
talk to." The server a client wrote to has the write; any other server might
not. That is why read-your-writes is paired with sticky sessions.

### Why not

- B) Majority-only progress describes models like linearizability, which
  cannot be sticky available.
- C) That is "totally available," which Jepsen reserves for weaker models
  such as monotonic reads.
- D) Nothing so strong is needed; the client's own server suffices.

## data-intensive-L2-04-replication-lag-anomalies-q10

```yaml
id: data-intensive-L2-04-replication-lag-anomalies-q10
format: mcq
difficulty: 3
tags: [monotonic-reads, staleness, trap]
source: https://www.microsoft.com/en-us/research/wp-content/uploads/2011/10/ConsistencyAndBaseballReport.pdf
last-verified: 2026-09-26
status: verified
trap: true
```

### Stem

A store guarantees monotonic reads and nothing more. A client's read returns
data 10 minutes out of date. Does that break the guarantee?

### Options

- A) Yes, since monotonic reads requires every read to see the newest value
  that was committed before the read began, on whichever replica
- B) No, as long as the client's earlier reads were not newer: staleness is
  allowed, and only going backwards in time is forbidden
- C) Yes, since monotonic reads bounds staleness by the replication timeout,
  which systems cap at a few seconds so reads stay within it
- D) No, but only when this is the client's first read of the session, since
  every later read must then return the newest committed value

### Answer

B

### Why

The baseball paper: "With monotonic reads, a client can read arbitrarily stale
data, as with eventual consistency, but is guaranteed to observe a data store
that is increasingly up-to-date over time." The guarantee constrains the
sequence of a client's reads, not their distance from the present.

### Why not

- A) Reading the newest committed value is closer to linearizability.
- C) A cap on staleness is bounded staleness, a separate guarantee.
- D) Later reads only have to be no older than earlier ones, not the newest.

## data-intensive-L2-04-replication-lag-anomalies-q11

```yaml
id: data-intensive-L2-04-replication-lag-anomalies-q11
format: predict-output
difficulty: 2
tags: [async-replication, stale-reads, postgresql]
source: https://www.postgresql.org/docs/17/runtime-config-replication.html
last-verified: 2026-09-26
status: verified
```

### Stem

A PostgreSQL 17 standby runs with `recovery_min_apply_delay = 10s`. Right after
the primary commits the update, the standby is queried. What name does it
return?

### Code

```sql
-- primary; the row (1, 'Ann') replicated long ago
UPDATE profile SET name = 'Annie' WHERE id = 1;
-- standby, immediately afterwards
SELECT name FROM profile WHERE id = 1;
```

### Answer

`Ann`

### Why

The standby "will replay each transaction commit only when the system time on the
standby is at least" the delay past the commit time. Until the commit record is
applied, MVCC keeps the update invisible even though its row change was already
replayed; about 12 seconds later the same query returned `Annie`. Ordinary
asynchronous lag produces the same stale read, just for less time.

### Verified-output

```text
 name 
------
 Ann
(1 row)
```

docker postgres:17 (PostgreSQL 17.11), primary + streaming standby with recovery_min_apply_delay = 10s; standby query

## data-intensive-L2-04-replication-lag-anomalies-q12

```yaml
id: data-intensive-L2-04-replication-lag-anomalies-q12
format: what-breaks
difficulty: 3
tags: [bounded-staleness, dashboards, replica-lag]
source: https://www.microsoft.com/en-us/research/wp-content/uploads/2011/10/ConsistencyAndBaseballReport.pdf
last-verified: 2026-09-26
status: verified
```

### Stem

A team promises that an ops dashboard shows data at most 5 minutes old. It reads
from one pinned replica, which gives monotonic reads. A long maintenance job
makes that replica fall 20 minutes behind. What breaks?

### Scenario

The dashboard never checks the replica's lag or replay timestamp.

### Options

- A) Nothing, since pinning to one replica gives monotonic reads, and
  monotonic reads keep any read within the configured replication timeout
- B) The dashboard shows an error, since a replica that falls this far
  behind stops serving reads and waits until it has caught up
- C) The dashboard flips between old and new data, since a pinned replica
  is swapped for a fresh one once it has fallen too far behind
- D) The dashboard quietly shows 20-minute-old data: monotonic reads do not
  bound staleness, and that promise needs a bounded-staleness check

### Answer

D

### Why

Bounded staleness "ensures that read results are not too out-of-date," for
example within T minutes; monotonic reads only stop time going backwards. Keeping
the promise means measuring lag (on PostgreSQL, `pg_last_xact_replay_timestamp()`)
and falling back to a fresher source when the limit is exceeded.

### Why not

- A) Monotonic reads puts no limit on staleness at all.
- B) An asynchronous standby keeps serving reads while it lags.
- C) Nothing swaps the replica; it was pinned, and pinning is why the reads
  stay monotonic.
