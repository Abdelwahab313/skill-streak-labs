---
lesson: aws-cloud-L4-03-cost-optimization
title: Cost optimization strategies
skill: aws-cloud
track: billing-support
level: L4
status: verified
version-pin: "CLF-C02"
question-count: 12
updated: 2026-09-26
---

## aws-cloud-L4-03-cost-optimization-q01

```yaml
id: aws-cloud-L4-03-cost-optimization-q01
format: mcq
difficulty: 4
tags: [savings-plans, commitment, flexibility]
source: https://docs.aws.amazon.com/savingsplans/latest/userguide/what-is-savings-plans.html
last-verified: 2026-09-26
status: verified
```

### Stem

A company's compute is in flux: workloads are migrating between EC2
instance families, into Fargate, and partly to Lambda over the next three
years, but total compute spend is stable. Which commitment vehicle
discounts all of it without binding to instance family or service?

### Options

- A) An EC2 Instance Savings Plan for the current dominant family
- B) Spot Instances for the whole fleet
- C) Standard Reserved Instances purchased in the current family, exchanged later for whatever families the migration lands on as it progresses
- D) A Compute Savings Plan — a $/hour commitment applying across EC2 (any family/Region), Fargate, and Lambda

### Answer

D

### Why

Compute Savings Plans discount a committed $/hour of compute usage wherever
it lands — any EC2 family, size, Region, OS, plus Fargate and Lambda —
which is exactly what a shifting-architecture, stable-spend profile needs.
The trade: lower maximum discount than the more rigid EC2 Instance SPs.

### Why not

- A) EC2 Instance SPs bind to a family in a Region — the flexibility the
  migration plan lacks; and they never cover Fargate/Lambda.
- B) Spot prices interruption tolerance, not commitment; it's orthogonal to
  discounting stable baseline compute and wrong for the whole fleet.
- C) Standard RIs are the least flexible (Convertible RIs allow exchange,
  with process overhead), and RIs don't apply to Fargate or Lambda.

## aws-cloud-L4-03-cost-optimization-q02

```yaml
id: aws-cloud-L4-03-cost-optimization-q02
format: mcq
difficulty: 4
tags: [spot, interruption, workload-fit]
source: https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/using-spot-instances.html
last-verified: 2026-09-26
status: verified
```

### Stem

Spot Instances offer the deepest EC2 discounts. What is the operational
contract a workload must accept to use them safely?

### Options

- A) Only stateless HTTP servers are permitted on Spot capacity
- B) Instances are reclaimed only during AWS's scheduled maintenance windows, which are announced a week ahead so teams can plan around each reclamation
- C) Instances can be reclaimed with a two-minute interruption notice, so work must checkpoint, drain, or be replaceable
- D) Workloads must run for at least one hour per instance

### Answer

C

### Why

Spot sells spare capacity revocable at two minutes' notice (delivered via
instance metadata and EventBridge). Architecting for it means diversified
instance pools, checkpointing or queue-based work units, and capacity-
rebalance handling — the engineering cost you trade for discounts of up to
90% off On-Demand pricing.

### Why not

- A) Fit is about interruption tolerance, not protocol: batch, CI, big
  data, and rendering are classic Spot loads.
- B) Reclamation follows capacity demand, any time — no schedule, no
  week's warning.
- D) No minimum runtime exists (billing is per-second like On-Demand for
  Linux).

## aws-cloud-L4-03-cost-optimization-q03

```yaml
id: aws-cloud-L4-03-cost-optimization-q03
format: what-breaks
difficulty: 4
tags: [nat-gateway, data-processing, hidden-costs]
source: https://docs.aws.amazon.com/vpc/latest/userguide/vpc-nat-gateway.html
last-verified: 2026-09-26
status: verified
```

### Stem

An analytics platform in private subnets pulls terabytes daily from S3 in
the same Region, routed through a NAT gateway "because that's the egress
path." Finance flags an unexpectedly large VPC line item. What is
happening, and what is the fix?

### Scenario

NAT gateways bill per hour *and per GB processed*; S3 traffic from private
subnets follows the 0.0.0.0/0 route through NAT unless a more specific
route intercepts it.

### Options

- A) The fix is a second NAT gateway to load-balance the fee
- B) Switching to a NAT instance eliminates data processing costs with no other consequences
- C) The costs are unavoidable; same-Region S3 access from private subnets always transits the NAT gateway, since S3 sits outside the VPC and private subnets have no other route to it
- D) Every S3 byte pays the NAT per-GB processing fee unnecessarily — a gateway VPC endpoint for S3 adds a free, more specific route that bypasses NAT entirely

