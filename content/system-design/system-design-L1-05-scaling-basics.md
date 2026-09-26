---
lesson: system-design-L1-05-scaling-basics
title: Vertical vs horizontal scaling
skill: system-design
track: scalability-availability
level: L1
status: verified
version-pin: none
question-count: 12
updated: 2026-09-26
---

## system-design-L1-05-scaling-basics-q01

```yaml
id: system-design-L1-05-scaling-basics-q01
skill: system-design
level: L1
lesson: system-design-L1-05-scaling-basics
format: mcq
difficulty: 1
tags: [vertical-scaling, horizontal-scaling]
source: https://docs.aws.amazon.com/wellarchitected/latest/reliability-pillar/design-principles.html
last-verified: 2026-09-26
status: verified
```

### Stem

A service is out of capacity. One option is a bigger machine; the other is
more machines. Which names match?

### Options

- A) Both are vertical scaling; horizontal means moving to the cloud
- B) Bigger machine = vertical scaling; more machines = horizontal scaling
- C) Both are horizontal scaling; vertical means adding storage only
- D) Bigger machine = horizontal scaling; more machines = vertical scaling

### Answer

B

### Why

Scaling *up* (vertically) grows one node's resources; scaling *out*
(horizontally) adds nodes and spreads load across them. The vocabulary
matters because the two paths have opposite failure characteristics: one
larger blast radius versus many smaller ones.

### Why not

- A) Cloud migration is orthogonal; both models exist on-prem and in cloud.
- C) Storage growth is just one resource dimension of scaling up.
- D) Swapped terms — a common slip that derails whiteboard discussions.

## system-design-L1-05-scaling-basics-q02

```yaml
id: system-design-L1-05-scaling-basics-q02
skill: system-design
level: L1
lesson: system-design-L1-05-scaling-basics
format: mcq
difficulty: 1
tags: [vertical-scaling, spof, limits]
source: https://docs.aws.amazon.com/wellarchitected/latest/reliability-pillar/design-principles.html
last-verified: 2026-09-26
status: verified
```

### Stem

Beyond cost, what are the two structural limits of scaling a service only
vertically?

### Options

- A) DNS propagation and TLS certificate size
- B) Software licenses and rack space
- C) There are none — vertical scaling is strictly superior to horizontal
  scaling whenever the budget allows a bigger machine
- D) A hardware ceiling on how big one machine can get, and a single point
  of failure with a total blast radius

### Answer

D

### Why

The biggest available machine bounds vertical growth, and however big it is,
it's still one machine: when it fails, everything it hosted fails with it.
The Well-Architected reliability pillar's principle "scale horizontally to
increase aggregate workload availability" exists precisely to replace one
large resource with multiple small ones that share no common failure point.

### Why not

- A) Neither has anything to do with machine size.
- B) Real operational annoyances, but not the structural argument — you can
  buy licenses; you can't buy a 100x-larger single box.
- C) Vertical scaling is often the right *first* move (simple, no
  distribution problems) — but it's bounded, not superior.

## system-design-L1-05-scaling-basics-q03

```yaml
id: system-design-L1-05-scaling-basics-q03
skill: system-design
level: L1
lesson: system-design-L1-05-scaling-basics
format: what-breaks
difficulty: 2
tags: [statefulness, local-disk, horizontal-scaling]
source: https://12factor.net/processes
last-verified: 2026-09-26
status: verified
```

### Stem

An app that saves user uploads to its local disk is horizontally scaled to
three instances. What breaks?

### Scenario

A single-server app stores uploaded profile photos under `/var/uploads` and
serves them from there. Ops clones it to three instances behind a load
balancer.

### Options

- A) Nothing — the operating system transparently shares `/var/uploads`
  across the fleet, so every instance sees every uploaded file
- B) The load balancer synchronizes the three disks
- C) Uploads start failing validation
- D) Uploads land on one instance's disk, so subsequent requests served by
  the other two return 404 for those files

### Answer

D

### Why

Local disk is per-instance state. Twelve-factor's rule — processes are
stateless; anything persistent lives in a backing service — exists exactly
for this moment: the upload must go to shared object storage (e.g. S3) so
any instance can serve it. Until then, correctness depends on which server
the balancer happens to pick.

