---
lesson: aws-cloud-L3-05-cost-tools
title: Cost management tools
skill: aws-cloud
track: billing-support
level: L3
status: verified
version-pin: "CLF-C02"
question-count: 12
updated: 2026-09-26
---

## aws-cloud-L3-05-cost-tools-q01

```yaml
id: aws-cloud-L3-05-cost-tools-q01
format: mcq
difficulty: 3
tags: [cost-explorer, forecasting]
source: https://docs.aws.amazon.com/cost-management/latest/userguide/ce-what-is.html
last-verified: 2026-09-26
status: verified
```

### Stem

A finance partner wants an interactive view of the last 12 months of spend
broken down by service and tag, plus a forecast for next month. Which tool is
built for this?

### Options

- A) AWS Cost Explorer
- B) AWS Billing conductor
- C) AWS Budgets
- D) AWS Pricing Calculator

### Answer

A

### Why

Cost Explorer is the interactive analysis surface: historical cost/usage with
grouping and filtering (service, account, tag), plus ML-based forecasts and
RI/Savings Plans purchase recommendations. Budgets watches thresholds; it
doesn't explore.

### Why not

- B) Billing Conductor reshapes billing data for chargeback showbacks, not
  ad-hoc analysis.
- C) Budgets alerts when actual/forecasted spend crosses a limit — a tripwire,
  not an explorer.
- D) Pricing Calculator estimates costs of architectures *before* you run
  them; it never sees your actual bill.

## aws-cloud-L3-05-cost-tools-q02

```yaml
id: aws-cloud-L3-05-cost-tools-q02
format: cloze-config
difficulty: 4
tags: [cur, athena, report-definition]
source: https://docs.aws.amazon.com/cur/latest/userguide/cur-query-athena.html
last-verified: 2026-09-26
status: verified
```

### Stem

This legacy Cost and Usage Report definition enables the Athena integration
for SQL analysis of resource-level billing data. Fill in the required file
format.

### Config

```yaml
CurReport:
  Type: AWS::CUR::ReportDefinition
  Properties:
    ReportName: org-cur-athena
    TimeUnit: HOURLY
    Compression: Parquet
    Format: ____
    S3Bucket: org-billing-data
    S3Region: eu-west-1
    S3Prefix: cur/
    RefreshClosedReports: true
    ReportVersioning: OVERWRITE_REPORT
```

### Answer

`Parquet`

### Why

For Athena, "AWS CUR supports only the Apache Parquet compression format" and
overwrites previous reports (`OVERWRITE_REPORT`), so Athena queries the
columnar files efficiently. (CUR 2.0 in AWS Data Exports is now AWS's
recommended format for new setups.) CUR is the
most granular billing dataset AWS offers — hourly, resource-level line items
delivered to your S3 bucket — which is why it, not Cost Explorer exports, is
the base for serious cost analytics.

## aws-cloud-L3-05-cost-tools-q03

```yaml
id: aws-cloud-L3-05-cost-tools-q03
format: mcq
difficulty: 4
tags: [budgets, budget-actions, governance]
source: https://docs.aws.amazon.com/cost-management/latest/userguide/budgets-controls.html
last-verified: 2026-09-26
status: verified
```

### Stem

A sandbox account must be actively restrained — when monthly spend hits 90% of
its limit, AWS should itself restrict new provisioning or stop instances, not
just email someone. Which capability does this?

### Options

- A) AWS Budgets actions, which can apply an IAM policy or SCP, or stop EC2/RDS instances, automatically or after approval
- B) Cost Explorer automation rules
- C) Cost Anomaly Detection remediation runbooks
- D) A CloudWatch billing alarm, whose alarm actions can stop or terminate the offending resources directly once the spend threshold is breached

### Answer

A

### Why

Budget actions are the enforcement arm of AWS Budgets: at a threshold they can
attach a deny-style IAM policy or SCP, or stop targeted EC2/RDS instances,
with automatic or approval-gated execution. Everything else in the billing
suite only reports or alerts.

