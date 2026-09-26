---
lesson: aws-cloud-L2-08-migration-adoption
title: Migration & cloud adoption
skill: aws-cloud
track: cloud-concepts
level: L2
status: verified
version-pin: "CLF-C02"
question-count: 12
updated: 2026-09-26
---

## aws-cloud-L2-08-migration-adoption-q01

```yaml
id: aws-cloud-L2-08-migration-adoption-q01
format: mcq
difficulty: 2
tags: [migration-strategies, rehost]
source: https://docs.aws.amazon.com/prescriptive-guidance/latest/large-migration-guide/migration-strategies.html
last-verified: 2026-09-26
status: verified
```

### Stem

A company moves 200 VMs to EC2 as-is — same OS, same architecture, no code
changes — to exit its data center before the lease ends. Which migration
strategy (of the "7 Rs") is this?

### Options

- A) Refactor
- B) Rehost
- C) Repurchase
- D) Replatform

### Answer

B

### Why

Rehost — "lift and shift" — moves applications without changes, typically
with AWS Transform MGN (formerly AWS Application Migration Service)
automating the server replication.
It is the fastest strategy for deadline-driven exits, deferring
optimization to after the move.

### Why not

- A) Refactor/re-architect means redesigning for cloud-native
  (microservices, serverless) — the opposite of "no changes".
- C) Repurchase swaps the application for a SaaS product ("drop and shop"),
  not a VM move.
- D) Replatform ("lift, tinker, and shift") involves targeted changes, like
  moving the database to RDS while keeping the app intact.

## aws-cloud-L2-08-migration-adoption-q02

```yaml
id: aws-cloud-L2-08-migration-adoption-q02
format: mcq
difficulty: 3
tags: [migration-strategies, replatform]
source: https://docs.aws.amazon.com/prescriptive-guidance/latest/large-migration-guide/migration-strategies.html
last-verified: 2026-09-26
status: verified
```

### Stem

During a migration, a team keeps its application code unchanged but swaps
the self-managed MySQL server for Amazon RDS and moves file storage to S3.
Which strategy is this?

### Options

- A) Replatform
- B) Relocate (hypervisor-level move)
- C) Rehost
- D) Retain (leave it where it is)

### Answer

A

### Why

Replatform makes a handful of cloud optimizations — managed database,
managed storage — without changing the application's core architecture.
It's the middle path: more benefit than rehost, far less effort than
refactor.

### Why not

- B) Relocate is moving infrastructure at the hypervisor level, e.g.
  VMware workloads to VMware Cloud on AWS, without even re-imaging VMs.
- C) Rehost forbids exactly the kind of component swaps described.
- D) Retain means leaving the workload where it is (not migrating yet).

## aws-cloud-L2-08-migration-adoption-q03

```yaml
id: aws-cloud-L2-08-migration-adoption-q03
format: mcq
difficulty: 3
tags: [caf, cloud-adoption-framework, perspectives]
source: https://docs.aws.amazon.com/whitepapers/latest/overview-aws-cloud-adoption-framework/foundational-capabilities.html
last-verified: 2026-09-26
status: verified
```

### Stem

The AWS Cloud Adoption Framework (CAF) groups adoption capabilities into six
perspectives. Business, People, and Governance address organizational
readiness. Which three perspectives address the technical side?

### Options

- A) Migrate, Modernize, and Optimize
- B) Platform, Security, and Operations
- C) Cost, Performance, and Reliability
- D) Compute, Storage, and Networking

### Answer

B

### Why

CAF's six perspectives are Business, People, Governance (business-focused)
and Platform, Security, Operations (technology-focused). Each names
capabilities and typical stakeholders — e.g. Platform covers architecture
and CI/CD, Operations covers observability and incident management.

### Why not

- A) Those resemble phases of a migration journey, not the framework's
  perspectives.
- C) Well-Architected pillar vocabulary bleeding into the CAF question —
  the classic framework mix-up.