### Why not

- A) Separate VMs/containers have separate filesystems unless you explicitly
  mount shared storage.
- B) Load balancers route packets; they know nothing of filesystems.
- C) Validation logic is unchanged; storage locality is what broke.

## system-design-L1-05-scaling-basics-q04

```yaml
id: system-design-L1-05-scaling-basics-q04
skill: system-design
level: L1
lesson: system-design-L1-05-scaling-basics
format: mcq
difficulty: 2
tags: [statelessness, sessions, backing-services]
source: https://12factor.net/processes
last-verified: 2026-09-26
status: verified
```

### Stem

What property must an application process have so that any instance can
serve any request — the precondition for easy horizontal scaling?

### Options

- A) Statelessness — persistent data and sessions live in external backing
  services, not in the process
- B) Read-only access to its database, so instances cannot write conflicting
  state
- C) Idempotency of every endpoint, so a request routed to a second instance
  can safely repeat whatever the first one did
- D) A single-threaded execution model

### Answer

A

### Why

If a process keeps nothing that future requests depend on — sessions in
Redis, files in object storage, data in the database — instances become
interchangeable: add one, kill one, route anywhere. That interchangeability
is what lets a load balancer and autoscaler do their jobs mechanically.

### Why not

- B) Writes are fine — they go to a shared backing service, which is the
  point.
- C) Idempotency helps retries, but a stateful process breaks scaling even
  with idempotent endpoints.
- D) Threading is an internal concern; multi-threaded stateless processes
  scale fine.

## system-design-L1-05-scaling-basics-q05

```yaml
id: system-design-L1-05-scaling-basics-q05
skill: system-design
level: L1
lesson: system-design-L1-05-scaling-basics
format: order-steps
difficulty: 2
tags: [autoscaling, scale-out]
source: https://docs.aws.amazon.com/autoscaling/ec2/userguide/what-is-amazon-ec2-auto-scaling.html
last-verified: 2026-09-26
status: verified
```

### Stem

CPU load rises on a fleet managed by an autoscaler behind a load balancer.
Order what happens until users benefit.

### Steps

- A) A new instance is launched from the fleet's template
- B) The scaling metric (e.g. average CPU) crosses its threshold and the
  scale-out policy triggers
- C) The load balancer starts routing a share of traffic to the new instance
- D) The new instance boots, starts the app, and passes health checks
- E) Average load per instance drops

### Answer

B, A, D, C, E

### Why

Scale-out is metric → launch → become healthy → take traffic. The
often-missed implication: the pipeline takes minutes (boot + app start +
health checks), so autoscaling absorbs gradual growth but not an
instantaneous spike — sudden bursts need headroom or a queue in front.

## system-design-L1-05-scaling-basics-q06

```yaml
id: system-design-L1-05-scaling-basics-q06
skill: system-design
level: L1
lesson: system-design-L1-05-scaling-basics
format: what-breaks
difficulty: 2
tags: [vertical-scaling, downtime, resize]
source: https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/USER_ModifyInstance.Settings.html
last-verified: 2026-09-26
status: verified
```

### Stem

To handle peak-hour load, a team resizes their single database server to a
larger instance class — during peak hours. What breaks?

### Scenario

A single-node relational database is at 95% CPU at midday. The team applies
an instance-class change immediately rather than in the maintenance window.

### Options

- A) The database silently discards writes during the resize
- B) The resize requires a restart — the only database goes down exactly
  when traffic is highest
- C) The resize is instant and lossless in all cases
- D) Only new connections are affected; existing queries continue through
  the reboot

### Answer

B

### Why

Vertical scaling of a single node is not free: for a DB instance class
change, the RDS settings table states "Downtime occurs during this change".
Applying it immediately puts that downtime at peak; deferring moves it to the
maintenance window, and Multi-AZ minimizes it. This is the operational face of
"vertical scaling = downtime risk": the unit you're growing is the unit
serving traffic.

### Why not

- A) Committed writes aren't discarded; availability is what's lost, not
  durability.
- C) Some resizes are fast, none are guaranteed instant on a single node;
  "apply immediately" means "outage now".
- D) A reboot terminates existing connections and in-flight queries too.

## system-design-L1-05-scaling-basics-q07

