---
lesson: aws-cloud-L4-02-network-security
title: Network security deep dive
skill: aws-cloud
track: security-compliance
level: L4
status: verified
version-pin: "CLF-C02"
question-count: 12
updated: 2026-09-26
---

## aws-cloud-L4-02-network-security-q01

```yaml
id: aws-cloud-L4-02-network-security-q01
format: mcq
difficulty: 4
tags: [security-groups, connection-tracking]
source: https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/security-group-connection-tracking.html
last-verified: 2026-09-26
status: verified
```

### Stem

An engineer tightens a security group, removing a broad outbound allow
while an instance holds long-lived established TCP connections that the
removed rule permitted. The group's inbound rules are narrow, so these flows
are tracked. What happens to those existing connections?

### Options

- A) Connections continue only if the subnet's NACL also allows them — once the security group rule is gone, the network ACL layer becomes the deciding filter for the established flows
- B) Tracked connections continue to flow until they close or idle out — security group rule removal does not immediately cut established, tracked flows
- C) All matching connections are reset instantly with TCP RST
- D) The instance must be rebooted for any rule change to apply

### Answer

B

### Why

Security groups use connection tracking: flows in the tracking table keep
flowing after the permitting rule is removed, ending only when the
connection terminates or idles out (untracked flows — those allowed by
broad 0.0.0.0/0 rules in both directions — do stop immediately). This
surprises responders using SG changes for containment: an attacker's
established session may survive the "lockdown".

### Why not

- A) NACLs are a separate stateless layer; they don't govern SG tracking
  behavior.
- C) No RST is generated; AWS silently stops *new* flows, not tracked ones.
- D) SG changes apply within seconds without reboot — for new flows.

## aws-cloud-L4-02-network-security-q02

```yaml
id: aws-cloud-L4-02-network-security-q02
format: debug-snippet
difficulty: 4
tags: [nacl, rule-ordering, stateless]
source: https://docs.aws.amazon.com/vpc/latest/userguide/nacl-rules.html
last-verified: 2026-09-26
status: verified
```

### Stem

This NACL was meant to block a hostile scanner at 198.51.100.7 while
keeping the subnet's web traffic working. The scanner still gets through.
Why?

### Code

```text
Inbound rules (network ACL):
Rule #  Type    Protocol  Port   Source            Allow/Deny
100     HTTPS   TCP       443    0.0.0.0/0         ALLOW
200     ALL     ALL       ALL    198.51.100.7/32   DENY
*       ALL     ALL       ALL    0.0.0.0/0         DENY
```

### Options

- A) /32 sources are not valid in NACL rules
- B) The default deny (*) overrides rule 100 for all traffic
- C) Rule 100 matches the scanner's HTTPS probes first — NACLs evaluate in rule-number order and stop at the first match, so the deny at 200 is never reached for port 443
- D) Deny rules require setting the separate "priority weight" field below the allow's weight — the rule number alone controls display order, not evaluation, so the deny never took precedence

### Answer

C

### Why

NACL evaluation is strictly ascending by rule number, first match wins: the
scanner's 443 traffic hits the broad allow at 100 and evaluation ends.
Specific denies must carry lower numbers than the general allows they
override (deny at 90, allow at 100) — the reverse of "most specific wins"
intuitions from routing.

### Why not

- A) Host-level /32 CIDRs are standard in NACL rules.
- B) The `*` catch-all evaluates only after all numbered rules fail to
  match.
- D) There is no separate priority field; the rule number is the priority.

## aws-cloud-L4-02-network-security-q03

```yaml
id: aws-cloud-L4-02-network-security-q03
format: mcq
difficulty: 4
tags: [vpc-flow-logs, forensics, limitations]
source: https://docs.aws.amazon.com/vpc/latest/userguide/flow-logs.html
last-verified: 2026-09-26
status: verified
```

### Stem

During an investigation, an analyst needs the *contents* of suspicious
packets exchanged with a known-bad IP. The team has VPC Flow Logs enabled.
What do flow logs actually provide for this?

### Options

- A) Only flow metadata — addresses, ports, protocol, packet/byte counts, timestamps, action — never payloads; packet contents require Traffic Mirroring or a host-level capture
- B) Application-layer request logs, one entry per HTTP request
- C) Full packet captures, downloadable per flow from CloudWatch
- D) Payloads for unencrypted protocols, metadata for TLS

### Answer

A

### Why