- D) Infrastructure domains, not CAF perspectives — a plausible guess from
  the word "technical".

## aws-cloud-L2-08-migration-adoption-q04

```yaml
id: aws-cloud-L2-08-migration-adoption-q04
format: mcq
difficulty: 3
tags: [dms, database-migration]
source: https://docs.aws.amazon.com/dms/latest/userguide/Welcome.html
last-verified: 2026-09-26
status: verified
```

### Stem

A team must migrate an on-premises Oracle database to Aurora PostgreSQL
with minimal downtime, keeping the source live and replicating ongoing
changes until cutover. Which service (plus companion tool) is built for
this?

### Options

- A) Native Oracle Data Pump export into RDS, repeated nightly
- B) AWS Transform MGN, block-replicating the Oracle server's disks continuously so cutover happens with minimal downtime
- C) AWS DataSync, with S3 as an intermediate stop
- D) AWS Database Migration Service, with the Schema Conversion Tool for the Oracle-to-PostgreSQL schema

### Answer

D

### Why

DMS performs a full load and can "replicate ongoing changes to keep sources
and targets in sync" for a low-downtime cutover; heterogeneous migrations
(Oracle → PostgreSQL) additionally need DMS Schema Conversion (or the
downloadable AWS SCT) to translate schema and code objects. This pairing is the canonical
heterogeneous-migration answer.

### Why not

- A) Periodic dump/import is high-downtime batch copying — precisely what
  "minimal downtime with ongoing replication" excludes.
- B) MGN would move the whole Oracle server as-is to EC2 — no engine
  change, and it can't target Aurora.
- C) DataSync moves files/objects (NFS, SMB, S3, EFS), not live relational
  data with CDC.

## aws-cloud-L2-08-migration-adoption-q05

```yaml
id: aws-cloud-L2-08-migration-adoption-q05
format: fill-blank
difficulty: 3
tags: [mgn, rehost-tooling, cli]
source: https://docs.aws.amazon.com/mgn/latest/ug/what-is-application-migration-service.html
last-verified: 2026-09-26
status: verified
```

### Stem

AWS's primary rehost tool continuously block-replicates live source servers
into a staging area, then launches cutover instances. Fill in its CLI
service name in this replication-status check.

### Code

```bash
aws ____ describe-source-servers \
  --filters '{"isArchived": false}'
```

### Answer

`mgn`

### Why

AWS Transform MGN (formerly AWS Application Migration Service) is the
lift-and-shift engine: it performs "continuous block-level replication" of
source servers, test launches validate, and cutover windows are typically
minutes. Its
CLI/API namespace is `mgn`.

## aws-cloud-L2-08-migration-adoption-q06

```yaml
id: aws-cloud-L2-08-migration-adoption-q06
format: what-breaks
difficulty: 3
tags: [migration-planning, bandwidth, snow-family]
source: https://docs.aws.amazon.com/snowball/latest/developer-guide/whatisedge.html
last-verified: 2026-09-26
status: verified
```

### Stem

A media company plans to migrate 600 TB of archives to S3 over its
dedicated 100 Mbps internet uplink, alongside normal business traffic, in
time for a data-center exit in 2 months. What is wrong with the plan?

### Scenario

600 TB over 100 Mbps: even at full, exclusive line rate, transfer takes
roughly 600 days. The link is shared with production traffic.

### Options

- A) S3 rejects uploads over 500 TB per bucket without a quota increase
- B) Nothing is wrong; multipart upload compresses the data enough to fit the window
- C) The math doesn't close — at that bandwidth the transfer takes well over a year; an offline transfer device (AWS Snowball Edge) or a temporary bandwidth upgrade is required
- D) The only issue is cost — inbound data transfer to S3 is billed per GB

### Answer

C

### Why

100 Mbps ≈ 12.5 MB/s ≈ ~1 TB/day at perfect utilization, so 600 TB needs
~600 days of exclusive line time — an order of magnitude past the deadline.
This bandwidth-versus-deadline arithmetic is exactly when offline transfer
(Snowball Edge devices shipped to AWS) or a link upgrade enters; "when does
a truck beat the network" is the intended reflex.

