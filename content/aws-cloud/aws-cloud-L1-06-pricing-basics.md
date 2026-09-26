---
lesson: aws-cloud-L1-06-pricing-basics
title: Pricing models
skill: aws-cloud
track: billing-support
level: L1
status: verified
version-pin: "CLF-C02"
question-count: 12
updated: 2026-09-18
---

# Pricing models

## aws-cloud-L1-06-pricing-basics-q01

```yaml
id: aws-cloud-L1-06-pricing-basics-q01
format: mcq
difficulty: 1
tags: [cost-drivers, pricing-fundamentals]
source: https://docs.aws.amazon.com/whitepapers/latest/how-aws-pricing-works/key-principles.html
last-verified: 2026-09-18
status: verified
```

### Stem

AWS names three fundamental drivers of cost. Which set is it?

### Options

- A) Compute, storage, and outbound data transfer
- B) Compute, support plans, and licensing
- C) Compute, storage, and inbound data transfer from the internet
- D) Storage, IAM users, and API calls

### Answer

A

### Why

Across services, cost fundamentally accrues from compute (per second/hour),
storage (per GB), and *outbound* data transfer (per GB, aggregated across
services and billed as AWS Data Transfer Out).

### Why not

- B) Support is an optional subscription and licensing applies only to
  specific products; neither is a fundamental driver.
- C) Inbound data transfer is free in most cases — the direction matters.
- D) IAM has no charge, and most control-plane API calls are not the
  dominant cost dimension.

## aws-cloud-L1-06-pricing-basics-q02

```yaml
id: aws-cloud-L1-06-pricing-basics-q02
format: mcq
difficulty: 1
tags: [pay-as-you-go]
source: https://aws.amazon.com/pricing/
last-verified: 2026-09-18
status: verified
```

### Stem

A team stops using a service mid-month with no reservation or Savings Plan in
place. What do they owe going forward for that service?

### Options

- A) Charges continue accruing until a standard 30-day written cancellation
  notice period completes
- B) The remainder of the monthly minimum commitment
- C) A prorated early-termination fee
- D) Nothing more — pay-as-you-go has no long-term contracts or termination
  fees

### Answer

D

### Why

AWS's pay-as-you-go model bills only for individual services while you use
them, with no long-term contracts and no termination fees — usage stops,
billing stops (for the usage; stored data you keep still bills as storage).

### Why not

- A) There is no notice period; metering is continuous.
- B) On-demand usage has no monthly minimum commitment.
- C) Termination fees exist in traditional hosting/licensing contracts, not
  in on-demand AWS usage.

## aws-cloud-L1-06-pricing-basics-q03

```yaml
id: aws-cloud-L1-06-pricing-basics-q03
format: mcq
difficulty: 2
tags: [data-transfer, egress]
source: https://docs.aws.amazon.com/whitepapers/latest/how-aws-pricing-works/key-principles.html
last-verified: 2026-09-18
status: verified
```

### Stem

How does AWS generally price data transfer *into* its services from the
internet?

### Options

- A) Charged per request rather than per GB
- B) Free only during an account's first 12 months, as a promotional
  allowance for new customers
- C) The same per-GB rate as outbound transfer
- D) Free in most cases — charges apply mainly to outbound transfer

### Answer

D

### Why

In most cases there is no charge for inbound data transfer (or for transfer
between services within the same Region); outbound transfer is what's billed,
aggregated across services, with per-GB rates that decrease at higher
volumes.

### Why not

- A) Requests are billed by some services (e.g., S3 API calls) as a separate
  line item; transfer itself is per-GB.
- B) Free ingress is a standing property, not a first-year promotion.
- C) The asymmetry is the point: ingress free, egress billed.

## aws-cloud-L1-06-pricing-basics-q04

```yaml
id: aws-cloud-L1-06-pricing-basics-q04
format: mcq
difficulty: 2
tags: [free-tier, credits]
source: https://aws.amazon.com/free/
last-verified: 2026-09-18
status: verified
```

### Stem

What does a brand-new AWS account on the free plan receive today?

### Options

- A) $100 in credits immediately, with up to $100 more earnable, usable over
  up to 6 months
- B) $1,000 in credits valid for 24 months
- C) 12 months of free usage of one instance of every service
- D) Unlimited free usage of any service, capped only by a soft spending
  alarm that emails the account owner

### Answer

A

### Why

Since the free tier was reworked (July 2025), new accounts get $100 in
credits up front and can earn up to $100 more by exploring key services; the
free plan lasts at most 6 months, and 30+ services remain always-free within
monthly limits on any plan.

### Why not

- B) Inflates both the amount and the window.
- C) The 12-months-free model is the *old* free tier, retired for accounts
  created on or after July 15, 2025.
- D) The free plan is hard-bounded by credits, not merely alarmed.

## aws-cloud-L1-06-pricing-basics-q05

```yaml
id: aws-cloud-L1-06-pricing-basics-q05
format: mcq
difficulty: 2
tags: [savings-plans, commitments]
source: https://docs.aws.amazon.com/whitepapers/latest/how-aws-pricing-works/key-principles.html
last-verified: 2026-09-18
status: verified
```

