# Copies vs Splits: Replication and Partitioning

_Field Note · Fundamentals, Sharding · ~12 min_

## Mental model

Replication and partitioning solve different problems and get confused constantly. **Replication** keeps *copies of the same data* on several machines: it buys availability, durability, and read scale, and costs consistency (lag) and failover complexity. **Partitioning (sharding)** puts *different data* on different machines: it buys write throughput and storage capacity, and costs cross-partition queries, transactions, and rebalancing. Real systems usually do both: each partition is itself replicated.

```
            partitioning (split data)  →
           +-----------+  +-----------+  +-----------+
replication| P0 leader |  | P1 leader |  | P2 leader |
(copies)   | P0 replica|  | P1 replica|  | P2 replica|
    ↓      | P0 replica|  | P1 replica|  | P2 replica|
           +-----------+  +-----------+  +-----------+
             keys A-H       keys I-P       keys Q-Z     (range)  or  hash(key) mod/ring (hash)

single-leader replication:   client → leader → WAL stream → followers (async: lag; sync: latency)
```

## Mechanics

**Single-leader replication** (Postgres streaming, MySQL, MongoDB replica sets): all writes go to the leader, which ships its log to followers.
- *Asynchronous:* the leader commits without waiting. Low write latency, but on leader failure the most recent writes not yet shipped are lost, and followers serve stale reads (replication lag, typically milliseconds but seconds or minutes under load or long queries).
- *Synchronous:* the leader waits for at least one follower to confirm. No acknowledged-write loss on failover, but higher latency, and writes stall if the sync follower is down. Postgres can wait for any K of N standbys (`synchronous_standby_names = 'ANY 1 (s1, s2)'`).
- *Failover:* detect the leader is down (timeouts), choose the most up-to-date follower, repoint clients, and fence the old leader so it can't keep accepting writes (split brain). Tools: Patroni (etcd/Consul-backed), cloud-managed failover.

**Read-after-lag anomalies and fixes.**
- *Read-your-writes:* a user updates a profile, then reads from a lagging replica and sees the old one. Fix: read from the leader for N seconds after a write, or track the write's LSN and only read from a replica that has replayed past it.
- *Monotonic reads:* successive reads hit different replicas and data appears to go back in time. Fix: pin a session to one replica.
- *Consistent prefix:* see an answer before its question across partitions. Fix: causally related writes on the same partition.

**Multi-leader and leaderless.** Multi-leader (one leader per region) gives local write latency but requires conflict resolution (last-write-wins loses data; CRDTs or application merges). Leaderless (Dynamo-style: Cassandra, Riak) writes to N replicas and needs W acks, reads R replicas; with R + W > N the read and write sets overlap. That overlap is weaker than it sounds: with a *sloppy quorum* the W acks may come from fallback nodes outside the key's home replicas (hinted handoff delivers them later), concurrent writes still need a conflict rule, and a write that failed on some replicas can still be read from the ones it reached. Repair happens via read repair and anti-entropy (Merkle trees).

**Partitioning schemes.**
- *Range:* keys sorted into ranges (HBase, Bigtable, CockroachDB). Efficient range scans; risk of hot spots on monotonic keys (timestamps all land on the last range). Ranges split automatically as they grow.
- *Hash:* `hash(key)` decides the partition. Even spread, no efficient range scans. Use consistent hashing or a fixed number of virtual partitions (e.g. 1,024 slots mapped to nodes) so adding nodes moves only some data. Redis Cluster uses 16,384 hash slots (`CRC16(key) mod 16384`).
- *Compound:* hash on the first part, range within (Cassandra partition key + clustering key; DynamoDB partition key + sort key).

**Choosing a shard key.** It should (1) appear in most queries so they hit one shard, (2) have high cardinality and even load, and (3) keep transactional data together. `tenant_id` is common for SaaS; beware one giant tenant.

**Secondary indexes on sharded data.** Local (per-partition) indexes mean a query by a non-key attribute must scatter to all partitions and gather. Global indexes are partitioned by the indexed value: reads are fast, but writes must update another partition, usually asynchronously.

