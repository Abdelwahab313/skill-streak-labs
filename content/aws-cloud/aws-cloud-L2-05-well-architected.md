---
lesson: aws-cloud-L2-05-well-architected
title: Well-Architected Framework
skill: aws-cloud
track: cloud-concepts
level: L2
status: verified
version-pin: "CLF-C02"
question-count: 12
updated: 2026-09-26
---

## aws-cloud-L2-05-well-architected-q01

```yaml
id: aws-cloud-L2-05-well-architected-q01
format: mcq
difficulty: 2
tags: [pillars, framework-structure]
source: https://docs.aws.amazon.com/wellarchitected/latest/framework/the-pillars-of-the-framework.html
last-verified: 2026-09-26
status: verified
```

### Stem

The AWS Well-Architected Framework is organized into six pillars. Five are
operational excellence, security, reliability, performance efficiency, and
cost optimization. What is the sixth?

### Options

- A) Sustainability
- B) Observability across all workloads
- C) Scalability
- D) Resilience

### Answer

A

### Why

Sustainability is the sixth pillar, covering the environmental impact of
workloads — maximizing utilization, adopting more efficient hardware and
software, and reducing wasted compute.

### Why not

- B) Observability is a practice under operational excellence and
  reliability, not a pillar.
- C) Scalability is a theme inside performance efficiency and reliability,
  not a pillar of its own.
- D) Resilience is the concern of the *reliability* pillar under a different
  name — a near-synonym distractor.

## aws-cloud-L2-05-well-architected-q02

```yaml
id: aws-cloud-L2-05-well-architected-q02
format: fill-blank
difficulty: 2
tags: [reliability, pillar-mapping]
source: https://docs.aws.amazon.com/wellarchitected/latest/framework/rel-dp.html
last-verified: 2026-09-26
status: verified
```

### Stem

This review-notes excerpt maps findings to a pillar by its design
principles. Fill in the pillar name.

### Code

```text
finding: no automated recovery from AZ outage; recovery procedures untested
pillar:  ____
matched design principles:
  - "Automatically recover from failure"
  - "Test recovery procedures"
  - "Scale horizontally to increase aggregate workload availability"
```

### Answer

`Reliability` (accepted: `reliability`)

### Why

Reliability covers the workload's ability to perform correctly and
consistently — failure recovery, fault isolation, testing recovery
procedures, and scaling to meet demand; all three quoted principles are
its stated design principles verbatim. Operational excellence is the
adjacent trap: it owns the *ops process* around failure learning, while
the workload's recovery behavior itself is reliability.

## aws-cloud-L2-05-well-architected-q03

```yaml
id: aws-cloud-L2-05-well-architected-q03
format: mcq
difficulty: 3
tags: [cost-optimization, design-principles]
source: https://docs.aws.amazon.com/wellarchitected/latest/framework/cost-dp.html
last-verified: 2026-09-26
status: verified
```

### Stem

A finance lead asks engineering to "measure the cost of each customer-facing
feature so we know what margins look like." Which cost optimization design
principle is this?

### Options

- A) Stop spending money on undifferentiated heavy lifting
- B) Analyze and attribute expenditure
- C) Implement cloud financial management
- D) Adopt a consumption model

### Answer

B

### Why

"Analyze and attribute expenditure" is the principle about accurately
identifying cost per workload/feature/owner (tags, cost allocation, CUR
analysis) so ROI can be measured and owners held accountable — exactly the
per-feature margin question.

### Why not

- A) That principle is about outsourcing data-center work to managed
  services.
- C) The umbrella principle about building cost capability/teams — too
  broad; the stem describes attribution specifically.
- D) Consumption model means paying only for what you use (scale down/off),
  not attributing what you paid.

## aws-cloud-L2-05-well-architected-q04

```yaml
id: aws-cloud-L2-05-well-architected-q04
format: what-breaks
difficulty: 3
tags: [reliability, single-az, design-review]
source: https://docs.aws.amazon.com/wellarchitected/latest/framework/rel_fault_isolation_multiaz_region_system.html
last-verified: 2026-09-26
status: verified
```

### Stem

A Well-Architected review flags this architecture under the reliability
pillar: web tier in one AZ behind an ALB, database on a single-AZ RDS
instance, no automated backups verified. The team ships anyway. An AZ
disruption occurs. What is the failure sequence?

### Scenario

The AZ hosting both the web tier and the RDS instance becomes impaired.

### Options

- A) Only new connections fail; existing sessions continue through the impaired AZ
- B) The ALB detects the unhealthy targets and automatically rebuilds the web tier on fresh instances in another AZ within minutes, so only the database layer is affected by the disruption
- C) RDS restarts the instance in a healthy AZ automatically even without Multi-AZ
- D) Complete outage: no web capacity remains, the database is down with it, and recovery time depends on manually restoring from unverified backups

### Answer

D

### Why

Every layer shares the same fault domain, so one AZ event takes the whole
workload: the ALB can only route to targets that exist, and single-AZ RDS
has no standby to promote. This is the framework's core fault-isolation
argument — deploy across multiple AZs and verify recovery paths *before*
the incident, because unverified backups are hope, not a plan.

