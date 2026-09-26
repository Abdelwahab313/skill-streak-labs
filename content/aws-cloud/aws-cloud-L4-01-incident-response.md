---
lesson: aws-cloud-L4-01-incident-response
title: Security incident response
skill: aws-cloud
track: security-compliance
level: L4
status: verified
version-pin: "CLF-C02"
question-count: 12
updated: 2026-09-26
---

## aws-cloud-L4-01-incident-response-q01

```yaml
id: aws-cloud-L4-01-incident-response-q01
format: order-steps
difficulty: 4
tags: [compromised-credentials, access-keys, containment]
source: https://docs.aws.amazon.com/whitepapers/latest/aws-security-incident-response-guide/operations.html
last-verified: 2026-09-26
status: verified
```

### Stem

An IAM user's long-lived access key has leaked publicly (pushed to GitHub),
so the incident is already confirmed. Order the response actions.

### Steps

- A) Scope: review CloudTrail for every action taken with the key, including any keys, users, roles, or trust-policy changes it created
- B) Contain: deactivate the exposed access key
- C) Eradicate: delete the attacker-created credentials and resources that the review found, and rotate secrets the principal could read
- D) Recover: restore systems to a known safe state and monitor that the threat does not return

### Answer

B, A, C, D

### Why

With the leak public, detection and the "is this an incident?" question are
already settled, so containment comes first: every minute the key stays
active is exposure. Scoping then finds what the key did — including the
fallback access attackers create — and eradication can only remove what
scoping found. Recovery is last: the guide's goal for it is to "restore
systems to known safe state and monitor these systems to verify that the
threat does not return".

## aws-cloud-L4-01-incident-response-q02

```yaml
id: aws-cloud-L4-01-incident-response-q02
format: fill-blank
difficulty: 4
tags: [sts, session-revocation, roles]
source: https://docs.aws.amazon.com/IAM/latest/UserGuide/id_roles_use_revoke-sessions.html
last-verified: 2026-09-26
status: verified
```

### Stem

Temporary credentials from an assumed role are compromised, valid for 12
hours, and STS tokens cannot be individually invalidated. The responder
attaches the "revoke older sessions" deny policy to the role. Fill in the
condition key.

### Code

```json
{
  "Version": "2012-10-17",
  "Statement": [{
    "Effect": "Deny",
    "Action": ["*"],
    "Resource": ["*"],
    "Condition": {
      "DateLessThan": { "____": "2026-09-19T10:32:00Z" }
    }
  }]
}
```

### Answer

`aws:TokenIssueTime`

### Why

The deny matches every request whose session token was *issued before* the
cutoff: existing tokens stay cryptographically valid but all their
requests are denied, which is how IAM's "Revoke sessions" console button
works under the hood. Legitimate workloads recover by re-assuming the role
and getting a fresh issue time; there is no per-token STS revocation API,
and deleting/re-creating the role would break every trust relationship
instead.

## aws-cloud-L4-01-incident-response-q03

```yaml
id: aws-cloud-L4-01-incident-response-q03
format: mcq
difficulty: 4
tags: [forensics, ec2-isolation, containment]
source: https://docs.aws.amazon.com/prescriptive-guidance/latest/patterns/automate-incident-response-and-forensics.html
last-verified: 2026-09-26
status: verified
```

### Stem

An EC2 instance shows signs of active compromise. The forensics plan
requires preserving volatile evidence (memory, connections) while stopping
lateral movement. What is the right containment move?

### Options

- A) Reboot into single-user mode to inspect processes safely
- B) Terminate the instance and restore a clean one from the AMI
- C) Stop the instance immediately to freeze its state — a stopped instance preserves everything, including running processes and network connections, for later analysis
- D) Swap the instance's security group for an isolation group with no inbound and no outbound rules, keeping the instance running for memory capture

### Answer

D

### Why

A no-rule security group (plus removal from load balancers/ASGs, revoking
its role credentials, and snapshotting EBS) severs command-and-control and
lateral movement while RAM, processes, and network state remain live for
capture. Detach-then-analyze, without powering off, is the standard AWS
forensics pattern. One caveat: when you change a security group rule, "its
tracked connections are not immediately interrupted", so full isolation
also applies a network ACL to cut established flows.