### Why not

- B) Cost Explorer has no automation rules; it's analysis only.
- C) Anomaly Detection sends alerts about unusual spend; it has no
  remediation engine.
- D) Billing alarms publish to SNS — any resource action is custom glue you'd
  have to build.

## aws-cloud-L3-05-cost-tools-q04

```yaml
id: aws-cloud-L3-05-cost-tools-q04
format: what-breaks
difficulty: 4
tags: [cost-allocation-tags, activation, organizations]
source: https://docs.aws.amazon.com/awsaccountbilling/latest/aboutv2/activating-tags.html
last-verified: 2026-09-26
status: verified
```

### Stem

Every team diligently tags resources with `team=payments` etc., yet Cost
Explorer and the CUR show no `team` breakdown. What went wrong?

### Scenario

The organization uses consolidated billing; tagging was rolled out last
quarter by each member account's platform team.

### Options

- A) Tags only flow into billing data for EC2 and S3
- B) Cost Explorer needs an Athena connector before tags appear
- C) Cost allocation requires tag *values* to be registered one by one
- D) The tag key was never activated as a cost allocation tag in the management account's Billing console, so it isn't included in billing data

### Answer

D

### Why

Resource tags become billing dimensions only after the tag *key* is activated
on the Cost Allocation Tags page — and in an organization, only the management
account can activate. Keys can take up to 24 hours to appear and another 24
hours to activate; historical usage needs an explicit backfill request
(supported up to twelve months back).

### Why not

- A) Cost allocation tags span AWS services broadly, not just two.
- B) Tags appear in Cost Explorer natively; Athena is only for querying the
  CUR files.
- C) Activation is per key; values come along automatically.

## aws-cloud-L3-05-cost-tools-q05

```yaml
id: aws-cloud-L3-05-cost-tools-q05
format: fill-blank
difficulty: 3
tags: [cost-explorer-api, cli]
source: https://docs.aws.amazon.com/cli/latest/reference/ce/get-cost-and-usage.html
last-verified: 2026-09-26
status: verified
```

### Stem

Complete the Cost Explorer API call that returns day-by-day unblended costs
for the first half of September.

### Code

```bash
aws ce get-cost-and-usage \
  --time-period Start=2026-09-01,End=2026-09-15 \
  --granularity ____ \
  --metrics UnblendedCost
```

### Answer

`DAILY`

### Why

`get-cost-and-usage` accepts `DAILY`, `MONTHLY`, or `HOURLY` granularity;
day-by-day data means `DAILY`. (Unlike the free console, each paginated
Cost Explorer API request is billed at $0.01.)

## aws-cloud-L3-05-cost-tools-q06

```yaml
id: aws-cloud-L3-05-cost-tools-q06
format: mcq
difficulty: 3
tags: [compute-optimizer, rightsizing]
source: https://docs.aws.amazon.com/compute-optimizer/latest/ug/what-is-compute-optimizer.html
last-verified: 2026-09-26
status: verified
```

### Stem

You want ML-driven rightsizing recommendations — over-provisioned EC2
instances, EBS volumes, Lambda memory — based on actual CloudWatch utilization,
at no extra charge. Which service provides this?

### Options

- A) AWS Trusted Advisor cost checks
- B) AWS Pricing Calculator
- C) Amazon CloudWatch Application Insights
- D) AWS Compute Optimizer

### Answer

D

### Why

Compute Optimizer analyzes CloudWatch utilization history with ML and emits
per-resource rightsizing recommendations (EC2, Auto Scaling groups, EBS,
Lambda, ECS on Fargate), including performance-risk ratings — free by
default, with enhanced infrastructure metrics as a paid opt-in.

### Why not

- A) Trusted Advisor flags idle/underutilized resources with simpler
  threshold checks and gates full checks behind support tiers.
