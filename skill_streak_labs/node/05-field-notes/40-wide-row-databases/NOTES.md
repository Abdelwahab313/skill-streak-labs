# Partitioned Wide-Row Databases

_Field Note · Databases, Distributed Systems · ~45 min_

## Mental model

A wide-column store is a distributed sorted map: `partition key → (clustering/sort key → columns)`. The partition key picks the node(s) by hashing; within a partition, rows are kept sorted by the clustering key, so "all readings of sensor X on day D, newest first" is one sequential read. You give up joins, ad-hoc secondary access and multi-partition transactions; you get linear write scaling, because writes are appends to a log-structured merge (LSM) tree and any replica can accept them. You design tables **per query**, not per entity.

```
 token ring (hash of partition key)          inside one node (LSM)
      N1                                     write -> commitlog (append) + memtable
   N6    N2      key (s42, 2026-10-27)          memtable full -> flush SSTable (immutable)
   N5    N3  ->  hash -> N2, N3, N4 (RF=3)      reads merge memtable + SSTables (+ bloom filters)
      N4                                         compaction merges SSTables, drops tombstones
```

## Mechanics

1. **Partitioning.** Cassandra: Murmur3 token of the partition key on a ring with virtual nodes; replication factor RF copies on the next distinct nodes (rack/DC-aware). DynamoDB: hash of partition key to internal partitions it splits automatically.
2. **Tunable consistency (Cassandra).** Each request picks a level: ONE, QUORUM (`floor(RF/2)+1`), LOCAL_QUORUM, ALL. Read and write sets overlap — so a read sees the latest acknowledged write — when `R + W > RF`. With RF=3, QUORUM/QUORUM (2+2>3) survives one node down.
3. **Conflict resolution** is last-write-wins by cell timestamp. Concurrent writes to the same cell: the higher timestamp wins, silently. Clock skew between clients/coordinators can make an older write win. Lightweight transactions (`IF NOT EXISTS`, `IF col = ?`, Paxos) give compare-and-set on one partition. Cost depends on `paxos_variant`: legacy `v1` (still the default in Cassandra 5.0) takes 4 round trips for a write and 3 for a read; `v2` (Cassandra 4.1+) takes 2 for a write and 1–2 for a read, and with `paxos_state_purging: repaired` the commit can use consistency `ANY` (verified cassandra.apache.org 4.1 `cassandra.yaml` docs and NEWS.txt, 2026-10-28). Contended LWTs on one partition still retry and slow down sharply.
4. **Repair.** Hinted handoff (coordinator stores writes for a down replica for a while), read repair, and anti-entropy repair (Merkle trees) bring replicas back in sync. Skipping regular repair + deletes = resurrected data.
5. **Deletes are tombstones.** A delete writes a marker that must outlive `gc_grace_seconds` so every replica sees it before compaction purges it. Reads must scan tombstones; Cassandra 5.0 warns at 1000 tombstones scanned per query and aborts at 100000 (`tombstone_warn_threshold`, `tombstone_failure_threshold`, verified cassandra.apache.org 5.0 cassandra.yaml docs, 2026-10-27). Queue-like tables (insert, delete) are the classic anti-pattern.
6. **Partition sizing.** A partition lives entirely on its replicas; unbounded partitions (all events of a user forever) become hot and huge. Bucket by time: `((sensor_id, day), ts)`.
7. **DynamoDB specifics.** Item max 400 KB including attribute names; `Query`/`Scan` return at most 1 MB per call (paginate with `LastEvaluatedKey`); 1 RCU = one strongly consistent read/s of up to 4 KB (or two eventually consistent), 1 WCU = one write/s of up to 1 KB; with any LSI, an item collection is capped at 10 GB; transactions ≤ 100 items / 4 MB; `BatchWriteItem` ≤ 25 puts/deletes (all verified docs.aws.amazon.com DynamoDB Constraints page, 2026-10-27). GSIs are eventually consistent, separately provisioned copies.
8. **Single-table design (DynamoDB).** Overload generic `PK`/`SK` (`USER#42` / `ORDER#2026-10-27#991`) so related items share a partition and one `Query` returns a whole aggregate.

## Trade-offs

| Need | Wide-column fits? | Why |
|---|---|---|
| Very high write rate, time series, append-heavy | Yes | LSM appends, linear scale-out |
| Known access patterns, key-based reads | Yes | One partition read per query |
| Ad-hoc queries, joins, reporting | No | Use Postgres / warehouse |
| Strong multi-row invariants (balances) | Poor | LWW, limited transactions |
| Frequent deletes / queues | Poor | Tombstones |

| Cassandra vs DynamoDB | Cassandra | DynamoDB |
|---|---|---|
| Ops | You run it (repair, compaction tuning) | Managed |
| Consistency | Per request level | Eventually or strongly consistent reads; transactions |
| Multi-region | Native multi-DC | Global tables |
| Cost model | Nodes | Capacity / requests + storage |

## Failure modes in production

1. **Reads time out on one table** → tombstone-heavy partitions from queue pattern → TTL with time-windowed compaction, bucketed partitions, don't delete row-by-row.
2. **Deleted data comes back** → node down longer than `gc_grace_seconds` then rejoined without repair → run repair within gc_grace; replace nodes instead of re-adding stale ones.
3. **One node hot, others idle** → low-cardinality / celebrity partition key → add bucket component, write sharding.
4. **Lost update under concurrency** → read-modify-write with LWW → LWT `IF` conditions or redesign to append-only.
5. **DynamoDB throttling despite table capacity** → hot partition key or GSI back-pressure → spread keys; provision GSI capacity.
6. **Query returns partial results** → 1 MB page limit ignored → paginate on `LastEvaluatedKey`.

