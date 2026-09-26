---
lesson: aws-cloud-L3-08-monitoring
title: CloudWatch & CloudTrail
skill: aws-cloud
track: technology-services
level: L3
status: verified
version-pin: "CLF-C02"
question-count: 12
updated: 2026-09-26
---

## aws-cloud-L3-08-monitoring-q01

```yaml
id: aws-cloud-L3-08-monitoring-q01
format: mcq
difficulty: 3
tags: [cloudwatch, cloudtrail, service-roles]
source: https://docs.aws.amazon.com/awscloudtrail/latest/userguide/cloudtrail-user-guide.html
last-verified: 2026-09-26
status: verified
```

### Stem

"Who deleted the production security group, from which IP, and when?" Which
service answers this question?

### Options

- A) AWS CloudTrail — it records API calls with caller identity, source IP, and timestamp
- B) AWS Config — its configuration timeline stores the security group's full rule history, including who changed it and from where
- C) Amazon CloudWatch — its metrics track resource deletions
- D) VPC Flow Logs — they log the deletion traffic

### Answer

A

### Why

CloudTrail is the API audit log: each management event records who
(userIdentity), what (eventName like `DeleteSecurityGroup`), when, from
where (sourceIPAddress), and with which parameters. "Who did X" is always
CloudTrail; "what does the resource look like over time" is Config; "how is
the resource performing" is CloudWatch.

### Why not

- B) Config shows the configuration timeline and *relates* to the change,
  but the caller identity/IP forensics come from CloudTrail (Config links
  to it for exactly this reason).
- C) CloudWatch has no notion of API callers; a deletion is invisible to
  metrics except by its side effects.
- D) Flow logs capture network flows through ENIs, not control-plane API
  calls.

## aws-cloud-L3-08-monitoring-q02

```yaml
id: aws-cloud-L3-08-monitoring-q02
format: mcq
difficulty: 3
tags: [cloudwatch, metrics, resolution]
source: https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/manage-detailed-monitoring.html
last-verified: 2026-09-26
status: verified
```

### Stem

Under default basic monitoring, most EC2 metrics arrive in 5-minute periods.
What does enabling "detailed monitoring" on an instance change?

### Options

- A) Metrics become real-time with sub-second resolution
- B) Memory and disk-space metrics are added to the default set
- C) CloudWatch begins storing the instance's metrics for 10 years instead of the standard 15 months, for long-term capacity planning
- D) Metric frequency becomes 1 minute (for a charge); the metric set itself stays the same

### Answer

D

### Why

Detailed monitoring is purely a resolution upgrade: the same instance
metrics at 1-minute periods, billed per metric. Faster data means alarms
can react minutes earlier — often the difference that matters for
autoscaling.

### Why not

- A) One minute is the floor for EC2's built-in metrics; sub-minute (down
  to 1 second) exists only for *custom* high-resolution metrics.
- B) Memory/disk metrics require the CloudWatch agent pushing custom
  metrics — the hypervisor can't see inside the guest; detailed monitoring
  doesn't add them. This is the classic conflation.
- C) Retention is unchanged by detailed monitoring.

## aws-cloud-L3-08-monitoring-q03

```yaml
id: aws-cloud-L3-08-monitoring-q03
format: cloze-config
difficulty: 3
tags: [cloudwatch-alarms, sns, alarm-actions]
source: https://docs.aws.amazon.com/AmazonCloudWatch/latest/monitoring/AlarmThatSendsEmail.html
last-verified: 2026-09-26
status: verified
```

### Stem

This alarm should page the on-call when average CPU stays above 80% for
three consecutive 5-minute periods. Fill in the property that controls how
many breaching periods are required.

### Config

```yaml
HighCpuAlarm:
  Type: AWS::CloudWatch::Alarm
  Properties:
    Namespace: AWS/EC2
    MetricName: CPUUtilization
    Dimensions:
      - Name: InstanceId
        Value: !Ref AppInstance
    Statistic: Average
    Period: 300
    Threshold: 80
    ComparisonOperator: GreaterThanThreshold
    ____: 3
    AlarmActions:
      - !Ref OnCallTopic
```

### Answer

`EvaluationPeriods`

### Why

