---
lesson: aws-cloud-L2-06-security-services
title: Security services (WAF, Shield, KMS)
skill: aws-cloud
track: security-compliance
level: L2
status: verified
version-pin: "CLF-C02"
question-count: 12
updated: 2026-09-26
---

## aws-cloud-L2-06-security-services-q01

```yaml
id: aws-cloud-L2-06-security-services-q01
format: mcq
difficulty: 2
tags: [waf, layer-7, web-attacks]
source: https://docs.aws.amazon.com/waf/latest/developerguide/what-is-aws-waf.html
last-verified: 2026-09-26
status: verified
```

### Stem

Which service filters web requests by rules — blocking SQL injection
patterns, cross-site scripting attempts, or requests from specific IPs —
in front of CloudFront, ALB, or API Gateway?

### Options

- A) AWS Firewall Manager
- B) Amazon GuardDuty
- C) AWS Shield Standard
- D) AWS WAF

### Answer

D

### Why

AWS WAF is the layer-7 web application firewall: web ACLs of rules (managed
rule groups, IP sets, rate-based rules, SQLi/XSS match statements) attach to
CloudFront distributions, ALBs, API Gateway, and AppSync to allow, block, or
count matching requests.

### Why not

- A) Firewall Manager centrally *administers* WAF/Shield/security-group
  policies across accounts; the filtering is still WAF's.
- B) GuardDuty is threat *detection* from logs and telemetry — it never sits
  inline blocking requests.
- C) Shield mitigates DDoS at the network/transport layers; it does not
  inspect request content for injection patterns.

## aws-cloud-L2-06-security-services-q02

```yaml
id: aws-cloud-L2-06-security-services-q02
format: mcq
difficulty: 2
tags: [shield, ddos]
source: https://docs.aws.amazon.com/waf/latest/developerguide/ddos-standard-summary.html
last-verified: 2026-09-26
status: verified
```

### Stem

What DDoS protection does every AWS customer get automatically, at no
charge?

### Options

- A) AWS Shield Advanced — including the Shield Response Team, enhanced detection, and DDoS cost protection for every account
- B) AWS WAF with the core managed rule group pre-attached
- C) No protection until a support plan is purchased
- D) AWS Shield Standard — protection against common network and transport layer (L3/L4) attacks

### Answer

D

### Why

Shield Standard is always on for all customers, defending against the most
common infrastructure-layer DDoS attacks (SYN floods, UDP reflection) on
services like CloudFront and Route 53. Shield Advanced is the paid tier
adding enhanced detection, the response team (SRT), and DDoS cost
protection.

### Why not

- A) Advanced is a paid subscription (with a 1-year commitment), not the
  automatic baseline.
- B) WAF is never auto-attached; web ACLs are explicit customer
  configuration and separately billed.
- C) DDoS baseline protection is independent of support plans entirely.

## aws-cloud-L2-06-security-services-q03

```yaml
id: aws-cloud-L2-06-security-services-q03
format: mcq
difficulty: 3
tags: [guardduty, detection, service-selection]
source: https://docs.aws.amazon.com/guardduty/latest/ug/what-is-guardduty.html
last-verified: 2026-09-26
status: verified
```

### Stem

A security team wants continuous, ML-assisted detection of threats like
credential exfiltration, crypto-mining, and unusual API calls — by analyzing
CloudTrail events, VPC Flow Logs, and DNS logs, with nothing to deploy on
instances. Which service is this?

### Options

- A) AWS Config
- B) Amazon Macie
- C) Amazon GuardDuty
- D) Amazon Inspector

### Answer

C

### Why

GuardDuty is the managed threat-detection service: it consumes CloudTrail,
VPC Flow Logs, and DNS query logs (plus optional protection plans for S3,
EKS, RDS, Lambda, malware) and emits findings — no agents, enabled with one
call per account/Region.

### Why not

- A) Config records resource configuration and evaluates compliance rules;
  it has no threat analytics.
- B) Macie discovers and classifies *sensitive data in S3*; its findings are
  about data, not attacker behavior.