### Answer

D

### Why

This is the canonical hidden-cost pattern: NAT data processing charges on
traffic that a zero-cost gateway endpoint (S3/DynamoDB) would carry
privately. The endpoint's prefix-list route is more specific than the
default route, so traffic diverts automatically once created — often one of
the largest single-line savings in data-heavy VPCs.

### Why not

- A) Two NAT gateways double the hourly fee and split the same per-GB
  charges — nothing is saved.
- B) NAT instances trade managed reliability and scaling for self-managed
  EC2; per-GB fees vanish but ops burden and availability risk arrive —
  "no other consequences" is false.
- C) Gateway endpoints exist precisely to make this avoidable.

## aws-cloud-L4-03-cost-optimization-q04

```yaml
id: aws-cloud-L4-03-cost-optimization-q04
format: cloze-config
difficulty: 4
tags: [s3, intelligent-tiering, storage-classes]
source: https://docs.aws.amazon.com/AmazonS3/latest/userguide/intelligent-tiering.html
last-verified: 2026-09-26
status: verified
```

### Stem

A data lake's access patterns are unknowable per object. The team picks the
S3 storage class that moves objects between access tiers automatically
based on observed access, with no retrieval fees. Fill in the storage class
value.

### Config

```json
{
  "Rules": [{
    "ID": "lake-default",
    "Status": "Enabled",
    "Filter": { "Prefix": "lake/" },
    "Transitions": [{
      "Days": 0,
      "StorageClass": "____"
    }]
  }]
}
```

### Answer

`INTELLIGENT_TIERING`

### Why

S3 Intelligent-Tiering automates tiering per object (frequent → infrequent
→ archive-instant, plus optional deep archive tiers) for a small monthly
monitoring fee per object, with no retrieval charges for the automatic
tiers — the right default when access patterns are unknown, versus
hand-tuned lifecycle transitions to IA/Glacier for *predictable* patterns.

## aws-cloud-L4-03-cost-optimization-q05

```yaml
id: aws-cloud-L4-03-cost-optimization-q05
format: debug-snippet
difficulty: 4
tags: [gp3, ebs, volume-types]
source: https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/general-purpose.html
last-verified: 2026-09-26
status: verified
```

### Stem

A cost review finds this fleet-provisioning default from 2020 still in use
for thousands of volumes. Storage cost is high and several small volumes
have poor baseline IOPS. What is the modernization?

### Code

```yaml
BlockDeviceMappings:
  - DeviceName: /dev/xvda
    Ebs:
      VolumeType: gp2
      VolumeSize: 100
```

### Options

- A) Move to gp3 — up to 20% lower per-GB price, with a 3,000 IOPS / 125 MiB/s baseline independent of size, tunable upward without resizing
- B) Move to io2 everywhere — provisioned IOPS is always cheaper at scale
- C) Increase every gp2 volume's size instead — gp2 grants 3 IOPS per GB, so buying bigger volumes is the cheaper way to lift the small volumes' baseline IOPS
- D) Move to st1 throughput-optimized HDDs for the root volumes

### Answer

A

### Why

gp3 decouples performance from capacity: every volume gets 3,000 IOPS and
125 MiB/s baseline regardless of size (gp2 scales IOPS with GB — 3 IOPS/GB —
so small volumes crawl), extra IOPS/throughput are purchasable
independently, and AWS prices it at "up to 20% lower price per GB" than
gp2. Fleet-wide
gp2→gp3 migration is a standard low-risk saving, doable in place via
`modify-volume`.

### Why not

- B) io2 costs more per GB plus per provisioned IOPS — right for latency-
  critical databases, waste as a fleet default.
- C) Buying capacity to buy IOPS is exactly the gp2 pathology gp3 removes.
- D) st1 cannot be a boot volume and is built for large sequential
  throughput, not general-purpose root disks.

## aws-cloud-L4-03-cost-optimization-q06

```yaml
id: aws-cloud-L4-03-cost-optimization-q06
format: mcq
difficulty: 4
tags: [cost-explorer, rightsizing, compute-optimizer]
source: https://docs.aws.amazon.com/compute-optimizer/latest/ug/what-is-compute-optimizer.html
last-verified: 2026-09-26
status: verified
```

### Stem

Which service analyzes CloudWatch utilization history with ML and
recommends specific resource changes — e.g. "this m5.2xlarge is
over-provisioned; move to m6g.xlarge" — across EC2, ASGs, EBS, Lambda, and
ECS/Fargate?