**Rebalancing.** Never use `hash mod N` directly: changing N moves almost every key. Pre-split into many more partitions than nodes and move whole partitions; throttle the data movement; route requests through a routing layer (config service, ZooKeeper/etcd, or a proxy such as Vitess vtgate or Citus coordinator).

## Trade-offs

| Replication mode | Write latency | Data loss on leader failure | Read freshness on replicas | Availability for writes |
|---|---|---|---|---|
| Async single-leader | Lowest | Recent writes possible | Lagging | Leader only |
| Sync (1 of N) | +1 RTT | None for acked writes | Lagging on other replicas | Stalls if sync replica down (unless ANY k) |
| Multi-leader | Local | Conflicts instead of loss | Per region | High |
| Leaderless quorum | Quorum RTT | Depends on W | Tunable via R | High |

| Partitioning | Range scans | Hot-spot risk | Rebalancing | Example |
|---|---|---|---|---|
| Range | Yes | High for sequential keys | Split/merge ranges | Bigtable, CockroachDB |
| Hash | No | Low (except hot keys) | Move fixed slots/vnodes | Cassandra, Redis Cluster |
| Directory (lookup table) | Depends | Controllable | Flexible, needs a directory service | Vitess, custom tenant maps |

## Failure modes in production

- **Symptom:** "I saved my profile and it reverted." **Cause:** read from an async replica right after the write. **Fix:** read-your-writes routing (leader for N seconds, or LSN-aware replica selection).
- **Symptom:** after failover, a few minutes of orders are missing. **Cause:** async replication; the promoted follower was behind. **Fix:** synchronous replication for critical data (ANY 1), or accept and reconcile; measure RPO.
- **Symptom:** two primaries accept writes; data diverges. **Cause:** split brain; the old leader wasn't fenced after a network partition. **Fix:** consensus-backed leader election (Patroni + etcd), fencing tokens, STONITH.
- **Symptom:** one shard at 95% CPU, others idle. **Cause:** shard key is `created_date` (range on time) or a giant tenant. **Fix:** hash the key or add a suffix; move the big tenant to a dedicated shard.
- **Symptom:** a reporting query takes the whole cluster down. **Cause:** scatter-gather across all shards with no partition key. **Fix:** a separate analytics store (CDC to a warehouse); require a partition key on OLTP queries.
- **Symptom:** replica lag climbs to hours. **Cause:** a long-running query on the replica conflicting with replay (`max_standby_streaming_delay`), or a write burst. **Fix:** a dedicated replica for long queries; alert on `replay_lag`.

## Worked interview answer

*Prompt: "Our Postgres primary is overloaded. Read replicas or sharding?"*

"First I'd split the load into reads and writes, because the two fixes address different problems. Replicas copy the same data and scale reads; sharding splits the data and scales writes and storage.

If most load is reads, replicas are the cheaper step. The cost is replication lag, so I'd route by consistency need: reads that follow the user's own write, like viewing a profile right after editing it, go to the primary for a short window or to a replica that has replayed past the write's LSN. Everything else, like feeds and search pages, can go to replicas. I'd also make sure failover is automated with fencing, typically Patroni on etcd, and decide whether some data needs synchronous replication so a failover doesn't lose acknowledged writes.

If writes or disk size are the limit, replicas don't help, since every replica replays every write. Then I'd shard. The key choice matters most: it should appear in nearly every query and keep a transaction on one shard. For a SaaS app that's usually tenant id, with large tenants on dedicated shards. I'd pre-split into many logical partitions, say 1,024, mapped to a few physical nodes, so adding a node moves whole partitions instead of rehashing everything. Cross-shard queries go to an analytics copy via CDC rather than scatter-gather on the OLTP cluster.

Before either, I'd check the cheap wins: indexes, query fixes, connection pooling, and a bigger box."

## Hands-on lab

A primary and a streaming replica from the official `postgres` image. The primary only needs a replication role and a `pg_hba.conf` line (`wal_level=replica`, `max_wal_senders` and `hot_standby` are already the defaults); the replica clones it with `pg_basebackup -R`, which also writes `primary_conninfo` and `standby.signal`.

