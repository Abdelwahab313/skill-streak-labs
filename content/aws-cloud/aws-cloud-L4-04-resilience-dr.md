---
lesson: aws-cloud-L4-04-resilience-dr
title: Resilience & DR patterns
skill: aws-cloud
track: technology-services
level: L4
status: verified
version-pin: "CLF-C02"
question-count: 12
updated: 2026-09-26
---

## aws-cloud-L4-04-resilience-dr-q01

```yaml
id: aws-cloud-L4-04-resilience-dr-q01
format: mcq
difficulty: 4
tags: [rto-rpo, dr-metrics]
source: https://docs.aws.amazon.com/whitepapers/latest/disaster-recovery-workloads-on-aws/disaster-recovery-options-in-the-cloud.html
last-verified: 2026-09-26
status: verified
```

### Stem

A DR policy states: "after a disaster we must be serving traffic within 4
hours, having lost at most 15 minutes of data." Which metrics do the two
clauses define?

### Options

- A) SLA = 4 hours; SLO = 15 minutes
- B) MTTR = 4 hours; MTBF = 15 minutes
- C) RPO = 4 hours, the recovery point objective; RTO = 15 minutes, the recovery time objective
- D) RTO = 4 hours (time to restore service); RPO = 15 minutes (maximum data loss window)

### Answer

D

### Why

Recovery Time Objective bounds downtime; Recovery Point Objective bounds
data loss (how far back the last recoverable state may be). The two are
priced independently: RTO drives standby infrastructure investment, RPO
drives replication frequency — every DR strategy is a point on that
two-axis cost curve.

### Why not

- A) SLA/SLO are service commitment constructs, orthogonal to DR metrics.
- B) MTTR/MTBF are reliability statistics of components, not recovery
  objectives.
- C) Swapped — the classic exam trap; "point" refers to the point in time
  data is recovered *to*.

## aws-cloud-L4-04-resilience-dr-q02

```yaml
id: aws-cloud-L4-04-resilience-dr-q02
format: fill-blank
difficulty: 4
tags: [dr-strategies, pilot-light, warm-standby]
source: https://docs.aws.amazon.com/whitepapers/latest/disaster-recovery-workloads-on-aws/disaster-recovery-options-in-the-cloud.html
last-verified: 2026-09-26
status: verified
```

### Stem

Complete this DR-strategy comparison table with the missing strategy name
(AWS's four-strategy spectrum).

### Code

```text
| strategy            | recovery Region state                              | RTO      |
| backup & restore    | backups only; build everything at disaster time    | hours+   |
| ____                | data replicated live; infra defined; compute OFF   | tens of minutes to hours |
| warm standby        | scaled-down but functional copy, serving-capable   | minutes  |
| multi-site active/active | full capacity serving production traffic      | ~zero    |
```

### Answer

`pilot light` (accepted: `Pilot light`)

### Why

Pilot light keeps the critical core alive in the recovery Region — data
replication, AMIs, infrastructure as code, networking — with compute
switched off; the "flame" ignites the full environment at failover. The
discriminator against warm standby is whether the recovery Region can
serve requests *right now* (warm standby) or must first provision compute
(pilot light); each step up the table trades money for RTO.

## aws-cloud-L4-04-resilience-dr-q03

```yaml
id: aws-cloud-L4-04-resilience-dr-q03
format: mcq
difficulty: 4
tags: [static-stability, availability-zones, design]
source: https://aws.amazon.com/builders-library/static-stability-using-availability-zones/
last-verified: 2026-09-26
status: verified
```

### Stem

The Amazon Builders' Library recommends "static stability" for AZ failure:
a fleet spread over 3 AZs should be provisioned so that losing one AZ
requires *no* reactive scaling to absorb the load. What does that imply for
capacity planning?

### Options

- A) Run all capacity in two AZs, keeping the third empty as failover space
- B) Keep exactly the needed capacity in steady state and rely on Auto Scaling to launch replacement instances within minutes of the AZ failure being detected
- C) Static stability requires an active second Region, not extra AZ capacity
- D) Each AZ runs at most ~66% of its share pre-failure — the fleet is overprovisioned by ~50% so two AZs can carry the full load immediately

### Answer

D

### Why

Static stability means the failure response is *pre-provisioned*: for
N-AZ deployments, size each AZ so the surviving N−1 carry peak load
(3 AZs → each runs ≥50% headroom relative to its third of peak). The
rationale: during an AZ event, launching capacity is exactly what may be
degraded (control-plane contention, everyone scaling at once), so
depending on reactive scaling converts a zonal event into your outage.

### Why not