### Options

- A) AWS Compute Optimizer
- B) AWS Cost and Usage Report
- C) AWS Budgets
- D) AWS Pricing Calculator

### Answer

A

### Why

Compute Optimizer is the rightsizing engine: it classifies resources as
under/over-provisioned from utilization metrics and produces ranked
alternative configurations with projected savings (including Graviton
options). Cost Explorer's rightsizing view surfaces a subset; Compute
Optimizer is the fuller, free analysis layer.

### Why not

- B) CUR is the raw billing dataset for your own analytics; it recommends
  nothing.
- C) Budgets tracks spend against thresholds and alerts — no resource
  analysis.
- D) Pricing Calculator estimates future architectures; it never looks at
  running workloads.

## aws-cloud-L4-03-cost-optimization-q07

```yaml
id: aws-cloud-L4-03-cost-optimization-q07
format: fill-blank
difficulty: 4
tags: [budgets, cli, cost-controls]
source: https://docs.aws.amazon.com/cli/latest/reference/budgets/create-budget.html
last-verified: 2026-09-26
status: verified
```

### Stem

Fill in the CLI service name to create a monthly cost budget with alert
notifications.

### Code

```bash
aws ____ create-budget \
  --account-id 111122223333 \
  --budget '{"BudgetName":"monthly-cap","BudgetLimit":{"Amount":"25000","Unit":"USD"},"TimeUnit":"MONTHLY","BudgetType":"COST"}' \
  --notifications-with-subscribers file://alerts.json
```

### Answer

`budgets`

### Why

AWS Budgets (`aws budgets ...`) is the proactive alerting layer — actual
and *forecasted* spend thresholds, per service/tag/account filters, and
budget actions that can apply restrictive policies automatically. Alerts on
forecast catch runaways mid-month, before the invoice does.

## aws-cloud-L4-03-cost-optimization-q08

```yaml
id: aws-cloud-L4-03-cost-optimization-q08
format: what-breaks
difficulty: 4
tags: [cost-allocation-tags, showback, governance]
source: https://docs.aws.amazon.com/awsaccountbilling/latest/aboutv2/cost-alloc-tags.html
last-verified: 2026-09-26
status: verified
```

### Stem

A FinOps lead mandates `team` and `service` tags, and teams comply going
forward. A month later, per-team showback reports still show a huge
"untagged" bucket and the historical trend is empty. Which two mechanics
were missed?

### Scenario

Tags exist on resources; Cost Explorer grouping by `team` shows most spend
unallocated for prior months and a meaningful slice unallocated in the
current month.

### Options

- A) Cost Explorer only supports AWS-generated tags, so user tags can never allocate cost
- B) Tags must be *activated* as cost allocation tags in the Billing console before they appear in cost data, and pre-activation usage stays unallocated unless the management account requests a backfill
- C) Tags apply to costs only if embedded in resource names
- D) The reports need the CUR, which takes 12 months to backfill

### Answer

B

### Why

User-defined tags contribute to billing data only after being activated as
cost allocation tags, and only for usage *from activation onward* unless the
management account requests a backfill (up to twelve months; usage from
before a resource was tagged stays unallocated either way). The residual
current-month bucket is the second lesson:
untaggable usage (data transfer, some shared costs) plus non-compliant
resources; enforcement needs tag policies/SCPs, and full historical
allocation needs patience or CUR-side attribution logic.

### Why not

- A) User-defined tags are the primary allocation mechanism once
  activated.
- C) Names are irrelevant to billing; tags are first-class metadata.
- D) The CUR reflects the same activation rule; backfill is a separate
  cost-allocation-tag request, not a 12-month CUR delay.

## aws-cloud-L4-03-cost-optimization-q09

```yaml
id: aws-cloud-L4-03-cost-optimization-q09
format: mcq
difficulty: 4
tags: [data-transfer, cross-az, architecture-cost]
source: https://aws.amazon.com/ec2/pricing/on-demand/
last-verified: 2026-09-26
status: verified
```

### Stem

A chatty microservices mesh (services calling each other constantly) runs
spread across three AZs for resilience. The bill shows a large
"regional data transfer" line. What is the cost mechanism, and the standard
architectural mitigation that preserves multi-AZ resilience?

### Options