### Stem

A Compute Savings Plan's $/hour commitment can discount usage of which
services?

### Options

- A) EC2 and RDS databases
- B) EC2 only
- C) EC2, Fargate, Lambda, and SageMaker AI
- D) Every AWS service including S3 and RDS

### Answer

C

### Why

Savings Plans exchange a 1- or 3-year commitment to consistent $/hour usage
for lower prices on Amazon EC2, AWS Fargate, AWS Lambda, and Amazon SageMaker
AI — compute usage, portable across instance families and Regions.

### Why not

- A) RDS commitments are made through RDS Reserved Instances, not Savings
  Plans.
- B) EC2-only flexibility is what *Reserved Instances* offer; Savings Plans
  deliberately span compute services.
- D) S3 has its own volume tiers and RDS has Reserved Instances; neither is
  covered by a Compute Savings Plan.

## aws-cloud-L1-06-pricing-basics-q06

```yaml
id: aws-cloud-L1-06-pricing-basics-q06
format: what-breaks
difficulty: 2
tags: [free-tier, account-lifecycle]
source: https://aws.amazon.com/free/
last-verified: 2026-09-18
status: verified
```

### Scenario

A student builds a portfolio demo on an AWS free-plan account and leaves it
running, assuming it stays free indefinitely.

### Stem

What happens to the account?

### Options

- A) It runs forever, throttled to free-tier service limits
- B) It silently converts to pay-as-you-go and starts charging the card
- C) It closes on its own 6 months after opening, or when the credits run
  out — whichever comes first — unless upgraded to a paid plan
- D) Only the running resources are stopped once the credits are exhausted;
  the account itself stays open unchanged, with all stored data intact,
  waiting for the student to return

### Answer

C

### Why

The free plan is explicitly time- and credit-boxed: "the account closes on
its own 6 months after you open it or when your credits run out, whichever
comes first." Keeping anything running past that requires upgrading to the
paid plan.

### Why not

- A) The always-free tier applies to 30+ specific services within limits, not
  to an account that has expired.
- B) Auto-conversion to paid billing is exactly what the free-plan design
  avoids — no surprise charges, but also no survival.
- D) Closure is at the account level, not a resource-by-resource stop.

## aws-cloud-L1-06-pricing-basics-q07

```yaml
id: aws-cloud-L1-06-pricing-basics-q07
format: what-breaks
difficulty: 2
tags: [data-transfer, egress, cost-surprise]
source: https://docs.aws.amazon.com/whitepapers/latest/how-aws-pricing-works/key-principles.html
last-verified: 2026-09-18
status: verified
```

### Scenario

A team budgets a video-hosting side project by multiplying stored GB by the
S3 storage price — nothing else. The videos become popular, streamed heavily
to the public internet.

### Stem

Where does the bill blow past the budget?

### Options

- A) Inbound transfer — every new video uploaded to the bucket is billed per
  GB on the way in, so the upload pipeline becomes the dominant cost line
- B) Storage — S3 charges extra for frequently read objects
- C) Data Transfer Out — every GB streamed to the internet is billed, and at
  high popularity egress dwarfs the storage line
- D) Nowhere — S3 pricing is storage-only

### Answer

C

### Why

Outbound data transfer is one of the three fundamental cost drivers and is
aggregated across services as "AWS Data Transfer Out". A 1 GB video stored
once but streamed 10,000 times generates ~10,000 GB of billed egress against
1 GB of billed storage.

### Why not

- A) Inbound transfer is free in most cases.
- B) Storage pricing is per GB-month regardless of read popularity (request
  charges exist but are small next to egress here).
- D) "Storage-only" ignores requests and, fatally, egress.

## aws-cloud-L1-06-pricing-basics-q08

```yaml
id: aws-cloud-L1-06-pricing-basics-q08
format: what-breaks
difficulty: 2
tags: [reserved-instances, commitments]
source: https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/ec2-instance-lifecycle.html
last-verified: 2026-09-18
status: verified
```

### Scenario

A company buys 1-year Reserved Instances for a workload, then cancels the
project after 4 months and terminates all the instances.

### Stem

What keeps hitting the bill?

### Options

- A) The instances themselves, which AWS keeps running until term end
- B) The Reserved Instance commitment — RIs applied to terminated instances
  are billed until the end of their term per the payment option
- C) Nothing — terminating the instances cancels the reservation
- D) A termination penalty equal to one month of usage

### Answer

B

### Why

A Reserved Instance is a billing commitment, not a resource: terminating the
instances stops usage, but the EC2 documentation is explicit that Reserved
Instances applied to terminated instances are billed until the end of their
term according to their payment option. (Mitigations like the RI Marketplace
exist, but nothing is automatic.)

### Why not

- A) AWS never keeps customer instances running; only the billing line
  persists.
- C) Reservations don't follow instance lifecycle; that decoupling is the
  trap.
- D) There is no termination penalty — just the unchanged commitment.

