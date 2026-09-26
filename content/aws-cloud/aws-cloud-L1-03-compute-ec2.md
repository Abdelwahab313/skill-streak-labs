---
lesson: aws-cloud-L1-03-compute-ec2
title: Core compute: EC2
skill: aws-cloud
track: technology-services
level: L1
status: verified
version-pin: "CLF-C02"
question-count: 12
updated: 2026-09-18
---

# Core compute: EC2

## aws-cloud-L1-03-compute-ec2-q01

```yaml
id: aws-cloud-L1-03-compute-ec2-q01
format: mcq
difficulty: 1
tags: [spot-instances, purchasing-options]
source: https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/instance-purchasing-options.html
last-verified: 2026-09-18
status: verified
```

### Stem

A nightly batch-processing job can run at any time and tolerates being
interrupted and restarted. Which EC2 purchasing option minimizes its compute
cost?

### Options

- A) Spot Instances
- B) On-Demand Instances
- C) Reserved Instances
- D) Dedicated Hosts

### Answer

A

### Why

Spot Instances sell unused EC2 capacity at discounts of up to 90% versus
On-Demand, in exchange for AWS's right to reclaim them — AWS's stated fit is
workloads that are flexible about when they run and can survive interruption,
which is exactly a restartable batch job.

### Why not

- B) On-Demand is the zero-commitment *full-price* option; it leaves the
  entire discount on the table for an interruption-tolerant job.
- C) Reserved Instances discount a 1- or 3-year commitment to a consistent
  configuration — wrong shape for an intermittent batch job.
- D) Dedicated Hosts are for license or compliance requirements and are the
  most expensive option, not a cost play here.

## aws-cloud-L1-03-compute-ec2-q02

```yaml
id: aws-cloud-L1-03-compute-ec2-q02
format: mcq
difficulty: 2
tags: [savings-plans, reserved-instances]
source: https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/instance-purchasing-options.html
last-verified: 2026-09-18
status: verified
```

### Stem

A team knows it will spend at least $50/hour on compute for the next year but
expects to keep changing instance families and Regions. Which pricing
commitment fits?

### Options

- A) A Capacity Reservation in each Region
- B) Spot Instances across all workloads
- C) Standard Reserved Instances for the current instance type
- D) A Savings Plan (commit to $/hour of usage)

### Answer

D

### Why

Savings Plans discount a commitment to a consistent *amount of usage in USD
per hour* over 1 or 3 years, decoupled from instance configuration — the fit
AWS itself names when "you can't commit to a specific instance configuration
but can commit to a usage amount."

### Why not

- A) Capacity Reservations reserve capacity in an AZ; on their own they carry
  no pricing discount.
- B) Spot has no commitment and can be reclaimed; steady baseline production
  spend shouldn't depend on spare capacity.
- C) Reserved Instances tie the commitment to instance type and Region — the
  two things this team expects to change.

## aws-cloud-L1-03-compute-ec2-q03

```yaml
id: aws-cloud-L1-03-compute-ec2-q03
format: mcq
difficulty: 2
tags: [dedicated-hosts, licensing]
source: https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/instance-purchasing-options.html
last-verified: 2026-09-18
status: verified
```

### Stem

An enterprise owns per-socket licenses for a commercial database and must
bring them to AWS while proving the software runs on specific physical
servers. Which purchasing option supports this?

### Options

- A) Reserved Instances
- B) On-Demand Instances with tenancy defaults
- C) Dedicated Instances
- D) Dedicated Hosts

### Answer

D

### Why

A Dedicated Host is a physical server fully dedicated to your instances, and
AWS's documentation names bringing existing per-socket, per-core, or per-VM
licenses as its purpose — you get visibility into the underlying sockets and
cores that license terms demand.

### Why not

- A) Reserved Instances are a billing discount, orthogonal to tenancy.
- B) Default tenancy is shared hardware — the opposite of what
  server-bound licenses need.
- C) Dedicated Instances give single-tenant hardware but no visibility or
  control over the physical host, which per-socket licensing requires.

## aws-cloud-L1-03-compute-ec2-q04

```yaml
id: aws-cloud-L1-03-compute-ec2-q04
format: mcq
difficulty: 1
tags: [instance-families, instance-types]
source: https://docs.aws.amazon.com/ec2/latest/instancetypes/instance-type-names.html
last-verified: 2026-09-18
status: verified
```

### Stem

An in-memory analytics engine needs far more RAM per vCPU than a typical web
server. Which EC2 instance series is designed for this?

### Options

- A) T (burstable general purpose)
- B) I (storage optimized)
- C) R (memory optimized)
- D) C (compute optimized)

### Answer

C

### Why

