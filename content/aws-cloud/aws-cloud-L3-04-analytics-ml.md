---
lesson: aws-cloud-L3-04-analytics-ml
title: Analytics & ML services
skill: aws-cloud
track: technology-services
level: L3
status: verified
version-pin: "CLF-C02"
question-count: 12
updated: 2026-09-26
---

## aws-cloud-L3-04-analytics-ml-q01

```yaml
id: aws-cloud-L3-04-analytics-ml-q01
format: mcq
difficulty: 3
tags: [athena, serverless, service-selection]
source: https://docs.aws.amazon.com/athena/latest/ug/what-is.html
last-verified: 2026-09-26
status: verified
```

### Stem

Analysts need ad-hoc SQL over CSV/Parquet files already sitting in S3, with no
cluster to manage and pay-per-query pricing. Which service fits?

### Options

- A) Amazon Redshift provisioned cluster
- B) Amazon Athena
- C) Amazon RDS with S3 import
- D) Amazon EMR with Spark SQL

### Answer

B

### Why

Athena queries data in place in S3 using schemas from the Glue Data Catalog,
is serverless, and bills per data scanned — precisely the "occasional SQL on a
data lake, zero infrastructure" slot. The others all require loading data or
running managed clusters.

### Why not

- A) A provisioned warehouse bills for running nodes whether or not anyone
  queries.
- C) RDS needs the data imported into a running database instance — ongoing
  cost and an ETL step the requirement excludes.
- D) EMR gives framework control at the price of cluster management; overkill
  for ad-hoc SQL.

## aws-cloud-L3-04-analytics-ml-q02

```yaml
id: aws-cloud-L3-04-analytics-ml-q02
format: mcq
difficulty: 3
tags: [firehose, kinesis, streaming-ingestion]
source: https://docs.aws.amazon.com/firehose/latest/dev/what-is-this-service.html
last-verified: 2026-09-26
status: verified
```

### Stem

Clickstream events must land in S3 in compressed batches for later analysis.
No application will consume the stream in real time, and the team wants zero
shard or consumer management. Which ingestion service is the right pick?

### Options

- A) Amazon MSK with Kafka Connect
- B) Amazon SQS with a Lambda that appends to S3 objects
- C) Kinesis Data Streams with a custom S3 writer consumer
- D) Amazon Data Firehose with an S3 destination

### Answer

D

### Why

Firehose is the fully managed delivery pipe: it buffers by size and interval,
batches, optionally compresses and transforms, then writes to S3/Redshift/
OpenSearch — no shards, no consumer code. The heuristic: Streams when
something must *process* records; Firehose when records only need to *land*.

### Why not

- A) Running Kafka plus connectors is maximal ops for a no-consumer use case.
- B) S3 objects are immutable — "append" means rewrite; SQS+Lambda is a
  fan-out queue, not a batching loader.
- C) Works, but you now own shard capacity and a consumer app for a problem
  Firehose solves as configuration.

## aws-cloud-L3-04-analytics-ml-q03

```yaml
id: aws-cloud-L3-04-analytics-ml-q03
format: what-breaks
difficulty: 4
tags: [kinesis, partition-key, ordering]
source: https://docs.aws.amazon.com/streams/latest/dev/key-concepts.html
last-verified: 2026-09-26
status: verified
```

### Stem

To spread load evenly across Kinesis shards, a team changes the producer's
partition key from `deviceId` to a random UUID per record. What breaks?

### Scenario

Downstream consumers apply per-device state machines (e.g. "door opened" must
precede "door closed").

### Options

- A) Throughput — random keys concentrate traffic on one shard
- B) Checkpointing — the Kinesis Client Library cannot checkpoint a stream whose records carry non-deterministic partition keys, so consumers lose their place
- C) Retention — randomly keyed records expire after 1 hour instead of 24
- D) Per-device ordering — records for one device now scatter across shards, and Kinesis only guarantees order within a shard

### Answer

D

### Why

Kinesis guarantees ordering per shard, and a record's shard is chosen by
hashing its partition key. Same key → same shard → ordered; random keys
destroy that, so device state machines see events out of order. The fix for
hot shards is a higher-cardinality but still *deterministic* key, not
randomness, when ordering matters.

### Why not

- A) Random keys are the best case for even distribution — throughput
  improves; that's the seduction of the change.
- B) KCL checkpoints per shard by sequence number; key entropy is irrelevant
  to it.
- C) Retention is a stream-level setting (24 h default, extendable to 365
  days) unrelated to keys.

## aws-cloud-L3-04-analytics-ml-q04

```yaml
id: aws-cloud-L3-04-analytics-ml-q04
format: cloze-config
difficulty: 4
tags: [firehose, redshift, compression]
source: https://docs.aws.amazon.com/firehose/latest/dev/create-destination.html
last-verified: 2026-09-26
status: verified
```

### Stem

This Firehose stream delivers to Redshift via an intermediate S3 bucket. Only
one compression format is supported for Redshift loads — fill it in.

### Config

