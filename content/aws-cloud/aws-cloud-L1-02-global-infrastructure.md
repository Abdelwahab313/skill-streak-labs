---
lesson: aws-cloud-L1-02-global-infrastructure
title: Regions, AZs, edge
skill: aws-cloud
track: cloud-concepts
level: L1
status: verified
version-pin: "CLF-C02"
question-count: 12
updated: 2026-09-18
---

# Regions, AZs, edge

## aws-cloud-L1-02-global-infrastructure-q01

```yaml
id: aws-cloud-L1-02-global-infrastructure-q01
format: mcq
difficulty: 1
tags: [availability-zones, regions]
source: https://aws.amazon.com/about-aws/global-infrastructure/regions_az/
last-verified: 2026-09-18
status: verified
```

### Stem

What is an AWS Availability Zone?

### Options

- A) A single rack of servers inside a data center
- B) A geographic area containing several Regions
- C) One or more discrete data centers with redundant power, networking, and
  connectivity within a Region
- D) A globally distributed cache site, used by CloudFront, that delivers
  content from a point close to end users

### Answer

C

### Why

AWS defines an AZ as one or more discrete data centers with redundant power,
networking, and connectivity in an AWS Region; AZs in a Region are physically
separated by many kilometers but linked by high-bandwidth, low-latency
networking.

### Why not

- A) An AZ is at minimum a full data center, often several — far larger than
  a rack.
- B) Inverts the hierarchy: Regions contain AZs, not the other way around.
- D) Describes an edge location (CloudFront), which is separate from the
  Region/AZ hierarchy.

## aws-cloud-L1-02-global-infrastructure-q02

```yaml
id: aws-cloud-L1-02-global-infrastructure-q02
format: mcq
difficulty: 2
tags: [regions, availability-zones]
source: https://aws.amazon.com/about-aws/global-infrastructure/regions_az/
last-verified: 2026-09-18
status: verified
```

### Stem

How many isolated Availability Zones does an AWS Region contain at minimum?

### Options

- A) One
- B) Three
- C) Five
- D) Two — a primary plus a backup

### Answer

B

### Why

AWS states every Region consists of a minimum of three isolated, physically
separate AZs — enough to run quorum-based systems and survive the loss of one
zone while retaining redundancy.

### Why not

- A) A one-AZ Region could not offer any in-Region fault isolation; no AWS
  Region is built this way.
- C) Some Regions do have five or more AZs (us-east-1 has six), but that is
  not the minimum.
- D) Two is the intuitive "primary + backup" guess; AWS's floor is three
  (some older Regions expose fewer AZs to newer accounts, but the Region
  itself has at least three).

## aws-cloud-L1-02-global-infrastructure-q03

```yaml
id: aws-cloud-L1-02-global-infrastructure-q03
format: mcq
difficulty: 2
tags: [wavelength, edge]
source: https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/using-regions-availability-zones.html
last-verified: 2026-09-18
status: verified
```

### Stem

A mobile gaming company needs single-digit-millisecond latency between its
game servers and players' 5G phones, by running compute inside telecom
carriers' networks. Which AWS infrastructure option is built for this?

### Options

- A) AWS Outposts
- B) CloudFront edge locations
- C) Local Zones
- D) Wavelength Zones

### Answer

D

### Why

Wavelength deploys standard AWS compute and storage at the edge of
telecommunication carriers' 5G networks, so traffic from 5G devices reaches
the application without leaving the carrier network — the ultra-low-latency
mobile case.

### Why not

- A) Outposts brings AWS to *your* premises — customer data centers, not
  carrier networks.
- B) Edge locations cache and deliver content (CloudFront); they don't run
  your EC2 game servers.
- C) Local Zones put AWS services near metro areas for latency-sensitive
  apps, but sit on AWS's own network, not inside a carrier's 5G network.

## aws-cloud-L1-02-global-infrastructure-q04

```yaml
id: aws-cloud-L1-02-global-infrastructure-q04
format: mcq
difficulty: 2
tags: [local-zones, latency]
source: https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/using-regions-availability-zones.html
last-verified: 2026-09-18
status: verified
```

### Stem

A media studio in Los Angeles needs low-latency access to EC2 and EBS for
real-time editing workstations, but the nearest full Region is hundreds of
miles away. Which infrastructure option places AWS compute and storage in the
studio's metro area as an extension of a Region?

### Options

