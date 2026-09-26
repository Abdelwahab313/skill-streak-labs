---
lesson: aws-cloud-L3-06-organizations
title: Organizations & multi-account
skill: aws-cloud
track: security-compliance
level: L3
status: verified
version-pin: "CLF-C02"
question-count: 13
updated: 2026-09-26
---

## aws-cloud-L3-06-organizations-q01

```yaml
id: aws-cloud-L3-06-organizations-q01
format: mcq
difficulty: 3
tags: [scp, policy-evaluation]
source: https://docs.aws.amazon.com/organizations/latest/userguide/orgs_manage_policies_scps.html
last-verified: 2026-09-26
status: verified
```

### Stem

A member account's OU has an SCP allowing `s3:*`. An IAM user in that account
has no identity-based policy attached. What can the user do in S3?

### Options

- A) Only actions on buckets owned by the management account, since organization membership routes S3 permissions through the paying account by default
- B) Nothing — SCPs set the ceiling but grant no permissions; an identity-based policy must still allow the action
- C) Everything in S3, since the SCP allows `s3:*`
- D) Read-only S3 actions, which SCPs grant by default

### Answer

B

### Why

An SCP is a guardrail: it defines the maximum available permissions for
principals in attached accounts but never grants access by itself. Effective
permissions are the intersection of the SCP ceiling and whatever IAM policies
actually allow — here, nothing.

### Why not

- A) Cross-account ownership is irrelevant to whether this user has any
  permissions at all.
- C) The classic SCP misconception — reading "Allow" in an SCP as a grant.
- D) There is no default read-only grant anywhere in IAM or Organizations.

## aws-cloud-L3-06-organizations-q02

```yaml
id: aws-cloud-L3-06-organizations-q02
format: mcq
difficulty: 4
tags: [scp, management-account]
source: https://docs.aws.amazon.com/organizations/latest/userguide/orgs_manage_policies_scps.html
last-verified: 2026-09-26
status: verified
```

### Stem

A security team attaches a strict deny-most SCP at the organization root and
assumes every principal in the org is now constrained. Which principals remain
unconstrained by it?

### Options

- A) Roles created before the SCP was attached
- B) Principals in delegated administrator accounts
- C) Root users of member accounts, whose credentials sit above any policy layer that SCPs are able to touch
- D) IAM users and roles in the management account — SCPs never apply there

### Answer

D

### Why

SCPs apply to member accounts (including their root users) but have no effect
on any principal in the management account — which is why AWS recommends
keeping workloads and day-to-day identities out of it. The management account
is governed only by IAM within itself.

### Why not

- A) SCPs evaluate at request time; creation order of roles is irrelevant.
- B) Delegated admin accounts are ordinary member accounts under SCPs.
- C) Member-account root users *are* subject to SCPs — one of the few controls
  that can constrain them.

## aws-cloud-L3-06-organizations-q03

```yaml
id: aws-cloud-L3-06-organizations-q03
format: what-breaks
difficulty: 4
tags: [scp, allow-list, fullawsaccess]
source: https://docs.aws.amazon.com/organizations/latest/userguide/orgs_manage_policies_scps_strategies.html
last-verified: 2026-09-26
status: verified
```

### Stem

Moving to an allow-list strategy, an admin detaches `FullAWSAccess` from the
Workloads OU and attaches an SCP allowing only `ec2:*` and `s3:*`. What breaks?

### Scenario

Accounts in the OU run load-balanced apps with IAM roles, CloudWatch alarms,
KMS-encrypted volumes and STS-based CI/CD.

### Options

- A) Only console access breaks; API and CLI calls bypass SCPs
- B) Nothing immediately — allow-list SCPs take effect at the next billing cycle
- C) EC2 and S3 also break, because an SCP may not name specific services
- D) Every non-EC2/S3 API call in those accounts — STS role assumption, KMS decrypt, CloudWatch, ELB — falls to implicit deny, breaking far more than the admin intended

### Answer

D

### Why

Without `FullAWSAccess`, anything not explicitly allowed in the SCP is
implicitly denied for the whole subtree. Real workloads touch dozens of
service APIs indirectly (STS, KMS, ELB, CloudWatch, EventBridge), which is why
AWS warns that allow-lists require exhaustive service inventories — and why
most orgs run deny-list SCPs instead.

