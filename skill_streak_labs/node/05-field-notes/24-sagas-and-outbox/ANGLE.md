# Cross-Service Payment Flows: Sagas and Outbox: Node.js angle

Shared notes: [NOTES.md](NOTES.md)

## Hands-on lab

1. Infra:

```bash
docker run -d --name saga-pg -e POSTGRES_PASSWORD=pw -p 5438:5432 postgres:18 -c wal_level=logical
docker run -d --name saga-rp -p 9092:9092 redpandadata/redpanda:latest \
  redpanda start --overprovisioned --smp 1 --memory 512M --kafka-addr 0.0.0.0:9092 --advertise-kafka-addr localhost:9092
```

2. Schema:

```sql
CREATE TABLE orders (id uuid PRIMARY KEY, status text NOT NULL, total_cents int NOT NULL);
CREATE TABLE outbox (id bigserial PRIMARY KEY, event_id uuid UNIQUE NOT NULL, topic text NOT NULL,
                     key text NOT NULL, payload jsonb NOT NULL, sent_at timestamptz);
CREATE TABLE processed_events (event_id uuid PRIMARY KEY, processed_at timestamptz DEFAULT now());
```

3. Node programs with `pg` and `@confluentinc/kafka-javascript` (its KafkaJS-compatible API: `const { Kafka } = KafkaJS; new Kafka({ kafkaJS: { brokers: ['localhost:9092'] } })`; `kafkajs` itself has had no release since 2023):
   - **writer**: in one transaction, insert an order plus its outbox row. Do this 1,000 times.
   - **relay**:
     1. Loop: `BEGIN; SELECT id, event_id, topic, key, payload FROM outbox WHERE sent_at IS NULL ORDER BY id LIMIT 50 FOR UPDATE SKIP LOCKED;`.
     2. Produce each row and wait for the ack.
     3. If env `CRASH_AFTER_PUBLISH=1`, call `process.exit(1)` here, before the update.
     4. `UPDATE outbox SET sent_at = now() WHERE id = ANY($1); COMMIT`.
   - **consumer**: for each message, `BEGIN; INSERT INTO processed_events(event_id) VALUES ($1) ON CONFLICT DO NOTHING`. If 0 rows were affected, count a duplicate and skip; otherwise apply the effect. Then `COMMIT`.
4. Run the relay with `CRASH_AFTER_PUBLISH=1` once, then restart it normally.
   - Expect the consumer to log ~50 duplicates skipped.
   - Expect `SELECT count(*) FROM processed_events` = 1000.
5. CDC stretch: stop the polling relay and let Debezium read the WAL instead. Connect shares Redpanda's network namespace so `localhost:9092` resolves; add `-p 8083:8083` to the Redpanda `docker run` above for its REST API.

```bash
docker run -d --name saga-connect --network container:saga-rp \
  -e BOOTSTRAP_SERVERS=localhost:9092 -e GROUP_ID=saga-connect \
  -e CONFIG_STORAGE_TOPIC=connect_configs -e OFFSET_STORAGE_TOPIC=connect_offsets -e STATUS_STORAGE_TOPIC=connect_status \
  quay.io/debezium/connect:3.5
curl -s -X POST -H 'Content-Type: application/json' localhost:8083/connectors -d '{
  "name": "outbox",
  "config": {
    "connector.class": "io.debezium.connector.postgresql.PostgresConnector",
    "plugin.name": "pgoutput",
    "database.hostname": "host.docker.internal", "database.port": "5438",
    "database.user": "postgres", "database.password": "pw", "database.dbname": "postgres",
    "topic.prefix": "saga",
    "table.include.list": "public.outbox",
    "transforms": "outbox",
    "transforms.outbox.type": "io.debezium.transforms.outbox.EventRouter",
    "transforms.outbox.table.field.event.id": "event_id",
    "transforms.outbox.table.field.event.key": "key",
    "transforms.outbox.route.by.field": "topic",
    "transforms.outbox.route.topic.replacement": "${routedByValue}"
  }}'
```

   `host.docker.internal` resolves out of the box on Docker Desktop and OrbStack; on Linux add `--add-host host.docker.internal:host-gateway` to the Redpanda `docker run` (Connect shares its network namespace). Debezium images are published on `quay.io/debezium`; the Docker Hub `debezium/connect` image stopped at 2.7. The router's defaults expect `id`/`aggregateid`/`aggregatetype` columns, so the `table.field.event.*` and `route.by.field` keys map them to this schema (Debezium 3.5 Outbox Event Router reference).
   - Stop the connector, run the writer for a minute, then:

```sql
SELECT slot_name, active, pg_size_pretty(pg_wal_lsn_diff(pg_current_wal_lsn(), restart_lsn)) AS retained
FROM pg_replication_slots;
```

   - Expect `retained` to grow while the connector is stopped and shrink after it catches up.

## Node.js angle

- Run the business insert and the outbox insert on one client from `await pool.connect()` between `BEGIN` and `COMMIT`. Calling `pool.query` per statement can use a different connection each time, which silently breaks the atomicity the outbox depends on.
- The dual-write bug in Node reads innocently: `await repo.save(order); await producer.send(event)`. A crash between the two loses the event; sending first can publish an event for a rolled-back order.
- The relay is a single async loop (`while (!stopping) { ... }`) with `FOR UPDATE SKIP LOCKED`. Several replicas can share the work only if per-aggregate ordering doesn't matter (see the ordering caveat in Mechanics). On SIGTERM finish the current batch before exiting.
- Consumers commit offsets only after the side effect and the `processed_events` insert commit; auto-commit on a timer can commit offsets for messages that later fail.

## How to test your understanding here

2. Hands-on: Node + docker Postgres. `orders` + `outbox` tables written in one txn; a relay loop polling `SELECT ... FOR UPDATE SKIP LOCKED` and publishing to docker Redpanda. Kill the relay with `kill -9` between publish and marking sent: expect a duplicate event, which the consumer's `processed_events` table ignores. Stretch: replace the poller with Debezium (`quay.io/debezium/connect:3.5`) and stop the connector to watch `pg_replication_slots` retained WAL grow.