- D) Inspector scans workloads (EC2, ECR images, Lambda) for software
  *vulnerabilities* and unintended exposure — weaknesses, not active
  threats.

## aws-cloud-L2-06-security-services-q04

```yaml
id: aws-cloud-L2-06-security-services-q04
format: mcq
difficulty: 3
tags: [macie, inspector, service-selection]
source: https://docs.aws.amazon.com/macie/latest/user/what-is-macie.html
last-verified: 2026-09-26
status: verified
```

### Stem

Compliance asks: "find every S3 bucket that contains unencrypted personally
identifiable information." Which service answers that question directly?

### Options

- A) Amazon Detective
- B) Amazon Macie
- C) AWS Secrets Manager
- D) Amazon GuardDuty

### Answer

B

### Why

Macie uses managed data identifiers (and machine learning) to discover
sensitive data — PII, credentials, financial data — in S3, and reports
bucket-level security posture including encryption and public access. "PII
in S3" is Macie's one-line job description.

### Why not

- A) Detective visualizes and investigates findings from other services;
  it discovers nothing itself.
- C) Secrets Manager stores and rotates secrets your apps use; it doesn't
  scan buckets.
- D) GuardDuty's S3 protection watches for suspicious *access patterns*,
  not data content.

## aws-cloud-L2-06-security-services-q05

```yaml
id: aws-cloud-L2-06-security-services-q05
format: fill-blank
difficulty: 3
tags: [kms, encryption, cli]
source: https://docs.aws.amazon.com/cli/latest/reference/kms/create-key.html
last-verified: 2026-09-26
status: verified
```

### Stem

Complete this CLI call creating a customer managed KMS key for encrypting
application data (fill the flag naming the key's cryptographic purpose).

### Code

```bash
aws kms create-key \
  ____ ENCRYPT_DECRYPT \
  --description "orders-service data key"
```

### Answer

`--key-usage` (accepted: omitting the flag entirely is also valid since
`ENCRYPT_DECRYPT` is the default; the expected token for the blank is
`--key-usage`)

### Why

`--key-usage` declares what the key may do — `ENCRYPT_DECRYPT` (default),
`SIGN_VERIFY`, `GENERATE_VERIFY_MAC`, or `KEY_AGREEMENT` — and cannot be
changed after creation. Symmetric encrypt/decrypt keys are what S3, EBS, and RDS
integrations use.

## aws-cloud-L2-06-security-services-q06

```yaml
id: aws-cloud-L2-06-security-services-q06
format: mcq
difficulty: 3
tags: [kms, envelope-encryption, data-keys]
source: https://docs.aws.amazon.com/kms/latest/developerguide/data-keys.html
last-verified: 2026-09-26
status: verified
```

### Stem

KMS symmetric keys can directly encrypt only up to 4 KB of data, yet
services encrypt terabytes "with KMS". How?

### Options

- A) Services silently fall back to non-KMS encryption above 4 KB
- B) The 4 KB limit applies only to asymmetric keys
- C) Envelope encryption — KMS generates a data key that encrypts the data locally; only the data key is encrypted under the KMS key
- D) KMS streams large payloads through the HSM in 4 KB chunks

### Answer

C

### Why

Envelope encryption is the pattern: `GenerateDataKey` returns a plaintext
data key (used locally for bulk encryption, then discarded) plus the same
key encrypted under the KMS key (stored alongside the ciphertext). Decryption
sends the small encrypted data key to KMS, never the data. This keeps bulk
data out of KMS while the KMS key remains the root of trust.

### Why not

- A) SSE-KMS is real KMS-rooted encryption at any size — no fallback exists.
- B) The direct-encrypt size cap is a property of the KMS Encrypt API for
  symmetric keys; asymmetric limits are even smaller.
- D) Bulk data never transits KMS; that's the design's whole point.

## aws-cloud-L2-06-security-services-q07

```yaml
id: aws-cloud-L2-06-security-services-q07
format: debug-snippet
difficulty: 3
tags: [waf, rate-based-rules, configuration]
source: https://docs.aws.amazon.com/waf/latest/developerguide/waf-rule-statement-type-rate-based.html
last-verified: 2026-09-26
status: verified
```

