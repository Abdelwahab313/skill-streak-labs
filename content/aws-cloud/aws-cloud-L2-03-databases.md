---
lesson: aws-cloud-L2-03-databases
title: RDS, Aurora, DynamoDB
skill: aws-cloud
track: technology-services
level: L2
status: verified
version-pin: "CLF-C02"
question-count: 12
updated: 2026-09-26
---

## aws-cloud-L2-03-databases-q01

```yaml
id: aws-cloud-L2-03-databases-q01
format: mcq
difficulty: 2
tags: [rds, multi-az, high-availability]
source: https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/Concepts.MultiAZSingleStandby.html
last-verified: 2026-09-26
status: verified
```

### Stem

What does enabling Multi-AZ on an RDS DB instance (single standby) provide?

### Options

- A) A second reader endpoint in another AZ that serves read-only traffic, reducing query load on the primary instance
- B) A synchronously replicated standby in another AZ that takes over automatically on failure
- C) Automatic sharding of the database across two Availability Zones
- D) A continuously updated copy in a second Region for disaster recovery

### Answer

B

### Why

Multi-AZ is an availability feature: RDS keeps a synchronous standby replica
in a different AZ and fails over to it automatically (DNS repoints the same
endpoint) during instance, storage, or AZ failure. The standby serves no
traffic in the single-standby deployment.

### Why not

- A) Describes a read replica — the classic Multi-AZ confusion; the standby
  is not readable (Multi-AZ *DB cluster* deployments with two readable
  standbys are a different, newer topology).
- C) RDS never shards; it is a single-node relational engine with replicas.
- D) Multi-AZ stays within one Region; cross-Region DR uses cross-Region
  read replicas or backups.

## aws-cloud-L2-03-databases-q02

```yaml
id: aws-cloud-L2-03-databases-q02
format: mcq
difficulty: 3
tags: [read-replicas, replication, scaling]
source: https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/USER_ReadRepl.html
last-verified: 2026-09-26
status: verified
```

### Stem

An RDS read replica uses which replication mode, with what consequence for
applications?

### Options

- A) Asynchronous replication — reads from the replica can return slightly stale data
- B) Two-phase commit — writes block until every replica acknowledges
- C) Synchronous replication — reads from the replica are always current
- D) Synchronous replication — the copy is kept transactionally identical at all times, which is exactly why replicas cannot serve any read traffic

### Answer

A

### Why

Read replicas replicate asynchronously from the source; replica lag means an
application reading its own just-written data from a replica may not see it.
That eventual-consistency caveat is the price of offloading read traffic —
and the key contrast with the synchronous (but unreadable) Multi-AZ standby.

### Why not

- B) No RDS engine coordinates writes with replicas via 2PC; writes commit
  locally and ship asynchronously.
- C) Grants replicas a consistency guarantee they don't have — the direct
  swap of Multi-AZ's property onto replicas.
- D) Mixes both features' attributes: synchronous-and-unreadable is the
  Multi-AZ standby, not the read replica.

## aws-cloud-L2-03-databases-q03

```yaml
id: aws-cloud-L2-03-databases-q03
format: mcq
difficulty: 3
tags: [aurora, storage, architecture]
source: https://docs.aws.amazon.com/AmazonRDS/latest/AuroraUserGuide/Aurora.Overview.StorageReliability.html
last-verified: 2026-09-26
status: verified
```

### Stem

Architecturally, what distinguishes Aurora's storage from standard RDS?

### Options

- A) A shared, self-healing cluster volume with copies of the data across three AZs, which all DB instances in the cluster attach to
- B) Storage replicated two ways within a single AZ to cut cost
- C) Locally attached NVMe drives on each database instance, giving every node its own low-latency copy of the data that it keeps in sync with its peers
- D) An S3 bucket mounted directly as the data directory

### Answer

A

### Why

