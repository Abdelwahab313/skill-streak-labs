---
lesson: aws-cloud-L3-01-iam-policies
title: IAM policies deep dive
skill: aws-cloud
track: security-compliance
level: L3
status: verified
version-pin: "CLF-C02"
question-count: 13
updated: 2026-09-26
---

## aws-cloud-L3-01-iam-policies-q01

```yaml
id: aws-cloud-L3-01-iam-policies-q01
format: mcq
difficulty: 3
tags: [permissions-boundary, policy-evaluation]
source: https://docs.aws.amazon.com/IAM/latest/UserGuide/access_policies_boundaries.html
last-verified: 2026-09-26
status: verified
```

### Stem

An IAM user has an identity-based policy allowing `s3:GetObject` on all
resources, and a permissions boundary allowing only `ec2:*`. The user calls
`s3:GetObject` on a bucket in the same account (the bucket has no bucket
policy). What is the result?

### Options

- A) Denied — permissions boundaries deny everything until an administrator approves each action
- B) Denied — the action is outside the permissions boundary
- C) Allowed — the identity-based policy grants it
- D) Allowed — boundaries only restrict IAM write actions

### Answer

B

### Why

Effective permissions are the *intersection* of the identity-based policies
and the permissions boundary. An action allowed by the identity policy but
absent from the boundary falls to implicit deny — the boundary caps what the
identity policies can grant.

### Why not

- A) Imports an approval-workflow mental model; boundaries are static policy
  documents, not a review queue.
- C) Treats the identity policy as sufficient; ignores that a boundary is an
  upper bound the grant must also fall inside.
- D) Confuses permissions boundaries with their common *use case* (delegating
  IAM administration); the boundary mechanism applies to all actions.

## aws-cloud-L3-01-iam-policies-q02

```yaml
id: aws-cloud-L3-01-iam-policies-q02
format: mcq
difficulty: 3
tags: [resource-policy, same-account, policy-evaluation]
source: https://docs.aws.amazon.com/IAM/latest/UserGuide/reference_policies_evaluation-logic.html
last-verified: 2026-09-26
status: verified
```

### Stem

Within a single account, an IAM role has no identity-based policy statement
about bucket `logs-prod`, but the bucket policy explicitly allows that role
`s3:GetObject`. No deny statements or boundaries apply. What happens when the
role calls `s3:GetObject`?

### Options

- A) Denied — bucket policies can only restrict, not grant, access
- B) Denied — the identity-based policy must also allow the action
- C) Allowed — but only if the role's trust policy also names the bucket as a trusted resource, which is what binds the role to it
- D) Allowed — same-account permissions are the union of identity-based and resource-based policies

### Answer

D

### Why

For a request within one account, AWS evaluates identity-based and
resource-based policies together and allows the action if *either* grants it
(union), provided nothing explicitly denies it. Cross-account is where both
sides must allow.

### Why not

- A) Inverts the role of resource-based policies — they are granting policies,
  not just restriction layers.
- B) Applies the *cross-account* rule (both sides must allow) to a
  same-account request.
- C) Misuses the trust policy, which governs who can *assume* the role, not
  which resources it can reach.

## aws-cloud-L3-01-iam-policies-q03

```yaml
id: aws-cloud-L3-01-iam-policies-q03
format: mcq
difficulty: 3
tags: [cross-account, resource-policy]
source: https://docs.aws.amazon.com/IAM/latest/UserGuide/reference_policies_evaluation-logic-cross-account.html
last-verified: 2026-09-26
status: verified
```

### Stem

Account A's role needs to read objects from a bucket in account B. Account B's
bucket policy already allows the role `s3:GetObject`. What else is required for
the request to succeed?

### Options

- A) A VPC peering connection between the two accounts
- B) The bucket must be deleted and re-created with account A as the owning account, since S3 permissions can only flow from the owner
- C) The role's identity-based policy in account A must also allow the action on that bucket
- D) Nothing — the resource owner's grant is sufficient

### Answer

C

### Why

Cross-account access requires an allow on *both* sides: the trusted account
grants its principal permission via an identity-based policy, and the trusting
account grants access via the resource-based policy. Either side missing
results in implicit deny.

### Why not

- A) Confuses network connectivity with IAM authorization — S3 API calls need
  no VPC relationship.
- B) Object/bucket ownership transfer is not a thing you do for access;
  cross-account policies exist precisely to avoid it.
- D) Applies the same-account union rule across accounts, where evaluation is
  an intersection of the two accounts' grants.