### Why not

- A) SCPs gate authorization itself; console, CLI and SDK are all the same
  APIs.
- B) SCP changes propagate and take effect within minutes, not billing cycles.
- C) Naming specific services is exactly how allow-list SCPs are written;
  syntax is fine, coverage is the problem.

## aws-cloud-L3-06-organizations-q04

```yaml
id: aws-cloud-L3-06-organizations-q04
format: fill-blank
difficulty: 3
tags: [scp, account-governance]
source: https://docs.aws.amazon.com/organizations/latest/APIReference/API_LeaveOrganization.html
last-verified: 2026-09-26
status: verified
```

### Stem

Complete this SCP so member accounts cannot remove themselves from the
organization.

### Code

```json
{
  "Version": "2012-10-17",
  "Statement": [{
    "Effect": "Deny",
    "Action": "organizations:____",
    "Resource": "*"
  }]
}
```

### Answer

`LeaveOrganization`

### Why

`organizations:LeaveOrganization` is the API a member account calls to detach
itself; denying it via SCP is a standard guardrail so accounts can't escape
governance (moving/removing accounts then remains a management-account
operation).

## aws-cloud-L3-06-organizations-q05

```yaml
id: aws-cloud-L3-06-organizations-q05
format: mcq
difficulty: 4
tags: [scp, service-linked-roles]
source: https://docs.aws.amazon.com/organizations/latest/userguide/orgs_manage_policies_scps.html
last-verified: 2026-09-26
status: verified
```

### Stem

An SCP denies `iam:*` across an OU, yet AWS services in those accounts keep
creating and using certain IAM roles. Which mechanism explains this?

### Options

- A) Service-linked roles are exempt — SCPs never restrict actions performed by or on service-linked roles
- B) IAM is a global service and therefore outside SCP scope entirely
- C) The SCP silently converts to audit-only mode for `iam:*`
- D) AWS services authenticate through the management account's context when acting inside member accounts, so the OU's guardrails are bypassed entirely

### Answer

A

### Why

SCPs carry documented exemptions, and service-linked roles are the big one:
actions on and by service-linked roles are not restricted, because AWS
services need them to function regardless of customer guardrails. Regular
IAM roles and users in the accounts remain fully constrained.

### Why not

- B) Global services (IAM, CloudFront, Route 53) are still subject to SCPs —
  region-lock SCPs must *exempt* them precisely because they're in scope.
- C) SCPs have no audit-only mode; they always enforce.
- D) Services act within the member account's context, not the management
  account's.

## aws-cloud-L3-06-organizations-q06

```yaml
id: aws-cloud-L3-06-organizations-q06
format: what-breaks
difficulty: 4
tags: [ou-moves, scp-inheritance]
source: https://docs.aws.amazon.com/organizations/latest/userguide/move_account_to_ou.html
last-verified: 2026-09-26
status: verified
```

### Stem

An account is moved from the permissive `Sandbox` OU into the `Prod` OU, whose
SCPs deny all Regions except `eu-west-1`. The account has live workloads in
`us-east-2`. What happens?

### Scenario

The move is done mid-day with no prior audit of the account's regional
footprint.

### Options

- A) All API calls to `us-east-2` start failing with AccessDenied within minutes — running instances keep running, but nothing can manage, scale or fix them
- B) The workloads in `us-east-2` are automatically migrated to `eu-west-1`
- C) The move is rejected because the account violates the target OU's SCPs
- D) Existing resources are grandfathered under the previous OU's policy set; the new SCPs apply only to resources created after the move completes, so the us-east-2 workloads continue unaffected

### Answer

A

### Why

An account inherits the SCPs of its new parent chain immediately; there is no
compliance pre-check and no grandfathering. IAM authorization fails for
denied Regions, so already-running infrastructure becomes unmanageable —
health checks, autoscaling actions, deployments and incident response all
break while the data plane keeps serving. Audit regional usage before OU
moves.

### Why not

- B) Organizations never moves or modifies workloads; it changes policy scope
  only.
- C) There is no validation gate comparing SCPs to the account's resources.
- D) SCPs gate *API requests* at evaluation time; resource creation date is
  irrelevant.

## aws-cloud-L3-06-organizations-q07