Aurora separates compute from storage: one distributed cluster volume keeps
copies of the data across three AZs in the Region and grows automatically,
while the writer and up to 15 Aurora Replicas attach to that same volume. Replicas therefore
need no full data copies of their own — which is why Aurora failover and
replica creation are fast.

### Why not

- B) Inverts the durability story — copies span three AZs, not one.
- C) Local NVMe is instance-store thinking; Aurora compute nodes are
  stateless against the shared volume.
- D) Aurora backs up *to* S3 but does not run on it; S3 is object storage,
  not a block device for a database engine.

## aws-cloud-L2-03-databases-q04

```yaml
id: aws-cloud-L2-03-databases-q04
format: mcq
difficulty: 3
tags: [dynamodb, service-model, use-cases]
source: https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/Introduction.html
last-verified: 2026-09-26
status: verified
```

### Stem

A team needs single-digit-millisecond key-based lookups at millions of
requests per second, with no servers to manage and no fixed schema. Which
AWS database fits?

### Options

- A) Amazon Redshift
- B) Amazon DynamoDB
- C) Amazon RDS for PostgreSQL
- D) Amazon ElastiCache for Redis (as the primary datastore)

### Answer

B

### Why

DynamoDB is the serverless key-value/document store built for exactly this:
horizontal partitioning gives consistent single-digit-millisecond latency at
arbitrary scale, with capacity on demand and no schema beyond the key
attributes.

### Why not

- A) Redshift is a columnar data warehouse for analytical scans, not
  high-throughput point lookups.
- C) Relational engines scale reads with replicas but writes vertically; the
  scale and "no servers" requirements rule RDS out.
- D) ElastiCache delivers the latency but is an in-memory cache/store the
  team would have to size and manage as a cluster — it's the complement to a
  database here, not the serverless primary store asked for.

## aws-cloud-L2-03-databases-q05

```yaml
id: aws-cloud-L2-03-databases-q05
format: fill-blank
difficulty: 3
tags: [dynamodb, primary-key, partition-key]
source: https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/HowItWorks.CoreComponents.html
last-verified: 2026-09-26
status: verified
```

### Stem

This table stores orders per customer, so each customer can have many orders
sorted by date. Fill in the key type for the `OrderDate` attribute.

### Code

```bash
aws dynamodb create-table --table-name Orders \
  --attribute-definitions \
      AttributeName=CustomerId,AttributeType=S \
      AttributeName=OrderDate,AttributeType=S \
  --key-schema \
      AttributeName=CustomerId,KeyType=HASH \
      AttributeName=OrderDate,KeyType=____ \
  --billing-mode PAY_PER_REQUEST
```

### Answer

`RANGE`

### Why

A composite primary key pairs a partition key (`HASH`) with a sort key
(`RANGE`): items sharing a partition key are stored together ordered by the
sort key, enabling "all orders for customer X, by date" queries. The API
keeps the older HASH/RANGE names even though docs say partition/sort key.

## aws-cloud-L2-03-databases-q06

```yaml
id: aws-cloud-L2-03-databases-q06
format: what-breaks
difficulty: 3
tags: [rds, storage-full, monitoring]
source: https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/CHAP_Troubleshooting.html
last-verified: 2026-09-26
status: verified
```

### Stem

A production RDS MySQL instance was created with 100 GB of gp3 storage and
storage autoscaling disabled. The team monitors CPU but not disk. What breaks
as the data grows past the allocation?

### Scenario

Tables grow steadily; binary logs and temp tables consume the remainder;
FreeStorageSpace reaches zero.

### Options

- A) RDS silently expands storage in 10% increments and bills for it
- B) Old rows are evicted automatically, oldest-first, to free space
- C) The instance keeps running normally, because gp3 volumes under RDS are thin-provisioned and the 100 GB figure only sets the billing baseline, not a physical ceiling
- D) The instance status changes to `storage-full` and the instance can become unavailable until storage is increased

### Answer

D

### Why

With autoscaling off, allocated storage is a hard ceiling: at zero free space
the instance status changes to `storage-full` and the instance "might no
longer be available"; recovery requires modifying the instance to add
storage. Monitoring FreeStorageSpace — or enabling storage
autoscaling — is the defense.