In EC2's naming convention the series letter encodes the resource balance:
R means memory optimized — a higher RAM-to-vCPU ratio for in-memory
databases, caches, and analytics.

### Why not

- A) T instances are for low-to-moderate CPU with bursts, not large-memory
  workloads.
- B) I is storage optimized — high local NVMe IOPS, not RAM.
- D) C skews the other way: more CPU per GiB of RAM, for compute-bound work.

## aws-cloud-L1-03-compute-ec2-q05

```yaml
id: aws-cloud-L1-03-compute-ec2-q05
format: mcq
difficulty: 2
tags: [instance-types, naming-convention]
source: https://docs.aws.amazon.com/ec2/latest/instancetypes/instance-type-names.html
last-verified: 2026-09-18
status: verified
```

### Stem

In the instance type `c7gn.xlarge`, what does the `g` indicate?

### Options

- A) AWS Graviton (Arm) processor
- B) GPU acceleration
- C) A graphics-intensive instance family for rendering workloads
- D) General purpose family

### Answer

A

### Why

Naming order is series (`c`), generation (`7`), options (`gn`), then size
after the dot. In the options position, `g` means AWS Graviton processors and
`n` means network/EBS optimized — so `c7gn` is a 7th-generation
compute-optimized Graviton instance with enhanced networking.

### Why not

- B) GPU instances are their own series (`P`, `G` as the *first* letter),
  not an option suffix.
- C) Graphics-intensive is series `G` at the front (e.g., g5); position
  changes meaning.
- D) General purpose is series `M`; `c` is already the series here.

## aws-cloud-L1-03-compute-ec2-q06

```yaml
id: aws-cloud-L1-03-compute-ec2-q06
format: what-breaks
difficulty: 2
tags: [spot-instances, interruption]
source: https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/spot-instance-termination-notices.html
last-verified: 2026-09-18
status: verified
```

### Scenario

To save money, a team moves its primary database's only node onto a Spot
Instance. Weeks later, EC2 needs the capacity back.

### Stem

What happens?

### Options

- A) Only new connections are refused; existing queries finish for up to an
  hour
- B) The instance gets a two-minute interruption notice, then is stopped or
  terminated — taking the database down mid-flight
- C) AWS postpones reclamation until the workload is idle
- D) The instance is seamlessly live-migrated to On-Demand capacity

### Answer

B

### Why

A Spot interruption notice is issued two minutes before EC2 stops or
terminates the instance (via instance metadata and an EventBridge event).
Two minutes is enough for a fault-tolerant worker to drain — not for a
single-node stateful database to fail over safely.

### Why not

- A) Invents a graceful drain window; after the two minutes the instance is
  gone regardless of open queries.
- C) Reclamation is driven by EC2's capacity needs; workload activity is
  never consulted.
- D) There is no automatic Spot-to-On-Demand migration; replacement is your
  architecture's job.

## aws-cloud-L1-03-compute-ec2-q07

```yaml
id: aws-cloud-L1-03-compute-ec2-q07
format: what-breaks
difficulty: 2
tags: [instance-store, ephemeral-storage]
source: https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/ec2-instance-lifecycle.html
last-verified: 2026-09-18
status: verified
```

### Scenario

An application writes its data to the instance store volumes of an EBS-backed
EC2 instance. An engineer stops the instance overnight to save money and
starts it in the morning.

### Stem

What happened to the data on the instance store volumes?

### Options

- A) It was automatically snapshotted to S3 before the stop
- B) It is intact, because stopping preserves all attached storage
- C) It was erased — stop/start moves the instance to a new host, and
  instance store data does not survive
- D) It survives, but only when the stopped instance happens to be started
  again on the same physical host, so the data may still be there in the
  morning

### Answer

C

### Why

Instance store is physically attached to the host computer; on stop/start the
instance is generally moved to a new host and the lifecycle documentation is
explicit: instance store data is erased on stop, hibernate, and terminate.
Only EBS volumes persist across stops.

### Why not

- A) No automatic snapshotting exists for instance store; backups are the
  customer's job.
- B) True for EBS volumes only; conflating the two storage types is the
  classic mistake this question targets.
- D) The docs treat the data as erased on stop, full stop — same-host return
  is not a contract you can rely on.

## aws-cloud-L1-03-compute-ec2-q08

```yaml
id: aws-cloud-L1-03-compute-ec2-q08
format: what-breaks
difficulty: 2
tags: [billing, instance-lifecycle, ebs]
source: https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/ec2-instance-lifecycle.html
last-verified: 2026-09-18
status: verified
```

### Scenario

A team stops (not terminates) 20 large EC2 instances with big EBS volumes,
expecting the AWS bill for them to drop to zero.

### Stem