### Why not

- A) Rebooting also wipes memory and alerts the attacker; single-user mode
  is a physical-server reflex.
- B) Termination destroys everything and tips off any attacker watching;
  recovery comes after evidence capture.
- C) Stopping destroys memory contents — precisely the volatile evidence
  the plan requires.

## aws-cloud-L4-01-incident-response-q04

```yaml
id: aws-cloud-L4-01-incident-response-q04
format: fill-blank
difficulty: 4
tags: [iam, instance-role, credential-revocation]
source: https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/iam-roles-for-amazon-ec2.html
last-verified: 2026-09-26
status: verified
```

### Stem

The compromised instance holds role credentials via its instance profile.
To cut them off without touching other instances using the same role, the
responder severs the *association*. Fill in the CLI operation.

### Code

```bash
# find the association for instance i-0abc1234
aws ec2 describe-iam-instance-profile-associations \
  --filters Name=instance-id,Values=i-0abc1234

# sever it
aws ec2 ____ --association-id iip-assoc-0e1f2a3b
```

### Answer

`disassociate-iam-instance-profile`

### Why

Disassociating the instance profile stops the metadata service from vending
fresh credentials to that one instance; already-issued credentials remain
valid until expiry, so pairing this with a revoke-older-sessions deny on
the role closes the window. Deleting the role itself would take down every
legitimate instance sharing it.

## aws-cloud-L4-01-incident-response-q05

```yaml
id: aws-cloud-L4-01-incident-response-q05
format: what-breaks
difficulty: 4
tags: [guardduty, detection-gaps, coverage]
source: https://docs.aws.amazon.com/guardduty/latest/ug/guardduty_settingup.html
last-verified: 2026-09-26
status: verified
```

### Stem

A security team enables GuardDuty in `us-east-1` only, reasoning "all our
workloads are there." An attacker with stolen credentials spins up
crypto-mining EC2 fleets in `ap-southeast-2`. What happens to detection?

### Scenario

GuardDuty detector exists only in us-east-1; no Organizations-wide
delegated admin, no other Regions enabled; billing alarms are also
Region-scoped to us-east-1 usage.

### Options

- A) GuardDuty auto-expands to any Region where new activity appears
- B) The mining runs undetected by GuardDuty — detectors are Regional, and an unmonitored Region is exactly where attackers put their workloads
- C) EC2 cannot launch in Regions where GuardDuty is absent
- D) The us-east-1 detector still sees it — the account's CloudTrail is a global, multi-Region trail, so every Region's API activity flows into the one enabled detector for analysis

### Answer

B

### Why

GuardDuty is enabled per Region and analyzes that Region's telemetry;
attackers deliberately choose distant, unused Regions for resource-abuse
attacks. Best practice is enabling GuardDuty in *all* Regions (via
Organizations delegated administrator and auto-enable) — plus SCPs denying
unused Regions outright, which turns the gap into a hard block.

### Why not

- A) No auto-expansion exists; enablement is explicit per Region/account.
- C) Nothing couples EC2 launches to GuardDuty presence.
- D) The us-east-1 detector consumes us-east-1 findings sources; a
  multi-Region CloudTrail's mere existence doesn't route another Region's
  analysis into it.

## aws-cloud-L4-01-incident-response-q06

```yaml
id: aws-cloud-L4-01-incident-response-q06
format: cloze-config
difficulty: 4
tags: [automation, eventbridge, guardduty-response]
source: https://docs.aws.amazon.com/guardduty/latest/ug/guardduty_findings_cloudwatch.html
last-verified: 2026-09-26
status: verified
```

### Stem

Automated response: high-severity GuardDuty findings should invoke a
quarantine Lambda within seconds. Findings are delivered to the default
event bus. Fill in the event source in the rule pattern.

### Config

```json
{
  "source": ["____"],
  "detail-type": ["GuardDuty Finding"],
  "detail": {
    "severity": [{ "numeric": [">=", 7] }]
  }
}
```

### Answer

`aws.guardduty`

### Why

GuardDuty publishes findings to EventBridge as `source: aws.guardduty`,
`detail-type: GuardDuty Finding`; a rule with a numeric severity filter
plus a Lambda target is the smallest useful auto-containment loop
(quarantine SG swap, key deactivation, ticket creation). Human-speed triage
of machine-speed attacks is the failure this automates away.