## aws-cloud-L3-01-iam-policies-q04

```yaml
id: aws-cloud-L3-01-iam-policies-q04
format: fill-blank
difficulty: 3
tags: [policy-variables, s3]
source: https://docs.aws.amazon.com/IAM/latest/UserGuide/reference_policies_variables.html
last-verified: 2026-09-26
status: verified
```

### Stem

Complete this identity-based policy so each IAM user can access only their own
folder in the shared bucket. Fill the blank with the IAM policy variable.

### Code

```json
{
  "Version": "2012-10-17",
  "Statement": [{
    "Effect": "Allow",
    "Action": ["s3:GetObject", "s3:PutObject"],
    "Resource": "arn:aws:s3:::team-bucket/home/____/*"
  }]
}
```

### Answer

`${aws:username}` (accepted: `${aws:userid}` is a different variable and not
accepted; exact answer is `${aws:username}`)

### Why

IAM policy variables are substituted at evaluation time; `${aws:username}`
resolves to the friendly name of the requesting IAM user, which is the
standard pattern for per-user "home directory" prefixes. Note the `Version:
"2012-10-17"` element is required for variables to be interpreted.

## aws-cloud-L3-01-iam-policies-q05

```yaml
id: aws-cloud-L3-01-iam-policies-q05
format: debug-snippet
difficulty: 4
tags: [condition-keys, deny-statements, region-restriction]
source: https://docs.aws.amazon.com/IAM/latest/UserGuide/reference_policies_condition-keys.html
last-verified: 2026-09-26
status: verified
```

### Stem

This policy was written to block all activity outside `eu-west-1`, but users
report they can still create resources in other Regions — and are now blocked
in `eu-west-1` itself. What is wrong?

### Code

```json
{
  "Version": "2012-10-17",
  "Statement": [{
    "Sid": "RegionLock",
    "Effect": "Deny",
    "Action": "*",
    "Resource": "*",
    "Condition": {
      "StringEquals": { "aws:RequestedRegion": "eu-west-1" }
    }
  }]
}
```

### Options

- A) A `Deny` statement cannot use `Action: "*"`
- B) The condition operator is inverted — it should be `StringNotEquals`, so the deny applies to every Region except `eu-west-1`
- C) `aws:RequestedRegion` is not a valid condition key; use `ec2:Region`
- D) The policy is missing a matching `Allow` statement, so the deny never evaluates

### Answer

B

### Why

`StringEquals` makes the deny match only requests *to* `eu-west-1` — the exact
opposite of the intent. `StringNotEquals` denies every request whose target
Region is not `eu-west-1`. Deny-with-negated-condition is the standard
region-lock idiom (usually as an SCP, and usually excluding global services).

### Why not

- A) `Action: "*"` is legal in any statement; breadth is not a syntax error.
- C) `aws:RequestedRegion` is a valid global condition key; `ec2:Region` is
  the invented one.
- D) Deny statements evaluate independently; they never need a paired allow to
  take effect.

## aws-cloud-L3-01-iam-policies-q06

```yaml
id: aws-cloud-L3-01-iam-policies-q06
format: what-breaks
difficulty: 4
tags: [source-ip, deny-statements, service-integration]
source: https://docs.aws.amazon.com/IAM/latest/UserGuide/reference_policies_condition-keys.html#condition-keys-sourceip
last-verified: 2026-09-26
status: verified
```

### Stem

A security team attaches this policy to every IAM role in the account,
including roles used by EC2 workloads in private subnets. Which workload
breaks first?

### Scenario

```json
{
  "Effect": "Deny",
  "Action": "*",
  "Resource": "*",
  "Condition": {
    "NotIpAddress": { "aws:SourceIp": "203.0.113.0/24" }
  }
}
```

### Options

- A) Console logins from the office network
- B) CLI calls from laptops on the corporate VPN
- C) An EC2 workload reading S3 through a VPC gateway endpoint, whose requests carry no `aws:SourceIp` value
- D) IAM policy simulator evaluations, which have no source IP

### Answer

C

### Why

`aws:SourceIp` is in the request context "except when the requester uses a
VPC endpoint". When a key is absent, a negated operator such as
`NotIpAddress` evaluates to true, so the deny matches every VPC-endpoint
request. Requests AWS services make on your behalf through a public endpoint
keep the caller's `aws:SourceIp`; AWS still recommends an
`aws:ViaAWSService` exception on IP-based denies for service-made requests.

### Why not

- A) Office-network logins originate inside 203.0.113.0/24 and don't match
  the deny.