- A) An additional Availability Zone, commissioned for the studio's metro area
- B) A Local Zone (e.g., us-west-2-lax-1)
- C) A CloudFront edge location
- D) A Wavelength Zone

### Answer

B

### Why

A Local Zone is an extension of an AWS Region placed in geographic proximity
to users, with its own internet connections and Direct Connect support —
built exactly for latency-sensitive workloads like real-time media in metros
without a full Region.

### Why not

- A) Customers cannot commission AZs; AZs exist only where AWS builds the
  Region.
- C) Edge locations serve cached content delivery, not EC2/EBS workloads.
- D) Wavelength targets 5G mobile devices via carrier networks, not
  fixed studio workstations.

## aws-cloud-L1-02-global-infrastructure-q05

```yaml
id: aws-cloud-L1-02-global-infrastructure-q05
format: mcq
difficulty: 2
tags: [outposts, hybrid]
source: https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/using-regions-availability-zones.html
last-verified: 2026-09-18
status: verified
```

### Stem

A bank must keep certain workloads physically inside its own data center for
data-processing rules, but wants to run them with native AWS services, APIs,
and tools, managed by AWS. Which offering fits?

### Options

- A) A private VPC subnet
- B) A Local Zone
- C) AWS Direct Connect
- D) AWS Outposts

### Answer

D

### Why

Outposts is a fully managed pool of AWS compute and storage capacity deployed
at the customer's site, operated and monitored by AWS as part of a Region —
native AWS on-premises.

### Why not

- A) A private subnet is a network construct inside an AWS Region; the
  workload still runs in AWS's data centers.
- B) Local Zones are AWS-operated facilities in metro areas — the hardware is
  not in the customer's building.
- C) Direct Connect is a dedicated network link to AWS; it moves traffic, not
  AWS hardware, to your premises.

## aws-cloud-L1-02-global-infrastructure-q06

```yaml
id: aws-cloud-L1-02-global-infrastructure-q06
format: what-breaks
difficulty: 2
tags: [availability-zones, high-availability]
source: https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/using-regions-availability-zones.html
last-verified: 2026-09-18
status: verified
```

### Scenario

All of an application's EC2 instances run in a single Availability Zone.
That AZ suffers a power event.

### Stem

What happens to the application?

### Options

- A) It goes fully down — every instance is in the affected location, and
  none are moved elsewhere automatically
- B) Only about half the instances fail, because AWS transparently spreads
  each AZ's launched capacity across multiple independent data centers
  behind the scenes
- C) The whole Region fails, since AZs share power infrastructure
- D) AWS live-migrates the instances to a healthy AZ within minutes

### Answer

A

### Why

AWS's own guidance: if you host all instances in a single location affected
by a failure, none of your instances are available. AZ redundancy is a
design decision the customer makes by launching in multiple AZs — it is not
applied for you.

### Why not

- B) Instances launch into the AZ (subnet) you chose; AWS doesn't secretly
  spread a single-AZ deployment.
- C) AZs are isolated precisely so one zone's power event does not cascade
  Region-wide.
- D) There is no automatic cross-AZ live migration of EC2 instances during an
  AZ failure; recovery is your architecture's job (ASGs spanning AZs, etc.).

## aws-cloud-L1-02-global-infrastructure-q07

```yaml
id: aws-cloud-L1-02-global-infrastructure-q07
format: what-breaks
difficulty: 1
tags: [regions, region-isolation]
source: https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/using-regions-availability-zones.html
last-verified: 2026-09-18
status: verified
```

### Scenario

An engineer launches EC2 instances in us-east-1, then switches the console's
Region selector to eu-west-1 and finds the instance list empty.

### Stem

What explains the "missing" instances?

### Options

- A) The instances were terminated by the Region switch
- B) Cross-Region replication is still in progress and they will appear soon
- C) Resources are Region-scoped; the console shows only resources in the
  selected Region, and nothing is replicated across Regions automatically
- D) The engineer's IAM permissions do not extend to Europe

### Answer

C

### Why

Regions are designed to be isolated from each other; when you view resources
you see only those tied to the specified Region, and AWS does not
automatically replicate resources across Regions.

### Why not

- A) The Region selector is a view filter, not an action; nothing is changed
  by switching.
- B) Assumes automatic replication exists — the exact misconception the
  isolation model rules out.
- D) IAM is global; permissions are not granted per-Region by default (and a
  permissions failure would be an error, not an empty list).

## aws-cloud-L1-02-global-infrastructure-q08

