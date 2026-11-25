# Message Queues and Delivery Guarantees: Go angle

Shared notes: [NOTES.md](NOTES.md)

## Hands-on lab

```bash
docker run -d --name rp -p 9092:9092 redpandadata/redpanda:latest \
  redpanda start --overprovisioned --smp 1 --kafka-addr 0.0.0.0:9092 --advertise-kafka-addr localhost:9092
docker exec rp rpk topic create orders -p 3
docker run -d --name qpg -e POSTGRES_PASSWORD=x -p 5437:5432 postgres:18
psql postgres://postgres:x@localhost:5437/postgres -c \
 "CREATE TABLE processed(msg_id text primary key); CREATE TABLE effects(id serial, msg_id text);"
```

Consumer (franz-go, `github.com/twmb/franz-go/pkg/kgo`, plus `pgx`) with `kgo.DisableAutoCommit()`, in a scratch module since the labs module is stdlib only (`mkdir /tmp/redelivery && cd /tmp/redelivery && go mod init scratch && go get github.com/twmb/franz-go/pkg/kgo github.com/jackc/pgx/v5`). `CommitRecords` commits the offset after each record, which is what Kafka expects (the next offset to read):
1. Poll a batch; for each record insert into `effects`; `time.Sleep(2*time.Second)`; then `CommitRecords`.
2. Produce 100 records (`rpk topic produce orders`), start the consumer, and `kill -9` it during the sleep.
3. Restart it. Expected: `SELECT msg_id, count(*) FROM effects GROUP BY 1 HAVING count(*)>1` shows duplicates.
4. Change processing to one transaction: `INSERT INTO processed(msg_id) VALUES ($1) ON CONFLICT DO NOTHING`; only if a row was inserted, insert into `effects`; commit; then commit the offset. Repeat the kill. Expected: zero duplicate rows.

## How to test your understanding here

2. Hands-on: docker Redpanda or Kafka + a Go consumer (franz-go). Kill the consumer with `kill -9` mid-batch after processing but before commit. Expected: messages processed twice on restart. Add a `processed_messages(id PRIMARY KEY)` table in Postgres and `INSERT ... ON CONFLICT DO NOTHING` in the same txn as the side effect: duplicates now no-op.
