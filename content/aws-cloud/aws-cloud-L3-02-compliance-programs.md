---
lesson: aws-cloud-L3-02-compliance-programs
title: Compliance programs & Artifact
skill: aws-cloud
track: security-compliance
level: L3
status: verified
version-pin: "CLF-C02"
question-count: 12
updated: 2026-09-26
---

## aws-cloud-L3-02-compliance-programs-q01

```yaml
id: aws-cloud-L3-02-compliance-programs-q01
format: mcq
difficulty: 3
tags: [artifact, audit-evidence]
source: https://docs.aws.amazon.com/artifact/latest/ug/what-is-aws-artifact.html
last-verified: 2026-09-26
status: verified
```

### Stem

An external auditor asks for AWS's latest SOC 2 report as evidence that the
underlying infrastructure controls are independently audited. Where do you
retrieve it?

### Options

- A) Open a support case with AWS; third-party compliance reports are released only after AWS approves each individual request
- B) AWS Artifact — self-service download of AWS compliance reports and agreements
- C) AWS Config — the compliance dashboard exports SOC reports
- D) AWS Audit Manager — it generates the SOC 2 report for your account

### Answer

B

### Why

AWS Artifact is the self-service portal for AWS-issued compliance documents
(SOC, PCI, ISO reports) and for reviewing/accepting agreements such as the
BAA. The reports cover *AWS's* side of the shared responsibility model, which
is exactly what an auditor wants for infrastructure controls.

### Why not

- A) Imports a ticket-and-approval model; the reports are self-service
  downloads in Artifact.
- C) Config evaluates your resource configurations; it has no access to AWS's
  audit documents.
- D) Audit Manager collects evidence about *your* usage against frameworks; it
  does not produce AWS's own third-party audit reports.

## aws-cloud-L3-02-compliance-programs-q02

```yaml
id: aws-cloud-L3-02-compliance-programs-q02
format: mcq
difficulty: 3
tags: [config, configuration-history, drift]
source: https://docs.aws.amazon.com/config/latest/developerguide/WhatIsConfig.html
last-verified: 2026-09-26
status: verified
```

### Stem

A compliance team needs a continuously maintained inventory of resource
configurations, a change timeline for each resource, and automatic evaluation
against technical rules. Which service is built for this?

### Options

- A) AWS CloudTrail
- B) AWS Trusted Advisor
- C) AWS Systems Manager Inventory
- D) AWS Config

### Answer

D

### Why

AWS Config records resource configuration items over time, tracks
relationships and changes, and evaluates each resource against managed or
custom rules — the configuration-state complement to CloudTrail's API-call
history.

### Why not

- A) CloudTrail answers "who called what API when", not "what does this
  resource's configuration look like now and historically".
- B) Trusted Advisor is a fixed set of best-practice checks, not a
  configuration recorder with custom rules.
- C) SSM Inventory covers software/instance metadata on managed nodes, not
  account-wide resource configuration compliance.

## aws-cloud-L3-02-compliance-programs-q03

```yaml
id: aws-cloud-L3-02-compliance-programs-q03
format: mcq
difficulty: 3
tags: [macie, guardduty, inspector, service-selection]
source: https://docs.aws.amazon.com/macie/latest/user/what-is-macie.html
last-verified: 2026-09-26
status: verified
```

### Stem

A data-protection officer must locate unencrypted PII (names, card numbers)
stored across hundreds of S3 buckets and get alerted on publicly accessible
ones. Which service does this?

### Options

- A) Amazon GuardDuty
- B) Amazon Detective
- C) Amazon Macie
- D) Amazon Inspector

### Answer

C

### Why

Macie uses machine learning and pattern matching to discover and classify
sensitive data (PII, financial data) in S3 and continuously evaluates buckets
for encryption, public access and external sharing. The other three never look
inside object contents.

### Why not

- A) GuardDuty is threat detection over CloudTrail/VPC Flow/DNS telemetry —
  behavior, not data classification.
- B) Detective is for investigating findings (graph analysis of activity),
  downstream of detection.