- A) Moving all services onto one instance type eliminates transfer charges
- B) The charges come from public IPs; using private IPs makes cross-AZ traffic free
- C) Cross-AZ traffic is billed per GB in each direction; the mitigation is zone-aware/topology-aware routing so requests prefer same-AZ targets, crossing zones only for failover
- D) All VPC-internal traffic is billed identically per GB regardless of where the endpoints sit, so nothing about the mesh's placement can be optimized without collapsing the whole deployment into a single AZ

### Answer

C

### Why

Data transferred across AZs in the same Region "is charged at $0.01/GB in
each direction", and chatty east-west architectures multiply it.
Zone-aware load balancing (same-AZ target preference in service meshes,
ALB/NLB zonal affinity configurations) keeps steady-state traffic local
while zones still back each other up on failure: resilience when needed,
locality when healthy.

### Why not

- A) Instance type is unrelated to transfer pricing; co-locating *placement*
  matters, not hardware family.
- B) Private-IP cross-AZ transfer is still billed; the free case is
  same-AZ.
- D) Same-AZ private-IP traffic is free — the asymmetry is the whole
  optimization surface.

## aws-cloud-L4-03-cost-optimization-q10

```yaml
id: aws-cloud-L4-03-cost-optimization-q10
format: command-recall
difficulty: 4
tags: [cost-explorer, cli, analysis]
source: https://docs.aws.amazon.com/cli/latest/reference/ce/get-cost-and-usage.html
last-verified: 2026-09-26
status: verified
```

### Stem

Using the Cost Explorer API from the CLI, get September 2026's unblended
cost grouped by service. What is the command?

### Answer

`aws ce get-cost-and-usage --time-period Start=2026-09-01,End=2026-10-01 --granularity MONTHLY --metrics UnblendedCost --group-by Type=DIMENSION,Key=SERVICE`
(accepted: flags in any order; `"UnblendedCost"` quoted)

### Why

`ce get-cost-and-usage` is the programmatic Cost Explorer: time period
(end-exclusive), granularity, one or more metrics, and up to two group-bys
(dimensions, tags, cost categories). It is the building block for custom
cost dashboards and anomaly scripts beyond the console.

## aws-cloud-L4-03-cost-optimization-q11

```yaml
id: aws-cloud-L4-03-cost-optimization-q11
format: mcq
difficulty: 4
tags: [cost-anomaly-detection, monitoring]
source: https://docs.aws.amazon.com/awsaccountbilling/latest/aboutv2/manage-ad.html
last-verified: 2026-09-26
status: verified
```

### Stem

Budgets alert when spend crosses fixed thresholds. What does AWS Cost
Anomaly Detection add that fixed thresholds structurally cannot?

### Options

- A) Real-time per-second cost telemetry
- B) ML baselines of normal spend patterns per segment, flagging unusual deviations — including ones far below any sane fixed threshold
- C) The ability to block API calls once spending spikes
- D) Enforcement of tag compliance across accounts

### Answer

B

### Why

Anomaly Detection learns seasonal/weekly patterns per monitor (service,
account, tag, or cost category segment) and alerts on deviations from
*expected* spend — catching a $300/day new anomaly inside a $50k/day bill
that a static threshold would never see, with root-cause hints by
service/account/usage type.

### Why not

- A) Cost data lags hours regardless of tool; anomaly detection is not
  real-time telemetry.
- C) No AWS cost tool blocks API calls on spend; the closest is Budget
  Actions applying restrictive IAM/SCP policies, and that is Budgets.
- D) Tag governance lives in Organizations tag policies, not cost anomaly
  tooling.

## aws-cloud-L4-03-cost-optimization-q12

```yaml
id: aws-cloud-L4-03-cost-optimization-q12
format: fill-blank
difficulty: 5
tags: [lambda, arm, price-performance]
source: https://docs.aws.amazon.com/lambda/latest/dg/foundation-arch.html
last-verified: 2026-09-26
status: verified
```

### Stem

A Lambda-heavy platform redeploys functions on the architecture that AWS
prices about 20% cheaper per GB-second. Fill in the architectures value.

### Code

```bash
aws lambda update-function-code \
  --function-name orders-processor \
  --zip-file fileb://orders-processor-arm64.zip \
  --architectures ____
```

### Answer

`arm64`

### Why

`arm64` runs Lambda on AWS Graviton processors at a lower per-GB-second
rate (us-east-1 first tier: $0.0000133334 vs $0.0000166667 for x86_64, 20%
less) — and the architecture is set with the code package
(`update-function-code`), not `update-function-configuration`. Duration
billing means any speedup compounds the saving. The migration cost is
verifying native dependencies build for ARM; pure Python/Node/Java
functions usually move with a plain redeploy.
