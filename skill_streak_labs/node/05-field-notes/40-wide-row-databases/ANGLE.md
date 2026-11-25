# Partitioned Wide-Row Databases: Node.js angle

Shared notes: [NOTES.md](NOTES.md)

## Node.js angle
- Bound concurrency on bulk writes: `Promise.all` over 50k `execute` calls queues 50k requests in the driver at once, spikes heap and trips server-side backpressure. Use a fixed-size worker pool of promises, or the driver's helper: `import cassandra from 'cassandra-driver'; await cassandra.concurrent.executeConcurrent(client, query, paramsArray, { concurrencyLevel: 64 })` (default 100; it prepares the statement and also accepts an object-mode stream, checked in the driver source 2026-10-28).
- Always prepare statements (`{ prepare: true }`). Unprepared queries are re-parsed server-side, and the driver has no parameter metadata, so it encodes every JS `Number` as CQL `double`: binding `42` to an `int` column fails. Preparing fetches the parameter types and maps them accurately (driver docs, numerical datatypes, 2026-10-28).
- Cassandra `bigint`/`counter` and DynamoDB `N` values can exceed 2^53; the drivers hand them back as `Long`/strings for a reason — don't coerce to `number` blindly.
- DynamoDB from Node (`@aws-sdk/client-dynamodb` + `lib-dynamodb` document client): `BatchWriteItem` returns `UnprocessedItems` that you must retry with backoff; ignoring it silently drops writes.
- Page large partitions with the driver's paging state / DynamoDB `LastEvaluatedKey` instead of loading everything into memory.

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