```yaml
id: aws-cloud-L3-06-organizations-q07
format: command-recall
difficulty: 3
tags: [organizations, cli, account-creation]
source: https://docs.aws.amazon.com/cli/latest/reference/organizations/create-account.html
last-verified: 2026-09-26
status: verified
```

### Stem

From the management account, create a new member account named `data-prod`
with root email `aws+data-prod@example.com` via the CLI. What is the command?

### Answer

`aws organizations create-account --email aws+data-prod@example.com --account-name data-prod`
(accepted: flags in either order)

### Why

`create-account` is asynchronous — it returns a `CreateAccountStatus` you poll
with `describe-create-account-status`, and the new account "is automatically a
member of the organization whose credentials made the request".

## aws-cloud-L3-06-organizations-q08

```yaml
id: aws-cloud-L3-06-organizations-q08
format: mcq
difficulty: 3
tags: [delegated-administrator, trusted-access]
source: https://docs.aws.amazon.com/organizations/latest/userguide/orgs_integrate_delegated_admin.html
last-verified: 2026-09-26
status: verified
```

### Stem

The security team wants to manage GuardDuty for the whole organization from
their own `security-tooling` member account instead of the management account.
What is this pattern called, and what must be enabled first?

### Options

- A) Account cloning — after enabling all features
- B) Root delegation — after hardware MFA is enforced on the management account's root user, which unlocks the delegation capability
- C) Delegated administrator — after enabling trusted access for the service in Organizations
- D) Cross-account federation — after enabling IAM Identity Center

### Answer

C

### Why

Organizations-integrated services support registering a member account as
delegated administrator, which then manages that service org-wide (member
enrollment, findings aggregation). The prerequisite is trusted access for the
service, which permits it to create service-linked roles across accounts.
Keeping admin tooling out of the management account is a core multi-account
best practice.

### Why not

- A) "Account cloning" isn't an Organizations feature.
- B) MFA is always wise but is not the mechanism that delegates service
  administration.
- D) Identity Center handles human sign-in, not service administration
  delegation.

## aws-cloud-L3-06-organizations-q09

```yaml
id: aws-cloud-L3-06-organizations-q09
format: debug-snippet
difficulty: 4
tags: [scp, policy-syntax]
source: https://docs.aws.amazon.com/organizations/latest/userguide/orgs_manage_policies_scps_syntax.html
last-verified: 2026-09-26
status: verified
```

### Stem

Attaching this SCP fails validation. What is wrong?

### Code

```json
{
  "Version": "2012-10-17",
  "Statement": [{
    "Sid": "DenyBigInstances",
    "Effect": "Deny",
    "Principal": { "AWS": "arn:aws:iam::222233334444:root" },
    "Action": "ec2:RunInstances",
    "Resource": "arn:aws:ec2:*:*:instance/*",
    "Condition": {
      "StringLike": { "ec2:InstanceType": ["*.24xlarge", "*.metal"] }
    }
  }]
}
```

### Options

- A) SCPs cannot contain `Condition` blocks
- B) `Effect: Deny` is not allowed in SCPs, only allow-lists
- C) SCPs do not support the `Principal` element — the policy implicitly applies to all principals in whatever accounts it is attached to
- D) The `Resource` in an SCP must always be exactly `"*"`

### Answer

C

### Why

An SCP's scope comes from *where it is attached* (root, OU, account), so the
grammar has no `Principal`/`NotPrincipal` — both are listed as unsupported
elements. `Condition`, `Resource`, and `NotResource` are supported in both
Allow and Deny statements, so this instance-type guardrail is otherwise
valid.

### Why not

- A) SCP statements support conditions — that's how region locks and
  instance-type limits work.
- B) Deny-list is the default SCP strategy (`FullAWSAccess` + targeted denies).
- D) SCPs accept specific resource ARNs (and `NotResource`) in both Allow
  and Deny statements.

## aws-cloud-L3-06-organizations-q10

```yaml
id: aws-cloud-L3-06-organizations-q10
format: order-steps
difficulty: 3
tags: [scp, setup, organizations]
source: https://docs.aws.amazon.com/organizations/latest/userguide/enable-policy-type.html
last-verified: 2026-09-26
status: verified
```

### Stem

Order the steps to put a custom guardrail SCP on an OU (accounts already
placed in it) in a fresh organization created for consolidated billing only.

