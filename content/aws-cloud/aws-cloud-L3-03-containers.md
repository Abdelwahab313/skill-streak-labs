---
lesson: aws-cloud-L3-03-containers
title: ECS, EKS, Fargate
skill: aws-cloud
track: technology-services
level: L3
status: verified
version-pin: "CLF-C02"
question-count: 12
updated: 2026-09-26
---

## aws-cloud-L3-03-containers-q01

```yaml
id: aws-cloud-L3-03-containers-q01
format: mcq
difficulty: 3
tags: [fargate, awsvpc, load-balancing]
source: https://docs.aws.amazon.com/AmazonECS/latest/developerguide/fargate-task-networking.html
last-verified: 2026-09-26
status: verified
```

### Stem

You are creating an ALB target group for an ECS service running on Fargate.
Which target type must you select, and why?

### Options

- A) `alb` — Fargate services chain through a second load balancer
- B) `lambda` — Fargate is a serverless target
- C) `instance` — each Fargate task is registered with the target group by the ID of the underlying host instance AWS placed it on
- D) `ip` — each Fargate task uses awsvpc networking and gets its own ENI with a private IP

### Answer

D

### Why

Fargate requires the `awsvpc` network mode: every task receives its own
elastic network interface and private IP, so the load balancer must target the
task IPs directly. There is no host instance to register.

### Why not

- A) Chaining load balancers is not an ECS registration mechanism; `alb`
  target type exists for NLB→ALB chaining, unrelated to task registration.
- B) `lambda` target type is exclusively for Lambda functions.
- C) `instance` targets apply to EC2 launch type with `bridge`/`host`
  networking, where the host's port is what's reachable.

## aws-cloud-L3-03-containers-q02

```yaml
id: aws-cloud-L3-03-containers-q02
format: cloze-config
difficulty: 3
tags: [fargate, task-definition, network-mode]
source: https://docs.aws.amazon.com/AmazonECS/latest/developerguide/task_definition_parameters.html
last-verified: 2026-09-26
status: verified
```

### Stem

Fill in the only network mode this Fargate task definition will accept.

### Config

```yaml
TaskDef:
  Type: AWS::ECS::TaskDefinition
  Properties:
    Family: web
    RequiresCompatibilities: [FARGATE]
    Cpu: "512"
    Memory: "1024"
    NetworkMode: ____
    ContainerDefinitions:
      - Name: app
        Image: 111122223333.dkr.ecr.eu-west-1.amazonaws.com/app:1.4
```

### Answer

`awsvpc`

### Why

Fargate supports only `awsvpc` networking — the task-per-ENI model is what
lets AWS run your task without a host you manage. `bridge` and `host` modes
exist only on the EC2 launch type; registering this task definition with any
other mode fails validation.

## aws-cloud-L3-03-containers-q03

```yaml
id: aws-cloud-L3-03-containers-q03
format: debug-snippet
difficulty: 4
tags: [fargate, task-size, cpu-memory]
source: https://docs.aws.amazon.com/AmazonECS/latest/developerguide/task-cpu-memory-error.html
last-verified: 2026-09-26
status: verified
```

### Stem

Registering this Fargate task definition fails with an invalid CPU/memory
error. What is wrong?

### Code

```json
{
  "family": "batch-worker",
  "requiresCompatibilities": ["FARGATE"],
  "networkMode": "awsvpc",
  "cpu": "256",
  "memory": "8192",
  "containerDefinitions": [{ "name": "worker", "image": "worker:2.0" }]
}
```

### Options

- A) The task defines only one container, and ECS requires at least two container definitions before it will validate task-level CPU and memory
- B) 8 GB of memory is outside the valid range for 0.25 vCPU — 256 CPU units support only 512 MB–2 GB
- C) `cpu` must be set per container, not at the task level, for Fargate
- D) Fargate memory must be specified in GB strings like `"8GB"`, not MiB

### Answer

B

### Why

