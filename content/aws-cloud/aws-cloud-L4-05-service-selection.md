---
lesson: aws-cloud-L4-05-service-selection
title: Tricky service selection
skill: aws-cloud
track: technology-services
level: L4
status: verified
version-pin: "CLF-C02"
question-count: 12
updated: 2026-09-26
---

## aws-cloud-L4-05-service-selection-q01

```yaml
id: aws-cloud-L4-05-service-selection-q01
format: mcq
difficulty: 4
tags: [cloudfront, global-accelerator, edge]
source: https://aws.amazon.com/global-accelerator/faqs/
last-verified: 2026-09-26
status: verified
```

### Stem

Two services accelerate global traffic over AWS's edge network: CloudFront
and Global Accelerator. A workload is a *non-HTTP* TCP trading gateway that
needs two static anycast IPs and fast Regional failover — no caching. Which
fits, and why is the other wrong?

### Options

- A) CloudFront — it supports arbitrary TCP via origin protocol policies
- B) Either works — both provide static IPs and protocol-agnostic proxying
- C) Global Accelerator — static anycast IPs proxying TCP/UDP to Regional endpoints; CloudFront is an HTTP(S) CDN with dynamic edge-assigned domains
- D) Global Accelerator for the static anycast IPs, but CloudFront must be layered in front of it to provide the health-check-driven Regional failover

### Answer

C

### Why

Global Accelerator gives two static anycast IPv4 addresses, ingests any
TCP/UDP at the nearest edge, and rides the AWS backbone to healthy Regional
endpoints with near-instant failover (no DNS/TTL dependency). CloudFront is
content delivery for HTTP(S) with caching and a distribution domain name —
different layer, different job; the overlap is only "both use edge
locations."

### Why not

- A) CloudFront speaks HTTP(S) to viewers, full stop.
- B) CloudFront offers neither static IPs (barring the separate anycast
  static-IP offering for HTTPS use cases) nor non-HTTP protocols.
- D) Chaining them is incoherent for raw TCP; GA alone does health-based
  Regional failover.

## aws-cloud-L4-05-service-selection-q02

```yaml
id: aws-cloud-L4-05-service-selection-q02
format: mcq
difficulty: 4
tags: [sqs, kinesis, streaming, replay]
source: https://docs.aws.amazon.com/streams/latest/dev/introduction.html
last-verified: 2026-09-26
status: verified
```

### Stem

An event pipeline needs: multiple independent consumer applications reading
the *same* records, strict per-key ordering, and the ability to re-read
yesterday's data after fixing a consumer bug. SQS or Kinesis Data Streams —
which, and on what grounds?

### Options

- A) Kinesis Data Streams — records persist for a retention window and are readable by many consumers with per-shard ordering; SQS deletes each message once one consumer processes it
- B) Either — both retain data for replay by design
- C) SQS FIFO — per-key message groups give the strict ordering, multiple consumer applications can share the queue simultaneously, and the 14-day retention window covers re-reading yesterday's data
- D) SQS standard — its unlimited throughput covers all three requirements

### Answer

A

### Why

The requirements are a *log*, not a *queue*: Kinesis retains records
(24 hours default, extendable to 365 days), any number of consumers iterate
independently with their own checkpoints, and partition keys give
per-shard order. SQS's contract is destructive consumption — delivered,
processed, deleted — with no replay and competing (not independent)
consumers.

### Why not

- B) SQS retention is a TTL for *unconsumed* messages, not a replayable
  history.
- C) FIFO adds ordering but consumption remains destructive and
  single-team; yesterday's processed messages are gone.
- D) Standard SQS has no ordering, no multi-reader fanout of the same
  message, no replay.

## aws-cloud-L4-05-service-selection-q03

```yaml
id: aws-cloud-L4-05-service-selection-q03
format: mcq
difficulty: 4
tags: [efs, ebs, fsx, shared-storage]
source: https://docs.aws.amazon.com/efs/latest/ug/whatisefs.html
last-verified: 2026-09-26
status: verified
```

### Stem

Dozens of Linux EC2 instances across three AZs must concurrently read and
write the same POSIX file tree, which must grow elastically. EBS Multi-
Attach was proposed. What is the right call?

### Options

- A) EBS Multi-Attach — attach a single io2 volume to all the instances at once, format it ext4, and let the kernel's file locking coordinate the concurrent readers and writers across nodes
- B) Amazon EFS — NFS-based shared file storage across AZs with elastic capacity; Multi-Attach io2 is single-AZ, requires a cluster-aware filesystem, and caps at 16 nodes
- C) One EBS volume per instance, synced with rsync on cron
- D) S3 mounted via Mountpoint, since it is POSIX-complete

### Answer

B

### Why