- D) Inspector scans EC2/ECR/Lambda for software vulnerabilities and network
  exposure, not S3 contents.

## aws-cloud-L3-02-compliance-programs-q04

```yaml
id: aws-cloud-L3-02-compliance-programs-q04
format: what-breaks
difficulty: 4
tags: [config, cost-cutting, conformance-packs]
source: https://docs.aws.amazon.com/config/latest/developerguide/stop-start-recorder.html
last-verified: 2026-09-26
status: verified
```

### Stem

To trim spend, a platform team stops the AWS Config configuration recorder in
production. What breaks?

### Scenario

The account also runs a HIPAA conformance pack and Security Hub CSPM
standards (without the newer Security Hub), and the quarterly audit relies
on configuration-change history.

### Options

- A) CloudTrail stops logging API calls made to recorded resources
- B) Existing Config data is deleted immediately, including past snapshots
- C) Config rules and conformance packs stop evaluating changes, and the configuration timeline develops a permanent gap
- D) Security Hub detects the stopped recorder and switches to its own internal recording pipeline, so only the conformance packs are affected by the change

### Answer

C

### Why

Stopping the recorder halts new configuration items, so change-triggered rule
evaluations and conformance-pack compliance data go stale, and the resource
timeline has an unfillable gap for the stopped period — audit evidence you
cannot reconstruct later. Security Hub CSPM's Config-backed controls also
stop producing current findings.

### Why not

- A) CloudTrail is an independent service; API logging continues.
- B) Stopping recording keeps previously recorded history (subject to
  retention); it stops *new* items.
- D) Security Hub CSPM on its own has no fallback recorder — it depends on
  the account's Config recording.

## aws-cloud-L3-02-compliance-programs-q05

```yaml
id: aws-cloud-L3-02-compliance-programs-q05
format: cloze-config
difficulty: 3
tags: [config-rules, managed-rules, s3]
source: https://docs.aws.amazon.com/config/latest/developerguide/s3-bucket-public-read-prohibited.html
last-verified: 2026-09-26
status: verified
```

### Stem

This CloudFormation snippet deploys the AWS managed Config rule that flags S3
buckets allowing public reads. Fill in the source identifier.

### Config

```yaml
PublicReadRule:
  Type: AWS::Config::ConfigRule
  Properties:
    ConfigRuleName: s3-bucket-public-read-prohibited
    Source:
      Owner: AWS
      SourceIdentifier: ____
```

### Answer

`S3_BUCKET_PUBLIC_READ_PROHIBITED`

### Why

AWS managed rules are referenced by an upper-snake-case source identifier with
`Owner: AWS`; `S3_BUCKET_PUBLIC_READ_PROHIBITED` is the managed rule that
checks bucket ACLs and policies for public read access. Custom rules instead
use `Owner: CUSTOM_LAMBDA` plus a function ARN.

## aws-cloud-L3-02-compliance-programs-q06

```yaml
id: aws-cloud-L3-02-compliance-programs-q06
format: command-recall
difficulty: 4
tags: [cloudtrail, log-integrity, cli]
source: https://docs.aws.amazon.com/awscloudtrail/latest/userguide/cloudtrail-log-file-validation-cli.html
last-verified: 2026-09-26
status: verified
```

### Stem

An investigator must prove CloudTrail log files for a trail have not been
modified or deleted since delivery, starting from 2026-09-01. Which AWS CLI
command performs this check?

### Answer

`aws cloudtrail validate-logs --trail-arn <trail-arn> --start-time 2026-09-01T00:00:00Z`
(accepted: any valid ISO timestamp; optional `--end-time`)

### Why

`validate-logs` walks the trail's digest files and recomputes hashes to verify
that every log file since `--start-time` is intact and none are missing —
CloudTrail's built-in integrity validation, usable only if log file validation
was enabled on the trail.

## aws-cloud-L3-02-compliance-programs-q07

```yaml
id: aws-cloud-L3-02-compliance-programs-q07
format: mcq
difficulty: 4
tags: [cloudtrail, log-integrity, digest-files]
source: https://docs.aws.amazon.com/awscloudtrail/latest/userguide/cloudtrail-log-file-validation-intro.html
last-verified: 2026-09-26
status: verified
```