## Worked interview answer

"Store IoT readings: 1M sensors, one reading every 10 seconds, queries are 'last 24h for a sensor' and 'latest reading'."

"Write rate is 100k/s, mostly appends, and both queries are keyed by sensor — a good fit for Cassandra or DynamoDB. Table one: partition `(sensor_id, day)`, clustering `ts DESC`. A day of 10-second readings is 8,640 rows per partition — bounded and small — and 'last 24h' is at most two partition reads. Table two: `latest_by_sensor` keyed by `sensor_id`, overwritten on each write; LWW is fine because newer timestamps win. RF=3 with LOCAL_QUORUM reads and writes so one node can fail. Old data expires with a TTL plus time-window compaction, which drops whole SSTables instead of creating per-row tombstones. I'd avoid secondary indexes; any new query pattern gets its own table written at ingest time. Ops: regular repair within gc_grace_seconds, monitor partition sizes and tombstone warnings."

**Likely follow-ups**

- *When would you pick DynamoDB over Cassandra?* When the team doesn't want to operate a cluster (repair, compaction, upgrades) and access patterns fit key-based queries; Cassandra when you need multi-DC control, very high sustained write volume at lower unit cost, or on-prem.
- *How do you add a new query pattern?* New table (or GSI) shaped for it, backfilled from the source of truth, then dual-written at ingest. Avoid ALLOW FILTERING and secondary indexes on high-cardinality columns.
- *How do you implement a counter?* Cassandra counter columns (not idempotent on retry) or, safer, append increments as rows and aggregate; in DynamoDB, atomic `ADD` with a conditional write and an idempotency token.
- *What does LOCAL_QUORUM buy in multi-DC?* Quorum within the local data center only, so a remote DC outage or WAN latency doesn't block requests; cross-DC replication is asynchronous.

## Hands-on lab

`docker-compose.yml` with three `cassandra:5` services (tag exists on Docker Hub, checked 2026-10-27) joined by `CASSANDRA_SEEDS=cass1`, then:

```sql
CREATE KEYSPACE lab WITH replication = {'class':'SimpleStrategy','replication_factor':3};
CREATE TABLE lab.readings (sensor_id text, day date, ts timestamp, v double,
  PRIMARY KEY ((sensor_id, day), ts)) WITH CLUSTERING ORDER BY (ts DESC);
CONSISTENCY QUORUM;
INSERT INTO lab.readings (sensor_id, day, ts, v) VALUES ('s1','2026-10-27',toTimestamp(now()),1.0);
```

1. `docker stop cass3` → `SELECT` and `INSERT` at QUORUM still succeed. `docker stop cass2` → QUORUM fails with `NoHostAvailable`/`Unavailable`; `CONSISTENCY ONE;` succeeds.
2. Tombstones: from Node with the Apache Cassandra driver (`npm i cassandra-driver` in a scratch dir, formerly the DataStax driver, 4.10.0; `new Client({ contactPoints: ['127.0.0.1'], localDataCenter: 'datacenter1', keyspace: 'lab' })`, checked in the driver README 2026-10-28), insert 50k rows into partition `('s2','2026-10-27')` with prepared statements (`client.execute(q, params, { prepare: true })`) at bounded concurrency (e.g. 64 in flight, not `Promise.all` over 50k), then delete each by `ts`. In `cqlsh`: `TRACING ON; SELECT * FROM lab.readings WHERE sensor_id='s2' AND day='2026-10-27' LIMIT 10;` → trace shows tens of thousands of tombstone cells read; server log shows the tombstone warning (threshold 1000), and above 100000 the query fails.
3. Check `nodetool tablestats lab.readings` for "Maximum tombstones per slice".

## Node.js angle

- Bound concurrency on bulk writes: `Promise.all` over 50k `execute` calls queues 50k requests in the driver at once, spikes heap and trips server-side backpressure. Use a fixed-size worker pool of promises, or the driver's helper: `import cassandra from 'cassandra-driver'; await cassandra.concurrent.executeConcurrent(client, query, paramsArray, { concurrencyLevel: 64 })` (default 100; it prepares the statement and also accepts an object-mode stream, checked in the driver source 2026-10-28).
- Always prepare statements (`{ prepare: true }`). Unprepared queries are re-parsed server-side, and the driver has no parameter metadata, so it encodes every JS `Number` as CQL `double`: binding `42` to an `int` column fails. Preparing fetches the parameter types and maps them accurately (driver docs, numerical datatypes, 2026-10-28).
- Cassandra `bigint`/`counter` and DynamoDB `N` values can exceed 2^53; the drivers hand them back as `Long`/strings for a reason — don't coerce to `number` blindly.
- DynamoDB from Node (`@aws-sdk/client-dynamodb` + `lib-dynamodb` document client): `BatchWriteItem` returns `UnprocessedItems` that you must retry with backoff; ignoring it silently drops writes.
- Page large partitions with the driver's paging state / DynamoDB `LastEvaluatedKey` instead of loading everything into memory.

## Further reading

- DeCandia et al., "Dynamo: Amazon's Highly Available Key-value Store", SOSP 2007.
- Lakshman & Malik, "Cassandra — A Decentralized Structured Storage System", 2009.
- Chang et al., "Bigtable: A Distributed Storage System for Structured Data", OSDI 2006.
- Apache Cassandra docs (architecture, `cassandra.yaml`): https://cassandra.apache.org/doc/latest/
- Amazon DynamoDB Developer Guide — Constraints, best practices for partition keys: https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/