Flow logs are aggregated 5-tuple records over a capture window — enough for
"did we talk to that IP, how much, was it accepted or rejected", not for
what was said. Deep inspection requires VPC Traffic Mirroring (copying
packets from an ENI to an appliance), GWLB-routed inline inspection, or an
agent on the host.

### Why not

- B) One flow record aggregates many requests; HTTP-level logging lives in
  ALB access logs or the application.
- C) No AWS-native flow-to-pcap facility exists in flow logs.
- D) Payload capture doesn't vary by protocol; there is simply none.

## aws-cloud-L4-02-network-security-q04

```yaml
id: aws-cloud-L4-02-network-security-q04
format: fill-blank
difficulty: 4
tags: [vpc-flow-logs, rejected-traffic, analysis]
source: https://docs.aws.amazon.com/vpc/latest/userguide/flow-log-records.html
last-verified: 2026-09-26
status: verified
```

### Stem

This flow log record shows a blocked inbound probe. Fill in the value of
the action field that indicates security groups or NACLs dropped it.

### Code

```text
2 111122223333 eni-0a1b2c3d 198.51.100.7 10.0.1.24 54321 22 6 1 40 1695100000 1695100060 ____ OK
```

### Answer

`REJECT`

### Why

The action field is `ACCEPT` or `REJECT`; REJECT means security groups or
network ACLs refused the traffic. Spikes of REJECTs on unusual ports are
the cheapest scanning/beaconing signal in AWS — filterable in Logs
Insights or Athena without any extra tooling.

## aws-cloud-L4-02-network-security-q05

```yaml
id: aws-cloud-L4-02-network-security-q05
format: mcq
difficulty: 4
tags: [network-firewall, egress-filtering, architecture]
source: https://docs.aws.amazon.com/network-firewall/latest/developerguide/what-is-aws-network-firewall.html
last-verified: 2026-09-26
status: verified
```

### Stem

A regulated workload must allow egress only to an approved list of external
*domains* (not IPs), with stateful inspection and Suricata-compatible rules,
enforced in the VPC's network path. Which service does this natively?

### Options

- A) Security groups with FQDN entries
- B) Route 53 Resolver DNS Firewall alone
- C) AWS Network Firewall
- D) AWS WAF attached to a NAT gateway

### Answer

C

### Why

Network Firewall is the managed in-line VPC firewall: stateful rule groups
support domain allowlisting (TLS SNI/HTTP host based), Suricata IPS rules,
and it deploys via firewall endpoints that route tables steer traffic
through — the standard centralized-egress inspection design.

### Why not

- A) Security groups accept CIDRs and prefix lists, never FQDNs (the
  managed-prefix-list workaround covers AWS services, not arbitrary
  domains).
- B) DNS Firewall blocks *resolution* of bad domains — valuable, but it
  cannot stop traffic to raw IPs or non-DNS exfiltration; it complements
  rather than replaces path enforcement.
- D) WAF attaches to CloudFront/ALB/API Gateway *inbound*; nothing attaches
  WAF to a NAT gateway.

## aws-cloud-L4-02-network-security-q06

```yaml
id: aws-cloud-L4-02-network-security-q06
format: what-breaks
difficulty: 4
tags: [vpc-endpoints, endpoint-policies, exfiltration]
source: https://docs.aws.amazon.com/vpc/latest/privatelink/vpc-endpoints-access.html
last-verified: 2026-09-26
status: verified
```

### Stem

To keep S3 traffic private, a team adds a gateway endpoint with the default
endpoint policy (full access) and blocks internet egress. They declare S3
exfiltration solved. An attacker compromises an instance. What exfiltration
path remains wide open?

### Scenario

Instance role has broad S3 permissions; endpoint policy is `"Action": "*",
"Resource": "*"` (default); attacker controls their own AWS account with
their own bucket.

### Options

- A) None — a gateway endpoint's route only resolves to buckets owned by the VPC's own account, so requests toward any external account's bucket fall back to the blocked internet path and die
- B) The attacker can read but not write via a gateway endpoint
- C) Only DNS tunneling remains; S3 paths are closed
- D) Uploading data through the same endpoint to a bucket in the *attacker's* account — the default endpoint policy allows requests to any bucket in any account

### Answer

D

### Why

A VPC endpoint is a *network path* to all of S3, and the default policy
constrains nothing. Egress control requires an endpoint policy restricting
`aws:ResourceAccount`/specific bucket ARNs (and, symmetrically, bucket
policies requiring `aws:sourceVpce`). "Private path" without a scoped
endpoint policy is a private path for the attacker too.

### Why not