### Stem

How does CloudTrail log file integrity validation detect that a delivered log
file was tampered with?

### Options

- A) The trail's KMS key embeds a checksum in the object's ETag
- B) Hourly digest files contain SHA-256 hashes of each log file and are signed by CloudTrail; validation recomputes and compares
- C) CloudTrail re-downloads logs from every service and diffs them against S3
- D) Each log file is stored in S3 Object Lock compliance mode, making tampering impossible

### Answer

B

### Why

With validation enabled, CloudTrail delivers a digest file each hour listing
the SHA-256 hash of every log file delivered in that window; digests are
signed (RSA with SHA-256) and chained to the previous digest, so modification,
deletion, or forgery of logs or digests is detectable.

### Why not

- A) ETags are content hashes for S3's own purposes and are neither signed nor
  chained; KMS doesn't write checksums into them.
- C) There is no authoritative second copy to re-download; services don't
  retain delivered events.
- D) Object Lock is a separate, optional control you can add; validation works
  without it and detects rather than prevents tampering.

## aws-cloud-L3-02-compliance-programs-q08

```yaml
id: aws-cloud-L3-02-compliance-programs-q08
format: debug-snippet
difficulty: 4
tags: [config-rules, custom-rules, cloudformation]
source: https://docs.aws.amazon.com/AWSCloudFormation/latest/TemplateReference/aws-properties-config-configrule-source.html
last-verified: 2026-09-26
status: verified
```

### Stem

Deploying this Config rule fails validation. What is wrong?

### Code

```yaml
TagCheckRule:
  Type: AWS::Config::ConfigRule
  Properties:
    ConfigRuleName: required-tags-custom
    Source:
      Owner: AWS
      SourceIdentifier: arn:aws:lambda:eu-west-1:111122223333:function:tag-check
```

### Options

- A) A Lambda-backed rule must declare `Owner: CUSTOM_LAMBDA`; `Owner: AWS` expects a managed-rule identifier, not a function ARN
- B) `ConfigRuleName` may not contain hyphens
- C) The Lambda ARN must be in us-east-1, where Config control plane runs
- D) Custom rules cannot check tags; only the managed REQUIRED_TAGS rule can

### Answer

A

### Why

`Owner: AWS` means "AWS managed rule" and the `SourceIdentifier` must then be
a managed-rule key like `REQUIRED_TAGS`. A rule backed by your own Lambda
declares `Owner: CUSTOM_LAMBDA` with the function ARN as the identifier (plus
permission for Config to invoke it).

### Why not

- B) Hyphenated rule names are the documented convention (e.g.
  `s3-bucket-public-read-prohibited`).
- C) Config is regional and invokes Lambdas in its own Region; there is no
  us-east-1 control-plane requirement.
- D) Custom Lambda rules can evaluate anything visible in the configuration
  item, tags included.

## aws-cloud-L3-02-compliance-programs-q09

```yaml
id: aws-cloud-L3-02-compliance-programs-q09
format: fill-blank
difficulty: 3
tags: [cloudtrail, log-integrity, cloudformation]
source: https://docs.aws.amazon.com/AWSCloudFormation/latest/TemplateReference/aws-resource-cloudtrail-trail.html
last-verified: 2026-09-26
status: verified
```

### Stem

Fill in the CloudFormation property that makes this trail deliver signed
digest files so its logs can later be integrity-validated.

### Code

```yaml
AuditTrail:
  Type: AWS::CloudTrail::Trail
  Properties:
    IsLogging: true
    S3BucketName: !Ref AuditBucket
    IsMultiRegionTrail: true
    ____: true
```

### Answer

`EnableLogFileValidation`

### Why

`EnableLogFileValidation: true` turns on CloudTrail's digest-file mechanism.
It must be enabled *before* the period you want to validate — digests are only
produced from that point forward, so audit-grade trails set it at creation.

## aws-cloud-L3-02-compliance-programs-q10