## aws-cloud-L4-01-incident-response-q07

```yaml
id: aws-cloud-L4-01-incident-response-q07
format: mcq
difficulty: 4
tags: [cloudtrail, forensics, log-preservation]
source: https://docs.aws.amazon.com/awscloudtrail/latest/userguide/best-practices-security.html
last-verified: 2026-09-26
status: verified
```

### Stem

Sophisticated attackers with admin-level access commonly attempt
anti-forensics: stopping trails and deleting log objects. Which
architecture keeps audit logs readable by investigators even when the
*source account's* admin credentials are fully compromised?

### Options

- A) A second trail in the same account as a backup copy
- B) CloudTrail's 90-day event history, which no one can delete
- C) Log file integrity validation enabled on a trail logging to a bucket in the same account — the signed digest chain makes the delivered log files cryptographically immune to modification or deletion
- D) An organization trail delivering to a central S3 bucket in a separate, locked-down log-archive account, with the bucket denying deletes (Object Lock / bucket policy)

### Answer

D

### Why

Cross-account delivery breaks the attacker's reach: compromising the
workload account doesn't grant access to the log-archive account, an SCP
can prevent member accounts from stopping the organization trail, and
Object Lock in compliance mode makes delivered objects immutable even to
the archive account's own admins.

### Why not

- A) Same blast radius — the same credentials stop both trails.
- B) Event history covers only 90 days of management events per Region and
  is a weak investigative surface — real IR needs the durable S3 trail.
- C) Validation *detects* tampering after the fact; a same-account admin
  can still delete the files and the digests.

## aws-cloud-L4-01-incident-response-q08

```yaml
id: aws-cloud-L4-01-incident-response-q08
format: command-recall
difficulty: 4
tags: [iam, access-keys, cli, containment]
source: https://docs.aws.amazon.com/cli/latest/reference/iam/update-access-key.html
last-verified: 2026-09-26
status: verified
```

### Stem

Immediately disable (without deleting, to preserve evidence of its
existence and allow rollback) the access key `AKIAIOSFODNN7EXAMPLE`
belonging to IAM user `deploy-bot`. What is the CLI command?

### Answer

`aws iam update-access-key --user-name deploy-bot --access-key-id AKIAIOSFODNN7EXAMPLE --status Inactive`
(accepted: flags in any order)

### Why

`update-access-key --status Inactive` kills the credential's authority
instantly and reversibly — the right first move mid-incident, when
`delete-access-key` would destroy the artifact and complicate both the
timeline and any needed rollback. Deletion comes later, in remediation.

## aws-cloud-L4-01-incident-response-q09

```yaml
id: aws-cloud-L4-01-incident-response-q09
format: what-breaks
difficulty: 4
tags: [s3-ransomware, data-protection, versioning]
source: https://docs.aws.amazon.com/AmazonS3/latest/userguide/object-lock.html
last-verified: 2026-09-26
status: verified
```

### Stem

A bucket holds business-critical data with versioning enabled but no MFA
delete and no Object Lock. An attacker gains credentials with full `s3:*`
on the bucket. The team believes versioning makes the data
ransomware-proof. What can the attacker still do?

### Scenario

Attacker permissions include `s3:DeleteObjectVersion` and
`s3:PutLifecycleConfiguration`.

### Options

- A) Nothing destructive — versioned objects are immutable by definition
- B) Nothing, because lifecycle rules cannot delete versioned objects
- C) Permanently destroy the data anyway — `DeleteObjectVersion` removes specific versions outright, and a hostile lifecycle policy can expire everything; versioning only protects against *unprivileged* overwrites
- D) Only encrypt new uploads; existing versions are untouchable

### Answer

C

### Why

Versioning turns plain deletes into recoverable delete markers, but a
principal holding `DeleteObjectVersion` deletes versions permanently — and
lifecycle rules (`NoncurrentVersionExpiration`, `Expiration`) automate the
purge quietly. Real ransomware resilience needs Object Lock in compliance
mode (WORM even against root), denying version-deletion via bucket policy,
and out-of-account replication.

### Why not

