---
lesson: aws-cloud-L1-01-cloud-concepts
title: Cloud concepts & value prop
skill: aws-cloud
track: cloud-concepts
level: L1
status: verified
version-pin: "CLF-C02"
question-count: 12
updated: 2026-09-18
---

# Cloud concepts & value prop

## aws-cloud-L1-01-cloud-concepts-q01

```yaml
id: aws-cloud-L1-01-cloud-concepts-q01
format: mcq
difficulty: 1
tags: [six-advantages, capex-opex]
source: https://docs.aws.amazon.com/whitepapers/latest/aws-overview/six-advantages-of-cloud-computing.html
last-verified: 2026-09-18
status: verified
```

### Stem

A retailer stops buying servers ahead of demand and instead pays only for the
compute it actually consumes each month. Which of AWS's six advantages of cloud
computing does this describe?

### Options

- A) Benefit from AWS's massive economies of scale
- B) Go global in minutes
- C) Trade fixed expense for variable expense
- D) Increase speed and agility

### Answer

C

### Why

Buying data-center hardware up front is a fixed (capital) expense committed
before you know your usage; paying per unit consumed converts it into a
variable expense that tracks actual demand — the first of the six advantages
in the AWS overview whitepaper.

### Why not

- A) Economies of scale explains why AWS's *unit price* is low (aggregated
  usage of many customers), not the capex-to-variable shift itself.
- B) Go global in minutes is about deploying to multiple Regions for latency,
  not about how you pay.
- D) Agility is about provisioning resources in minutes instead of weeks —
  a speed benefit, not a payment-model benefit.

## aws-cloud-L1-01-cloud-concepts-q02

```yaml
id: aws-cloud-L1-01-cloud-concepts-q02
format: mcq
difficulty: 1
tags: [six-advantages, economies-of-scale]
source: https://docs.aws.amazon.com/whitepapers/latest/aws-overview/six-advantages-of-cloud-computing.html
last-verified: 2026-09-18
status: verified
```

### Stem

Why can AWS offer a lower variable cost per unit of compute than most
companies can achieve running their own data centers?

### Options

- A) AWS runs its data centers at cost as a loss leader for retail
- B) AWS charges only for compute and gives storage away for free
- C) The hardware AWS deploys is a newer generation that is inherently cheaper
  to buy and operate than typical on-premises equipment
- D) Usage from hundreds of thousands of customers is aggregated, yielding
  economies of scale

### Answer

D

### Why

The whitepaper's "massive economies of scale" advantage: because usage from
hundreds of thousands of customers is aggregated in the cloud, AWS achieves
higher economies of scale, which translates into lower pay-as-you-go prices.

### Why not

- A) Imports the "subsidy" folk theory; AWS is a profit center, and the
  advantage is scale, not subsidy.
- B) Storage is a billed dimension (S3, EBS); nothing is structurally free.
- C) The hardware is largely the same class of equipment; the saving comes
  from aggregate utilization and purchasing scale, not magic parts.

## aws-cloud-L1-01-cloud-concepts-q03

```yaml
id: aws-cloud-L1-01-cloud-concepts-q03
format: mcq
difficulty: 1
tags: [deployment-models, hybrid]
source: https://docs.aws.amazon.com/whitepapers/latest/aws-overview/types-of-cloud-computing.html
last-verified: 2026-09-18
status: verified
```

### Stem

A company keeps its billing system in its own data center and connects it to
new applications running in AWS. Which cloud deployment model is this?

### Options

- A) Hybrid
- B) Multi-cloud
- C) Private cloud (on-premises)
- D) Cloud

### Answer

A

### Why

AWS defines a hybrid deployment as connecting infrastructure and applications
between cloud-based resources and existing resources not located in the cloud
— most commonly cloud plus on-premises, extending the organization's
infrastructure into the cloud.

### Why not

- B) Multi-cloud means using multiple *cloud providers*, not cloud plus your
  own data center.