Fargate task sizes come from a fixed table of CPU/memory pairings: 256 CPU
units (.25 vCPU) allow 512 MiB, 1 GB or 2 GB only. 8 GB requires at least
1024 CPU units (1 vCPU, 2–8 GB band). The pairing exists because AWS places
the task on shared capacity it sizes for you.

### Why not

- A) Task-size validation is independent of container count.
- C) Fargate is the launch type where task-level `cpu`/`memory` are
  *mandatory*; container-level values are optional refinements.
- D) MiB integers as strings are the correct format at the task level (`"8192"`);
  the units aren't the problem, the ratio is.

## aws-cloud-L3-03-containers-q04

```yaml
id: aws-cloud-L3-03-containers-q04
format: what-breaks
difficulty: 4
tags: [fargate-spot, capacity-providers, interruption]
source: https://docs.aws.amazon.com/AmazonECS/latest/developerguide/fargate-capacity-providers.html
last-verified: 2026-09-26
status: verified
```

### Stem

To cut compute cost, a team moves a customer-facing ECS service to a capacity
provider strategy of 100% `FARGATE_SPOT`. What breaks when AWS reclaims Spot
capacity during a regional demand spike?

### Scenario

The service runs 20 tasks behind an ALB with no `FARGATE` (on-demand) base in
the strategy.

### Options

- A) Tasks receive a two-minute interruption warning and stop; replacements may not launch at all while Spot capacity is scarce, and ECS does not fall back to on-demand
- B) Nothing user-visible — ECS transparently migrates interrupted tasks to on-demand Fargate at the Spot price
- C) The service is deleted because a Spot-only strategy is invalid for load-balanced services
- D) The ALB keeps routing to stopped tasks for up to an hour, but capacity is unaffected

### Answer

A

### Why

Fargate Spot tasks get a two-minute SIGTERM warning before reclaim, and the
scheduler retries launches *on Spot* until capacity returns — there is no
automatic on-demand fallback. A Spot-only strategy therefore converts a
capacity crunch into a service brownout; the standard mitigation is a
`FARGATE` base plus weighted Spot on top.

### Why not

- B) The no-fallback behavior is exactly the documented gotcha this question
  targets; ECS never silently upgrades Spot to on-demand.
- C) Spot-only strategies are valid; AWS lets you take this risk.
- D) ELB health checks deregister stopped tasks in seconds-to-minutes; stale
  routing for an hour isn't the failure mode — missing capacity is.

## aws-cloud-L3-03-containers-q05

```yaml
id: aws-cloud-L3-03-containers-q05
format: mcq
difficulty: 3
tags: [eks, control-plane, shared-responsibility]
source: https://docs.aws.amazon.com/eks/latest/userguide/eks-architecture.html
last-verified: 2026-09-26
status: verified
```

### Stem

In an EKS cluster (standard, not Auto Mode), which components does AWS run and
scale on your behalf?

### Options

- A) Only etcd; you deploy your own API servers into your VPC
- B) Nothing — EKS is a curated AMI plus a console for self-hosted Kubernetes
- C) The Kubernetes control plane — API servers and etcd — replicated across three AZs in an AWS-managed VPC
- D) The control plane and all worker nodes alike, including operating-system patching and lifecycle management of self-managed node groups

### Answer

C

### Why

Each EKS cluster gets a dedicated, single-tenant control plane: at least two
API server instances and three etcd instances spread across three AZs, running
in an EKS-managed VPC. The data plane (self-managed nodes, managed node
groups, or Fargate) lives in your account, and self-managed node patching is
on you.

### Why not

- A) etcd and API servers are both AWS-managed; you never host either.
- B) Describes something like kOps on EC2; EKS's whole value is the managed
  control plane.
- D) Overstates it — self-managed node groups are the customer's OS/patching
  responsibility; only Fargate/Auto Mode shift that.

## aws-cloud-L3-03-containers-q06

```yaml
id: aws-cloud-L3-03-containers-q06
format: mcq
difficulty: 4
tags: [fargate, launch-type-selection, daemon]
source: https://docs.aws.amazon.com/AmazonECS/latest/developerguide/service_definition_parameters.html
last-verified: 2026-09-26
status: verified
```

### Stem