### Why not

- A) Automatic growth is exactly the opt-in "storage autoscaling" feature the
  team disabled.
- B) Databases never evict committed rows; TTL-style eviction is a cache
  behavior.
- C) Allocated RDS storage is provisioned capacity, not an elastic pool.

## aws-cloud-L2-03-databases-q07

```yaml
id: aws-cloud-L2-03-databases-q07
format: command-recall
difficulty: 3
tags: [rds, snapshots, cli]
source: https://docs.aws.amazon.com/cli/latest/reference/rds/create-db-snapshot.html
last-verified: 2026-09-26
status: verified
```

### Stem

What AWS CLI command takes a manual snapshot named `pre-migration` of the RDS
DB instance `prod-db`?

### Answer

`aws rds create-db-snapshot --db-instance-identifier prod-db --db-snapshot-identifier pre-migration`
(accepted: flags in either order)

### Why

Manual snapshots via `create-db-snapshot` persist until deleted — unlike
automated backups, which expire with the retention window (and are deleted
with the instance unless you choose to retain them). Taking one before risky changes is the
standard operating procedure.

## aws-cloud-L2-03-databases-q08

```yaml
id: aws-cloud-L2-03-databases-q08
format: debug-snippet
difficulty: 3
tags: [dynamodb, hot-partition, throttling]
source: https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/burst-adaptive-capacity.html
last-verified: 2026-09-26
status: verified
```

### Stem

A metrics table is being throttled (`ProvisionedThroughputExceededException`)
even though consumed capacity is far below the table's provisioned total.
Here is the key schema. What is the design flaw?

### Code

```bash
aws dynamodb create-table --table-name Metrics \
  --attribute-definitions \
      AttributeName=MetricDate,AttributeType=S \
      AttributeName=Timestamp,AttributeType=S \
  --key-schema \
      AttributeName=MetricDate,KeyType=HASH \
      AttributeName=Timestamp,KeyType=RANGE \
  --provisioned-throughput ReadCapacityUnits=5000,WriteCapacityUnits=5000
```

### Options

- A) Provisioned throughput above 1000 WCU requires on-demand mode
- B) The table is missing a global secondary index to spread the writes
- C) All of a day's writes share one partition key value (`MetricDate`), concentrating load on a single partition — a hot partition throttles even when total capacity is idle
- D) String timestamps cannot be used as a RANGE key; they must be numeric

### Answer

C

### Why

Throughput is divided across partitions, and each partition sustains at most
3,000 RCU / 1,000 WCU; a date-based partition key funnels the whole day's
traffic into one partition. High-cardinality keys (or write sharding — e.g.
suffixing the date with a shard number) spread load; table-level capacity
can't compensate for a hot key.

### Why not

- A) Provisioned mode has no such ceiling; on-demand is an alternative
  billing mode, not a requirement.
- B) GSIs serve alternate query patterns; base-table writes still land on the
  base table's hot partition.
- D) String sort keys are standard — ISO-8601 timestamps sort correctly as
  strings.

## aws-cloud-L2-03-databases-q09

```yaml
id: aws-cloud-L2-03-databases-q09
format: cloze-config
difficulty: 2
tags: [rds, backups, retention]
source: https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/USER_WorkingWithAutomatedBackups.BackupRetention.html
last-verified: 2026-09-26
status: verified
```

### Stem

Automated backups (and thus point-in-time recovery) are governed by one
CloudFormation property. Fill in its name to retain backups for 14 days.

### Config

```yaml
ProdDatabase:
  Type: AWS::RDS::DBInstance
  Properties:
    Engine: postgres
    DBInstanceClass: db.r6g.large
    AllocatedStorage: "200"
    ____: 14
```

### Answer

`BackupRetentionPeriod`

### Why

`BackupRetentionPeriod` (0–35 days) turns automated backups on and sets how
far back point-in-time recovery can reach; setting it to 0 disables automated
backups entirely — a value worth catching in review on any production
template.