### Stem

This WAF rate-based rule was meant to block clients exceeding 1,000 requests
per 5 minutes, but scrapers are never blocked. What is wrong?

### Code

```json
{
  "Name": "throttle-scrapers",
  "Priority": 1,
  "Statement": {
    "RateBasedStatement": {
      "Limit": 1000,
      "AggregateKeyType": "IP"
    }
  },
  "Action": { "Count": {} },
  "VisibilityConfig": {
    "SampledRequestsEnabled": true,
    "CloudWatchMetricsEnabled": true,
    "MetricName": "throttle-scrapers"
  }
}
```

### Options

- A) `AggregateKeyType: IP` is invalid; only `FORWARDED_IP` exists
- B) The rule's action is `Count`, which only records matches — it must be `Block` to stop traffic
- C) `Limit: 1000` is below WAF's minimum allowed rate limit of 10,000 requests, so the statement never accumulates enough matches to trigger
- D) Rate-based rules cannot have priority 1

### Answer

B

### Why

`Count` is WAF's observe-only mode — matches are metered and sampled but
requests pass. Teams stage rules in Count to measure false positives, then
flip to `Block`; forgetting the flip is the classic "WAF is on but nothing
is blocked" failure.

### Why not

- A) `IP` is the standard aggregate key; `FORWARDED_IP` is the alternative
  for proxied traffic.
- C) The minimum rate-based limit is 10 — 1,000 is perfectly valid.
- D) Priorities just order rule evaluation; 1 is fine.

## aws-cloud-L2-06-security-services-q08

```yaml
id: aws-cloud-L2-06-security-services-q08
format: what-breaks
difficulty: 3
tags: [kms, key-deletion, s3]
source: https://docs.aws.amazon.com/kms/latest/developerguide/deleting-keys.html
last-verified: 2026-09-26
status: verified
```

### Stem

Cleaning up "unused" resources, an admin schedules deletion of a customer
managed KMS key (7-day waiting period) that — unknown to them — encrypts an
S3 bucket's objects via SSE-KMS. What happens when the deletion completes?

### Scenario

The key is deleted after the waiting period; the bucket still holds
thousands of SSE-KMS objects encrypted under it.

### Options

- A) Every object encrypted under that key becomes permanently unreadable — KMS key deletion is irreversible and the data keys can never be decrypted again
- B) The objects remain readable because S3 caches plaintext data keys indefinitely
- C) S3 detects the pending key deletion during the waiting period and automatically re-encrypts all affected objects under the AWS managed `aws/s3` key before the deletion completes
- D) AWS Support can recover deleted KMS key material within 30 days

### Answer

A

### Why

The encrypted data keys stored with each object can only be unwrapped by
that KMS key; once the key material is deleted, the ciphertext is
cryptographically orphaned. That is exactly why KMS enforces a 7–30 day
waiting period (and CloudWatch can alarm on pending deletions of keys still
in use) — deletion is the one KMS operation with no undo.

### Why not

- B) Data-key caching is short-lived and per-client; it cannot survive to
  serve future reads.
- C) S3 never re-encrypts on your behalf; key migration is an explicit
  customer copy/re-encrypt operation.
- D) No recovery path exists after deletion completes — the waiting period
  *is* the recovery window.

## aws-cloud-L2-06-security-services-q09

```yaml
id: aws-cloud-L2-06-security-services-q09
format: command-recall
difficulty: 3
tags: [secrets-manager, rotation, cli]
source: https://docs.aws.amazon.com/cli/latest/reference/secretsmanager/rotate-secret.html
last-verified: 2026-09-26
status: verified
```

### Stem

Database credentials live in AWS Secrets Manager as secret `prod/db`.
Configure automatic rotation every 30 days using the rotation function
`arn:aws:lambda:eu-west-1:111122223333:function:rotate-db`. What is the CLI
command?

### Answer

`aws secretsmanager rotate-secret --secret-id prod/db --rotation-lambda-arn arn:aws:lambda:eu-west-1:111122223333:function:rotate-db --rotation-rules '{"AutomaticallyAfterDays": 30}'`
(accepted: flags in any order; `ScheduleExpression` form such as
`'{"ScheduleExpression": "rate(30 days)"}'` in place of
`AutomaticallyAfterDays`)