`EvaluationPeriods` sets how many consecutive periods the metric must
breach before the alarm transitions to ALARM (paired with
`DatapointsToAlarm` for M-of-N alarms). Three 5-minute periods trades a
15-minute detection delay for immunity to single-datapoint spikes.

## aws-cloud-L3-08-monitoring-q04

```yaml
id: aws-cloud-L3-08-monitoring-q04
format: fill-blank
difficulty: 3
tags: [logs-insights, queries, log-analysis]
source: https://docs.aws.amazon.com/AmazonCloudWatch/latest/logs/CWL_QuerySyntax.html
last-verified: 2026-09-26
status: verified
```

### Stem

Complete this CloudWatch Logs Insights query counting errors per 5-minute
bucket (fill in the aggregation command keyword).

### Code

```text
fields @timestamp, @message
| filter @message like /ERROR/
| ____ count(*) as errors by bin(5m)
```

### Answer

`stats`

### Why

`stats` is Logs Insights' aggregation command (count, sum, avg, percentile…)
with `by` for grouping — `bin(5m)` buckets by time. The
filter-then-stats pipeline is the workhorse shape for incident log
analysis.

## aws-cloud-L3-08-monitoring-q05

```yaml
id: aws-cloud-L3-08-monitoring-q05
format: debug-snippet
difficulty: 4
tags: [cloudtrail, data-events, s3-auditing]
source: https://docs.aws.amazon.com/awscloudtrail/latest/userguide/logging-data-events-with-cloudtrail.html
last-verified: 2026-09-26
status: verified
```

### Stem

Security asks for an audit of every `GetObject` on a sensitive bucket last
month. The team has this trail and finds no object-level records at all.
Why?

### Code

```bash
aws cloudtrail get-trail --name org-audit-trail
# {
#   "Trail": {
#     "Name": "org-audit-trail",
#     "S3BucketName": "audit-logs",
#     "IsMultiRegionTrail": true,
#     "IncludeGlobalServiceEvents": true
#   }
# }
# event selectors: default (management events only)
```

### Options

- A) Object-level operations are *data events*, disabled by default — the trail logs only management events unless event selectors add S3 data events (at extra cost)
- B) The trail must be single-Region to capture S3 object activity
- C) S3 object reads appear only in VPC Flow Logs
- D) `GetObject` calls are never auditable in AWS

### Answer

A

### Why

CloudTrail splits management events (control plane, on by default for
trails) from data events (high-volume object/function-level operations like
`GetObject`, `Invoke`, DynamoDB item reads) which must be explicitly
enabled via event selectors and are billed per event. No selector, no
records — and it cannot be fixed retroactively for last month.

### Why not

- B) Multi-Region trails capture data events fine once selectors are set.
- C) Flow logs record IP flows, not authenticated S3 API operations.
- D) Data-event logging exists precisely to audit them; it just wasn't on.

## aws-cloud-L3-08-monitoring-q06

```yaml
id: aws-cloud-L3-08-monitoring-q06
format: what-breaks
difficulty: 4
tags: [cloudwatch-alarms, missing-data, alarm-design]
source: https://docs.aws.amazon.com/AmazonCloudWatch/latest/monitoring/alarms-and-missing-data.html
last-verified: 2026-09-26
status: verified
```

### Stem

A team alarms on a custom `orders_processed` metric (published by the app
every minute) with `TreatMissingData: notBreaching`, reasoning "no data
just means a quiet minute." The application then crashes completely. What
does the alarm do?

### Scenario

The crashed app publishes nothing; the metric stream stops entirely; the
alarm's threshold is "orders_processed < 1".

### Options

- A) CloudWatch synthesizes zero-value datapoints for custom metrics automatically whenever a publisher goes silent, so the threshold still evaluates every period
- B) It stays OK — missing data is treated as not breaching, so the total outage looks healthy and nobody is paged
- C) It moves to INSUFFICIENT_DATA, which triggers AlarmActions by default
- D) It goes to ALARM immediately because zero datapoints means zero orders

### Answer

B

### Why

`notBreaching` makes absence-of-data count as healthy — correct for sparse
metrics (e.g. error counts), catastrophic for heartbeat-style metrics where
silence *is* the failure. For "prove the system is alive" alarms, treat
missing data as `breaching` — the missing-data policy is part of the alarm's
correctness, not a cosmetic setting.

