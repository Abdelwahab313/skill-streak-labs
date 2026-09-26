---
lesson: aws-cloud-L2-07-support-plans
title: Support plans
skill: aws-cloud
track: billing-support
level: L2
status: verified
version-pin: "CLF-C02"
question-count: 12
updated: 2026-09-26
---

> Content note: AWS restructured its support plans in late 2025. Developer,
> Business, and Enterprise On-Ramp closed to new subscriptions on 2025-12-02
> and are discontinued on 2027-01-01 (except AWS GovCloud US). This lesson
> teaches the current lineup — Basic, Business Support+, Enterprise, Unified
> Operations — verified against aws.amazon.com/premiumsupport on 2026-09-26.

## aws-cloud-L2-07-support-plans-q01

```yaml
id: aws-cloud-L2-07-support-plans-q01
format: mcq
difficulty: 2
tags: [support-plans, plan-lineup]
source: https://aws.amazon.com/premiumsupport/plans/
last-verified: 2026-09-26
status: verified
```

### Stem

As of the 2025 support-plan restructure, which plans can a new AWS account
subscribe to (beyond the free Basic support)?

### Options

- A) Business Support+, Enterprise Support, and Unified Operations
- B) Developer, Business, and Enterprise
- C) Developer, Business Support+, and Enterprise On-Ramp
- D) A single consolidated "AWS Premium Support" plan with purely usage-based pricing

### Answer

A

### Why

Since 2025-12-02, new subscriptions are limited to Business Support+
($29/month minimum per account), Enterprise Support ($5,000/month minimum),
and Unified Operations ($50,000/month minimum). Developer, Business, and
Enterprise On-Ramp are closed to new customers and end entirely on
2027-01-01 (GovCloud US excepted).

### Why not

- B) The pre-2025 lineup — still in most training material, no longer
  purchasable.
- C) Mixes one current plan with two retired ones.
- D) Support remains tiered; there is no single consolidated plan.

## aws-cloud-L2-07-support-plans-q02

```yaml
id: aws-cloud-L2-07-support-plans-q02
format: fill-blank
difficulty: 2
tags: [support-plans, pricing, business-support-plus]
source: https://aws.amazon.com/premiumsupport/pricing/
last-verified: 2026-09-26
status: verified
```

### Stem

Fill in the monthly minimum for the entry-level paid support plan.

### Code

```text
support plan minimums (per aws.amazon.com/premiumsupport/pricing):
  Basic:              free
  Business Support+:  $____ /month per account (or greater usage-based fee)
  Enterprise:         $5,000 /month
  Unified Operations: $50,000 /month
```

### Answer

`29`

### Why

Business Support+ costs the greater of $29/month per account or a
percentage of monthly AWS charges (9% up to $10K, stepping down to 3%
above $250K). It replaced both Developer ($29 minimum) and Business ($100
minimum — the number most likely to surface from stale study material) as
the single entry paid tier.

## aws-cloud-L2-07-support-plans-q03

```yaml
id: aws-cloud-L2-07-support-plans-q03
format: fill-blank
difficulty: 3
tags: [support-plans, response-times, enterprise]
source: https://aws.amazon.com/premiumsupport/plans/
last-verified: 2026-09-26
status: verified
```

### Stem

Fill in Enterprise Support's target first-response time for the highest
case severity.

### Code

```text
Enterprise Support response targets by severity:
  general guidance:                 24 hours
  system impaired:                  12 hours
  production system impaired:       4 hours
  production system down:           1 hour
  business-/mission-critical down:  ____ minutes
```

### Answer

`15`

### Why

Enterprise Support's business-/mission-critical severity targets a
15-minute response; Business Support+ targets 30 minutes at the same
severity, and Unified Operations adds a 5-minute engagement from an
Incident Management Engineer. The 15-vs-30-minute split is the headline
response-time difference between the two main tiers.

## aws-cloud-L2-07-support-plans-q04

```yaml
id: aws-cloud-L2-07-support-plans-q04
format: mcq
difficulty: 3
tags: [support-plans, tam, enterprise]
source: https://aws.amazon.com/premiumsupport/plans/
last-verified: 2026-09-26
status: verified
```

### Stem

A designated Technical Account Manager (TAM) — a named human who knows your
environment and proactively guides operations — first appears at which
support tier?

### Options

- A) Business Support+
- B) It is a separately purchased add-on independent of plan
- C) Enterprise Support
- D) Basic support, for accounts over $10,000/month spend

### Answer

C

### Why

The designated TAM is Enterprise Support's defining feature (Unified
Operations layers designated domain specialists and incident management
engineers on top). Business Support+ provides 24/7 access to cloud support
engineers and AI-powered assistance, but no named TAM.

### Why not

- A) Business Support+ is engineer-on-demand, not a designated named
  contact.
- B) TAM coverage comes only with the Enterprise-and-above plans; it is not
  sold à la carte.
- D) Basic includes no technical support cases at all, at any spend.

## aws-cloud-L2-07-support-plans-q05