## aws-cloud-L2-03-databases-q10

```yaml
id: aws-cloud-L2-03-databases-q10
format: mcq
difficulty: 3
tags: [purpose-built-databases, service-selection]
source: https://docs.aws.amazon.com/neptune/latest/userguide/intro.html
last-verified: 2026-09-26
status: verified
```

### Stem

Which AWS database service is purpose-built for highly connected data —
social graphs, recommendation engines, fraud rings — queried by traversing
relationships?

### Options

- A) Amazon DocumentDB
- B) Amazon Keyspaces
- C) Amazon Timestream
- D) Amazon Neptune

### Answer

D

### Why

Neptune is AWS's managed graph database, supporting property-graph
(openCypher/Gremlin) and RDF/SPARQL workloads where relationship traversal
is the primary access pattern. AWS maps each data model to a purpose-built
service; graph maps to Neptune.

### Why not

- A) DocumentDB is the MongoDB-compatible document store — JSON documents,
  not edges.
- B) Keyspaces is Cassandra-compatible wide-column storage.
- C) Timestream targets time-series telemetry, ordered by time rather than
  linked by relationships.

## aws-cloud-L2-03-databases-q11

```yaml
id: aws-cloud-L2-03-databases-q11
format: what-breaks
difficulty: 3
tags: [rds, failover, dns, multi-az]
source: https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/Concepts.MultiAZ.Failover.html
last-verified: 2026-09-26
status: verified
```

### Stem

During a Multi-AZ failover test, RDS promotes the standby within about two
minutes — but one legacy application stays broken for hours afterward, still
timing out. The app resolves the DB endpoint once at startup and caches the
IP forever (JVM with an unbounded DNS cache). What broke?

### Scenario

Failover completed; the RDS endpoint's DNS record now points at the new
primary's address; other applications reconnected within a couple of minutes.

### Options

- A) RDS failover requires every client to be restarted by design
- B) The new primary refuses connections until the old instance is manually deleted
- C) The app keeps connecting to the old primary's IP because it never re-resolves the endpoint — RDS failover works by updating DNS, so clients must honor the record's TTL
- D) The security group rules were dropped during failover and must be re-created

### Answer

C

### Why

Multi-AZ failover repoints the *DNS name* of the endpoint at the standby's
address; nothing about a client's cached IP is fixed up. Clients that
never refresh cached lookups (some JVM configurations default to that;
AWS recommends a `networkaddress.cache.ttl` of no more than 60 seconds)
keep dialing a dead address. The fix is bounded DNS caching and reconnect
logic — an application-side responsibility.

### Why not

- A) Well-behaved clients reconnect automatically; restart is only the
  workaround for broken caching.
- B) The promoted standby serves traffic immediately; the old instance is
  rebuilt as the new standby.
- D) Security groups attach to the instance/subnet configuration and are
  untouched by failover.

## aws-cloud-L2-03-databases-q12

```yaml
id: aws-cloud-L2-03-databases-q12
format: fill-blank
difficulty: 3
tags: [dynamodb, billing-mode, on-demand]
source: https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/on-demand-capacity-mode.html
last-verified: 2026-09-26
status: verified
```

### Stem

For a spiky, unpredictable workload the team wants DynamoDB to bill per
request with no capacity planning. Fill in the billing mode value.

### Code

```bash
aws dynamodb create-table --table-name Events \
  --attribute-definitions AttributeName=EventId,AttributeType=S \
  --key-schema AttributeName=EventId,KeyType=HASH \
  --billing-mode ____
```

### Answer

`PAY_PER_REQUEST`

### Why

`PAY_PER_REQUEST` is on-demand capacity mode: DynamoDB scales instantly and
bills per read/write request unit, suited to unpredictable traffic. The
alternative, `PROVISIONED`, is cheaper for steady, forecastable load —
choosing between them is the exam's canonical DynamoDB cost question.