```yaml
DeliveryStream:
  Type: AWS::KinesisFirehose::DeliveryStream
  Properties:
    RedshiftDestinationConfiguration:
      ClusterJDBCURL: jdbc:redshift://analytics.abc123.eu-west-1.redshift.amazonaws.com:5439/prod
      CopyCommand:
        DataTableName: clicks
      S3Configuration:
        BucketARN: arn:aws:s3:::firehose-staging
        CompressionFormat: ____
```

### Answer

`GZIP` (accepted: `UNCOMPRESSED` disables compression but the stem asks for
the supported compression format, so `GZIP`)

### Why

For Redshift destinations Firehose stages data in S3 and issues a COPY;
Snappy, Zip, and Hadoop-Compatible Snappy "is not available for Firehose
streams with Amazon Redshift as the destination", so GZIP is the only
compression Firehose allows on that path. A classic
"same service, destination-specific constraint" trap.

## aws-cloud-L3-04-analytics-ml-q05

```yaml
id: aws-cloud-L3-04-analytics-ml-q05
format: what-breaks
difficulty: 4
tags: [athena, partitioning, cost]
source: https://docs.aws.amazon.com/athena/latest/ug/partitions.html
last-verified: 2026-09-26
status: verified
```

### Stem

A team lands raw JSON logs in one flat S3 prefix and points hourly Athena
dashboards at the table. What breaks as the dataset grows into terabytes?

### Scenario

The table has no partitions and stores row-oriented JSON; Athena bills per
data scanned.

### Options

- A) S3 throttles Athena to one query at a time per prefix
- B) Every query scans the whole dataset, so query cost and latency grow linearly with total data — even for "last hour" dashboards
- C) The Glue Data Catalog truncates schemas beyond 100 columns
- D) Athena rejects tables larger than 1 TB

### Answer

B

### Why

Without partitions (e.g. `dt=2026-09-18/`) Athena cannot prune; a query for
one hour still reads every object, and JSON forces full-row reads. Partition
by date/hour and convert to Parquet, and the same dashboard scans megabytes
instead of terabytes — the two standard levers for Athena cost.

### Why not

- A) S3 scales per-prefix request rates; it doesn't serialize Athena queries.
- C) Glue catalogs thousands of columns; 100 is invented.
- D) Athena happily queries petabyte-scale tables; there is no such cap.

## aws-cloud-L3-04-analytics-ml-q06

```yaml
id: aws-cloud-L3-04-analytics-ml-q06
format: mcq
difficulty: 3
tags: [opensearch, log-analytics, service-selection]
source: https://docs.aws.amazon.com/opensearch-service/latest/developerguide/what-is.html
last-verified: 2026-09-26
status: verified
```

### Stem

An SRE team wants interactive full-text search over application logs with
near-real-time dashboards (Kibana-style). Which managed service is designed
for this?

### Options

- A) Amazon OpenSearch Service with OpenSearch Dashboards
- B) Amazon QuickSight reading logs from S3
- C) AWS CloudTrail Lake
- D) Amazon Redshift with materialized views refreshed on a schedule

### Answer

A

### Why

OpenSearch Service is the managed search-and-analytics engine (the
Elasticsearch/Kibana lineage): inverted-index full-text search, aggregations,
and Dashboards for live log exploration — the standard sink for the
observability use case.

### Why not

- B) QuickSight is BI over structured datasets; it isn't a low-latency
  full-text log search engine.
- C) CloudTrail Lake queries *CloudTrail events* with SQL — audit activity,
  not application logs.
- D) A warehouse can aggregate logs but has no interactive full-text search
  workflow.

## aws-cloud-L3-04-analytics-ml-q07

```yaml
id: aws-cloud-L3-04-analytics-ml-q07
format: command-recall
difficulty: 3
tags: [glue, crawler, cli]
source: https://docs.aws.amazon.com/cli/latest/reference/glue/start-crawler.html
last-verified: 2026-09-26
status: verified
```

### Stem

New data just landed in the lake and the Glue crawler `sales-crawler` must run
now (outside its schedule) to refresh the Data Catalog. What is the CLI
command?

### Answer

`aws glue start-crawler --name sales-crawler`

### Why

`start-crawler` triggers an on-demand crawl; the crawler infers schemas and
creates/updates catalog tables that Athena and Redshift Spectrum then query.
(For event-driven lakes, the same effect is automated by triggering the
crawler from S3 events via EventBridge.)

## aws-cloud-L3-04-analytics-ml-q08

```yaml
id: aws-cloud-L3-04-analytics-ml-q08
format: debug-snippet
difficulty: 4
tags: [kinesis, hot-shard, throughput]
source: https://docs.aws.amazon.com/streams/latest/dev/service-sizes-and-limits.html
last-verified: 2026-09-26
status: verified
```

### Stem

This producer intermittently fails with
`ProvisionedThroughputExceededException` although the stream has 8 shards and
aggregate traffic is well under the stream's total capacity. Why?

### Code

```python
for event in events:
    kinesis.put_record(
        StreamName="orders",
        Data=json.dumps(event),
        PartitionKey="orders-stream"   # same key for every record
    )
```

### Options