- B) VPN-routed CLI traffic egresses from the corporate range — that's the
  point of the VPN; it keeps working.
- D) The policy simulator doesn't execute real requests; nothing "breaks"
  there in production.

## aws-cloud-L3-01-iam-policies-q07

```yaml
id: aws-cloud-L3-01-iam-policies-q07
format: command-recall
difficulty: 3
tags: [sts, cli, assume-role]
source: https://docs.aws.amazon.com/cli/latest/reference/sts/assume-role.html
last-verified: 2026-09-26
status: verified
```

### Stem

Using the AWS CLI, request temporary credentials for the role
`arn:aws:iam::111122223333:role/Auditor`, naming the session `audit1`. What is
the command?

### Answer

`aws sts assume-role --role-arn arn:aws:iam::111122223333:role/Auditor --role-session-name audit1`
(accepted: the two options in either order)

### Why

`sts assume-role` is the STS operation behind role switching; `--role-arn` and
`--role-session-name` are both required parameters. The response contains
AccessKeyId, SecretAccessKey and SessionToken, valid for 1 hour unless
`--duration-seconds` is supplied (up to the role's configured maximum of 1–12
hours).

## aws-cloud-L3-01-iam-policies-q08

```yaml
id: aws-cloud-L3-01-iam-policies-q08
format: mcq
difficulty: 4
tags: [condition-keys, policy-evaluation]
source: https://docs.aws.amazon.com/IAM/latest/UserGuide/reference_policies_condition-logic-multiple-context-keys-or-values.html
last-verified: 2026-09-26
status: verified
```

### Stem

A single `Condition` block contains two different condition operators/keys,
and one of those keys lists three values. How does IAM combine them?

### Options

- A) Keys are ANDed together; multiple values for one key are ORed
- B) Everything in a Condition block is ANDed, including values of one key
- C) Keys are ORed together; multiple values for one key are ANDed
- D) Everything in a Condition block is ORed, and denies break ties

### Answer

A

### Why

Within one Condition block, every condition key must match (logical AND
across keys/operators), while a key with multiple values matches if *any*
value matches (logical OR within the key) — except with negated operators
like `StringNotEquals`, where the values combine as a logical NOR (the
request must differ from all listed values).

### Why not

- B) AND across values of one key would make lists like "allow these three
  VPCs" unsatisfiable for single-valued keys.
- C) Exactly inverted — this reading makes multi-key conditions far weaker
  than they are.
- D) "Denies break ties" garbles evaluation logic — deny precedence is about
  statements, not condition value matching.

## aws-cloud-L3-01-iam-policies-q09

```yaml
id: aws-cloud-L3-01-iam-policies-q09
format: cloze-config
difficulty: 3
tags: [trust-policy, roles, service-principal]
source: https://docs.aws.amazon.com/IAM/latest/UserGuide/id_roles_create_for-service.html
last-verified: 2026-09-26
status: verified
```

### Stem

This CloudFormation snippet defines a role EC2 instances can assume via an
instance profile. Fill in the missing STS action in the trust policy.

### Config

```yaml
InstanceRole:
  Type: AWS::IAM::Role
  Properties:
    AssumeRolePolicyDocument:
      Version: "2012-10-17"
      Statement:
        - Effect: Allow
          Principal:
            Service: ec2.amazonaws.com
          Action: ____
```

### Answer

`sts:AssumeRole`

### Why

A trust policy grants a principal (here the EC2 service principal) permission
to call `sts:AssumeRole` on this role. It is the only place where
`sts:AssumeRole` is granted *on* the role itself; without it the instance
profile cannot deliver credentials.

## aws-cloud-L3-01-iam-policies-q10

```yaml
id: aws-cloud-L3-01-iam-policies-q10
format: what-breaks
difficulty: 4
tags: [passrole, lambda, least-privilege]
source: https://docs.aws.amazon.com/IAM/latest/UserGuide/id_roles_use_passrole.html
last-verified: 2026-09-26
status: verified
```

### Stem

To tighten least privilege, an admin removes `iam:PassRole` from the CI/CD
pipeline's policy but keeps full `lambda:*` permissions. What breaks?

### Scenario

The pipeline's next deployment updates existing function code and also creates
one brand-new Lambda function with an execution role.

### Options

- A) Both operations fail, because `lambda:*` is evaluated only after `iam:*`
- B) The code update fails — every Lambda deployment re-passes the execution role
- C) Both operations succeed — `iam:PassRole` matters only when attaching instance profiles to EC2 instances, so Lambda deployments are unaffected by its removal
- D) Creating the new function fails — attaching an execution role to a function requires `iam:PassRole` on that role