`init-primary.sh`:

```bash
#!/bin/bash
set -e
psql -v ON_ERROR_STOP=1 -U postgres -c "CREATE ROLE repl WITH REPLICATION LOGIN PASSWORD 'repl';"
echo "host replication repl all scram-sha-256" >> "$PGDATA/pg_hba.conf"
```

`docker-compose.yml`:

```yaml
services:
  primary:
    image: postgres:18
    environment: { POSTGRES_PASSWORD: x }
    volumes: ["./init-primary.sh:/docker-entrypoint-initdb.d/init-primary.sh:ro"]
    ports: ["5440:5432"]
    healthcheck:   # TCP check: the init-time server listens only on the socket
      test: ["CMD", "pg_isready", "-h", "127.0.0.1", "-U", "postgres"]
      interval: 1s
      retries: 60
  replica:
    image: postgres:18
    depends_on: { primary: { condition: service_healthy } }
    user: postgres
    environment: { PGPASSWORD: repl }
    entrypoint: ["bash", "-c"]
    command:
      - |
        set -e
        pg_basebackup -h primary -U repl -D /var/lib/postgresql/18/docker -R -X stream
        exec postgres -D /var/lib/postgresql/18/docker
    ports: ["5441:5432"]
```

```bash
chmod +x init-primary.sh && docker compose up -d
export PGPASSWORD=x
p() { psql -h localhost -U postgres -qtA "$@"; }   # -q drops the "INSERT 0 1" tag that would corrupt $id
p -p 5440 -c "CREATE TABLE t(id serial primary key, v text);"
p -p 5440 -c "SELECT application_name, state, sync_state FROM pg_stat_replication;"   # walreceiver|streaming|async
# write on the primary, immediately read on the replica; count misses
for i in $(seq 1 300); do
  id=$(p -p 5440 -c "INSERT INTO t(v) VALUES ('x') RETURNING id")
  p -p 5441 -c "SELECT count(*) FROM t WHERE id=$id"; done | grep -c '^0$'
# widen the lag: bulk insert in the background, then repeat the loop and watch the lag
p -p 5440 -c "INSERT INTO t(v) SELECT md5(g::text) FROM generate_series(1,3000000) g;" &
p -p 5440 -c "SELECT replay_lag, pg_wal_lsn_diff(pg_current_wal_lsn(), replay_lsn) AS bytes_behind FROM pg_stat_replication;"
```

Expected (measured 2026-10-28 with two local PostgreSQL instances set up by the same `pg_basebackup -R` steps): 0 of 300 reads missed at idle, because starting a separate `psql` process takes longer than the lag; 18 of 100 missed during the 3M-row bulk insert, with `replay_lag` at 50-80 ms and 5-14 MB of WAL not yet replayed.

## Node.js angle

- Keep two pools, `primary` and `replica`, and route by intent; for read-your-writes, pin a user's reads to the primary for a few seconds after they write (flag in the session or `AsyncLocalStorage`).
- Measure lag before trusting a replica: `SELECT now() - pg_last_xact_replay_timestamp()` on the replica, exported as a metric.
- Application-level sharding = a routing function plus one pool per shard; the connection math multiplies (shards × processes × pool `max`).
- ORMs hide routing: before relying on replica routing in Prisma, TypeORM or Drizzle, turn on query logging and confirm where reads go inside a transaction and right after a write; a read routed to a replica inside a transaction breaks read-your-writes.

## Further reading

- Kleppmann, *DDIA*, chapter 5 "Replication" and chapter 6 "Partitioning".
- PostgreSQL docs, "High Availability, Load Balancing, and Replication": https://www.postgresql.org/docs/current/high-availability.html
- DeCandia et al., "Dynamo: Amazon's Highly Available Key-value Store" (SOSP 2007).
- Corbett et al., "Spanner: Google's Globally-Distributed Database" (OSDI 2012).
- Patroni documentation (HA Postgres with a DCS).