EFS is the managed answer to "many Linux instances, one filesystem":
NFS mounts from any AZ (Regional storage class), elastic sizing, per-
performance-mode tuning. Multi-Attach is a niche block-level feature — same
AZ only, io1/io2 only, up to 16 Nitro instances, and "standard file
systems, such as XFS and EXT4, are not designed to be accessed
simultaneously by multiple servers" — nothing coordinates the block layer; it exists for clustered filesystems/apps (GFS2, clustered DBs).

### Why not

- A) Formatting a Multi-Attach volume ext4 and mounting it from many nodes
  is a data-corruption recipe — the precise trap this question exists for.
- C) rsync gives eventual, conflict-prone copies, not one shared tree.
- D) Mountpoint for S3 is deliberately not POSIX-complete (no appends to
  existing objects, no locking) — fine for read-heavy data lakes, wrong
  for general shared read-write trees.

## aws-cloud-L4-05-service-selection-q04

```yaml
id: aws-cloud-L4-05-service-selection-q04
format: mcq
difficulty: 4
tags: [athena, redshift, analytics-selection]
source: https://docs.aws.amazon.com/athena/latest/ug/when-should-i-use-ate.html
last-verified: 2026-09-26
status: verified
```

### Stem

Analysts run a few dozen ad-hoc SQL queries per day over ~5 TB of Parquet
files in S3. Separately, a BI platform runs thousands of concurrent
dashboard queries per hour over curated, frequently joined tables with
tight latency needs. Match the tools.

### Options

- A) Redshift for both — Spectrum lets the same cluster scan the Parquet files in S3 directly, so one warehouse serves the analysts and the dashboards alike
- B) DynamoDB for the BI tables, Athena for the rest
- C) Athena for the ad-hoc S3 queries (serverless, per-TB-scanned pricing); Redshift for the high-concurrency curated BI workload
- D) Athena for both — serverless always wins on cost

### Answer

C

### Why

Athena's economics fit sporadic, exploratory scans of data already in S3 —
zero infrastructure, pay per query. A sustained, concurrent, latency-bound
BI workload amortizes a warehouse: Redshift's local columnar storage,
result caching, materialized views, and workload management are built for
exactly that shape. The selection axis is workload cadence and concurrency,
not "which engine is newer."

### Why not

- A) Spectrum covers S3 reads, but paying for (or provisioning) warehouse
  capacity to serve a few dozen daily ad-hoc queries wastes the serverless
  option's fit.
- B) DynamoDB is a key-value OLTP store; analytical joins are the wrong
  shape for it entirely.
- D) Per-TB-scanned pricing under thousands of hourly dashboard hits
  becomes both expensive and latency-inconsistent — Athena has no
  low-latency serving tier.

## aws-cloud-L4-05-service-selection-q05

```yaml
id: aws-cloud-L4-05-service-selection-q05
format: what-breaks
difficulty: 4
tags: [step-functions, lambda-orchestration, antipattern]
source: https://docs.aws.amazon.com/step-functions/latest/dg/welcome.html
last-verified: 2026-09-26
status: verified
```

### Stem

A team orchestrates a 40-minute, 12-step order-fulfillment flow by having
each Lambda function synchronously invoke the next, with the first function
waiting for the whole chain. Where does this design break, and what is the
service-selection fix?

### Scenario

Chained synchronous Lambda invocations; steps include a 30-minute human
approval wait; occasional mid-chain failures currently lose all progress.

### Options

- A) Nothing breaks — Lambda chains inherit each other's remaining timeout
- B) The fix is SQS between every pair of functions, which provides the approval wait and the retry logic automatically
- C) It works, but only if every function's memory is raised to 10 GB
- D) It cannot work as designed — the 15-minute Lambda timeout kills the waiting chain, every upstream function bills while blocked, and failures restart from zero; Step Functions holds the state machine (waits, retries, checkpoints) so functions run only when doing work

### Answer

D

### Why

Synchronous chaining stacks every downstream duration into the first
function's runtime (capped at 15 minutes — the 30-minute human wait alone
is fatal), pays for N functions' idle waiting, and holds workflow state
nowhere. Step Functions is the orchestrator: Wait/callback (task token)
states cost nothing while pending for up to a year, per-state retry/catch
resumes from the failed step, and the execution history is the audit
trail.

### Why not

- A) Timeouts are per function; nothing is inherited — and the outermost
  one still caps the whole wait.
- B) Queues decouple steps but provide no branching, no callback-based
  human approval primitive, and workflow state ends up smeared across 11
  queues and DIY correlation logic.
- C) Memory changes CPU and cost, not the timeout ceiling or the
  lost-progress problem.

## aws-cloud-L4-05-service-selection-q06