```yaml
id: system-design-L1-05-scaling-basics-q07
skill: system-design
level: L1
lesson: system-design-L1-05-scaling-basics
format: mcq
difficulty: 2
tags: [read-replicas, read-scaling]
source: https://aws.amazon.com/rds/features/read-replicas/
last-verified: 2026-09-26
status: verified
```

### Stem

A read-heavy app adds database read replicas. Which kind of load does this
scale, and which does it not?

### Options

- A) Scales writes; reads must stay on the primary
- B) Scales neither; replicas exist only for backups
- C) Scales both reads and writes evenly
- D) Scales reads by spreading them over replicas; writes still all go to
  the single primary

### Answer

D

### Why

Read replicas serve read-only traffic from asynchronously replicated copies,
so read throughput scales with replica count — but every write still funnels
through the one primary, which remains the write ceiling. Write scaling
requires different tools (bigger primary, sharding).

### Why not

- A) Backwards — replicas are the read path.
- B) Replicas can serve as failover material, but "read scaling" is their
  headline feature.
- C) Replicas replay the primary's writes; adding them adds zero write
  capacity.

## system-design-L1-05-scaling-basics-q08

```yaml
id: system-design-L1-05-scaling-basics-q08
skill: system-design
level: L1
lesson: system-design-L1-05-scaling-basics
format: what-breaks
difficulty: 2
tags: [connection-exhaustion, database, bottleneck-shift]
source: https://aws.amazon.com/rds/proxy/
last-verified: 2026-09-26
status: verified
```

### Stem

The app tier autoscales from 4 to 40 instances during a spike. The database
tier is unchanged. What breaks first?

### Scenario

Each app instance opens a pool of 25 database connections at startup. The
single database comfortably handled 4 instances. A traffic spike scales the
app tier to 40 instances.

### Options

- A) Nothing — the managed database observes the larger application fleet
  and automatically grows its own instance class and connection limit to
  follow the app tier
- B) The app instances fail to boot without database approval
- C) The database hits its connection limit and memory pressure — 1,000
  connections from a fleet sized for 100 — and starts refusing or degrading
- D) The load balancer runs out of ports at 40 instances

### Answer

C

### Why

Horizontal scaling of a stateless tier multiplies pressure on the stateful
tier behind it: connections, locks, IOPS. Each database connection consumes
server memory, which is why connection limits exist and why AWS positions
RDS Proxy as a pool that shares connections, "reducing the stress on
database compute and memory resources" that new connections cause. Scaling one tier moves the bottleneck; it
doesn't remove it.

### Why not

- A) The database is a separate, un-autoscaled resource; nothing grows it
  implicitly.
- B) App instances boot fine — they then pile connections onto the database.
- D) 40 backends is trivial for any load balancer.

## system-design-L1-05-scaling-basics-q09

```yaml
id: system-design-L1-05-scaling-basics-q09
skill: system-design
level: L1
lesson: system-design-L1-05-scaling-basics
format: mcq
difficulty: 1
tags: [availability, redundancy, blast-radius]
source: https://docs.aws.amazon.com/wellarchitected/latest/reliability-pillar/design-principles.html
last-verified: 2026-09-26
status: verified
```

### Stem

Besides capacity, what does horizontal scaling buy that vertical scaling
cannot?

### Options

- A) Faster individual requests
- B) Redundancy — one instance failing takes down a fraction of capacity
  instead of the whole service
- C) Lower total hardware cost in every case, since many small commodity
  machines always undercut one large one
- D) Simpler application architecture

### Answer

B

### Why

Multiple smaller nodes turn a total failure into a partial one: the
Well-Architected reliability principle is to replace one large resource with
multiple small ones so that they "don't share a common point of
failure".
Availability, not just throughput, is the second dividend of scaling out.

### Why not

- A) A single request runs on one node either way; horizontal scale doesn't
  speed it up.
- C) Sometimes cheaper, sometimes not — cost depends on workload and
  utilization; it's not the structural benefit.
- D) The opposite: distribution adds complexity (state, coordination,
  deployment).

## system-design-L1-05-scaling-basics-q10