## aws-cloud-L1-06-pricing-basics-q09

```yaml
id: aws-cloud-L1-06-pricing-basics-q09
format: what-breaks
difficulty: 2
tags: [per-second-billing, billing-minimum]
source: https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/ec2-instance-lifecycle.html
last-verified: 2026-09-18
status: verified
```

### Scenario

A test harness starts an EC2 instance, runs a 15-second check, stops it, and
repeats this loop hundreds of times a day, expecting to pay for 15 seconds
per run.

### Stem

Why is the bill roughly four times the expectation?

### Options

- A) Per-second billing only applies after the first hour
- B) The instance keeps billing while stopped
- C) Stopping an instance costs a per-operation fee
- D) Every stopped-to-running transition starts a new billing period with a
  one-minute minimum, so each 15-second run bills 60 seconds

### Answer

D

### Why

EC2 bills per second while running, but each start begins a new billing
period with a minimum of one minute. Workloads that flap between stopped and
running pay the 60-second floor every cycle — batching the checks into one
run avoids it.

### Why not

- A) The one-minute minimum applies at the *start* of each period, not after
  an hour.
- B) Instance usage in the `stopped` state is not billed (EBS storage is,
  but that's not a 4x compute multiplier).
- C) There is no stop fee; the cost is the per-start minimum.

## aws-cloud-L1-06-pricing-basics-q10

```yaml
id: aws-cloud-L1-06-pricing-basics-q10
format: what-breaks
difficulty: 2
tags: [idle-resources, cost-optimization]
source: https://docs.aws.amazon.com/whitepapers/latest/how-aws-pricing-works/key-principles.html
last-verified: 2026-09-18
status: verified
```

### Scenario

A company's development and test environments run 24/7, though engineers only
use them during business hours — about 50 of the week's 168 hours.

### Stem

What is the cost consequence, per AWS's own guidance?

### Options

- A) The waste is capped automatically, because AWS detects instances that
  sit idle and stops them after 48 hours without meaningful CPU activity
- B) They pay for ~118 idle hours a week; turning off unused instances can
  cut such costs by 70% or more versus running 24/7
- C) Idle instances are billed at a reduced "parked" rate
- D) Nothing — AWS automatically discounts idle instances

### Answer

B

### Why

A key cloud advantage is that you don't pay for resources when they're not
running — but only if you actually turn them off. AWS's pricing guidance
quantifies it: switching off instances you don't use can reduce costs by 70%
or more compared to 24/7 operation.

### Why not

- A) AWS never stops customer instances for being idle.
- C) There is no reduced idle rate — running is running.
- D) Billing meters run-state, not usefulness; no automatic idle discount
  exists.

## aws-cloud-L1-06-pricing-basics-q11

```yaml
id: aws-cloud-L1-06-pricing-basics-q11
format: what-breaks
difficulty: 2
tags: [free-tier, legacy-model]
source: https://aws.amazon.com/free/
last-verified: 2026-09-18
status: verified
```

### Scenario

Following a 2023-era tutorial, a developer opens a new AWS account in 2026
expecting "750 free hours of a micro instance per month for 12 months".

### Stem

Why doesn't the account behave as the tutorial describes?

### Options

- A) The tutorial misread the old model — it was never 12 months
- B) Accounts created on or after July 15, 2025 use the credits-based free
  tier (up to $200 over up to 6 months), not the legacy 12-month model
- C) Free hours now apply only in us-east-1
- D) The 750-hour allowance now requires a support plan

### Answer

B

### Why

AWS replaced the 12-months-free model for new accounts with a credits-based
free plan: $100 immediately, up to $100 more earnable, a 6-month maximum, and
30+ always-free services within monthly limits. Older accounts keep the terms
they signed up under — which is why old tutorials mislead new users.

### Why not

- A) The legacy model really did offer 12 months of monthly allowances — it's
  the *account creation date* that changed the rules.
- C) The free tier was never Region-locked in that way.
- D) Support plans are unrelated to free-tier eligibility.

## aws-cloud-L1-06-pricing-basics-q12

```yaml
id: aws-cloud-L1-06-pricing-basics-q12
format: order-steps
difficulty: 1
tags: [pricing-calculator, estimation]
source: https://docs.aws.amazon.com/pricing-calculator/latest/userguide/what-is-pricing-calculator.html
last-verified: 2026-09-18
status: verified
```

### Stem

Order the steps to estimate a planned architecture's monthly cost with AWS
Pricing Calculator before building anything.

### Steps

- A) Configure each service's usage details and payment options
- B) Open calculator.aws — it's free and needs no AWS account or existing
  usage
- C) Export or save the estimate link to share with stakeholders
- D) Add the services the architecture will use, organized into groups that
  mirror the architecture

### Answer

B, D, A, C

### Why

Pricing Calculator is a free web tool for modeling solutions before building
them: open it (no account needed), add services and group them to match your
architecture, configure usage and payment options to generate
upfront/monthly/annual figures, then save the link or export CSV/PDF for
stakeholders.
