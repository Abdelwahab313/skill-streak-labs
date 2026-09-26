---
lesson: aws-cloud-L2-02-vpc-networking
title: VPC & networking basics
skill: aws-cloud
track: technology-services
level: L2
status: verified
version-pin: "CLF-C02"
question-count: 12
updated: 2026-09-26
---

## aws-cloud-L2-02-vpc-networking-q01

```yaml
id: aws-cloud-L2-02-vpc-networking-q01
format: mcq
difficulty: 2
tags: [subnets, availability-zones]
source: https://docs.aws.amazon.com/vpc/latest/userguide/configure-subnets.html
last-verified: 2026-09-26
status: verified
```

### Stem

What is the scope of a subnet within a VPC?

### Options

- A) A subnet can span two AZs if configured for high availability
- B) A subnet spans exactly one Availability Zone
- C) A subnet spans one AWS Region and can extend into a second
- D) A subnet spans all Availability Zones in the Region

### Answer

B

### Why

A VPC is regional, but each subnet lives entirely within a single AZ (or a
single Local Zone/Outpost). High availability comes from creating subnets in
multiple AZs and spreading resources across them, not from stretching one
subnet.

### Why not

- A) There is no multi-AZ subnet mode; HA is achieved with multiple subnets.
- C) VPCs themselves never leave their Region; cross-Region designs use
  peering or Transit Gateway.
- D) Describes the VPC's scope, not the subnet's — a common conflation.

## aws-cloud-L2-02-vpc-networking-q02

```yaml
id: aws-cloud-L2-02-vpc-networking-q02
format: mcq
difficulty: 2
tags: [internet-gateway, public-subnet, route-tables]
source: https://docs.aws.amazon.com/vpc/latest/userguide/VPC_Internet_Gateway.html
last-verified: 2026-09-26
status: verified
```

### Stem

What makes a subnet a "public subnet"?

### Options

- A) Its route table has a route to an internet gateway
- B) Its CIDR block comes from a publicly routable range
- C) It was created with the `--public` flag
- D) It contains at least one instance with a public IP

### Answer

A

### Why

"Public" is purely a routing property: a subnet whose route table sends
0.0.0.0/0 (or some destination) to an attached internet gateway is public.
Instances there additionally need a public or Elastic IP to actually be
reachable, but the subnet's classification comes from the route.

### Why not

- B) VPC subnets use private RFC 1918-style CIDRs regardless of publicness;
  address range does not determine routing.
- C) No such flag exists; subnets are not typed at creation.
- D) Instance addressing is a consequence people layer on top; a subnet with
  an IGW route and zero instances is still public.

## aws-cloud-L2-02-vpc-networking-q03

```yaml
id: aws-cloud-L2-02-vpc-networking-q03
format: mcq
difficulty: 3
tags: [security-groups, nacls, stateful]
source: https://docs.aws.amazon.com/vpc/latest/userguide/infrastructure-security.html
last-verified: 2026-09-26
status: verified
```

### Stem

A security group allows inbound TCP 443 and has no outbound rules at all.
A client connects to the instance on 443. What happens to the server's
response packets?

### Options

- A) The inbound connection itself fails because a security group must define at least one outbound rule before any of its rules become valid
- B) They are allowed — security groups are stateful, so return traffic for an allowed connection flows automatically
- C) They are dropped — outbound rules must explicitly allow the response
- D) They are allowed only if a network ACL also permits ephemeral ports

### Answer

B

### Why

Security groups track connection state: once inbound traffic is allowed,
responses to it leave regardless of outbound rules (and vice versa). This is
the core stateful/stateless contrast with network ACLs, which evaluate every
packet against the rule list independently.

### Why not

- A) Security groups with zero outbound rules are valid (they simply block
  new outbound connections).
- C) That is network ACL (stateless) behavior projected onto security groups.
- D) The stem asks about the security group; NACLs are a separate layer with
  a default-allow default, and their behavior does not change how the SG
  treats return traffic.

## aws-cloud-L2-02-vpc-networking-q04

