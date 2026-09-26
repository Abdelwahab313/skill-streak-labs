---
lesson: aws-cloud-L2-01-shared-responsibility
title: Shared responsibility model
skill: aws-cloud
track: security-compliance
level: L2
status: verified
version-pin: "CLF-C02"
question-count: 12
updated: 2026-09-26
---

## aws-cloud-L2-01-shared-responsibility-q01

```yaml
id: aws-cloud-L2-01-shared-responsibility-q01
format: mcq
difficulty: 2
tags: [shared-responsibility, ec2, patching]
source: https://aws.amazon.com/compliance/shared-responsibility-model/
last-verified: 2026-09-26
status: verified
```

### Stem

For an application running on EC2, who is responsible for applying security
patches to the guest operating system?

### Options

- A) AWS — the guest OS runs on AWS-owned hardware
- B) The customer — everything from the guest OS upward is "security in the cloud"
- C) AWS, but only for Amazon Linux AMIs
- D) The customer, but only when the instance has a public IP address —
  instances reachable solely from inside the VPC are patched by AWS

### Answer

B

### Why

The shared responsibility model splits at the hypervisor: AWS secures the
facilities, hardware, and virtualization layer ("security *of* the cloud");
the customer configures and patches the guest OS, applications, and data
("security *in* the cloud"). For unmanaged compute like EC2, the guest OS is
entirely on the customer side of the line.

### Why not

- A) Extends AWS's hardware/hypervisor responsibility one layer too high —
  AWS never touches the inside of your instance.
- C) Confuses AWS *publishing* patched AMIs and repositories with AWS
  *applying* patches to running instances; the customer still has to update.
- D) Imports the idea that exposure determines responsibility — the split is
  by stack layer, not by network reachability.

## aws-cloud-L2-01-shared-responsibility-q02

```yaml
id: aws-cloud-L2-01-shared-responsibility-q02
format: mcq
difficulty: 2
tags: [shared-responsibility, rds, managed-services]
source: https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/USER_UpgradeDBInstance.Maintenance.html
last-verified: 2026-09-26
status: verified
```

### Stem

A team moves its self-managed MySQL server from EC2 to Amazon RDS. Which
responsibility moves from the customer to AWS as part of that migration?

### Options

- A) Writing efficient queries and schema design
- B) Patching the database engine and underlying OS
- C) Classifying and encrypting the data stored in the tables
- D) Defining who can connect to the database (users, grants)

### Answer

B

### Why

Managed services shift the responsibility line upward: for RDS, AWS operates
the OS and applies database engine patches (surfaced to the customer as
maintenance windows), which the customer had to do themselves on EC2. Access
control, data classification, and application-level concerns stay with the
customer regardless of service.

### Why not

- A) Application and query design never belonged to either party's *security*
  responsibility; it stays with the customer's engineers either way.
- C) Customer data is always the customer's responsibility — the model never
  transfers data ownership decisions to AWS.
- D) Database authentication and authorization remain customer configuration
  on every service model.

## aws-cloud-L2-01-shared-responsibility-q03

```yaml
id: aws-cloud-L2-01-shared-responsibility-q03
format: mcq
difficulty: 3
tags: [shared-responsibility, lambda, serverless]
source: https://docs.aws.amazon.com/lambda/latest/dg/security-dataprotection.html
last-verified: 2026-09-26
status: verified
```

### Stem

With AWS Lambda, which item is still on the customer's side of the shared
responsibility model?

### Options

- A) The IAM permissions granted to the function's execution role
- B) Isolating one customer's function invocations from another's
- C) Patching the execution environment's underlying compute infrastructure
- D) Applying OS security updates inside the managed runtime sandbox

### Answer

A

### Why

Serverless moves infrastructure, OS, and runtime-environment maintenance to
AWS, but the customer still owns identity and access management, function
code, its dependencies, and data. An over-permissive execution role is the
classic Lambda security failure, and it is entirely customer-controlled.

### Why not

- B) Tenant isolation is a core AWS platform responsibility in every
  multi-tenant service.
- C) The compute fleet under Lambda is AWS-operated infrastructure —
  "security of the cloud".