### Why not

- A) CloudWatch never invents datapoints for custom metrics.
- C) Under `notBreaching`, missing datapoints are "treated as good and within
  the threshold", so the alarm is OK, not INSUFFICIENT_DATA (only the
  `missing` setting leads there); and INSUFFICIENT_DATA fires only
  `InsufficientDataActions`, not `AlarmActions`.
- D) No datapoints is not a zero datapoint; the threshold is never
  evaluated against nothing under `notBreaching`.

## aws-cloud-L3-08-monitoring-q07

```yaml
id: aws-cloud-L3-08-monitoring-q07
format: command-recall
difficulty: 3
tags: [cloudwatch, custom-metrics, cli]
source: https://docs.aws.amazon.com/cli/latest/reference/cloudwatch/put-metric-data.html
last-verified: 2026-09-26
status: verified
```

### Stem

Publish a custom metric from a script: value 42 for metric `QueueDepth` in
namespace `MyApp`. What is the AWS CLI command?

### Answer

`aws cloudwatch put-metric-data --namespace MyApp --metric-name QueueDepth --value 42`
(accepted: flags in any order; adding `--dimensions` or `--unit Count`)

### Why

`put-metric-data` is the ingestion API for custom metrics; namespace +
metric name (+ optional dimensions) identify the time series. Anything you
can measure becomes alarmable/graphable this way — the gateway to
monitoring business-level signals, not just infrastructure.

## aws-cloud-L3-08-monitoring-q08

```yaml
id: aws-cloud-L3-08-monitoring-q08
format: mcq
difficulty: 3
tags: [cloudtrail, log-integrity, security]
source: https://docs.aws.amazon.com/awscloudtrail/latest/userguide/cloudtrail-log-file-validation-intro.html
last-verified: 2026-09-26
status: verified
```

### Stem

For audit evidence, a company must be able to prove CloudTrail log files
were not modified or deleted after delivery. Which CloudTrail feature
provides this?

### Options

- A) CloudTrail Insights
- B) Server access logging on the trail's S3 bucket, which records every read and write made against the delivered log files
- C) Log file integrity validation — signed digest files that let you cryptographically verify delivered logs
- D) Multi-Region trail replication

### Answer

C

### Why

With log file validation enabled, CloudTrail delivers hourly digest files
containing SHA-256 hashes of each log file, signed with CloudTrail's
private key; `aws cloudtrail validate-logs` then proves any tampering,
modification, or deletion. Pair with S3 Object Lock/restrictive bucket
policy for defense in depth.

### Why not

- A) Insights detects unusual API call *rates* — anomaly detection, not
  evidence integrity.
- B) Access logs show who touched the bucket but cannot prove file
  *contents* are unchanged.
- D) Multi-Region coverage widens what is captured, not the integrity of
  what was delivered.

## aws-cloud-L3-08-monitoring-q09

```yaml
id: aws-cloud-L3-08-monitoring-q09
format: fill-blank
difficulty: 3
tags: [cloudwatch-agent, memory-metrics, ec2]
source: https://docs.aws.amazon.com/AmazonCloudWatch/latest/monitoring/create-iam-roles-for-cloudwatch-agent-commandline.html
last-verified: 2026-09-26
status: verified
```

### Stem

Memory utilization never appears among EC2's built-in metrics because the
hypervisor cannot see inside the guest OS. Fill in what must run on the
instance to publish it.

### Code

```text
requirement: mem_used_percent in CloudWatch for all app servers
mechanism:   install and configure the CloudWatch ____ on each instance
             (ships memory/disk/process metrics + logs; needs an IAM role
             with CloudWatchAgentServerPolicy)
```

### Answer

`agent` (full name: the unified CloudWatch agent, package
`amazon-cloudwatch-agent`)

### Why

Guest-internal signals — memory, disk space, processes — require the
unified CloudWatch agent (or equivalent) publishing custom metrics under
`CWAgent`. "Why is there no memory metric for my instance?" is answered by
the hypervisor boundary, and this is the supported fix.

## aws-cloud-L3-08-monitoring-q10