```yaml
id: aws-cloud-L2-02-vpc-networking-q04
format: debug-snippet
difficulty: 3
tags: [nat-gateway, route-tables, private-subnet]
source: https://docs.aws.amazon.com/vpc/latest/userguide/vpc-nat-gateway.html
last-verified: 2026-09-26
status: verified
```

### Stem

Instances in a private subnet cannot reach the internet for package updates.
The NAT gateway exists and is healthy. Here are the relevant routes. What is
wrong?

### Code

```text
# NAT gateway nat-0a1b2c3d: subnet-private-a (10.0.2.0/24)
# Private subnet route table (subnet-private-a):
10.0.0.0/16    local
0.0.0.0/0      nat-0a1b2c3d
```

### Options

- A) The 10.0.0.0/16 local route and the 0.0.0.0/0 default route overlap, and the more specific local route wins, silently swallowing the internet-bound traffic
- B) NAT gateways only carry IPv6 traffic; IPv4 needs a NAT instance
- C) The NAT gateway was created in the private subnet; it must live in a public subnet with an IGW route
- D) The private route table needs an igw- route in addition to the NAT route

### Answer

C

### Why

A NAT gateway performs address translation, but its own egress still follows
its subnet's route table — placed in a subnet that routes 0.0.0.0/0 back to
itself, traffic loops and dies. The working pattern: NAT gateway in a public
subnet (IGW route), private subnets default-route to the NAT gateway.

### Why not

- A) More-specific routes winning over the default is exactly how routing is
  supposed to work; the local route only covers VPC-internal traffic.
- B) Backwards — NAT gateways are IPv4 NAT; IPv6 uses an egress-only internet
  gateway instead.
- D) Adding an IGW route to the private subnet would make it public and still
  wouldn't fix egress (instances lack public IPs).

## aws-cloud-L2-02-vpc-networking-q05

```yaml
id: aws-cloud-L2-02-vpc-networking-q05
format: cloze-config
difficulty: 3
tags: [security-groups, cloudformation, sg-references]
source: https://docs.aws.amazon.com/AWSCloudFormation/latest/TemplateReference/aws-resource-ec2-securitygroupingress.html
last-verified: 2026-09-26
status: verified
```

### Stem

This ingress rule should allow the app tier to accept PostgreSQL connections
*only from the web tier's security group*, not from a CIDR. Fill in the
property name.

### Config

```yaml
AppIngress:
  Type: AWS::EC2::SecurityGroupIngress
  Properties:
    GroupId: !Ref AppSecurityGroup
    IpProtocol: tcp
    FromPort: 5432
    ToPort: 5432
    ____: !Ref WebSecurityGroup
```

### Answer

`SourceSecurityGroupId`

### Why

Referencing a security group as the traffic source (`SourceSecurityGroupId`)
allows any instance carrying that group, surviving IP churn from autoscaling —
the idiomatic tier-to-tier pattern instead of brittle CIDR rules.

## aws-cloud-L2-02-vpc-networking-q06

```yaml
id: aws-cloud-L2-02-vpc-networking-q06
format: what-breaks
difficulty: 3
tags: [vpc-peering, transitive-routing]
source: https://docs.aws.amazon.com/vpc/latest/peering/invalid-peering-configurations.html
last-verified: 2026-09-26
status: verified
```

### Stem

Three VPCs are connected as A↔B and B↔C via VPC peering, with routes
configured on every side. The team assumes full mesh connectivity. Which
traffic fails?

### Scenario

An instance in VPC A tries to reach a service in VPC C "through" VPC B.

### Options

- A) All traffic fails until the three VPCs' CIDRs are made identical
- B) Nothing fails — routes exist on all sides, so A reaches C via B
- C) A-to-C traffic fails — VPC peering is non-transitive; packets cannot route through an intermediate VPC
- D) Only C-to-A replies fail, because peering is unidirectional

### Answer

C

### Why