An ECS workload needs a monitoring agent task running once on every host via
the `DAEMON` scheduling strategy. Which launch type does this requirement
force, and why?

### Options

- A) EC2 — the daemon strategy places one task per container instance, a concept that has no equivalent on Fargate
- B) External (ECS Anywhere) — the daemon strategy exists solely for on-premises hosts registered through ECS Anywhere, so it forces that launch type
- C) Fargate — daemons are how Fargate implements sidecars
- D) Either — daemon strategy is launch-type agnostic

### Answer

A

### Why

`DAEMON` schedules exactly one task copy per active container instance, so it
presupposes instances you can enumerate. Fargate has no visible hosts — each
task is its own isolated slice — so Fargate tasks do not support the daemon
strategy; per-task sidecars are the Fargate-native alternative.

### Why not

- B) ECS Anywhere supports daemons too, but nothing about the requirement
  demands on-prem hardware.
- C) Sidecars on Fargate are extra containers *in the same task definition*,
  not daemons.
- D) The strategy is explicitly unavailable for Fargate tasks.

## aws-cloud-L3-03-containers-q07

```yaml
id: aws-cloud-L3-03-containers-q07
format: command-recall
difficulty: 3
tags: [ecs, cli, deployment]
source: https://docs.aws.amazon.com/cli/latest/reference/ecs/update-service.html
last-verified: 2026-09-26
status: verified
```

### Stem

Without changing the task definition, you need ECS to replace all running
tasks of service `web` in cluster `prod` (e.g. to pick up a refreshed secret
or a new capacity provider strategy). What is the CLI command?

### Answer

`aws ecs update-service --cluster prod --service web --force-new-deployment`
(accepted: flags in any order)

### Why

`--force-new-deployment` starts a fresh deployment of the *same* task
definition revision, cycling every task through the deployment's
minimum/maximum healthy percent rules — the standard way to make services
re-pull `:latest`-style images, re-resolve secrets, or adopt strategy changes.

## aws-cloud-L3-03-containers-q08

```yaml
id: aws-cloud-L3-03-containers-q08
format: fill-blank
difficulty: 3
tags: [ecr, authentication, cli]
source: https://docs.aws.amazon.com/AmazonECR/latest/userguide/registry_auth.html
last-verified: 2026-09-26
status: verified
```

### Stem

Complete the ECR authentication command so Docker can push to a private
registry.

### Code

```bash
aws ecr ____ --region eu-west-1 | \
  docker login --username AWS --password-stdin 111122223333.dkr.ecr.eu-west-1.amazonaws.com
```

### Answer

`get-login-password`

### Why

`aws ecr get-login-password` emits a 12-hour authorization token consumed via
`docker login --password-stdin` with the fixed username `AWS`. It replaced the
older `get-login` subcommand, which printed a full docker command and was
removed in CLI v2.

## aws-cloud-L3-03-containers-q09

```yaml
id: aws-cloud-L3-03-containers-q09
format: mcq
difficulty: 4
tags: [capacity-providers, base-weight]
source: https://docs.aws.amazon.com/AmazonECS/latest/APIReference/API_CapacityProviderStrategyItem.html
last-verified: 2026-09-26
status: verified
```

### Stem

A service uses the capacity provider strategy `FARGATE (base 2, weight 1)` and
`FARGATE_SPOT (weight 3)` and scales to 10 tasks. How are they placed?

### Options

- A) 5 on each, because base overrides weights until 50% is reached
- B) 2 tasks on FARGATE to satisfy the base, then the remaining 8 split 1:3 — 2 more on FARGATE, 6 on FARGATE_SPOT
- C) 2 on FARGATE and 8 on FARGATE_SPOT, since the base provider's tasks are excluded from the weight split and every task beyond the base follows the remaining providers' weights
- D) All 10 on FARGATE_SPOT, because the higher weight wins outright

### Answer

B

### Why

`base` sets the minimum task count on a provider (only one provider in a
strategy may define it); after the base is met, *all further tasks* — including
additional ones on the base provider — are distributed according to the weight
ratio. 8 remaining tasks at 1:3 gives 2 and 6.