### Answer

D

### Why

Configuring a service resource with a role (Lambda `CreateFunction`, ECS task
definitions, EC2 `RunInstances`…) requires the caller to hold `iam:PassRole`
for that role — it prevents privilege escalation by handing a powerful role to
a service you control. Updating only code (`UpdateFunctionCode`) passes no
role, so it still works.

### Why not

- A) There is no service-prefix evaluation ordering in IAM; all applicable
  statements are evaluated together.
- B) Overextends PassRole to every deployment; code-only updates don't touch
  the role configuration.
- C) PassRole applies to any service you hand a role to, not just EC2 — the
  misconception comes from PassRole being taught alongside instance profiles.

## aws-cloud-L3-01-iam-policies-q11

```yaml
id: aws-cloud-L3-01-iam-policies-q11
format: mcq
difficulty: 4
tags: [quotas, managed-policies]
source: https://docs.aws.amazon.com/IAM/latest/UserGuide/reference_iam-quotas.html
last-verified: 2026-09-26
status: verified
```

### Stem

A customer managed policy keeps growing as new statements are added. At what
size does IAM reject further edits?

### Options

- A) 6,144 characters, not counting whitespace
- B) 2,048 characters
- C) There is no size limit; only the number of attached policies is limited
- D) 10,240 characters, not counting whitespace

### Answer

A

### Why

Each customer managed policy is capped at 6,144 characters (whitespace
excluded) — a fixed limit, not adjustable via Service Quotas. Teams that hit
it split the document across several managed policies (default 20 attachable
per role).

### Why not

- B) 2,048 is the *user* inline-policy aggregate and the role trust-policy
  default — adjacent numbers people mix up.
- C) Wishful thinking; both the document size and attachment counts are
  limited.
- D) 10,240 is the aggregate inline-policy limit for a *role*, not the managed
  policy limit.

## aws-cloud-L3-01-iam-policies-q12

```yaml
id: aws-cloud-L3-01-iam-policies-q12
format: order-steps
difficulty: 4
tags: [policy-evaluation, scp, permissions-boundary]
source: https://docs.aws.amazon.com/IAM/latest/UserGuide/reference_policies_evaluation-logic_policy-eval-denyallow.html
last-verified: 2026-09-26
status: verified
```

### Stem

Order the stages AWS enforcement code walks through when evaluating a
same-account request, per the IAM policy evaluation flow.

### Steps

- A) Evaluate identity-based policies for an allow
- B) Check all applicable policies for an explicit deny
- C) Evaluate Organizations SCPs for an allow
- D) Evaluate resource-based policies for an allow
- E) Evaluate the permissions boundary, if one applies
- F) Evaluate session policies, if the principal is a session

### Answer

B, C, D, A, E, F

### Why

The documented flow checks denies first (an explicit deny anywhere ends
evaluation), then works outside-in through the "ceilings and grants": SCPs
(resource control policies, when present, are checked just before them),
resource-based policies (which can allow a session principal outright), then
identity-based policies, permissions boundary, and finally session policies.
The practical takeaway is that deny always wins and every applicable ceiling
must pass.

## aws-cloud-L3-01-iam-policies-q13

```yaml
id: aws-cloud-L3-01-iam-policies-q13
format: fill-blank
difficulty: 4
tags: [condition-keys, organizations, bucket-policy]
source: https://docs.aws.amazon.com/IAM/latest/UserGuide/reference_policies_condition-keys.html#condition-keys-principalorgid
last-verified: 2026-09-26
status: verified
```

### Stem

This bucket policy should allow reads from any principal in your AWS
Organization (id `o-a1b2c3d4e5`) without listing accounts one by one. Fill in
the global condition key.

### Code

```json
{
  "Version": "2012-10-17",
  "Statement": [{
    "Effect": "Allow",
    "Principal": "*",
    "Action": "s3:GetObject",
    "Resource": "arn:aws:s3:::org-shared/*",
    "Condition": {
      "StringEquals": { "____": "o-a1b2c3d4e5" }
    }
  }]
}
```

### Answer

`aws:PrincipalOrgID`

### Why

`aws:PrincipalOrgID` compares the organization id of the *requesting*
principal, so `Principal: "*"` plus this condition means "anyone in my org" —
far more maintainable than enumerating account ARNs, and new member accounts
are covered automatically.