Peering connects exactly two VPCs; the VPC router will not forward traffic
that arrives over one peering connection out through another (edge-to-edge
routing is unsupported). Full mesh needs an A↔C peering — or, at more than a
handful of VPCs, a Transit Gateway, which exists precisely to provide
transitive hub routing.

### Why not

- A) Backwards — peered VPCs must have *non-overlapping* CIDRs; identical
  ranges would prevent peering entirely.
- B) Route table entries cannot override the platform's non-transitivity —
  the packets are dropped at VPC B regardless.
- D) Peering connections carry traffic both ways once established; there is
  no unidirectional mode.

## aws-cloud-L2-02-vpc-networking-q07

```yaml
id: aws-cloud-L2-02-vpc-networking-q07
format: command-recall
difficulty: 3
tags: [cli, vpc-creation]
source: https://docs.aws.amazon.com/cli/latest/reference/ec2/create-vpc.html
last-verified: 2026-09-26
status: verified
```

### Stem

What AWS CLI command creates a VPC with the IPv4 CIDR block `10.0.0.0/16`?

### Answer

`aws ec2 create-vpc --cidr-block 10.0.0.0/16`

### Why

VPC operations live under the `ec2` service namespace in the CLI, and
`--cidr-block` sets the VPC's primary IPv4 range (the alternative is
allocating one from an IPAM pool). Everything else — subnets, gateways, route tables — is
created by separate calls.

## aws-cloud-L2-02-vpc-networking-q08

```yaml
id: aws-cloud-L2-02-vpc-networking-q08
format: fill-blank
difficulty: 3
tags: [vpc-endpoints, s3, private-connectivity]
source: https://docs.aws.amazon.com/vpc/latest/privatelink/vpc-endpoints-s3.html
last-verified: 2026-09-26
status: verified
```

### Stem

To let private-subnet instances reach S3 without a NAT gateway or public
internet, the team creates a VPC endpoint. S3 supports the endpoint type
that adds a prefix-list route to the subnet's route table at no hourly
charge. Fill in the endpoint type.

### Code

```bash
aws ec2 create-vpc-endpoint \
  --vpc-id vpc-0abc1234 \
  --service-name com.amazonaws.eu-west-1.s3 \
  --vpc-endpoint-type ____ \
  --route-table-ids rtb-0def5678
```

### Answer

`Gateway`

### Why

Gateway endpoints (S3 and DynamoDB only) work through route-table entries and
carry no hourly or data processing charge, unlike interface endpoints
(PrivateLink ENIs), which bill per-hour and per-GB. For in-VPC S3 access, the
gateway endpoint is the default choice; interface endpoints for S3 exist for
on-premises or cross-VPC access.

## aws-cloud-L2-02-vpc-networking-q09

```yaml
id: aws-cloud-L2-02-vpc-networking-q09
format: mcq
difficulty: 3
tags: [route53, dns]
source: https://docs.aws.amazon.com/Route53/latest/DeveloperGuide/Welcome.html
last-verified: 2026-09-26
status: verified
```

### Stem

Which service provides managed DNS on AWS — domain registration, hosted
zones, and routing policies such as latency-based and failover routing?

### Options

- A) Amazon Route 53
- B) Amazon CloudFront
- C) AWS Global Accelerator
- D) AWS Direct Connect

### Answer

A

### Why

Route 53 is AWS's DNS service: it registers domains, hosts public and private
zones, and answers queries with routing policies (simple, weighted,
latency-based, geolocation, failover) backed by health checks.

### Why not

- B) CloudFront is the CDN — it is often *pointed to* by DNS records but
  does not serve DNS.
- C) Global Accelerator gives static anycast IPs in front of endpoints; it
  routes packets, not DNS queries.
- D) Direct Connect is dedicated physical connectivity from on-premises to
  AWS — no DNS involvement.

## aws-cloud-L2-02-vpc-networking-q10

