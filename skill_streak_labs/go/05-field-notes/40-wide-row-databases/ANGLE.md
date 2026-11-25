# Partitioned Wide-Row Databases: Go angle

Shared notes: [NOTES.md](NOTES.md)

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
2. Tombstones: in Go, in a scratch module (the labs module is stdlib-only) with the Apache driver `github.com/apache/cassandra-gocql-driver/v2` (v2.1.2; the old `github.com/gocql/gocql` path is the pre-Apache v1), insert 50k rows into partition `('s2','2026-10-27')` then delete each by `ts`. In `cqlsh`: `TRACING ON; SELECT * FROM lab.readings WHERE sensor_id='s2' AND day='2026-10-27' LIMIT 10;` → trace shows tens of thousands of tombstone cells read; server log shows the tombstone warning (threshold 1000), and above 100000 the query fails.
3. Check `nodetool tablestats lab.readings` for "Maximum tombstones per slice".