- A) Immutability is Object Lock's property, never versioning's.
- B) Lifecycle expiration of noncurrent (and current) versions is a
  standard, supported feature — usable as an attack primitive.
- D) Existing versions are exactly what `DeleteObjectVersion` targets.

## aws-cloud-L4-01-incident-response-q10

```yaml
id: aws-cloud-L4-01-incident-response-q10
format: mcq
difficulty: 4
tags: [detective, investigation, tooling]
source: https://docs.aws.amazon.com/detective/latest/userguide/detective-source-data-about.html
last-verified: 2026-09-26
status: verified
```

### Stem

Triaging a GuardDuty finding, an analyst needs to answer "what else did
this role do in the weeks around the finding — which IPs, which APIs, what
volume, versus its baseline?" Which service builds and visualizes that
behavior graph automatically?

### Options

- A) AWS Security Hub
- B) AWS Config
- C) Amazon Detective
- D) Amazon Athena over raw CloudTrail

### Answer

C

### Why

Detective continuously ingests CloudTrail, VPC Flow Logs, and GuardDuty
findings into a graph model with up to a year of history, pre-computing
per-entity baselines (new vs. known API calls, geolocations, traffic
volume) — the "scope and root-cause" layer between a finding and a
conclusion.

### Why not

- A) Security Hub aggregates and scores findings; it does not model entity
  behavior over time.
- B) Config answers configuration questions, not activity questions.
- D) Athena *can* query CloudTrail, but hand-writing SQL and baselines
  rebuilds what Detective ships — a valid fallback, not the purpose-built
  answer.

## aws-cloud-L4-01-incident-response-q11

```yaml
id: aws-cloud-L4-01-incident-response-q11
format: fill-blank
difficulty: 4
tags: [ebs-snapshots, forensics, evidence]
source: https://docs.aws.amazon.com/cli/latest/reference/ec2/create-snapshot.html
last-verified: 2026-09-26
status: verified
```

### Stem

Before any remediation on the compromised instance, the responder preserves
its disk state for forensics. Fill in the CLI operation.

### Code

```bash
aws ec2 ____ \
  --volume-id vol-0abc1234def567890 \
  --description "IR-2026-0919 evidence: web-01 root volume, pre-remediation" \
  --tag-specifications 'ResourceType=snapshot,Tags=[{Key=case,Value=IR-2026-0919}]'
```

### Answer

`create-snapshot`

### Why

An EBS snapshot is the point-in-time disk evidence: taken before anything
is changed, tagged to the case, then shared to a dedicated forensics
account where analysts mount a volume built from it — analysis never
happens on the original. Snapshots capture disk only; memory needs live
capture (q03's reason for keeping the instance running).

## aws-cloud-L4-01-incident-response-q12

```yaml
id: aws-cloud-L4-01-incident-response-q12
format: mcq
difficulty: 5
tags: [ir-preparation, game-days, readiness]
source: https://docs.aws.amazon.com/whitepapers/latest/aws-security-incident-response-guide/run-regular-simulations.html
last-verified: 2026-09-26
status: verified
```

### Stem

The AWS Security Incident Response Guide recommends running regular
simulations. Which preparation gap do they close — one that turns a
contained incident into a prolonged one even for teams with good detection
tooling?

### Options

- A) Never rehearsing: no game days or simulations, so responders discover missing permissions, unknown escalation paths, and untested playbooks during the real incident
- B) Granting the IR team read-only access instead of admin by default
- C) Keeping forensics tooling in the same Region as the workloads
- D) Using AWS managed detection services instead of a third-party SIEM, which leaves the team without the correlation and long-term retention capabilities that serious investigations end up requiring

### Answer

A

### Why

The guide recommends regular simulations because they validate readiness,
test "the accuracy and efficiency of tools and workflows", and refine
"communication and escalation methods": they surface broken assumptions
(the responder who can't assume the IR role, the stale playbook, the
escalation contact who left) at rehearsal cost instead of incident cost.
Detection without rehearsed response just measures how long the damage
takes.

### Why not

- B) Read-only default with break-glass escalation is a recommended
  pattern, not a gap.
- C) Same-Region forensics is often *desirable* (data locality); it is not
  a readiness failure.
- D) Managed vs. third-party tooling is a preference; either works if the
  team can operate it under pressure.