- A) An empty AZ contributes nothing until launches succeed — same reactive
  dependency, worse steady-state distribution.
- B) Reactive scaling is the dependency static stability exists to remove;
  launch paths are least reliable exactly then.
- C) Static stability is a per-fault-domain principle; it applies at AZ
  level without any second Region.

## aws-cloud-L4-04-resilience-dr-q04

```yaml
id: aws-cloud-L4-04-resilience-dr-q04
format: what-breaks
difficulty: 5
tags: [dr-testing, backups, restore-validation]
source: https://docs.aws.amazon.com/whitepapers/latest/disaster-recovery-workloads-on-aws/testing-disaster-recovery.html
last-verified: 2026-09-26
status: verified
```

### Stem

A company has nightly cross-Region backups, documented runbooks, and a
14-page DR plan — and has never once executed a restore. In the real event,
which failure classes typically surface? Pick the answer naming realistic
ones.

### Scenario

First-ever restore attempt, under incident pressure, in the recovery
Region.

### Options

- A) Restores that were silently broken for months (unrestorable snapshots, missing KMS key grants in the target Region), dependency gaps the runbook never listed (secrets, DNS, IAM), and RTO blown by data volume nobody timed
- B) Only minor issues, since restore is the exact inverse of backup
- C) None — backups that report "completed" are verified restorable by definition
- D) Failures limited to the application layer; infrastructure restores are deterministic

### Answer

A

### Why

Untested DR is a hypothesis, not a capability. The recurring real-world
failures: encrypted snapshots unreadable because the CMK was never shared/
replicated to the DR Region; restore *duration* scaling with data growth
until it exceeds RTO; the runbook's environment drifting from reality
(secrets, parameter store, DNS TTLs, cross-account roles). The whitepaper's
position is blunt: "the only error recovery that works is the path you test
frequently"

### Why not

- B) Restore traverses different permissions, Regions, and timing than
  backup; asymmetry is the norm.
- C) "Backup completed" verifies a write, not a usable restore — the gap
  between the two is where DR plans die.
- D) Infrastructure restore fails plenty (quotas, AMI availability, key
  policies) — determinism is earned by rehearsal, not assumed.

## aws-cloud-L4-04-resilience-dr-q05

```yaml
id: aws-cloud-L4-04-resilience-dr-q05
format: cloze-config
difficulty: 4
tags: [s3, cross-region-replication, dr]
source: https://docs.aws.amazon.com/AmazonS3/latest/userguide/replication.html
last-verified: 2026-09-26
status: verified
```

### Stem

The DR plan requires the assets bucket continuously copied to the recovery
Region. Fill in the S3 feature's configuration element name in this
Terraform resource.

### Config

```hcl
resource "aws_s3_bucket_replication_configuration" "assets_dr" {
  bucket = aws_s3_bucket.assets.id
  role   = aws_iam_role.replication.arn

  ____ {
    id     = "to-dr-region"
    status = "Enabled"
    destination {
      bucket        = aws_s3_bucket.assets_dr.arn
      storage_class = "STANDARD_IA"
    }
  }
}
```

### Answer

`rule`

### Why

Cross-Region Replication is configured as replication *rules* on a
versioned bucket (versioning is a hard prerequisite on both sides), each
naming a destination bucket, optional storage class, and filters. Notable
DR fine print: replication is asynchronous (RPO is nonzero; S3 RTC offers a
15-minute SLA), and delete-marker/existing-object behavior is opt-in
configuration, not default.

## aws-cloud-L4-04-resilience-dr-q06

```yaml
id: aws-cloud-L4-04-resilience-dr-q06
format: mcq
difficulty: 4
tags: [aurora-global, rpo, cross-region]
source: https://docs.aws.amazon.com/AmazonRDS/latest/AuroraUserGuide/aurora-global-database.html
last-verified: 2026-09-26
status: verified
```

### Stem

A global application needs its Aurora data readable in a second Region with
replication lag typically under a second, and promotion of the secondary
Region within minutes during a Regional outage. Which feature is built for
this?

### Options

- A) Nightly snapshot copies to the second Region
- B) A Multi-AZ Aurora cluster, since its synchronous standbys can be placed in Availability Zones belonging to other Regions for the same failover guarantees
- C) Aurora Global Database — storage-level cross-Region replication with sub-second typical lag and managed failover/switchover
- D) DynamoDB global tables, after migrating the relational schema

### Answer

C

### Why

Aurora Global Database replicates on dedicated infrastructure to up to 10
secondary Regions with latency "typically under a second", supports managed planned
switchover (zero data loss) and unplanned failover (promoting a secondary
in minutes) — the purpose-built answer for relational cross-Region DR with
tight RPO/RTO.