- A) A constant partition key hashes every record to one shard, so that single shard's per-shard write limit (1 MB/s or 1,000 records/s) is exceeded while the other 7 idle
- B) `put_record` is deprecated; only `put_records` avoids throttling
- C) 8 shards is below the minimum of 10 for production streams
- D) JSON payloads require base64 encoding before `put_record`

### Answer

A

### Why

Write capacity is enforced *per shard*: 1 MB/s or 1,000 records/s each. The
partition key decides the shard, so one constant key turns an 8-shard stream
into a 1-shard stream. Use a high-cardinality key (e.g. order id) to spread
records — and keep it deterministic if ordering per entity matters.

### Why not

- B) `put_record` is fully supported; `put_records` batches for efficiency but
  obeys the same per-shard limits.
- C) Streams can have a single shard; there is no 10-shard minimum.
- D) The SDK handles blob encoding; payload format doesn't cause throttling.

## aws-cloud-L3-04-analytics-ml-q09

```yaml
id: aws-cloud-L3-04-analytics-ml-q09
format: fill-blank
difficulty: 4
tags: [redshift-spectrum, external-schema, data-lake]
source: https://docs.aws.amazon.com/redshift/latest/dg/c-getting-started-using-spectrum-create-external-table.html
last-verified: 2026-09-26
status: verified
```

### Stem

Complete the Redshift statement that exposes a Glue Data Catalog database so
the cluster can query S3 data via Redshift Spectrum and join it with local
tables.

### Code

```sql
CREATE ____ SCHEMA lake
FROM DATA CATALOG
DATABASE 'clickstream'
IAM_ROLE 'arn:aws:iam::111122223333:role/spectrum-role';
```

### Answer

`EXTERNAL`

### Why

Spectrum reads S3 through *external* schemas/tables backed by the Glue Data
Catalog; the data never loads into cluster storage, and Spectrum's fleet does
the S3 scanning. This is the pattern for joining warehouse tables with lake
data without an ETL load step.

## aws-cloud-L3-04-analytics-ml-q10

```yaml
id: aws-cloud-L3-04-analytics-ml-q10
format: fill-blank
difficulty: 4
tags: [athena, partitions, hive]
source: https://docs.aws.amazon.com/athena/latest/ug/msck-repair-table.html
last-verified: 2026-09-26
status: verified
```

### Stem

New Hive-style partition folders (`dt=2026-09-18/`) were added to S3, but
Athena queries don't see the new data. Complete the statement that registers
the new partitions in the catalog.

### Code

```sql
____ REPAIR TABLE web_logs;
```

### Answer

`MSCK`

### Why

`MSCK REPAIR TABLE` scans the table's S3 location for Hive-compatible
partition directories and adds the missing ones to the metastore. (At scale,
partition projection or explicit `ALTER TABLE ADD PARTITION` avoids the full
scan — but MSCK is the canonical repair command.)

## aws-cloud-L3-04-analytics-ml-q11

```yaml
id: aws-cloud-L3-04-analytics-ml-q11
format: order-steps
difficulty: 3
tags: [data-lake, glue, quicksight]
source: https://docs.aws.amazon.com/glue/latest/dg/catalog-and-crawler.html
last-verified: 2026-09-26
status: verified
```

### Stem

Order the steps to stand up a serverless "data lands → business dashboard"
pipeline on AWS.

### Steps

- A) Query the table with Athena to validate the schema and build the dataset SQL
- B) Land raw files in an S3 bucket/prefix layout
- C) Run a Glue crawler to infer the schema into a Data Catalog table
- D) Point a QuickSight dataset at the Athena query and build the dashboard

### Answer

B, C, A, D

### Why

The lake pattern is storage-first: S3 holds the data, the Glue Data Catalog
holds the schema (crawler-inferred), Athena provides the SQL engine over
both, and QuickSight (via its Athena connector, caching in SPICE) is the BI
layer. Each layer is serverless and independently replaceable.

## aws-cloud-L3-04-analytics-ml-q12

```yaml
id: aws-cloud-L3-04-analytics-ml-q12
format: mcq
difficulty: 3
tags: [ml-services, textract, service-selection]
source: https://docs.aws.amazon.com/textract/latest/dg/what-is.html
last-verified: 2026-09-26
status: verified
```

### Stem

A back-office workflow must pull text, key-value pairs and tables out of
scanned PDF invoices — no ML team, no model training. Which service does this
out of the box?

### Options

- A) Amazon Rekognition
- B) Amazon Comprehend
- C) Amazon Textract
- D) Amazon SageMaker

### Answer

C

### Why

Textract is purpose-built OCR-plus-structure: it extracts raw text, forms
(key-value pairs) and tables from scanned documents via API, with specialized
invoice/receipt analysis. It is the "documents in, structured data out"
service requiring zero model work.

### Why not

- A) Rekognition analyzes images/video for objects, faces and moderation; its
  text detection targets text *in scenes*, not document structure.
- B) Comprehend runs NLP (entities, sentiment) on text you already extracted —
  a downstream step.
- D) SageMaker is the build-your-own-model platform; the requirement
  explicitly rules out training.