```yaml
id: aws-cloud-L2-07-support-plans-q05
format: fill-blank
difficulty: 3
tags: [support-plans, eos-dates, migration]
source: https://docs.aws.amazon.com/awssupport/latest/user/support-plans-eos.html
last-verified: 2026-09-26
status: verified
```

### Stem

Fill in the discontinuation date in this migration-planning note.

### Code

```text
Support plan migration checklist
--------------------------------
- Developer / Business / Enterprise On-Ramp:
    closed to new subscriptions since 2025-12-02
    discontinued for existing subscribers on ____
    (exception: AWS GovCloud US Regions)
- action: move Developer/Business accounts to Business Support+
```

### Answer

`2027-01-01` (accepted: `January 1, 2027`)

### Why

AWS's end-of-support schedule gives existing Developer/Business subscribers
until January 1, 2027 to move (Enterprise On-Ramp customers are auto-
upgraded to Enterprise during 2026 renewals). Date-boxed migrations like
this are exactly the kind of fact that silently invalidates older exam
prep.

## aws-cloud-L2-07-support-plans-q06

```yaml
id: aws-cloud-L2-07-support-plans-q06
format: mcq
difficulty: 2
tags: [basic-support, free-tier]
source: https://docs.aws.amazon.com/awssupport/latest/user/aws-support-plans.html
last-verified: 2026-09-26
status: verified
```

### Stem

An account on free Basic support hits a production bug in its own
architecture and wants to open a technical support case with AWS engineers.
What can it do?

### Options

- A) Open one free technical case per month
- B) Nothing on Basic — technical support cases require a paid plan; Basic covers account, billing, and service-quota requests only
- C) Technical cases are available but billed per incident
- D) Open unlimited technical support cases around the clock, subject only to the standard 24-hour first-response target that applies at general-guidance severity

### Answer

B

### Why

Basic support covers account and billing questions, service quota
increases, support forums, service health checks, and documentation — but
no technical support cases.
Case access is the first thing a paid plan buys.

### Why not

- A) No per-month free case allowance exists on Basic.
- C) AWS has never sold per-incident support.
- D) Unlimited cases with response targets describes the paid tiers.

## aws-cloud-L2-07-support-plans-q07

```yaml
id: aws-cloud-L2-07-support-plans-q07
format: what-breaks
difficulty: 3
tags: [support-plans, severity, response-times]
source: https://aws.amazon.com/premiumsupport/plans/
last-verified: 2026-09-26
status: verified
```

### Stem

During a total production outage at 03:00, an on-call engineer on Business
Support+ files the case as "General guidance" severity because "that was
the default in the form." What goes wrong?

### Scenario

Actual condition: production system down (1-hour response target on paid
plans). Filed severity: general guidance (24-hour response target).

### Options

- A) The case is rejected because outages must be phoned in
- B) Nothing — AWS's intake tooling reads the case text, recognizes the words "total production outage", and reclassifies the severity automatically within minutes of filing
- C) The response target is the same at every severity on Business Support+
- D) The case sits in a 24-hour response queue — response targets attach to the *filed* severity, so the outage waits behind a misclassification

### Answer

D

### Why

Severity selection drives routing and the response-time commitment;
"production system down" carries a 1-hour target on Business Support+ while
general guidance carries 24 hours. Choosing severity honestly (and updating
it if impact grows) is the customer's lever — support responds to what was
filed, not to what was meant.

### Why not

- A) Cases can be opened by web, chat, or phone on paid plans; none is
  mandatory.
- B) Support agents may adjust severity during handling, but there is no
  automatic reclassification racing a 24-hour queue.
- C) Tiered severity targets (24h / 12h / 4h / 1h / 30min) are the entire
  structure of the plan's response commitments.

## aws-cloud-L2-07-support-plans-q08

```yaml
id: aws-cloud-L2-07-support-plans-q08
format: mcq
difficulty: 3
tags: [unified-operations, support-plans]
source: https://aws.amazon.com/premiumsupport/pricing/
last-verified: 2026-09-26
status: verified
```

### Stem

Which capabilities distinguish Unified Operations — the top support tier at
a $50,000/month minimum — from Enterprise Support?

### Options

- A) Incident Management Engineers with 5-minute engagement, designated Domain Specialist Engineers, and DevOps Agent credits equal to 100% of the support charge
- B) The ability to open cases 24/7 by phone
- C) A designated TAM and 15-minute business-critical response
- D) Access to the full set of Trusted Advisor checks

### Answer

A

### Why

Unified Operations positions AWS as an operational partner: a 5-minute
response from an Incident Management Engineer for business-critical cases,
designated Domain Specialist Engineers working follow-the-sun, and DevOps
Agent credits at 100% of the support charge (Enterprise gets 75%) — on top
of everything Enterprise already includes.

### Why not

- B) 24/7 case access by phone/chat/web starts at Business Support+.
- C) TAM and 15-minute response are Enterprise Support features — the tier
  below.
- D) Full Trusted Advisor comes with Business Support+ and above.