- C) Private cloud is the on-premises-only virtualized model; this scenario
  explicitly spans into AWS.
- D) "Cloud" means the application is fully deployed in the cloud; here a core
  system stays on-premises.

## aws-cloud-L1-01-cloud-concepts-q04

```yaml
id: aws-cloud-L1-01-cloud-concepts-q04
format: mcq
difficulty: 2
tags: [service-models, iaas]
source: https://aws.amazon.com/types-of-cloud-computing/
last-verified: 2026-09-18
status: verified
```

### Stem

With Amazon EC2 you choose the operating system, patch it, and install your
own runtime, while AWS supplies the virtualized compute, storage, and
networking. Which cloud service model is this?

### Options

- A) SaaS
- B) FaaS
- C) IaaS
- D) PaaS

### Answer

C

### Why

IaaS provides the basic building blocks — networking, computers (virtual or
dedicated), and data storage — while the customer manages the OS and
everything above it. EC2 is AWS's canonical IaaS offering.

### Why not

- A) SaaS is a completed application run and managed by the vendor — you
  operate nothing below the app's settings.
- B) FaaS (e.g., Lambda) abstracts even the server: you deploy functions, not
  machines with an OS you patch.
- D) In PaaS the vendor removes the need to manage the underlying hardware
  *and operating system*; with EC2 you still own OS patching.

## aws-cloud-L1-01-cloud-concepts-q05

```yaml
id: aws-cloud-L1-01-cloud-concepts-q05
format: mcq
difficulty: 2
tags: [elasticity, capacity]
source: https://docs.aws.amazon.com/whitepapers/latest/aws-overview/six-advantages-of-cloud-computing.html
last-verified: 2026-09-18
status: verified
```

### Stem

"Access as much or as little capacity as you need, and scale up and down as
required with only a few minutes' notice." Which cloud capability is being
described?

### Options

- A) Durability
- B) Elasticity
- C) Fault tolerance
- D) High availability

### Answer

B

### Why

Elasticity is the ability to grow and shrink capacity to match demand on short
notice — the mechanism behind the "stop guessing capacity" advantage: no idle
overprovisioning, no hard capacity ceiling.

### Why not

- A) Durability is about not losing stored data (e.g., S3's design), unrelated
  to capacity.
- C) Fault tolerance is surviving component failure without downtime;
  scaling with load is a different property.
- D) High availability is about staying reachable despite failures (multi-AZ),
  not about resizing with demand.

## aws-cloud-L1-01-cloud-concepts-q06

```yaml
id: aws-cloud-L1-01-cloud-concepts-q06
format: what-breaks
difficulty: 2
tags: [capacity, six-advantages]
source: https://docs.aws.amazon.com/whitepapers/latest/aws-overview/six-advantages-of-cloud-computing.html
last-verified: 2026-09-18
status: verified
```

### Scenario

A startup sized its on-premises server fleet to a traffic forecast made a year
in advance. On launch day, traffic comes in at three times the forecast.

### Stem

What breaks first?

### Options

- A) Nothing — standard overprovisioning headroom absorbs any spike
- B) Requests beyond the fixed capacity are dropped or queued; users see
  errors until new hardware is procured
- C) The data center's virtualization layer automatically scales capacity to
  absorb the surge, and the only launch-day damage is a hosting bill that
  triples for the month
- D) The workload automatically bursts into a public cloud

### Answer

B

### Why

This is the failure mode the "stop guessing capacity" advantage removes: a
capacity decision made before deployment leaves you either sitting on idle
resources or hitting a hard ceiling — and adding on-premises capacity takes a
procurement cycle, not minutes.

### Why not

- A) Overprovisioning covers spikes only up to the headroom you paid for;
  3x forecast typically exceeds it — and the headroom itself was the waste.
- C) Treats on-premises hardware as if it were elastic; fixed fleets have no
  auto-scaling to trigger a bigger bill.
- D) Cloud bursting requires a pre-built hybrid architecture; it never happens
  by default.