```yaml
id: aws-cloud-L3-08-monitoring-q10
format: what-breaks
difficulty: 4
tags: [cloudwatch-logs, retention, cost]
source: https://docs.aws.amazon.com/AmazonCloudWatch/latest/logs/Working-with-log-groups-and-streams.html
last-verified: 2026-09-26
status: verified
```

### Stem

A platform team lets every service create its own log groups with default
settings. Two years later, the CloudWatch bill has grown into one of the
account's largest line items. What default is doing the damage?

### Scenario

Hundreds of log groups; verbose application and access logs; nobody ever
configured retention or archival.

### Options

- A) Default retention is 30 days, so old log data ages out on its own and the growing cost must be coming from custom metrics rather than storage
- B) CloudWatch Logs bills per log group created, regardless of data
- C) Log groups default to "Never expire" — two years of every service's logs are still stored (and billed) in CloudWatch Logs
- D) Logs are automatically duplicated to S3, doubling the storage cost

### Answer

C

### Why

New log groups retain data indefinitely unless a retention policy is set;
ingestion plus perpetual storage across hundreds of verbose groups
compounds quietly. The fixes: set retention per group (down to 1 day),
export or subscribe cold data to S3 (cheaper per GB), and consider the
Infrequent Access log class for rarely queried logs.

### Why not

- A) There is no 30-day default; that assumption is exactly how the bill
  happens.
- B) Billing follows ingested and stored gigabytes (and queries), not group
  count.
- D) Nothing auto-copies logs to S3; exports are explicit.

## aws-cloud-L3-08-monitoring-q11

```yaml
id: aws-cloud-L3-08-monitoring-q11
format: mcq
difficulty: 4
tags: [cloudwatch-logs, metric-filters, alerting]
source: https://docs.aws.amazon.com/awscloudtrail/latest/userguide/cloudwatch-alarms-for-cloudtrail.html
last-verified: 2026-09-26
status: verified
```

### Stem

A security baseline requires an alert whenever anyone signs into the AWS
console without MFA. CloudTrail events land in a CloudWatch Logs group.
What is the standard mechanism to turn matching log events into an alarm?

### Options

- A) A CloudWatch dashboard widget with a threshold line
- B) CloudTrail Insights configured for sign-in anomaly detection
- C) An S3 event notification on the CloudTrail bucket
- D) A metric filter on the log group that increments a custom metric on matching events, with a CloudWatch alarm on that metric

### Answer

D

### Why

Metric filter → metric → alarm is the canonical CIS-benchmark pattern: the
filter pattern matches events (e.g. `ConsoleLogin` events whose
`additionalEventData.MFAUsed` is `"No"`), emits a count metric, and the
alarm notifies on ≥1. CloudTrail's own alarm examples (security group
changes, console sign-in failures, IAM policy changes) follow this shape.

### Why not

- A) Dashboards visualize; they never notify anyone.
- B) Insights models unusual call volumes; a single non-MFA login is not a
  volume anomaly and would pass unnoticed.
- C) S3 notifications fire per delivered *log file*, with no content
  matching — you'd be alerting on "a log arrived".

## aws-cloud-L3-08-monitoring-q12

```yaml
id: aws-cloud-L3-08-monitoring-q12
format: mcq
difficulty: 3
tags: [xray, tracing, observability]
source: https://docs.aws.amazon.com/xray/latest/devguide/aws-xray.html
last-verified: 2026-09-26
status: verified
```

### Stem

A request fans out across API Gateway, two Lambda functions, and DynamoDB;
p99 latency is bad but no single service's metrics look alarming. Which
service shows the end-to-end request path with per-hop timing to find the
bottleneck?

### Options

- A) CloudWatch metrics with more dashboards
- B) AWS X-Ray
- C) AWS Config
- D) AWS CloudTrail

### Answer

B

### Why

X-Ray is AWS's distributed tracing service: instrumented services emit
segments stitched into per-request traces, and the service map plus trace
timelines expose exactly which hop eats the latency budget. Per-service
metrics aggregate away precisely the cross-service story a trace preserves.

### Why not

- A) More metric dashboards still show each service in isolation — the
  failure mode the stem describes.
- C) Config tracks resource configuration state, unrelated to runtime
  request flow.
- D) CloudTrail records control-plane calls for audit; it carries no
  request latency breakdown.