- B) Pricing Calculator prices hypothetical architectures; it has no telemetry.
- C) Application Insights is for application problem detection, not sizing.

## aws-cloud-L3-05-cost-tools-q07

```yaml
id: aws-cloud-L3-05-cost-tools-q07
format: cloze-config
difficulty: 3
tags: [budgets, cloudformation]
source: https://docs.aws.amazon.com/AWSCloudFormation/latest/TemplateReference/aws-properties-budgets-budget-budgetdata.html
last-verified: 2026-09-26
status: verified
```

### Stem

This budget must track dollar spend against a fixed monthly limit (as opposed
to tracking usage hours or RI coverage). Fill in the budget type.

### Config

```yaml
MonthlyBudget:
  Type: AWS::Budgets::Budget
  Properties:
    Budget:
      BudgetName: prod-monthly
      BudgetType: ____
      TimeUnit: MONTHLY
      BudgetLimit:
        Amount: 25000
        Unit: USD
```

### Answer

`COST`

### Why

`BudgetType: COST` tracks monetary spend against the limit; the other types —
`USAGE`, `RI_UTILIZATION`, `RI_COVERAGE`, `SAVINGS_PLANS_UTILIZATION`,
`SAVINGS_PLANS_COVERAGE` — track consumption or commitment efficiency instead
of dollars.

## aws-cloud-L3-05-cost-tools-q08

```yaml
id: aws-cloud-L3-05-cost-tools-q08
format: mcq
difficulty: 4
tags: [reserved-instances, consolidated-billing, discount-sharing]
source: https://docs.aws.amazon.com/awsaccountbilling/latest/aboutv2/ri-behavior.html
last-verified: 2026-09-26
status: verified
```

### Stem

Account A in an organization buys Reserved Instances but its matching usage
drops. Account B in the same organization runs matching on-demand instances.
With default settings, what happens to the RI discount?

### Options

- A) Account B gets the discount only if it re-launches its matching instances in the same Availability Zone where account A purchased the reservation
- B) The unused RI discount automatically applies to account B's matching usage via consolidated billing discount sharing
- C) The RI must be manually transferred to account B in the RI Marketplace
- D) The discount is forfeited for the hours account A doesn't use

### Answer

B

### Why

Under consolidated billing, RI (and Savings Plans) discounts float across the
organization: the purchasing account gets first claim, then unused discount
applies to matching usage in any other linked account. Sharing is on by
default and can be turned off per account from the management account.

### Why not

- A) Zonal RIs apply capacity reservation in their AZ, but billing-discount
  sharing does not require co-located relaunches for regional RIs.
- C) The Marketplace is for selling Standard RIs to third parties, not
  intra-org sharing.
- D) Forfeiture only happens if *no* account in the org has matching usage.

## aws-cloud-L3-05-cost-tools-q09

```yaml
id: aws-cloud-L3-05-cost-tools-q09
format: debug-snippet
difficulty: 4
tags: [cost-explorer-api, granularity, limits]
source: https://docs.aws.amazon.com/cost-management/latest/userguide/ce-services-hourly.html
last-verified: 2026-09-26
status: verified
```

### Stem

This script errors out when pulling hourly cost data for the past year. What
is wrong?

### Code

```bash
aws ce get-cost-and-usage \
  --time-period Start=2025-09-18T00:00:00Z,End=2026-09-18T00:00:00Z \
  --granularity HOURLY \
  --metrics UnblendedCost
```

### Options

- A) The timestamps must be passed as Unix epoch seconds for hourly-granularity queries; ISO 8601 strings are only accepted at DAILY and MONTHLY granularity
- B) Hourly granularity in Cost Explorer is only available for the trailing 14 days — a year of hourly data requires the CUR instead
- C) `--metrics UnblendedCost` cannot be combined with HOURLY
- D) Hourly data requires Enterprise Support

### Answer

B

### Why