- D) The managed runtime sandbox's OS updates are exactly what "managed"
  means; customers only control which runtime *version* they select.

## aws-cloud-L2-01-shared-responsibility-q04

```yaml
id: aws-cloud-L2-01-shared-responsibility-q04
format: what-breaks
difficulty: 3
tags: [shared-responsibility, backups, ec2]
source: https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/preserving-volumes-on-termination.html
last-verified: 2026-09-26
status: verified
```

### Stem

A startup runs its only database on an EC2 instance with an attached EBS
volume, taking no snapshots because "AWS's durability guarantees cover us."
An engineer terminates the instance and the volume (DeleteOnTermination was
enabled). What is the outcome?

### Scenario

Instance terminated; root and data volumes deleted with it; no EBS snapshots,
no AMIs, no Recycle Bin retention rules, no application-level backups exist.

### Options

- A) The data is recoverable from the AZ's automatic daily volume archive
- B) Nothing is lost — terminated instances keep their volumes for 30 days
- C) AWS Support can restore the deleted volume on request from AWS's internal within-AZ replicas, typically returning the data within 24 hours on the Business support tier
- D) The data is gone — AWS's durability protects against hardware failure, not against customer-initiated deletion

### Answer

D

### Why

EBS durability means AWS replicates volumes within an AZ against
infrastructure failure; it does not protect customers from their own delete
operations. Backup strategy — snapshots, AMIs, application dumps — is customer
responsibility ("security in the cloud" includes data protection), and a
deleted volume cannot be recovered.

### Why not

- A) No automatic AZ-level volume archive exists — this invents a managed
  backup the customer never configured.
- B) Invents a default grace period; volumes with DeleteOnTermination are
  deleted at termination, and Recycle Bin retains deleted volumes only when
  the customer has created a retention rule for them.
- C) There is no support path to resurrect a deleted EBS volume; internal
  replication is not a customer-facing backup.

## aws-cloud-L2-01-shared-responsibility-q05

```yaml
id: aws-cloud-L2-01-shared-responsibility-q05
format: debug-snippet
difficulty: 3
tags: [security-groups, shared-responsibility, network-config]
source: https://docs.aws.amazon.com/vpc/latest/userguide/vpc-security-groups.html
last-verified: 2026-09-26
status: verified
```

### Stem

After a security audit flags SSH exposed to the internet, an engineer replies
"network security is AWS's job under shared responsibility." The flagged
configuration is below. What is the correct assessment?

### Code

```yaml
SecurityGroupIngress:
  - IpProtocol: tcp
    FromPort: 22
    ToPort: 22
    CidrIp: 0.0.0.0/0
```

### Options

- A) The rule is invalid — security groups cannot use 0.0.0.0/0 as a source
- B) The rule is safe because security groups are stateful and drop unsolicited traffic
- C) The engineer is wrong — security group rules are customer-configured firewall settings, squarely "security in the cloud"
- D) The engineer is right — AWS automatically blocks risky ports at the Region edge

### Answer

C

### Why

AWS provides the security group *mechanism* (and secures the network
infrastructure it runs on), but every rule in it is customer configuration.
An 0.0.0.0/0 ingress on port 22 is a customer-created exposure that AWS will
not override — at most, Trusted Advisor flags it.

### Why not

- A) 0.0.0.0/0 is legal and common (for e.g. public HTTPS); legality is
  exactly why it is dangerous on port 22.
- B) Stateful means *response* traffic is allowed automatically; this rule
  explicitly invites new inbound connections from anywhere.
- D) AWS does not filter or block customer-permitted traffic; there is no
  Region-edge port blocklist for your VPC.

## aws-cloud-L2-01-shared-responsibility-q06

```yaml
id: aws-cloud-L2-01-shared-responsibility-q06
format: fill-blank
difficulty: 2
tags: [s3, encryption, customer-controls]
source: https://docs.aws.amazon.com/AmazonS3/latest/API/API_ServerSideEncryptionByDefault.html
last-verified: 2026-09-26
status: verified
```

### Stem

Choosing *how* data is encrypted is a customer responsibility. Complete this
request body so the general purpose bucket defaults to single-layer SSE-KMS
(fill the algorithm value).