## aws-cloud-L1-01-cloud-concepts-q07

```yaml
id: aws-cloud-L1-01-cloud-concepts-q07
format: what-breaks
difficulty: 2
tags: [cost-optimization, lift-and-shift]
source: https://docs.aws.amazon.com/whitepapers/latest/how-aws-pricing-works/key-principles.html
last-verified: 2026-09-18
status: verified
```

### Scenario

A company lifts-and-shifts to AWS by replicating its on-premises setup: a
fleet permanently sized for peak load, running On-Demand 24/7, nothing ever
turned off.

### Stem

What breaks in the expected cloud outcome?

### Options

- A) The bill is still far lower, because cloud compute is always cheaper
  than on-premises
- B) AWS automatically right-sizes the fleet after observing low utilization
- C) Performance degrades because On-Demand instances are throttled at
  sustained load
- D) The bill stays sized for peak — the variable-expense saving never
  materializes because nothing scales down or turns off

### Answer

D

### Why

AWS's pricing guidance is explicit that not paying for idle resources is the
lever: turning off unused instances can cut costs by 70% or more versus
running them 24/7. A peak-sized always-on fleet reproduces on-premises
economics at on-demand rates.

### Why not

- A) "Cloud is always cheaper" ignores utilization — an always-on peak fleet
  can cost more than the hardware it replaced.
- B) The misconception that the platform optimizes for you; right-sizing and
  scheduling are customer actions (or tools you must adopt).
- C) On-Demand instances aren't throttled for sustained use; burstable (T
  series) credit behavior is a different, opt-in instance family.

## aws-cloud-L1-01-cloud-concepts-q08

```yaml
id: aws-cloud-L1-01-cloud-concepts-q08
format: what-breaks
difficulty: 2
tags: [regions, latency, go-global]
source: https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/using-regions-availability-zones.html
last-verified: 2026-09-18
status: verified
```

### Scenario

A web app runs only in us-east-1. Half its users are in Southeast Asia. The
team assumes AWS "handles global delivery" on its own.

### Stem

What actually happens to the Asian users' experience?

### Options

- A) Every request crosses the globe to us-east-1, so they see materially
  higher latency than US users
- B) AWS bills those users' requests at a premium cross-geography rate
- C) The app is unreachable outside North America
- D) AWS detects where the requests originate and automatically replicates the
  application stack to the Region nearest those users, evening out latency

### Answer

A

### Why

Regions are isolated and AWS does not automatically replicate resources
across Regions — going global (deploying to additional Regions for lower
latency) is a deliberate architectural step, which is exactly what the "go
global in minutes" advantage makes cheap to do.

### Why not

- B) Data transfer out is billed to the account by volume, not to end users
  by their geography.
- C) Regions serve the public internet; distance costs latency, not
  reachability.
- D) The core misconception this question targets: cross-Region replication
  is never automatic for your resources.

## aws-cloud-L1-01-cloud-concepts-q09

```yaml
id: aws-cloud-L1-01-cloud-concepts-q09
format: what-breaks
difficulty: 2
tags: [agility, capex-opex]
source: https://docs.aws.amazon.com/whitepapers/latest/aws-overview/six-advantages-of-cloud-computing.html
last-verified: 2026-09-18
status: verified
```

### Scenario

Before finding product-market fit, a startup spends most of its funding on
data-center hardware sized for the product it hopes to build. Six months
later, the product pivots to a completely different workload profile.

### Stem

What breaks?

### Options

- A) Nothing — servers are general-purpose, so any pivot runs equally well
- B) The team converts it to a private cloud and gets cloud economics anyway
- C) The vendor buys the hardware back at close to purchase price
- D) The capital is sunk in hardware built for the old workload; every new
  experiment now carries procurement cost and lead time

### Answer

D

### Why

This is the "increase speed and agility" advantage inverted: in the cloud, new
resources are minutes away and cheap to discard, so the cost and time to
experiment stays low; owned hardware makes each experiment a capital decision.