### Why not

- A) Snapshot-copy DR has RPO of hours (since the last copy) and restore-
  time RTO — orders of magnitude off the requirement.
- B) Multi-AZ topology is strictly intra-Region; AZs never span Regions.
- D) Global tables meet the replication spec but demand abandoning the
  relational model — a rewrite, not a DR feature choice.

## aws-cloud-L4-04-resilience-dr-q07

```yaml
id: aws-cloud-L4-04-resilience-dr-q07
format: debug-snippet
difficulty: 4
tags: [route53, health-checks, failover-routing]
source: https://docs.aws.amazon.com/Route53/latest/DeveloperGuide/health-checks-how-route-53-chooses-records.html
last-verified: 2026-09-26
status: verified
```

### Stem

DNS failover to the DR Region never triggers during a primary-site outage.
Here is the record configuration. What is missing?

### Code

```text
Route 53 hosted zone: app.example.com
  Record 1: app.example.com  A  203.0.113.10
            Routing policy: Failover — Primary
            Associated health check: (none)
  Record 2: app.example.com  A  198.51.100.20
            Routing policy: Failover — Secondary
```

### Options

- A) The secondary record needs a higher TTL than the primary
- B) The primary record has no health check — without one, Route 53 considers the primary always healthy and never fails over
- C) Failover routing requires the primary and secondary records to live in separate hosted zones, so Route 53 can evaluate them independently
- D) A records cannot use failover routing; only CNAMEs can

### Answer

B

### Why

Failover routing answers with the secondary only when the primary is
*unhealthy*, and unhealthiness is determined solely by an associated health
check (or evaluated target health for alias records). "Records without a
health check are always healthy", so this primary never fails over — the single most common
broken-DR-DNS configuration.

### Why not

- A) TTLs affect propagation speed of the switch, not whether it happens.
- C) Both failover records live in the same zone under the same name by
  design.
- D) Failover works with A, AAAA, CNAME, and alias records alike.

## aws-cloud-L4-04-resilience-dr-q08

```yaml
id: aws-cloud-L4-04-resilience-dr-q08
format: command-recall
difficulty: 4
tags: [ebs-snapshots, cross-region, cli]
source: https://docs.aws.amazon.com/cli/latest/reference/ec2/copy-snapshot.html
last-verified: 2026-09-26
status: verified
```

### Stem

As part of the backup pipeline, copy EBS snapshot `snap-0abc1234` from
`eu-west-1` into `eu-central-1` (run from eu-central-1). What is the CLI
command?

### Answer

`aws ec2 copy-snapshot --source-region eu-west-1 --source-snapshot-id snap-0abc1234 --region eu-central-1`
(accepted: flags in any order; `--region` may come from the environment/
profile instead; adding `--encrypted --kms-key-id <key>` for re-encryption
in the target Region)

### Why

`copy-snapshot` executes *in the destination Region*, pulling from
`--source-region` — the direction trips people up. For encrypted snapshots
the copy must specify a KMS key usable in the destination; forgetting that
cross-Region keys don't follow snapshots is the classic DR-restore
blocker (see the restore-testing question).

## aws-cloud-L4-04-resilience-dr-q09

```yaml
id: aws-cloud-L4-04-resilience-dr-q09
format: what-breaks
difficulty: 5
tags: [failover, data-consistency, split-brain]
source: https://docs.aws.amazon.com/whitepapers/latest/disaster-recovery-workloads-on-aws/disaster-recovery-options-in-the-cloud.html
last-verified: 2026-09-26
status: verified
```

### Stem

During a partial Regional impairment (primary degraded but not dead), an
on-call promotes the warm-standby Region. DNS shifts most traffic, but some
clients and batch jobs keep writing to the still-running primary database
for another hour before it is fenced. What has the failover created?

### Scenario

Asynchronous cross-Region replication was severed at promotion; both sides
accepted writes for an hour.

### Options

- A) Only performance impact; async replicas cannot diverge
- B) Split-brain divergence: two authoritative datasets that both accepted writes, requiring reconciliation (merge rules, replay, or accepted data loss) before replication can be re-established
- C) The old primary's writes were queued by DNS and re-delivered to the new primary automatically
- D) Nothing serious — re-enabling replication automatically merges both write sets

### Answer

B

### Why

Failover without fencing the old primary is the textbook split-brain: async
replication has no merge semantics, so re-pointing it in either direction
overwrites one side's hour of writes. Real DR designs make demotion atomic
with promotion — kill writes at the old side (security groups, credential
revocation, read-only flip) *before* accepting writes at the new — and
partial impairments, where the primary is alive enough to take writes, are
precisely the dangerous case.