- A) Gateway endpoints serve the whole S3 service in the Region, any
  account's buckets, subject only to IAM and the endpoint policy.
- B) Endpoints don't distinguish read from write; the IAM and endpoint
  policies do — and here both allow it.
- C) The S3 path is exactly what remains open; DNS tunneling is the slower
  fallback.

## aws-cloud-L4-02-network-security-q07

```yaml
id: aws-cloud-L4-02-network-security-q07
format: cloze-config
difficulty: 4
tags: [s3, bucket-policy, vpce-condition]
source: https://docs.aws.amazon.com/AmazonS3/latest/userguide/example-bucket-policies-vpc-endpoint.html
last-verified: 2026-09-26
status: verified
```

### Stem

The data-lake bucket must refuse requests that do not arrive through the
company's VPC endpoint. Fill in the condition key.

### Config

```json
{
  "Version": "2012-10-17",
  "Statement": [{
    "Sid": "DenyOffPathAccess",
    "Effect": "Deny",
    "Principal": "*",
    "Action": "s3:*",
    "Resource": ["arn:aws:s3:::datalake-prod", "arn:aws:s3:::datalake-prod/*"],
    "Condition": {
      "StringNotEquals": { "____": "vpce-0f1e2d3c4b5a6978" }
    }
  }]
}
```

### Answer

`aws:sourceVpce` (accepted: `aws:SourceVpce` — condition keys are
case-insensitive)

### Why

`aws:sourceVpce` pins the network path from the *resource* side: any
request not traversing the named endpoint — console, attacker's laptop,
another VPC — is denied regardless of IAM permissions. Combined with a
scoped endpoint policy it closes both directions of the S3 exfiltration
problem. Caution: this deny also locks out console access and AWS services
not using the endpoint; break-glass exclusions need designing in.

## aws-cloud-L4-02-network-security-q08

```yaml
id: aws-cloud-L4-02-network-security-q08
format: mcq
difficulty: 4
tags: [session-manager, bastion, access]
source: https://docs.aws.amazon.com/systems-manager/latest/userguide/session-manager.html
last-verified: 2026-09-26
status: verified
```

### Stem

A security review demands shell access to private instances with: no
inbound ports open anywhere, no SSH keys to manage, per-command audit
logging, and IAM-based access control. Which access pattern satisfies all
four?

### Options

- A) SSM Session Manager (agent connects outbound to the SSM service; sessions logged to CloudWatch/S3)
- B) A hardened bastion host in a public subnet, with automated SSH key rotation and strict source-CIDR restrictions on its inbound rule
- C) A site-to-site VPN with direct SSH to instance private IPs
- D) EC2 Instance Connect over port 22 restricted to office CIDRs

### Answer

A

### Why

Session Manager inverts the connection: the SSM agent dials out to the
service endpoints (via VPC endpoints for fully private setups), so no
inbound rule exists to attack; IAM policies gate who can start sessions to
which instances; session content can be logged and even KMS-encrypted.
Bastions, keys, and port 22 all disappear.

### Why not

- B) A bastion is an inbound port and a standing credential-bearing target
  — the pattern the requirements are written to eliminate.
- C) VPN plus SSH keeps key management and produces no per-session command
  audit trail.
- D) Instance Connect still opens port 22 and manages ephemeral keys; audit
  is connection-level, not session-content.

## aws-cloud-L4-02-network-security-q09

```yaml
id: aws-cloud-L4-02-network-security-q09
format: command-recall
difficulty: 4
tags: [vpc-flow-logs, cli, enablement]
source: https://docs.aws.amazon.com/cli/latest/reference/ec2/create-flow-logs.html
last-verified: 2026-09-26
status: verified
```

### Stem

Enable flow logs for VPC `vpc-0abc1234`, capturing only rejected traffic,
delivered to the CloudWatch Logs group `vpc-rejects` using role
`arn:aws:iam::111122223333:role/flowlogs`. What is the CLI command?

### Answer

`aws ec2 create-flow-logs --resource-type VPC --resource-ids vpc-0abc1234 --traffic-type REJECT --log-group-name vpc-rejects --deliver-logs-permission-arn arn:aws:iam::111122223333:role/flowlogs`
(accepted: flags in any order; `--log-destination-type cloud-watch-logs`
stated explicitly, since it is the default)

### Why

`--traffic-type` takes `ACCEPT`, `REJECT`, or `ALL`; REJECT-only capture is
the cheap security-signal configuration (blocked probes without the bulk of
healthy traffic). Flow logs can target a VPC, subnet, or individual ENI via
`--resource-type`.