### Why not

- A) Workload profiles differ (storage-heavy vs GPU vs memory); a fleet sized
  for one shape is waste for another.
- B) AWS's own whitepaper notes on-premises "private cloud" does not provide
  many of the benefits of cloud computing — utilization and procurement
  economics don't change.
- C) Used enterprise hardware depreciates sharply; there is no liquid
  buy-back market at near-cost.

## aws-cloud-L1-01-cloud-concepts-q10

```yaml
id: aws-cloud-L1-01-cloud-concepts-q10
format: what-breaks
difficulty: 2
tags: [private-cloud, deployment-models]
source: https://docs.aws.amazon.com/whitepapers/latest/aws-overview/types-of-cloud-computing.html
last-verified: 2026-09-18
status: verified
```

### Scenario

An enterprise virtualizes its data center, brands it an internal "private
cloud", and tells product teams they now have the same benefits as public
cloud.

### Stem

Which expectation breaks first for those teams?

### Options

- A) Virtual machines run slower than in a public cloud
- B) Capacity is still finite and procured up front, so elasticity ends where
  the purchased hardware ends
- C) The private cloud cannot run modern operating systems
- D) Applications must be rewritten before they can run on it

### Answer

B

### Why

AWS's whitepaper is blunt: on-premises "private cloud" deployment "doesn't
provide many of the benefits of cloud computing" — virtualization raises
utilization, but capacity is still fixed, capex-funded, and expanded by
procurement, so pay-per-use elasticity is capped.

### Why not

- A) Virtualization overhead is comparable on both sides; performance isn't
  the differentiator.
- C) Hypervisors run current OSes fine; this is not where private clouds fall
  short.
- D) Lift onto a hypervisor rarely requires rewrites; the gap is economic and
  elastic, not compatibility.

## aws-cloud-L1-01-cloud-concepts-q11

```yaml
id: aws-cloud-L1-01-cloud-concepts-q11
format: order-steps
difficulty: 2
tags: [auto-scaling, elasticity]
source: https://docs.aws.amazon.com/autoscaling/ec2/userguide/what-is-amazon-ec2-auto-scaling.html
last-verified: 2026-09-18
status: verified
```

### Stem

Order the chain of events when demand rises on a web tier managed by an EC2
Auto Scaling group behind a load balancer with a CloudWatch-alarm-based
scaling policy.

### Steps

- A) The Auto Scaling group launches a new instance from its launch template
- B) Average CPU across the group breaches the CloudWatch alarm threshold
- C) The new instance passes health checks and is registered with the load
  balancer, which starts routing traffic to it
- D) The alarm triggers the scaling policy, which increases desired capacity

### Answer

B, D, A, C

### Why

Elasticity is event-driven: a metric breach fires the alarm, the scaling
policy raises desired capacity, the group launches instances to meet it, and
Auto Scaling automatically registers healthy instances with the load balancer
before they take traffic.

## aws-cloud-L1-01-cloud-concepts-q12

```yaml
id: aws-cloud-L1-01-cloud-concepts-q12
format: fill-blank
difficulty: 2
tags: [auto-scaling, capacity]
source: https://docs.aws.amazon.com/autoscaling/ec2/userguide/what-is-amazon-ec2-auto-scaling.html
last-verified: 2026-09-18
status: verified
```

### Stem

Traffic is at its normal level and the web tier should currently run exactly
4 instances, while never shrinking below 2 or growing beyond 10. Complete the
command.

### Code

```bash
aws autoscaling update-auto-scaling-group \
  --auto-scaling-group-name web \
  --min-size 2 \
  --max-size 10 \
  --desired-capacity ____
```

### Answer

`4` (accepted: "4")

### Why

Min and max are the guardrails the group can never cross; desired capacity is
the number of instances the group maintains *right now* (and what scaling
policies adjust between the bounds). "Currently run exactly 4" maps to
desired capacity, not to either bound.