### Why not

- A) Divergence is exactly what async replicas do once the link is cut and
  both ends accept writes.
- C) DNS routes new lookups; it neither queues nor replays traffic sent to
  cached addresses.
- D) No AWS database merges divergent async histories automatically;
  re-attach requires choosing a winner or manual reconciliation.

## aws-cloud-L4-04-resilience-dr-q10

```yaml
id: aws-cloud-L4-04-resilience-dr-q10
format: fill-blank
difficulty: 4
tags: [aws-backup, centralization, compliance]
source: https://docs.aws.amazon.com/aws-backup/latest/devguide/whatisbackup.html
last-verified: 2026-09-26
status: verified
```

### Stem

Instead of per-service snapshot scripts, the org centralizes on the managed
service that applies policy-based backup plans across EBS, RDS, DynamoDB,
EFS, S3 and more — with vaults, cross-Region/cross-account copies, and
compliance reporting. Fill in the service name.

### Code

```text
org backup standard:
  service: AWS ____
  plan:    daily @ 03:00 UTC, retain 35d,
           copy-to: eu-central-1 vault (locked), compliance: Audit Manager reports
  scope:   resources tagged backup-tier=standard
```

### Answer

`Backup`

### Why

AWS Backup is the policy layer over per-service snapshots: tag-based
resource assignment, scheduled plans with lifecycle to cold storage, Vault
Lock for immutability (ransomware-resistant copies), org-wide policies via
Organizations, and audit reporting — replacing the cron-and-scripts estate
that silently rots.

## aws-cloud-L4-04-resilience-dr-q11

```yaml
id: aws-cloud-L4-04-resilience-dr-q11
format: mcq
difficulty: 4
tags: [fault-isolation, cellular-architecture, blast-radius]
source: https://docs.aws.amazon.com/wellarchitected/latest/reducing-scope-of-impact-with-cell-based-architecture/what-is-a-cell-based-architecture.html
last-verified: 2026-09-26
status: verified
```

### Stem

A SaaS provider partitions its platform into independent "cells", each a
complete stack serving a fixed subset of customers, with a thin routing
layer on top and no shared state between cells. What is the primary
resilience property purchased by this design?

### Options

- A) Bounded blast radius — any failure (bad deploy, poison pill request, data corruption) is contained to one cell's customer subset instead of the whole platform
- B) Zero RPO for every customer
- C) Automatic cross-cell failover of customer data — when one cell degrades, its customers' state transparently re-homes to a healthy cell with no additional design work required
- D) Elimination of the need for multi-AZ within each cell

### Answer

A

### Why

Cell-based architecture is fault isolation by partitioning the *service*
itself: each cell fails independently, capping worst-case impact at
1/N of customers, enabling canary-by-cell deploys and per-cell scaling
limits that keep cells in well-tested size ranges. The router becomes the
critical shared component and is kept as thin and static as possible.

### Why not

- B) RPO is a property of each cell's data replication, unchanged by
  partitioning.
- C) No shared state means cross-cell failover requires explicit data
  migration design — the isolation that contains failures also contains
  data.
- D) Cells still need internal HA; cellularization adds a layer, it doesn't
  replace AZ redundancy.

## aws-cloud-L4-04-resilience-dr-q12

```yaml
id: aws-cloud-L4-04-resilience-dr-q12
format: order-steps
difficulty: 4
tags: [dr-runbook, failover-procedure, pilot-light]
source: https://docs.aws.amazon.com/whitepapers/latest/disaster-recovery-workloads-on-aws/disaster-recovery-options-in-the-cloud.html
last-verified: 2026-09-26
status: verified
```

### Stem

Order this pilot-light Regional failover runbook.

### Steps

- A) Shift traffic to the recovery Region (DNS failover / Route 53 ARC)
- B) Declare the disaster and freeze the old primary: fence writes so it cannot accept new data
- C) Promote the replicated database in the recovery Region to writable
- D) Provision and scale the application tier from IaC/AMIs in the recovery Region
- E) Validate the stack end-to-end against the promoted data (smoke tests, data currency check)

### Answer

B, C, D, E, A

### Why

Fencing first prevents split-brain (q09's failure); the database promotes
next because the app tier must boot against a writable store; validation
happens *before* traffic arrives — shifting users onto an unverified stack
converts a Regional incident into a customer-facing one. Traffic moves
last, and only after data currency (RPO actually achieved) is confirmed.