### Why not

- A) An impaired AZ degrades or drops existing traffic too; sessions have no
  special protection.
- B) An ALB distributes traffic to registered targets; it does not create
  instances (that's an Auto Scaling group spanning AZs — which this design
  lacks).
- C) Automatic cross-AZ failover is precisely the Multi-AZ feature that
  wasn't purchased.

## aws-cloud-L2-05-well-architected-q05

```yaml
id: aws-cloud-L2-05-well-architected-q05
format: mcq
difficulty: 3
tags: [operational-excellence, design-principles]
source: https://docs.aws.amazon.com/wellarchitected/latest/framework/oe-design-principles.html
last-verified: 2026-09-26
status: verified
```

### Stem

After every incident, a team runs a blameless post-incident review and
feeds fixes into its runbooks and alarms. Which pillar's design principles
is the team practicing?

### Options

- A) Reliability
- B) Performance efficiency
- C) Operational excellence
- D) Security

### Answer

C

### Why

Operational excellence's design principles include "learn from all
operational events and metrics" and "refine operations procedures
frequently" —
post-incident learning loops, runbook evolution, and small reversible
changes are its signature practices.

### Why not

- A) Reliability benefits from the outcome, but the *practice* of
  operational learning and procedure refinement is OE's mandate.
- B) Performance efficiency concerns resource selection and monitoring for
  efficiency, not incident retrospectives.
- D) Security reviews incidents too, but the stem describes general
  operational failure learning, not threat response.

## aws-cloud-L2-05-well-architected-q06

```yaml
id: aws-cloud-L2-05-well-architected-q06
format: fill-blank
difficulty: 3
tags: [well-architected-tool, cli]
source: https://docs.aws.amazon.com/cli/latest/reference/wellarchitected/create-workload.html
last-verified: 2026-09-26
status: verified
```

### Stem

The AWS Well-Architected Tool (free, in the console) records workloads and
review answers. Fill in the CLI service name used by the tool's API.

### Code

```bash
aws ____ create-workload \
  --workload-name "payments-api" \
  --description "Payments API production workload" \
  --environment PRODUCTION \
  --aws-regions eu-west-1 \
  --lenses wellarchitected \
  --review-owner "platform-team"
```

### Answer

`wellarchitected`

### Why