Why does a charge remain?

### Options

- A) Stopped instances keep accruing compute charges at a discounted 50% of
  the running hourly rate until they are terminated
- B) Nothing remains — stopped resources are entirely free
- C) EBS volume storage is billed regardless of instance state; only
  instance usage stops accruing
- D) AWS bills a per-stop operation fee

### Answer

C

### Why

Instance usage billing stops the moment the state changes to `stopping`, but
the lifecycle documentation notes that resources like EBS volumes and Elastic
IP addresses incur charges regardless of instance state — the storage keeps
existing, so it keeps costing.

### Why not

- A) There is no half-rate state; instance usage in `stopped` is simply not
  billed.
- B) "Free while stopped" is true of the instance, false of the storage and
  addresses attached to it.
- D) No such fee exists; stop/start affects only usage accrual (each start
  begins a new billing period with a one-minute minimum).

## aws-cloud-L1-03-compute-ec2-q09

```yaml
id: aws-cloud-L1-03-compute-ec2-q09
format: what-breaks
difficulty: 2
tags: [public-ip, elastic-ip, instance-lifecycle]
source: https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/ec2-instance-lifecycle.html
last-verified: 2026-09-18
status: verified
```

### Scenario

A partner's firewall allowlists an EC2 instance's auto-assigned public IPv4
address. The instance is stopped and started during maintenance.

### Stem

What breaks the integration?

### Options

- A) Nothing — public IPv4 addresses survive stop/start
- B) The instance comes back with a different public IPv4 address, so the
  partner's allowlist no longer matches
- C) The instance loses network connectivity entirely until rebooted
- D) The private IPv4 address changes, breaking internal routing

### Answer

B

### Why

On stop/start, an instance gets a new public IPv4 address unless it uses an
Elastic IP; the private IPv4 (and any associated Elastic IP) is what remains
stable. Anything external pinned to the auto-assigned public IP breaks —
the fix is an Elastic IP address.

### Why not

- A) True only for reboots (same host, same addresses) — stop/start is the
  case where it rotates.
- C) Connectivity resumes normally; only the identity of the public address
  changed.
- D) The lifecycle table is explicit that the private IPv4 is retained across
  stop/start.

## aws-cloud-L1-03-compute-ec2-q10

```yaml
id: aws-cloud-L1-03-compute-ec2-q10
format: order-steps
difficulty: 2
tags: [instance-lifecycle, right-sizing]
source: https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/ec2-instance-lifecycle.html
last-verified: 2026-09-18
status: verified
```

### Stem

An EBS-backed instance is under-sized. Order the steps to change its instance
type.

### Steps

- A) Start the instance again
- B) Stop the instance
- C) Modify the instance-type attribute
- D) Wait for the state to reach `stopped`

### Answer

B, D, C, A

### Why

Instance type is one of the attributes you can modify only while the instance
is in the `stopped` state — so the resize procedure is stop, wait for
`stopped`, change the type, start. On start it enters `pending` on a host
matching the new type, beginning a new billing period.

## aws-cloud-L1-03-compute-ec2-q11

```yaml
id: aws-cloud-L1-03-compute-ec2-q11
format: command-recall
difficulty: 1
tags: [cli, instance-lifecycle]
source: https://docs.aws.amazon.com/cli/latest/reference/ec2/stop-instances.html
last-verified: 2026-09-18
status: verified
```

### Stem

Which AWS CLI command shuts down a running EBS-backed instance so it can be
started again later, keeping its EBS volumes?

### Answer

`aws ec2 stop-instances --instance-ids <instance-id>` (accepted: any valid
instance id value; not `terminate-instances`)

### Why

`stop-instances` performs a graceful OS shutdown into the `stopped` state:
root and data EBS volumes are retained and the instance can be started later
with `start-instances`. `terminate-instances` is the irreversible sibling
that deletes the instance (and, by default, its root volume).

## aws-cloud-L1-03-compute-ec2-q12

```yaml
id: aws-cloud-L1-03-compute-ec2-q12
format: fill-blank
difficulty: 2
tags: [cli, launch]
source: https://docs.aws.amazon.com/cli/latest/reference/ec2/run-instances.html
last-verified: 2026-09-18
status: verified
```

### Stem

Launch a brand-new instance from an AMI via the CLI. Complete the subcommand.

### Code

```bash
aws ec2 ____ \
  --image-id ami-0abcdef1234567890 \
  --instance-type t3.micro \
  --count 1
```

### Answer

`run-instances`

### Why

Creating new instances is `run-instances`; `start-instances` only resumes
instances that already exist in the `stopped` state. The mismatch between
"start" in everyday speech and `run` in the API is exactly what trips people
up at the terminal.