Cost Explorer's hourly granularity is an opt-in covering only the past 14
days (daily and monthly data go back up to 14 months). Long-range, fine-grained analysis is what the
Cost and Usage Report is for — delivered to S3 with hourly line items you can
keep forever and query with Athena.

### Why not

- A) ISO 8601 timestamps are the required format for hourly time periods.
- C) UnblendedCost works at every granularity.
- D) Data granularity in Cost Explorer isn't tied to support plans.

## aws-cloud-L3-05-cost-tools-q10

```yaml
id: aws-cloud-L3-05-cost-tools-q10
format: command-recall
difficulty: 3
tags: [budgets, cli]
source: https://docs.aws.amazon.com/cli/latest/reference/budgets/describe-budgets.html
last-verified: 2026-09-26
status: verified
```

### Stem

List every budget configured in account `111122223333` from the CLI. What is
the command?

### Answer

`aws budgets describe-budgets --account-id 111122223333`

### Why

The Budgets API is account-scoped, so `describe-budgets` requires an explicit
`--account-id` even for your own account — a required flag that trips up
scripting on first use.

## aws-cloud-L3-05-cost-tools-q11

```yaml
id: aws-cloud-L3-05-cost-tools-q11
format: order-steps
difficulty: 3
tags: [cur, athena, pipeline]
source: https://docs.aws.amazon.com/cur/latest/userguide/use-athena-cf.html
last-verified: 2026-09-26
status: verified
```

### Stem

Order the steps to make organization-wide billing data queryable with SQL.

### Steps

- A) Run SQL against the CUR table in Athena (join, group by tag, etc.)
- B) Create a Cost and Usage Report with the Athena integration (Parquet, overwrite versioning) from the management account
- C) Wait for the first report delivery to the S3 bucket
- D) Deploy the AWS-provided CloudFormation template that CUR generates, which sets up the Glue crawler and database

### Answer

B, C, D, A

### Why

CUR delivers billing files to your S3 bucket on its own schedule (the first
report can take up to 24 hours); AWS provides a CloudFormation template
"along with the reports" that creates the Glue crawler, Glue database, and
Lambda event wiring. Deploying it before the first files exist has
nothing to crawl — hence report first, delivery second, template third,
queries last.

## aws-cloud-L3-05-cost-tools-q12

```yaml
id: aws-cloud-L3-05-cost-tools-q12
format: what-breaks
difficulty: 4
tags: [anomaly-detection, budgets, alerting-gaps]
source: https://docs.aws.amazon.com/cost-management/latest/userguide/manage-ad.html
last-verified: 2026-09-26
status: verified
```

### Stem

An account's only spend control is a monthly budget alert at 100% of $50k. On
the 3rd of the month a misconfigured job starts burning $2k/day (normal is
$300/day). What breaks about this alerting setup?

### Scenario

Forecast-based alerts are not configured; nobody looks at Cost Explorer
day-to-day.

### Options

- A) Budget alerts cannot email humans, so the alert is unseen
- B) Nothing — budgets evaluate hourly, so the alert fires on day 3
- C) The leak runs for weeks before the absolute threshold trips — a spend-pattern change this sharp is what Cost Anomaly Detection's ML monitors would flag within days
- D) The budget auto-adjusts upward, so the alert never fires at all

### Answer

C

### Why

An absolute monthly threshold only reacts once cumulative spend crosses it —
at $2k/day on top of baseline, that's mid-to-late month. Cost Anomaly
Detection baselines each monitor's historical pattern and alerts on deviations
(with root-cause hints per service/account), catching rate changes long before
budget math does. Defense in depth: anomaly monitors for shape, budgets for
ceilings, forecast alerts for trajectory.

### Why not

- A) Budget alerts notify via email/SNS just fine — delivery isn't the gap,
  the trigger condition is.
- B) Budgets data updates a few times a day, but the *threshold* still won't
  be crossed until far more money is gone.
- D) Auto-adjusting budgets exist but are opt-in, and this setup used a fixed
  limit.