### Why not

- A) No such per-bucket ingest quota exists; S3 buckets hold unlimited
  data.
- B) Multipart upload parallelizes; it does not compress, and media
  archives barely compress anyway.
- D) Data transfer *into* S3 from the internet is free; cost is not the
  binding constraint — time is.

## aws-cloud-L2-08-migration-adoption-q07

```yaml
id: aws-cloud-L2-08-migration-adoption-q07
format: mcq
difficulty: 3
tags: [migration-hub, tracking, discovery]
source: https://docs.aws.amazon.com/migrationhub/latest/ug/whatishub.html
last-verified: 2026-09-26
status: verified
```

### Stem

A program manager wants one dashboard showing discovery data and the
status of every application moving to AWS, across tools like MGN and DMS.
Which service, as named in the CLF-C02 exam guide, provides this single
view?

### Options

- A) AWS Migration Hub
- B) AWS Organizations
- C) AWS Control Tower
- D) AWS Systems Manager

### Answer

A

### Why

Migration Hub aggregates discovery (via its discovery agents/connectors and
import) and migration status from integrated tools into one place, letting
teams group servers into applications and track each application's progress
through the migration. It has been closed to new customers since
2025-11-07; AWS points new customers to AWS Transform.

### Why not

- B) Organizations manages accounts and policies, not migration progress.
- C) Control Tower sets up governed multi-account landing zones — commonly
  the *destination's* foundation, but not a tracking dashboard.
- D) Systems Manager operates and patches running fleets; it has no
  migration-tracking function.

## aws-cloud-L2-08-migration-adoption-q08

```yaml
id: aws-cloud-L2-08-migration-adoption-q08
format: cloze-config
difficulty: 3
tags: [datasync, file-transfer, configuration]
source: https://docs.aws.amazon.com/datasync/latest/userguide/what-is-datasync.html
last-verified: 2026-09-26
status: verified
```

### Stem

To move an on-premises NFS share into S3 with scheduled, verified,
incremental transfers over the network, the team defines a DataSync task in
Terraform. Fill in the resource type for the NFS side.

### Config

```hcl
resource "____" "archive_source" {
  server_hostname = "nas01.corp.internal"
  subdirectory    = "/exports/archive"

  on_prem_config {
    agent_arns = [aws_datasync_agent.dc1.arn]
  }
}
```

### Answer

`aws_datasync_location_nfs`

### Why

DataSync models transfers as tasks between two *locations* (NFS, SMB, HDFS,
S3, EFS, FSx…), moved by an agent deployed near the source. It handles
scheduling, bandwidth throttling, incremental copies, and end-to-end
verification — the online counterpart to Snow-family offline transfer.

## aws-cloud-L2-08-migration-adoption-q09

```yaml
id: aws-cloud-L2-08-migration-adoption-q09
format: fill-blank
difficulty: 3
tags: [migration-strategies, retire, portfolio]
source: https://docs.aws.amazon.com/prescriptive-guidance/latest/large-migration-guide/migration-strategies.html
last-verified: 2026-09-26
status: verified
```

### Stem

Complete this portfolio-assessment worksheet row with the correct
7-Rs strategy name.

### Code

```text
| workload            | finding                                   | strategy (7 Rs) |
| crm-app             | vendor SaaS replaces it                   | repurchase      |
| erp (recent refresh)| stays on-prem for now, revisit next year  | retain          |
| batch VMs           | move as-is before DC lease ends           | rehost          |
| reporting-server    | reports unopened for two years            | ____            |
```

### Answer

`retire` (accepted: `Retire`)

### Why

Retire is the strategy for workloads discovery shows are no longer needed:
decommission and migrate nothing, eliminating migration cost, licenses,
and attack surface. Finding the workloads that can simply be switched off
is one of the highest-ROI outcomes of the assessment phase — the trap is
confusing it with retain, which keeps a workload running for a *reason*.