## aws-cloud-L2-07-support-plans-q09

```yaml
id: aws-cloud-L2-07-support-plans-q09
format: fill-blank
difficulty: 3
tags: [support-plans, pricing, usage-tiers]
source: https://aws.amazon.com/premiumsupport/pricing/
last-verified: 2026-09-26
status: verified
```

### Stem

Complete the first usage tier in Business Support+'s pricing formula.

### Code

```text
Business Support+ monthly charge = max($29 per account, usage-based fee)
usage-based fee:
  ____% of monthly AWS charges up to $10,000
  7%  of charges from $10,000 to $80,000
  5%  of charges from $80,000 to $250,000
  3%  of charges over $250,000
```

### Answer

`9`

### Why

Support pricing is a declining percentage of the bill: 9/7/5/3 percent
across the Business Support+ brackets (Enterprise runs 10/7/5/3 over larger
brackets with a $5,000 floor). The takeaway for cost questions: support
cost scales with usage, with the minimum only biting at low spend.

## aws-cloud-L2-07-support-plans-q10

```yaml
id: aws-cloud-L2-07-support-plans-q10
format: mcq
difficulty: 3
tags: [trusted-advisor, support-plans]
source: https://docs.aws.amazon.com/awssupport/latest/user/trusted-advisor.html
last-verified: 2026-09-26
status: verified
```

### Stem

AWS Trusted Advisor inspects your account and recommends improvements. What
governs whether you see the *full* set of checks (cost optimization,
performance, security, fault tolerance, service limits, operational
excellence) versus only a core subset?

### Options

- A) Whether AWS Config is enabled in the Region
- B) Account age — full checks unlock after 12 months
- C) Your support plan — the full check set requires a paid plan (Business Support+ or higher); Basic gets a limited core set
- D) An hourly fee per check category

### Answer

C

### Why

Trusted Advisor entitlement is a support-plan benefit: Basic accounts get
all Service Limits checks plus selected Security and Fault tolerance checks,
while Business Support+ and above unlock the full library plus API
access. It is the
standard exam example of "what does a paid support plan actually include."

### Why not

- A) Config is a separate recorder service; Trusted Advisor does not depend
  on it.
- B) Account age gates nothing in support entitlements.
- D) Trusted Advisor has no per-check pricing; it rides the support
  subscription.

## aws-cloud-L2-07-support-plans-q11

```yaml
id: aws-cloud-L2-07-support-plans-q11
format: command-recall
difficulty: 3
tags: [support-api, cli, cases]
source: https://docs.aws.amazon.com/cli/latest/reference/support/create-case.html
last-verified: 2026-09-26
status: verified
```

### Stem

On a plan with Support API access, what CLI command opens a support case
with subject "RDS failover stuck", using service code `amazon-relational-database-service`
and severity code `urgent`? (Body/category flags may be elided as `...`.)

### Answer

`aws support create-case --subject "RDS failover stuck" --service-code amazon-relational-database-service --severity-code urgent ...`
(accepted: flags in any order; including `--communication-body` and
`--category-code` explicitly)

### Why

The Support API (`aws support ...`) lets tooling open and manage cases
programmatically — it requires Business Support+, Enterprise Support, or
Unified Operations, and is one of the answers to "why buy a paid plan for
automation-heavy shops." Support is a global service with endpoints in
us-east-1, us-west-2, and eu-west-1.

## aws-cloud-L2-07-support-plans-q12

```yaml
id: aws-cloud-L2-07-support-plans-q12
format: what-breaks
difficulty: 3
tags: [support-plans, plan-selection, cost]
source: https://aws.amazon.com/premiumsupport/pricing/
last-verified: 2026-09-26
status: verified
```

### Stem

A CFO, seeing support as pure overhead, downgrades a company running
revenue-critical production workloads (spending ~$60K/month on AWS) from
Enterprise Support to Basic to "save the fee." Where does this decision
first draw blood?

### Scenario

Next production incident: a service behaves anomalously in a way the team
cannot self-diagnose from logs and docs.

### Options

- A) AWS suspends the account under its terms of service, since running revenue-critical production workloads without a paid support plan violates the acceptable-use baseline
- B) The team cannot open a technical support case at all — no AWS engineer will look at the incident, at any severity, on Basic
- C) The case gets opened but with a 48-hour response target
- D) Nothing changes operationally; support plans only affect Trusted Advisor

### Answer

B

### Why

Basic includes zero technical cases, so during the incident the team's
options shrink to documentation, forums, and re-subscribing under pressure
(plans can be re-added, but mid-incident onboarding costs time). The real
cost comparison is support fee versus downtime cost — at $60K/month spend,
Business Support+ would run roughly $4.4K/month against revenue-critical
outage risk.

### Why not

- A) AWS never polices whether you buy support; the risk is yours to carry.
- C) There is no slow-lane technical queue on Basic; the queue simply does
  not exist.
- D) Understates the entitlement gap — cases, response targets, and
  guidance all hinge on the plan.