```yaml
id: aws-cloud-L1-02-global-infrastructure-q08
format: what-breaks
difficulty: 2
tags: [edge-locations, cloudfront, latency]
source: https://aws.amazon.com/about-aws/global-infrastructure/regions_az/
last-verified: 2026-09-18
status: verified
```

### Scenario

A team removes CloudFront and serves its static assets directly from an S3
bucket in us-east-1 to users worldwide.

### Stem

What degrades for users in, say, Sydney?

### Options

- A) Every asset request now travels to the US origin instead of being served
  from a nearby edge location, so page-load latency rises
- B) Nothing — S3 automatically serves each user from the nearest Region
- C) Downloads become free of data-transfer charges, at the same speed
- D) Assets stop loading outside North America

### Answer

A

### Why

CloudFront's job is to cache and deliver content from edge locations close to
users; without it, every request pays the round-trip to the origin Region.
The bucket keeps working — the loss is proximity, not availability.

### Why not

- B) A bucket lives in one Region; S3 does not replicate or anycast your
  objects across Regions on its own.
- C) Data transfer out from S3 to the internet is still billed, and speed
  gets worse, not equal.
- D) S3 is reachable over the public internet globally; distance adds
  latency, not a hard block.

## aws-cloud-L1-02-global-infrastructure-q09

```yaml
id: aws-cloud-L1-02-global-infrastructure-q09
format: command-recall
difficulty: 2
tags: [cli, regions]
source: https://docs.aws.amazon.com/cli/latest/reference/ec2/describe-regions.html
last-verified: 2026-09-18
status: verified
```

### Stem

Which AWS CLI command lists the Regions that are enabled for your account?

### Answer

`aws ec2 describe-regions` (accepted: with `--all-regions` to include Regions
disabled by default)

### Why

`describe-regions` returns the Regions enabled for the calling account; the
`--all-regions` flag widens it to every Region including opt-in Regions not
yet enabled. Newer Regions (post March 2019) must be explicitly enabled
before they appear without the flag.

## aws-cloud-L1-02-global-infrastructure-q10

```yaml
id: aws-cloud-L1-02-global-infrastructure-q10
format: fill-blank
difficulty: 1
tags: [regions, region-codes, cli]
source: https://docs.aws.amazon.com/global-infrastructure/latest/regions/aws-regions.html
last-verified: 2026-09-18
status: verified
```

### Stem

Set the CLI's default Region to the Region located in Frankfurt, Germany.

### Code

```bash
aws configure set region ____
```

### Answer

`eu-central-1`

### Why

Frankfurt is Europe (Central) — code `eu-central-1`. Region codes follow
`<geo>-<location>-<number>`; Europe's other codes are directional
(`eu-west-1` Ireland, `eu-west-2` London, `eu-north-1` Stockholm), so
Frankfurt's "central" is the anchor to remember.

## aws-cloud-L1-02-global-infrastructure-q11

```yaml
id: aws-cloud-L1-02-global-infrastructure-q11
format: fill-blank
difficulty: 2
tags: [availability-zones, cli]
source: https://docs.aws.amazon.com/cli/latest/reference/ec2/describe-availability-zones.html
last-verified: 2026-09-18
status: verified
```

### Stem

List the Availability Zones available to your account in eu-west-1. Complete
the command.

### Code

```bash
aws ec2 describe-____ --region eu-west-1
```

### Answer

`availability-zones`

### Why

`aws ec2 describe-availability-zones` is the sibling of `describe-regions`:
one enumerates Regions for the account, the other enumerates the zones inside
the Region you point it at — the standard first check before spreading a
workload across AZs.

## aws-cloud-L1-02-global-infrastructure-q12

```yaml
id: aws-cloud-L1-02-global-infrastructure-q12
format: order-steps
difficulty: 2
tags: [local-zones, subnets]
source: https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/using-regions-availability-zones.html
last-verified: 2026-09-18
status: verified
```

### Stem

Order the steps to run an EC2 instance in an AWS Local Zone.

### Steps

- A) Create a subnet in the Local Zone
- B) Enable (opt in to) the Local Zone for the account
- C) Launch the instance, specifying the Local Zone subnet
- D) Allocate a public IP address from the zone's network border group so the
  instance can serve local users

### Answer

B, A, C, D

### Why

Local Zones are opt-in: you must first enable the zone, then extend your VPC
into it by creating a subnet there, then launch instances into that subnet;
public addressing comes from the zone's own network border group, since its
IPs are advertised locally rather than from the parent Region.