```yaml
id: aws-cloud-L2-02-vpc-networking-q10
format: mcq
difficulty: 3
tags: [direct-connect, vpn, hybrid-connectivity]
source: https://docs.aws.amazon.com/whitepapers/latest/aws-vpc-connectivity-options/network-to-amazon-vpc-connectivity-options.html
last-verified: 2026-09-26
status: verified
```

### Stem

A company needs on-premises-to-VPC connectivity with consistent network
performance that does not traverse the public internet. Which option meets
the requirement?

### Options

- A) VPC peering
- B) An internet gateway with Elastic IPs
- C) AWS Site-to-Site VPN
- D) AWS Direct Connect

### Answer

D

### Why

Direct Connect is a dedicated physical link into AWS, giving private
connectivity with predictable bandwidth and latency. Site-to-Site VPN is
encrypted but rides the public internet, so its performance varies with
internet conditions — the standard exam discriminator between the two.

### Why not

- A) Peering connects VPCs to each other, not corporate data centers to AWS.
- B) That is plain public-internet access — the opposite of the requirement.
- C) Meets "private tunnel" but not "does not traverse the public internet /
  consistent performance"; IPsec over internet inherits internet variance.

## aws-cloud-L2-02-vpc-networking-q11

```yaml
id: aws-cloud-L2-02-vpc-networking-q11
format: what-breaks
difficulty: 3
tags: [nacls, ephemeral-ports, stateless]
source: https://docs.aws.amazon.com/vpc/latest/userguide/custom-network-acl.html
last-verified: 2026-09-26
status: verified
```

### Stem

To "lock down" a public subnet, an engineer replaces the default network ACL
with one that allows inbound TCP 443 and denies everything else — including
all outbound traffic except TCP 443 outbound. Clients now report hanging
HTTPS connections. Why?

### Scenario

Inbound: allow TCP 443 from 0.0.0.0/0. Outbound: allow TCP 443 to 0.0.0.0/0,
deny the rest. Web server listens on 443.

### Options

- A) The NACL blocks the TCP handshake because SYN packets use port 0
- B) The deny rules override the allows because deny always wins in a NACL regardless of rule numbers
- C) NACLs cannot allow port 443; only security groups filter TLS
- D) Server responses go out to the clients' ephemeral ports, which the outbound rules deny — NACLs are stateless and don't track connections

### Answer

D

### Why

A client connects *to* port 443 *from* a high ephemeral port; the response
must leave the subnet destined for that ephemeral port. Stateless NACLs
evaluate that outbound packet against the rules and find only "allow to port
443", so replies are dropped. The client's OS picks the range (Windows Server
2008 and later use 49152–65535, many Linux kernels 32768–61000), so the
outbound rule must cover the ephemeral ports of every expected client.

### Why not

- A) SYN packets carry real source/destination ports; "port 0" is invented.
- B) NACL rules are evaluated in rule-number order, first match wins — deny
  has no global precedence (that's IAM logic bleeding in).
- C) NACLs filter any protocol/port; TLS is not special.

## aws-cloud-L2-02-vpc-networking-q12

```yaml
id: aws-cloud-L2-02-vpc-networking-q12
format: fill-blank
difficulty: 2
tags: [vpc-cidr, subnets, reserved-addresses]
source: https://docs.aws.amazon.com/vpc/latest/userguide/subnet-sizing.html
last-verified: 2026-09-26
status: verified
```

### Stem

In every subnet, AWS reserves the first four IP addresses and the last one.
For subnet `10.0.1.0/24`, complete the reserved-address list (one blank: the
number of usable host addresses that remain).

### Code

```text
10.0.1.0    network address        (reserved)
10.0.1.1    VPC router             (reserved)
10.0.1.2    DNS server             (reserved)
10.0.1.3    future use             (reserved)
10.0.1.255  broadcast (blocked)    (reserved)
usable addresses in this /24: ____
```

### Answer

`251` (256 − 5 reserved)

### Why

AWS reserves five addresses per subnet — network, router, DNS, future use,
and the broadcast address (VPCs don't support broadcast but still reserve
it). Capacity planning that assumes the classic 254 usable hosts in a /24
oversubscribes by three.