The Well-Architected Tool's API namespace is `wellarchitected`; `--lenses
wellarchitected` applies the core framework lens (others add domain lenses
like serverless or SaaS). Knowing the tool is a real, free service — not
just a PDF — is the practical takeaway.

## aws-cloud-L2-05-well-architected-q07

```yaml
id: aws-cloud-L2-05-well-architected-q07
format: mcq
difficulty: 3
tags: [performance-efficiency, design-principles]
source: https://docs.aws.amazon.com/wellarchitected/latest/framework/perf-dp.html
last-verified: 2026-09-26
status: verified
```

### Stem

A team benchmarks its service on Graviton, x86, and a serverless variant in
a test account before choosing — cheaply spinning up each variant and
throwing it away. Which performance efficiency design principle does this
embody?

### Options

- A) Use serverless architectures
- B) Democratize advanced technologies
- C) Experiment more often — cloud makes comparative testing of configurations cheap and disposable
- D) Go global in minutes

### Answer

C

### Why

"Experiment more often" is the principle that virtualizable, pay-as-you-go
resources make A/B infrastructure testing nearly free — benchmark real
candidates instead of choosing by datasheet.

### Why not

- A) Serverless is one *candidate* in the team's test, and the principle
  about it recommends adoption, not experimentation method.
- B) Democratizing advanced tech means consuming complex capabilities
  (e.g. ML) as services rather than building expertise in-house.
- D) Going global addresses latency to users via multi-Region deployment —
  not comparative benchmarking.

## aws-cloud-L2-05-well-architected-q08

```yaml
id: aws-cloud-L2-05-well-architected-q08
format: cloze-config
difficulty: 3
tags: [security, traceability, cloudtrail]
source: https://docs.aws.amazon.com/wellarchitected/latest/framework/sec-design.html
last-verified: 2026-09-26
status: verified
```

### Stem

The security pillar's "maintain traceability" principle calls for monitoring,
alerting, and auditing actions and changes. This Terraform fragment implements
its baseline: an org-wide audit trail. Fill in the resource type.

### Config

```hcl
resource "____" "org_audit" {
  name                       = "org-audit-trail"
  s3_bucket_name             = aws_s3_bucket.audit_logs.id
  is_organization_trail      = true
  is_multi_region_trail      = true
  enable_log_file_validation = true
}
```

### Answer

`aws_cloudtrail`

### Why

CloudTrail is the service that records API actions account- or
organization-wide; `aws_cloudtrail` with `is_organization_trail` and
multi-Region enabled is the standard traceability baseline the security
pillar prescribes ("Monitor, alert, and audit actions and changes to your
environment in real time").

## aws-cloud-L2-05-well-architected-q09

```yaml
id: aws-cloud-L2-05-well-architected-q09
format: mcq
difficulty: 3
tags: [sustainability, design-principles]
source: https://docs.aws.amazon.com/wellarchitected/latest/framework/sus-design-principles.html
last-verified: 2026-09-26
status: verified
```

### Stem

Which change is a sustainability-pillar recommendation, as opposed to a pure
cost measure?

### Options

- A) Maximizing the utilization of provisioned resources so fewer, busier hosts do the same work
- B) Moving spend from one AWS service to a cheaper functional equivalent while running at identical utilization and capacity
- C) Negotiating an Enterprise Discount Program agreement
- D) Switching from on-demand to Reserved Instances for the same fleet

### Answer

A

### Why

Sustainability's principles target the *energy footprint*: maximize
utilization (right-size, eliminate idle), pick efficient hardware/regions,
reduce redundant data and compute. Higher utilization cuts both carbon and
cost — but the discriminator is that purchase-option changes move only
money, not watts.

### Why not

- B) Same utilization means the same wasted capacity; only the invoice
  changes.
- C) A commercial discount; the fleet burns the same energy.
- D) RIs change the billing construct for the same running hardware — zero
  sustainability effect.

## aws-cloud-L2-05-well-architected-q10

```yaml
id: aws-cloud-L2-05-well-architected-q10
format: what-breaks
difficulty: 3
tags: [performance-efficiency, monitoring, selection]
source: https://docs.aws.amazon.com/wellarchitected/latest/framework/performance-efficiency.html
last-verified: 2026-09-26
status: verified
```

### Stem

A team sizes its fleet once at launch ("m5.2xlarge worked in load tests")
and never revisits the choice. Two years later traffic has tripled and
shifted read-heavy, and newer instance families exist. Per the performance
efficiency pillar, what has the team broken, and what is the first symptom?

### Scenario

No review cadence for instance selection; no utilization or latency trend
monitoring tied to selection decisions.

### Options

- A) Nothing — instance choices are permanent once benchmarked properly
- B) They violated the security pillar, because old instance types stop receiving hypervisor patches
- C) AWS automatically migrates workloads to newer families, so the only loss is a small billing delta
- D) They stopped maintaining efficiency "as demand changes and technologies evolve" — the symptom is degraded p99 latency (or overspend) that nobody attributes to stale sizing

### Answer

D

### Why

Performance efficiency treats selection as a *continuing* process: workloads
drift, and AWS releases better price/performance options (e.g. newer
Graviton generations); the pillar prescribes monitoring plus periodic
re-evaluation. Stale sizing shows up as tail-latency creep or paying for
headroom the newer family gives cheaper — invisible without trend data.

### Why not

- A) "Benchmarked once, correct forever" is the anti-pattern the pillar
  warns about: poor performance usually follows "a non-existent or broken
  performance review process".
- B) AWS patches its virtualization stack on all supported families; that's
  the shared responsibility model, not a pillar violation by the customer.
- C) AWS never migrates your instance family for you; that decision — and
  its neglect — is the customer's.

## aws-cloud-L2-05-well-architected-q11

```yaml
id: aws-cloud-L2-05-well-architected-q11
format: fill-blank
difficulty: 2
tags: [security, least-privilege, design-principles]
source: https://docs.aws.amazon.com/wellarchitected/latest/framework/sec-design.html
last-verified: 2026-09-26
status: verified
```

### Stem

This IAM statement follows a security-pillar design principle by granting a
reporting role read access to exactly one prefix, nothing more. Fill in the
single missing action.

### Code

```json
{
  "Version": "2012-10-17",
  "Statement": [{
    "Effect": "Allow",
    "Action": "____",
    "Resource": "arn:aws:s3:::reports-bucket/monthly/*"
  }]
}
```

### Answer

`s3:GetObject`

### Why

Least privilege (the security pillar's "implement a strong identity
foundation" principle opens with "Implement the principle of least
privilege") means the narrowest action for the job: reading existing
objects needs only `s3:GetObject` on the object ARN pattern — not `s3:*`,
not `s3:ListBucket` (a bucket-ARN action), and no write actions.

## aws-cloud-L2-05-well-architected-q12

```yaml
id: aws-cloud-L2-05-well-architected-q12
format: order-steps
difficulty: 3
tags: [well-architected-review, process]
source: https://docs.aws.amazon.com/wellarchitected/latest/userguide/tutorial.html
last-verified: 2026-09-26
status: verified
```

### Stem

Order the steps of running a Well-Architected review with the AWS
Well-Architected Tool.

### Steps

- A) Answer the lens's questions for each pillar, marking best practices in place
- B) Define the workload in the tool (name, environment, Regions, owner)
- C) Review the generated improvement plan and prioritize high-risk issues (HRIs)
- D) Apply the chosen lens(es) to the workload
- E) Save a milestone as soon as the questions are first answered

### Answer

B, D, A, E, C

### Why

The tool's flow is workload → lens → question review → milestone →
improvement plan: you register the workload, attach lenses, answer pillar
questions, then — per the tool's tutorial, "after documenting the state of
your workload for the first time" — save a milestone, and work the HRIs
ranked in the improvement plan so later milestones show measurable progress. Reviews are meant
to repeat — the milestone is what makes iteration visible.