```yaml
id: aws-cloud-L4-05-service-selection-q06
format: fill-blank
difficulty: 4
tags: [fsx, windows, smb, active-directory]
source: https://docs.aws.amazon.com/fsx/latest/WindowsGuide/what-is.html
last-verified: 2026-09-26
status: verified
```

### Stem

A migrating enterprise needs a managed SMB file share with NTFS ACLs and
Active Directory integration for its Windows fleet. EFS is Linux/NFS-only.
Fill in the product name.

### Code

```text
requirement: SMB shares, NTFS permissions, AD-joined, DFS namespaces
service:     Amazon FSx for ____
```

### Answer

`Windows File Server`

### Why

The FSx family maps filesystem *protocol/ecosystem* to product: FSx for
Windows File Server (SMB/NTFS/AD), FSx for NetApp ONTAP (multiprotocol
NFS+SMB, SnapMirror), FSx for Lustre (HPC scratch), FSx for OpenZFS.
Choosing within the family by protocol requirement is the actual selection
skill; "Windows shares" → Windows File Server or ONTAP, never EFS.

## aws-cloud-L4-05-service-selection-q07

```yaml
id: aws-cloud-L4-05-service-selection-q07
format: fill-blank
difficulty: 4
tags: [elasticache, dax, caching-selection]
source: https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/DAX.html
last-verified: 2026-09-26
status: verified
```

### Stem

A DynamoDB-backed product page needs microsecond read latency with only
minimal application changes — no cache-aside rewrite. Fill in the service
name in the selection note.

### Code

```text
cache selection, product-page reads:
  requirement: microsecond reads, DynamoDB API unchanged, no cache logic in app
  choice:      ____ — DynamoDB-API-compatible cache; the app switches to its
               client and cluster endpoint
  rejected:    ElastiCache for Redis (requires cache-aside logic in the app)
```

### Answer

`DAX` (accepted: `DynamoDB Accelerator`, `DynamoDB Accelerator (DAX)`)

### Why

DAX's differentiator is transparency: it is "API-compatible with DynamoDB"
and "requires only minimal functional changes", so switching the client
adds caching (microsecond responses for eventually consistent reads)
without any cache-management code. ElastiCache remains
the right choice when you *do* control caching logic or need
cross-service caching, data structures, or pub/sub — the selection axis
is who owns the caching code, not raw speed.

## aws-cloud-L4-05-service-selection-q08

```yaml
id: aws-cloud-L4-05-service-selection-q08
format: what-breaks
difficulty: 5
tags: [lambda, ec2, cost-crossover, workload-shape]
source: https://aws.amazon.com/lambda/pricing/
last-verified: 2026-09-26
status: verified
```

### Stem

A team runs a steady 24/7 workload — consistently ~80 concurrent requests,
each ~200 ms of real compute — entirely on Lambda "because serverless is
cheaper." At what workload shape does this belief break, and why?

### Scenario

Utilization is flat around the clock; concurrency never idles; the
equivalent capacity is a handful of always-busy instances or Fargate
tasks.

### Options

- A) It breaks exactly at steady high utilization — Lambda's per-GB-second premium buys scale-to-zero you never use; flat 24/7 load on committed EC2/Fargate (with Savings Plans) costs a fraction of the same GB-seconds on Lambda
- B) It never breaks — Lambda's unit price falls below EC2 at high volume
- C) The belief is wrong in the other direction — Lambda is always costlier than EC2 at any utilization
- D) It breaks only above 10,000 concurrent executions, an architectural hard limit

### Answer

A

### Why

Serverless pricing sells elasticity: the per-unit compute premium is the
insurance fee for paying zero at idle. Spiky or low-duty-cycle traffic
makes that trade brilliant; a flat, saturated load pays the premium
continuously while never collecting the payout. The crossover analysis —
duty cycle × unit premium vs. committed-instance pricing — is the actual
selection skill; at ~100% duty cycle, always-on compute with commitment
discounts wins decisively.

### Why not

- B) Lambda has volume tiering only marginally; no scale point undercuts
  committed always-on compute for flat load.
- C) Overcorrects: for bursty, idle-heavy, or unpredictable load, Lambda
  routinely *is* cheaper — shape decides, not dogma.
- D) Concurrency quotas are raisable and orthogonal to the economics.

## aws-cloud-L4-05-service-selection-q09

```yaml
id: aws-cloud-L4-05-service-selection-q09
format: cloze-config
difficulty: 4
tags: [ecs, eks, orchestrator-selection]
source: https://docs.aws.amazon.com/AmazonECS/latest/developerguide/Welcome.html
last-verified: 2026-09-26
status: verified
```

### Stem

An architecture decision record contrasts AWS's two container
orchestrators. Fill in the blank service name.

### Config