```yaml
id: aws-cloud-L3-02-compliance-programs-q10
format: fill-blank
difficulty: 3
tags: [encryption-in-transit, bucket-policy, condition-keys]
source: https://docs.aws.amazon.com/AmazonS3/latest/userguide/security-best-practices.html
last-verified: 2026-09-26
status: verified
```

### Stem

To satisfy an encryption-in-transit control, this bucket policy must deny any
request arriving over plain HTTP. Fill in the condition key.

### Code

```json
{
  "Effect": "Deny",
  "Principal": "*",
  "Action": "s3:*",
  "Resource": ["arn:aws:s3:::records", "arn:aws:s3:::records/*"],
  "Condition": {
    "Bool": { "____": "false" }
  }
}
```

### Answer

`aws:SecureTransport`

### Why

`aws:SecureTransport` is `true` for TLS requests and `false` otherwise, so a
`Deny` when it is `false` enforces HTTPS-only access — the standard control
auditors ask for (and what the Config managed rule
`s3-bucket-ssl-requests-only` checks).

## aws-cloud-L3-02-compliance-programs-q11

```yaml
id: aws-cloud-L3-02-compliance-programs-q11
format: mcq
difficulty: 4
tags: [hipaa, baa, shared-responsibility]
source: https://docs.aws.amazon.com/artifact/latest/ug/managing-agreements.html
last-verified: 2026-09-26
status: verified
```

### Stem

A healthcare startup is about to store PHI on AWS. Which step is a
prerequisite before any PHI touches the platform?

### Options

- A) Ask AWS to sign the startup's own compliance attestation document for every AWS service that will handle PHI, one service at a time
- B) Purchase Enterprise Support, which includes HIPAA coverage
- C) Enable GuardDuty, which certifies the account as HIPAA-compliant
- D) Accept a Business Associate Addendum (BAA) with AWS and restrict PHI to HIPAA-eligible services

### Answer

D

### Why

HIPAA requires a business associate agreement between the covered entity and
its service providers; AWS offers this as a self-service BAA (via AWS
Artifact), and PHI may only be processed in services AWS designates
HIPAA-eligible. Compliance of the workload itself remains the customer's
responsibility.

### Why not

- A) AWS provides its own audited attestations (SOC, ISO) — it does not sign
  per-customer documents service by service.
- B) Support tiers are unrelated to regulatory agreements.
- C) No tool "certifies" HIPAA compliance; GuardDuty is detection, not
  attestation.

## aws-cloud-L3-02-compliance-programs-q12

```yaml
id: aws-cloud-L3-02-compliance-programs-q12
format: what-breaks
difficulty: 4
tags: [security-hub, config, standards]
source: https://docs.aws.amazon.com/securityhub/latest/userguide/securityhub-prereq-config.html
last-verified: 2026-09-26
status: verified
```

### Stem

An account enables AWS Security Hub CSPM — without the newer Security Hub —
and subscribes to the CIS AWS Foundations Benchmark, but AWS Config has
never been turned on there. What breaks?

### Scenario

The security team expects a compliance score and per-control findings within a
day.

### Options

- A) Most controls never produce findings, because Security Hub CSPM standards rely on Config rules to evaluate resources
- B) Findings appear but are all marked PASSED by default
- C) Security Hub CSPM silently enables full Config recording across every resource type on your behalf, causing a surprise configuration-item bill but otherwise correct findings
- D) Security Hub CSPM falls back to CloudTrail events, so only S3 controls are evaluated

### Answer

A

### Why

Security Hub CSPM "uses AWS Config rules to run security checks and generate
findings for most controls". With CSPM enabled without Security Hub, "you
must manually enable AWS Config and turn on resource recording"; without it,
control evaluations cannot run and the standard's score is meaningless.

### Why not

- B) Controls without evaluations show no data — they are not defaulted to
  PASSED (that would be a dangerous false green).
- C) CSPM creates a service-linked configuration recorder only when both
  Security Hub CSPM and Security Hub are enabled; with CSPM alone, enabling
  Config is your setup step.
- D) There is no CloudTrail fallback evaluation engine in Security Hub CSPM.