### Code

```json
{
  "Rules": [{
    "ApplyServerSideEncryptionByDefault": {
      "SSEAlgorithm": "____",
      "KMSMasterKeyID": "arn:aws:kms:eu-west-1:111122223333:key/1234abcd-12ab-34cd-56ef-1234567890ab"
    }
  }]
}
```

### Answer

`aws:kms` (`aws:kms:dsse` selects dual-layer DSSE-KMS, a different mode)

### Why

For a general purpose bucket, `KMSMasterKeyID` is allowed only when
`SSEAlgorithm` is `aws:kms` (SSE-KMS) or `aws:kms:dsse` (DSSE-KMS); `AES256`
selects SSE-S3 and takes no key.
Selecting the algorithm and key is the customer's data-protection decision —
AWS only guarantees the encryption implementation itself.

## aws-cloud-L2-01-shared-responsibility-q07

```yaml
id: aws-cloud-L2-01-shared-responsibility-q07
format: command-recall
difficulty: 3
tags: [s3, block-public-access, cli]
source: https://docs.aws.amazon.com/cli/latest/reference/s3api/put-public-access-block.html
last-verified: 2026-09-26
status: verified
```

### Stem

Preventing accidental public exposure of S3 data is a customer control. What
is the AWS CLI command (service and operation, with the bucket flag) to apply
a public-access-block configuration to bucket `finance-reports`? Configuration
JSON may be elided as `<config>`.

### Answer

`aws s3api put-public-access-block --bucket finance-reports --public-access-block-configuration <config>`
(accepted: flags in either order; full JSON like
`BlockPublicAcls=true,IgnorePublicAcls=true,BlockPublicPolicy=true,RestrictPublicBuckets=true`
in place of `<config>`)

### Why

`put-public-access-block` under `s3api` sets the four Block Public Access
switches at bucket level (`s3control` sets them account-wide). It is the
canonical guardrail customers layer on top of AWS's platform security to keep
their side of the model safe.

## aws-cloud-L2-01-shared-responsibility-q08

```yaml
id: aws-cloud-L2-01-shared-responsibility-q08
format: mcq
difficulty: 3
tags: [shared-controls, patch-management, compliance]
source: https://aws.amazon.com/compliance/shared-responsibility-model/
last-verified: 2026-09-26
status: verified
```

### Stem

The shared responsibility model describes "shared controls" — controls that
apply to both AWS and the customer, in different scopes. Which pair is the
model's own example of a shared control?

### Options

- A) Patch management — AWS patches the infrastructure, customers patch their guest OS and applications
- B) Encryption — AWS encrypts everything at rest, customers encrypt in transit
- C) Billing — AWS meters usage, customers pay the invoice
- D) Physical security — AWS guards the data centers and server halls, while customers guard the offices, laptops, and badge readers on their own premises

### Answer

A

### Why

AWS's model names patch management, configuration management, and awareness &
training as shared controls: both parties perform the *same kind* of control,
each within their own layer. Patch management is the standard example — AWS
patches infrastructure; the customer patches guest OS and apps.

### Why not

- B) Misstates both halves — at-rest encryption is a customer *choice* on most
  services, and in-transit protection is likewise customer-configured.
- C) Billing is a commercial relationship, not a security control.
- D) Customer office security is outside the model's scope entirely; it only
  describes the cloud stack.

## aws-cloud-L2-01-shared-responsibility-q09

```yaml
id: aws-cloud-L2-01-shared-responsibility-q09
format: cloze-config
difficulty: 3
tags: [imds, ec2, instance-metadata]
source: https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/configuring-instance-metadata-service.html
last-verified: 2026-09-26
status: verified
```

### Stem

Hardening the instance metadata service is a customer-side control. Complete
this CloudFormation launch template snippet so instances require the
session-oriented IMDSv2 (fill the option value).

### Config

```yaml
LaunchTemplateData:
  MetadataOptions:
    HttpTokens: ____
    HttpPutResponseHopLimit: 1
```

### Answer

`required`

### Why

`HttpTokens: required` rejects IMDSv1 requests, forcing the token-based
IMDSv2 flow that defeats classic SSRF credential theft. AWS ships the
mechanism, but choosing to enforce it on your instances is customer
configuration.