## aws-cloud-L2-08-migration-adoption-q10

```yaml
id: aws-cloud-L2-08-migration-adoption-q10
format: order-steps
difficulty: 3
tags: [migration-phases, process]
source: https://docs.aws.amazon.com/prescriptive-guidance/latest/strategy-migration/overview.html
last-verified: 2026-09-26
status: verified
```

### Stem

Order these activities according to AWS's three-phase migration journey
(assess → mobilize → migrate).

### Steps

- A) Build the landing zone and migration plan, and pilot-migrate a first wave to prove the pattern
- B) Build the business case: discover the portfolio, estimate TCO, and evaluate migration readiness
- C) Execute migration at scale, wave by wave, with the chosen strategies per application
- D) Optimize and modernize migrated workloads (right-size, adopt managed services)

### Answer

B, A, C, D

### Why

Assess produces the directional business case and readiness picture;
mobilize builds the foundation (landing zone, security baseline, skills)
and de-risks with pilots; migrate-and-modernize executes the waves and then
iterates on optimization. Skipping mobilize — migrating at scale onto an
improvised foundation — is the classic large-migration failure.

## aws-cloud-L2-08-migration-adoption-q11

```yaml
id: aws-cloud-L2-08-migration-adoption-q11
format: fill-blank
difficulty: 2
tags: [tco, business-case, pricing-calculator]
source: https://docs.aws.amazon.com/pricing-calculator/latest/userguide/what-is-pricing-calculator.html
last-verified: 2026-09-26
status: verified
```

### Stem

Building the migration business case, an analyst models projected AWS costs
for the target architecture using AWS's official estimation tool. Fill in
the tool's name.

### Code

```text
Business case inputs
--------------------
on-prem baseline:   servers, storage, facilities, licenses (from discovery)
projected AWS cost: modeled in the AWS ____  (calculator.aws)
output:             3-year cost comparison for the migration decision
```

### Answer

`Pricing Calculator`

### Why

AWS Pricing Calculator (calculator.aws) is "a free web-based planning tool
that you can use to create cost estimates for using AWS services" — you
model a solution service by service before building it and share the
estimate.

## aws-cloud-L2-08-migration-adoption-q12

```yaml
id: aws-cloud-L2-08-migration-adoption-q12
format: what-breaks
difficulty: 3
tags: [caf, adoption, people-perspective]
source: https://docs.aws.amazon.com/whitepapers/latest/overview-aws-cloud-adoption-framework/foundational-capabilities.html
last-verified: 2026-09-26
status: verified
```

### Stem

An enterprise treats its cloud migration as a purely technical project:
landing zone, tooling, and waves are flawless, but there is no cloud
training program, no updated operating model, and ops teams keep their
data-center processes (manual change boards, ticket-driven provisioning).
Which CAF perspectives were skipped, and how does the gap surface?

### Scenario

Six months post-migration: infrastructure is on AWS; deployment frequency
and incident response have not improved; teams file tickets to get EC2
instances from a central group.

### Options

- A) Only Operations — buying an observability tool closes the gap
- B) Platform and Security — the landing zone must be rebuilt from scratch
- C) None — CAF perspectives apply only before the migration starts
- D) People and Governance — the organization ported its old operating model onto new infrastructure, so cloud benefits (speed, self-service, automation) never materialize

### Answer

D

### Why

CAF's business-side perspectives exist because adoption fails
organizationally more often than technically: People covers workforce
transformation (training, new roles), Governance covers program and
operating-model change. Ticket-driven provisioning on top of cloud
infrastructure reproduces data-center lead times at cloud prices — the
textbook symptom.

### Why not

- A) Tools don't change processes; the gap is the operating model, not
  missing telemetry.
- B) The stem stipulates the technical foundation is sound; rebuilding it
  addresses nothing described.
- C) CAF capabilities span the whole journey — envision, align, launch,
  scale — not just pre-migration planning.