```text
ADR-041: container orchestrator
option 1: Amazon ____ — AWS-native APIs, simplest operational model,
          no cluster control-plane fee, deep ALB/IAM integration;
          proprietary API, no upstream ecosystem portability
option 2: Amazon EKS — managed upstream Kubernetes; the CNCF ecosystem
          (Helm, operators, GitOps) and multi-cloud skill portability;
          per-cluster control-plane fee + Kubernetes operational depth
decision: option 1 — team of 6, all-in on AWS, no k8s experience
```

### Answer

`ECS`

### Why

ECS vs. EKS is an organizational fit question more than a technical one:
ECS trades ecosystem portability for operational simplicity and zero
control-plane cost; EKS buys the Kubernetes ecosystem at the price of its
complexity. A small AWS-only team without k8s skills is the textbook ECS
profile — the ADR's stated constraints *are* the decision.

## aws-cloud-L4-05-service-selection-q10

```yaml
id: aws-cloud-L4-05-service-selection-q10
format: fill-blank
difficulty: 4
tags: [alb, nlb, load-balancer-selection]
source: https://docs.aws.amazon.com/elasticloadbalancing/latest/userguide/what-is-load-balancing.html
last-verified: 2026-09-26
status: verified
```

### Stem

A syslog ingestion tier needs a load balancer for raw TCP and UDP on port
514, static IP support per AZ, and millions of connections with minimal
added latency. HTTP routing features are irrelevant. Fill in the load
balancer type.

### Code

```bash
aws elbv2 create-load-balancer \
  --name syslog-ingest \
  --type ____ \
  --scheme internal \
  --subnets subnet-0a1b subnet-2c3d subnet-4e5f
```

### Answer

`network`

### Why

The NLB operates at layer 4: TCP/UDP/TLS listeners, one static (or Elastic)
IP per AZ, extreme connection scale with near-passthrough latency, and
source-IP preservation. The ALB is layer 7 — host/path routing, WAF,
authentication — and cannot do UDP or static IPs. Protocol and feature
needs, not habit, pick the type.

## aws-cloud-L4-05-service-selection-q11

```yaml
id: aws-cloud-L4-05-service-selection-q11
format: mcq
difficulty: 4
tags: [eventbridge, sns, bus-vs-topic]
source: https://docs.aws.amazon.com/eventbridge/latest/userguide/eb-what-is.html
last-verified: 2026-09-26
status: verified
```

### Stem

Two pub/sub-ish services, one choice: a platform team routes ~50 event
types from a dozen internal domains to varying targets by *payload
content*, needs archive/replay, schema registry, and direct SaaS event
ingestion. A separate alerting path fans a single "incident declared"
message out to ~2 million mobile push/SMS/email endpoints at once. Which
pairing is right?

### Options

- A) SQS for both, with a fleet of consumers reading the queues and implementing the routing rules and the mobile fanout in application code
- B) EventBridge for both — it replaces SNS entirely
- C) SNS for both — filter policies handle the routing
- D) EventBridge for the content-routed internal event mesh; SNS for the massive-fanout notification blast

### Answer

D

### Why

The services' sweet spots barely overlap: EventBridge is the *routing
brain* (content-based rules on any field, transformation, archive/replay,
schema registry, SaaS sources) at moderate throughput and higher
per-event latency; SNS is the *fanout muscle* — millions of subscriptions,
mobile push/SMS/email protocol delivery, high TPS. Using each where its
ceiling isn't tested is the architecture answer.

### Why not

- A) SQS is point-to-point; both requirements are pub/sub shapes it does
  not serve alone.
- B) EventBridge has no mobile push/SMS delivery and different throughput/
  subscription-scale characteristics; it complements SNS, not replaces it.
- C) SNS filter policies match attributes (or bodies) but offer no
  transformation, replay, schema registry, or SaaS ingestion.

## aws-cloud-L4-05-service-selection-q12

```yaml
id: aws-cloud-L4-05-service-selection-q12
format: command-recall
difficulty: 4
tags: [pricing-calculator, service-quotas, cli, capacity-planning]
source: https://docs.aws.amazon.com/general/latest/gr/lambda-service.html
last-verified: 2026-09-26
status: verified
```

### Stem

Before committing to a Lambda-heavy design, an architect verifies the
account's current concurrent-executions quota (code `L-B99A9384`) in the
Region. What is the CLI command?

### Answer

`aws service-quotas get-service-quota --service-code lambda --quota-code L-B99A9384`
(accepted: flags in either order)

### Why

Service selection at L4 includes verifying the chosen service's quotas
survive the design's load *before* building. `service-quotas` is the
programmatic source of truth for current values and increase requests —
designs assuming the default quota (1,000 concurrent executions per
Region) fail at the worst possible time instead of at review.