## aws-cloud-L4-02-network-security-q10

```yaml
id: aws-cloud-L4-02-network-security-q10
format: what-breaks
difficulty: 5
tags: [security-groups, referenced-groups, sg-sprawl]
source: https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/security-group-rules.html
last-verified: 2026-09-26
status: verified
```

### Stem

A platform team lets application teams self-manage security groups. Over
three years: 400 groups, chains of group-references (sg-A allows sg-B,
which allows sg-C…), and a shared `legacy-common` group attached to 200
instances "because things break without it." A new compliance rule requires
demonstrating exactly which systems can reach the payments database. What
breaks in practice?

### Scenario

The payments DB's group allows inbound 5432 from `legacy-common` (200
attachments, membership changing daily via ASGs) and from three other
referenced groups.

### Options

- A) The audit fails only because NACLs, not security groups, define reachability
- B) AWS blocks new attachments once a group exceeds 100 instances, so the problem self-limits
- C) Nothing — security group rules are declarative, so the console answers reachability directly
- D) The reachability question becomes practically unanswerable by inspection — group references make effective access a function of dynamic membership, so the audit needs tooling (VPC Reachability Analyzer / Network Access Analyzer) and then a deliberate decomposition of the shared group

### Answer

D

### Why

SG references are indirection: "who can reach the DB" equals "who is in
these groups right now", which for a 200-attachment catch-all group is a
moving set with no owner. This is how least-privilege decays into
can't-reason-about-it; the recovery path is analysis tooling to establish
current truth, then splitting shared groups along actual flows — the
lesson being that group hygiene is an architectural control, not
housekeeping.

### Why not

- A) Security groups are precisely the instance-level reachability
  control; NACLs are the subnet layer.
- B) No such attachment cap exists (limits are on rules per group and
  groups per ENI).
- C) The console shows rules, not effective membership over time, and says
  nothing about chained references' aggregate effect.

## aws-cloud-L4-02-network-security-q11

```yaml
id: aws-cloud-L4-02-network-security-q11
format: mcq
difficulty: 4
tags: [reachability-analyzer, verification, tooling]
source: https://docs.aws.amazon.com/vpc/latest/reachability/what-is-reachability-analyzer.html
last-verified: 2026-09-26
status: verified
```

### Stem

Before an audit, an engineer must *prove* whether a path exists from a
specific ENI to the database ENI on port 5432 — accounting for security
groups, NACLs, route tables, and middleboxes, without sending a single
packet. Which tool does this?

### Options

- A) `traceroute` from the source instance
- B) VPC Reachability Analyzer — static configuration analysis of the path between two endpoints
- C) AWS Config's compliance dashboard, which aggregates every rule evaluation relevant to the two ENIs' network path
- D) VPC Flow Logs filtered on port 5432

### Answer

B

### Why

Reachability Analyzer evaluates the configuration graph (SGs, NACLs,
routes, peering, TGW, firewall endpoints) and returns reachable/not with
the exact hop-by-hop path or the specific component blocking it — proof by
static analysis, no traffic needed, which also means it works for paths
that *should* be blocked.

### Why not

- A) traceroute needs the path to exist and ICMP to be permitted, and
  explains nothing about *why* something is blocked.
- C) Config evaluates resources against rules individually; it does not
  compose path analysis.
- D) Flow logs show only traffic that actually occurred — absence of flows
  is not proof of unreachability.

## aws-cloud-L4-02-network-security-q12

```yaml
id: aws-cloud-L4-02-network-security-q12
format: fill-blank
difficulty: 4
tags: [dns-firewall, exfiltration, route53-resolver]
source: https://docs.aws.amazon.com/Route53/latest/DeveloperGuide/resolver-dns-firewall.html
last-verified: 2026-09-26
status: verified
```

### Stem

To block resolution of known-bad and newly observed domains for all VPC
workloads, the team configures the VPC-level DNS security control. Fill in
the service feature name.

### Code

```text
control: block malware C2 / exfil domains at the resolver
service: Route 53 Resolver ____ 
config:  rule groups (BLOCK/ALERT/ALLOW) + AWS managed domain lists,
         associated to each VPC
```

### Answer

`DNS Firewall`

### Why

Route 53 Resolver DNS Firewall filters queries leaving the VPC through the
Resolver: rule groups match domain lists (custom or AWS-managed, e.g.
malware and botnet lists) with block/alert actions. It is the DNS layer of
egress defense — cheap and broad, but must be paired with path controls
(q05) since traffic to raw IPs never asks the resolver.