### Steps

- A) Attach the SCP to the target OU
- B) Enable "all features" for the organization (SCPs are unavailable in consolidated-billing-only mode)
- C) Create the custom SCP
- D) Enable the SCP policy type on the organization root

### Answer

B, D, C, A

### Why

Consolidated-billing-only organizations can't use organization policies at
all, so all features comes first; "before you can create and attach a policy
to your organization, you must enable that policy type" on the root; only
then can the SCP be created and attached. The attach step is when
enforcement begins.

## aws-cloud-L3-06-organizations-q11

```yaml
id: aws-cloud-L3-06-organizations-q11
format: mcq
difficulty: 4
tags: [scp-inheritance, deny-precedence]
source: https://docs.aws.amazon.com/organizations/latest/userguide/orgs_manage_policies_scps_evaluation.html
last-verified: 2026-09-26
status: verified
```

### Stem

An SCP attached to a parent OU denies `redshift:*`. The child OU containing
account X attaches an SCP explicitly allowing `redshift:*`. What can
principals in account X (with admin IAM policies) do with Redshift?

### Options

- A) Everything — the closest (most specific) SCP wins
- B) Nothing — a deny at any level of the inheritance chain cannot be re-allowed further down
- C) Everything, but only via the CLI or SDK, since only the console evaluates and honors the parent OU's deny policy
- D) Read-only actions — conflicting SCPs degrade to read-only

### Answer

B

### Why

SCP evaluation walks every level from root to account, and the effective
ceiling is the intersection: an action must be allowed at *every* level and a
deny at *any* level is final. Child policies can only narrow further, never
re-open what a parent shut.

### Why not

- A) Imports DNS/routing "most specific wins" intuition; SCP inheritance has
  no specificity override.
- C) Console and CLI hit the same authorization layer.
- D) There is no read-only degradation mode in policy evaluation.

## aws-cloud-L3-06-organizations-q12

```yaml
id: aws-cloud-L3-06-organizations-q12
format: cloze-config
difficulty: 4
tags: [stacksets, service-managed, auto-deployment]
source: https://docs.aws.amazon.com/AWSCloudFormation/latest/TemplateReference/aws-properties-cloudformation-stackset-autodeployment.html
last-verified: 2026-09-26
status: verified
```

### Stem

This service-managed StackSet should automatically deploy its baseline stack
into any *new* account added to the target OU. Complete the setting.

### Config

```yaml
BaselineStackSet:
  Type: AWS::CloudFormation::StackSet
  Properties:
    StackSetName: account-baseline
    PermissionModel: SERVICE_MANAGED
    AutoDeployment:
      Enabled: ____
      RetainStacksOnAccountRemoval: false
    StackInstancesGroup:
      - DeploymentTargets:
          OrganizationalUnitIds: [ou-a1b2-example]
        Regions: [eu-west-1]
```

### Answer

`true`

### Why

With `PermissionModel: SERVICE_MANAGED` and `AutoDeployment.Enabled: true`,
CloudFormation (via Organizations trusted access) deploys stack instances into
accounts as they join the target OU and can remove them on departure — the
mechanism behind account-baseline automation and much of what Control Tower
does under the hood.

## aws-cloud-L3-06-organizations-q13

```yaml
id: aws-cloud-L3-06-organizations-q13
format: fill-blank
difficulty: 4
tags: [scp, root-user, condition-keys]
source: https://docs.aws.amazon.com/IAM/latest/UserGuide/reference_policies_condition-keys.html#condition-keys-principalarn
last-verified: 2026-09-26
status: verified
```

### Stem

Complete the condition key in this SCP that blocks member-account *root users*
from taking any action, while leaving IAM roles and users unaffected.

### Code

```json
{
  "Effect": "Deny",
  "Action": "*",
  "Resource": "*",
  "Condition": {
    "ArnLike": { "____": "arn:aws:iam::*:root" }
  }
}
```

### Answer

`aws:PrincipalArn`

### Why

`aws:PrincipalArn` identifies the caller; a member account's root user has the
ARN `arn:aws:iam::<account-id>:root`, so matching it with `ArnLike` (AWS
recommends ARN operators over string operators for ARNs) denies root-user
activity org-wide — a recommended guardrail because member root
credentials bypass IAM policies but *not* SCPs.