```yaml
id: system-design-L1-05-scaling-basics-q10
skill: system-design
level: L1
lesson: system-design-L1-05-scaling-basics
format: what-breaks
difficulty: 2
tags: [autoscaling, flapping, cooldown]
source: https://docs.aws.amazon.com/autoscaling/ec2/userguide/ec2-auto-scaling-scaling-cooldowns.html
last-verified: 2026-09-26
status: verified
```

### Stem

An autoscaler is configured with aggressive thresholds and no
cooldown/stabilization period. What breaks?

### Scenario

Scale out when CPU > 60%, scale in when CPU < 50%, evaluated every 30
seconds, cooldown disabled. Traffic hovers around the threshold.

### Options

- A) The fleet flaps — instances launch and terminate in a loop, as each
  scaling action pushes average CPU across the opposite threshold before the
  last action settles
- B) Instances scale out but never back in — with no cooldown the scale-in
  evaluation is skipped, so the fleet ratchets upward until it reaches the
  group's maximum size
- C) CPU metrics stop being collected
- D) The autoscaler refuses the configuration

### Answer

A

### Why

A cooldown exists so the autoscaler waits for the previous action to take
effect before acting on metrics again. Without it, a scale-out drops average
CPU below the scale-in line, triggering a scale-in that pushes CPU back over
the scale-out line — churn that costs money, thrashes connections on every
scale-in, and never stabilizes. Thresholds need a gap *and* time damping.

### Why not

- B) The symmetric thresholds guarantee scale-in triggers — that's the loop.
- C) Metrics keep flowing; they're what drives the flapping.
- D) The config is legal; the behavior is just bad.

## system-design-L1-05-scaling-basics-q11

```yaml
id: system-design-L1-05-scaling-basics-q11
skill: system-design
level: L1
lesson: system-design-L1-05-scaling-basics
format: order-steps
difficulty: 2
tags: [stateless-refactor, migration, scale-out]
source: https://12factor.net/processes
last-verified: 2026-09-26
status: verified
```

### Stem

Order the steps to take a stateful single-server web app to a horizontally
scaled fleet without breaking users.

### Steps

- A) Add a load balancer in front of the (still single) instance
- B) Move session state out of process memory into a shared store (e.g.
  Redis)
- C) Move file writes off local disk into shared object storage
- D) Add more instances behind the load balancer
- E) Enable autoscaling policies on the fleet

### Answer

B, C, A, D, E

### Why

Externalize state *first* — sessions and files are what make instances
non-interchangeable. Once the process is stateless, the infrastructure steps
(balancer, more instances, autoscaling) are mechanical. Doing D before B/C
ships the logged-out-users and missing-uploads bugs to production.

## system-design-L1-05-scaling-basics-q12

```yaml
id: system-design-L1-05-scaling-basics-q12
skill: system-design
level: L1
lesson: system-design-L1-05-scaling-basics
format: what-breaks
difficulty: 2
tags: [health-checks, shallow-checks, routing]
source: https://aws.amazon.com/builders-library/implementing-health-checks/
last-verified: 2026-09-26
status: verified
```

### Stem

A fleet's health check endpoint is a static "return 200" handler. One
instance's app deadlocks. What breaks?

### Scenario

Ten instances behind a load balancer expose `/health`, implemented as an
immediate static 200 that touches no application logic. One instance's
worker pool deadlocks: it accepts TCP connections but never answers real
requests.

### Options

- A) The load balancer notices slow real requests and removes it anyway by
  default
- B) The instance fails the health check because deadlocks close sockets
- C) The dead instance keeps passing health checks and keeps receiving ~10%
  of traffic — those requests hang or fail indefinitely
- D) The other nine instances absorb its traffic automatically

### Answer

C

### Why

A health check only proves what it exercises. A static 200 proves the HTTP
listener is alive — not that the application can do work, which is the thing
the load balancer actually needs to know. The AWS Builders' Library
distinguishes liveness from dependency/functional checks for this reason: the
check should minimally exercise the serving path, or gray failures stay in
rotation forever.

### Why not

- A) Classic load balancers route on health checks, not per-request latency
  judgments, unless you add outlier-detection features explicitly.
- B) The listener thread still accepts and answers `/health` — that's
  precisely the gray-failure trap.
- D) Traffic only shifts when the instance is marked unhealthy, which this
  check will never do.