### Why

`rotate-secret` both configures the rotation schedule/function and starts
an immediate rotation. Managed rotation is Secrets Manager's differentiator
over Parameter Store SecureString (which encrypts but never rotates) — for
RDS, Redshift, and DocumentDB, AWS provides the rotation function
templates, so credentials and database stay in sync on schedule.

## aws-cloud-L2-06-security-services-q10

```yaml
id: aws-cloud-L2-06-security-services-q10
format: cloze-config
difficulty: 3
tags: [security-hub, aggregation, posture]
source: https://docs.aws.amazon.com/securityhub/latest/userguide/what-is-securityhub.html
last-verified: 2026-09-26
status: verified
```

### Stem

One service aggregates findings from GuardDuty, Inspector, Macie, and
partner tools into a single standardized feed and scores accounts against
standards like CIS and AWS Foundational Security Best Practices. Fill in
the resource type that enables it.

### Config

```yaml
PostureAggregation:
  Type: AWS::____::Hub
  Properties:
    EnableDefaultStandards: true
```

### Answer

`SecurityHub`

### Why

Security Hub CSPM (`AWS::SecurityHub::Hub`) is the findings aggregator and
posture-management layer: services and partners publish findings in ASFF
format, and enabled standards run continuous automated checks that
generate control findings. Threat and vulnerability findings still come from
the detectors it aggregates.

## aws-cloud-L2-06-security-services-q11

```yaml
id: aws-cloud-L2-06-security-services-q11
format: fill-blank
difficulty: 3
tags: [guardduty, cli, enablement]
source: https://docs.aws.amazon.com/cli/latest/reference/guardduty/create-detector.html
last-verified: 2026-09-26
status: verified
```

### Stem

Enabling GuardDuty in a Region is a single API call creating its central
resource. Fill in the operation name.

### Code

```bash
aws guardduty ____ --enable
```

### Answer

`create-detector`

### Why

The detector is GuardDuty's per-account, per-Region root resource; creating
one with `--enable` switches analysis on. There are no agents, log pipelines
or rules to configure — which is why "enable GuardDuty" is a one-liner and a
common first control in new accounts.

## aws-cloud-L2-06-security-services-q12

```yaml
id: aws-cloud-L2-06-security-services-q12
format: what-breaks
difficulty: 3
tags: [waf, shield, attack-layers]
source: https://docs.aws.amazon.com/waf/latest/developerguide/ddos-overview.html
last-verified: 2026-09-26
status: verified
```

### Stem

A team protects its public API with AWS WAF (a tuned web ACL on the ALB) and
declares itself "DDoS-proof." Which attack still gets through the plan's
gap?

### Scenario

The API endpoint is an internet-facing ALB. WAF inspects HTTP requests;
Shield Standard applies by default. No Shield Advanced, no capacity
headroom planning, no CloudFront in front.

### Options

- A) A large HTTP flood of individually valid-looking requests from a wide botnet — each request passes WAF's rules while the aggregate exhausts the application behind it
- B) Cross-site scripting stored in the application's own database
- C) A SYN flood, because nothing at all mitigates L3/L4 attacks in this setup
- D) SQL injection in a POST body, because WAF cannot inspect bodies

### Answer

A

### Why

WAF blocks requests that *match rules*; a distributed flood of well-formed,
low-rate-per-IP requests slips under rate-based thresholds and IP
reputation, and the aggregate volume overwhelms the backend. Mitigating
volumetric L7 floods needs absorption and adaptive detection — CloudFront in
front, Shield Advanced's L7 protections, autoscaling headroom — not just
request filtering.

### Why not

- B) Stored XSS is an application vulnerability issue, not a
  denial-of-service pathway — out of scope for the "DDoS-proof" claim being
  tested.
- C) Shield Standard is automatic and does mitigate common SYN/UDP floods;
  the L3/L4 baseline is not the gap.
- D) WAF does inspect bodies (with size limits) — SQLi match statements
  target exactly this.