## aws-cloud-L2-01-shared-responsibility-q10

```yaml
id: aws-cloud-L2-01-shared-responsibility-q10
format: what-breaks
difficulty: 3
tags: [shared-responsibility, compliance, audits]
source: https://docs.aws.amazon.com/artifact/latest/ug/what-is-aws-artifact.html
last-verified: 2026-09-26
status: verified
```

### Stem

Preparing for a PCI DSS audit, a team plans to hand the assessor only AWS's
compliance reports from AWS Artifact and declare the workload compliant.
Where does this plan fail?

### Scenario

Cardholder data is processed on EC2 instances and stored in RDS; the team has
produced no evidence about its own configurations, access controls, or
processes.

### Options

- A) It fails because PCI DSS does not permit cardholder data on public cloud at all
- B) It fails only because Artifact reports expire after 30 days
- C) The assessor will reject it — AWS's attestations cover AWS's side only; the customer must evidence its own controls in and on the services
- D) The plan works — inheriting a PCI-certified infrastructure makes workloads on it compliant automatically

### Answer

C

### Why

Compliance is a shared outcome: customers *inherit* AWS's infrastructure
controls but remain responsible for the controls they operate — OS hardening,
access management, network segmentation, key management, monitoring. Artifact
supplies AWS's evidence; the customer must produce their own for their layer.

### Why not

- A) PCI DSS workloads run on AWS routinely; the standard governs *how*, not
  *whether*.
- B) Invents an expiry mechanic; report cadence is not the flaw in the plan.
- D) Inherited infrastructure controls do not cover the customer's layer; the
  Artifact guide states "AWS customers are responsible for developing or
  obtaining documents that demonstrate the security and compliance of their
  companies".

## aws-cloud-L2-01-shared-responsibility-q11

```yaml
id: aws-cloud-L2-01-shared-responsibility-q11
format: fill-blank
difficulty: 3
tags: [ssm, patch-management, automation]
source: https://docs.aws.amazon.com/systems-manager/latest/userguide/patch-manager-aws-runpatchbaseline.html
last-verified: 2026-09-26
status: verified
```

### Stem

To carry out its guest-OS patching responsibility at fleet scale, a team uses
AWS Systems Manager. Fill in the capability name in this CLI call that scans
instances against a patch baseline.

### Code

```bash
aws ssm send-command \
  --document-name "AWS-Run____" \
  --targets "Key=tag:Env,Values=prod" \
  --parameters 'Operation=Scan'
```

### Answer

`PatchBaseline` (full document name: `AWS-RunPatchBaseline`)

### Why

`AWS-RunPatchBaseline` is the SSM document Patch Manager uses to scan or
install patches per the effective baseline. It is the standard AWS-provided
tooling with which customers discharge *their* half of the shared patching
control on EC2.

## aws-cloud-L2-01-shared-responsibility-q12

```yaml
id: aws-cloud-L2-01-shared-responsibility-q12
format: mcq
difficulty: 3
tags: [shared-responsibility, service-models]
source: https://aws.amazon.com/compliance/shared-responsibility-model/
last-verified: 2026-09-26
status: verified
```

### Stem

Rank these three deployments by how much security responsibility remains with
the customer, from most to least: a PostgreSQL server self-managed on EC2, the
same database on Amazon RDS, and data queried through Amazon Athena (serverless).

### Options

- A) RDS > EC2 > Athena
- B) Athena > RDS > EC2
- C) All three are equal — responsibility never varies by service
- D) EC2 > RDS > Athena

### Answer

D

### Why

The more managed the service, the more of the stack AWS operates: on EC2 the
customer owns guest OS, engine, and patching; RDS moves OS and engine
maintenance to AWS; with a serverless query service the customer is left with
data protection, IAM, and query-level controls. Customer responsibility
shrinks monotonically — but never to zero.

### Why not

- A) Inverts EC2 and RDS; managing your own OS is strictly more
  responsibility than consuming a managed engine.
- B) Reverses the whole gradient — serverless is where AWS carries the most.
- C) Denies the model's central point: the split line moves with the service
  abstraction level.