### Why not

- A) There is no 50% override semantic anywhere in the strategy math.
- C) The common misreading: the weight split applies to tasks beyond the base,
  and the base provider still participates in it.
- D) Weights are ratios, not winner-take-all priorities.

## aws-cloud-L3-03-containers-q10

```yaml
id: aws-cloud-L3-03-containers-q10
format: what-breaks
difficulty: 4
tags: [awsvpc, eni-limits, ec2-launch-type]
source: https://docs.aws.amazon.com/AmazonECS/latest/developerguide/container-instance-eni.html
last-verified: 2026-09-26
status: verified
```

### Stem

A platform team migrates an ECS-on-EC2 cluster from `bridge` to `awsvpc`
network mode for security-group-per-task isolation. What breaks at their
current task density?

### Scenario

Each `c5.large` container instance packs 15–20 small tasks. ENI trunking is
not enabled.

### Options

- A) The ALB refuses `ip` targets from EC2-hosted tasks
- B) Nothing — awsvpc tasks share the instance's primary ENI
- C) Task placement fails once each instance's ENI limit is reached — a c5.large supports only 3 ENIs, so ~2 awsvpc tasks per instance without trunking
- D) Tasks lose internet access because awsvpc mode blocks NAT

### Answer

C

### Why

In `awsvpc` mode every task consumes a dedicated ENI from the instance's
EC2 ENI quota (one ENI is the primary), collapsing density from dozens of
tasks to a handful. The fix is `awsvpcTrunking`, which multiplexes task ENIs
over a trunk interface and raises per-instance task counts dramatically.

### Why not

- A) `ip` targets work for awsvpc tasks on EC2 exactly as on Fargate.
- B) The whole point (and cost) of awsvpc is per-task ENIs — no sharing.
- D) awsvpc tasks route like any ENI in the subnet; NAT behavior is unchanged.

## aws-cloud-L3-03-containers-q11

```yaml
id: aws-cloud-L3-03-containers-q11
format: cloze-config
difficulty: 4
tags: [eks, irsa, service-accounts]
source: https://docs.aws.amazon.com/eks/latest/userguide/iam-roles-for-service-accounts.html
last-verified: 2026-09-26
status: verified
```

### Stem

Complete the annotation key that binds this Kubernetes service account to an
IAM role via EKS's OIDC provider (IRSA), giving its pods AWS permissions
without node-level credentials.

### Config

```yaml
apiVersion: v1
kind: ServiceAccount
metadata:
  name: s3-reader
  namespace: data
  annotations:
    ____: arn:aws:iam::111122223333:role/s3-reader-role
```

### Answer

`eks.amazonaws.com/role-arn`

### Why

IRSA works by annotating the service account with
`eks.amazonaws.com/role-arn`; the EKS pod identity webhook then injects a
projected OIDC token and env vars so SDKs call `AssumeRoleWithWebIdentity` for
that role. Permissions become per-pod instead of per-node — the
least-privilege pattern for EKS workloads.

## aws-cloud-L3-03-containers-q12

```yaml
id: aws-cloud-L3-03-containers-q12
format: order-steps
difficulty: 3
tags: [ecs, deployment, ecr]
source: https://docs.aws.amazon.com/cli/latest/reference/ecs/update-service.html
last-verified: 2026-09-26
status: verified
```

### Stem

Order the steps of a standard rolling deployment of a new application version
to an existing ECS service using immutable image tags.

### Steps

- A) Update the service to reference the new task definition revision
- B) Build the image and push the new tag to ECR
- C) ECS scheduler starts new tasks and drains old ones within min/max healthy percent bounds
- D) Register a new task definition revision pointing at the new image tag

### Answer

B, D, A, C

### Why

Task definitions are immutable, so a new image means a new revision: push the
image, register the revision that references it, point the service at that
revision, and let the deployment controller roll tasks over while honoring
`minimumHealthyPercent`/`maximumPercent`. Skipping the new revision (mutable
`:latest` tags) is what forces `--force-new-deployment` hacks.
