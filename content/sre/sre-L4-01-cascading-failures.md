---
lesson: sre-L4-01-cascading-failures
title: Cascading failures
skill: sre
track: capacity-cost
level: L4
status: verified
version-pin: "Prometheus 3.15.0 (promtool) for rule items, Node 22.23.3 and Python 3 for models; concepts unpinned"
question-count: 12
updated: 2026-09-28
---

## sre-L4-01-cascading-failures-q01

```yaml
id: sre-L4-01-cascading-failures-q01
format: what-breaks
difficulty: 4
tags: [crash-loop, drop-traffic, recovery]
source: https://sre.google/sre-book/addressing-cascading-failures/
last-verified: 2026-09-28
status: verified
```

### Stem

Your search frontends crash-loop: each task serves for a few seconds after it
comes up, then dies under the load the rest cannot carry. Which move gets the
service back?

Constraints: 3 SREs on the incident; you already doubled the task count and
the new tasks crash within seconds of starting; about 10% of tasks are healthy
at any moment; the service was stable at 10,000 QPS and offered load is still
9,000 QPS; there is no batch or prefetch traffic to turn off and no degraded
mode in the binary.

### Scenario

At 14:02 a config push raised memory per request by 30%; by 14:10 tasks were
dying on OOM and the load balancer began spreading their share over survivors.

### Options

- A) Double the task count again and set the memory limit higher, so more tasks survive the load
- B) Drop traffic at the load balancer to about 1,000 QPS, let most tasks become healthy, then ramp load back
- C) Restart every task at once so they all come up together and share the load from the first second
- D) Turn off the scheduler's health-check restarts for an hour so that wedged tasks stay in the serving set and recover

### Answer

B

### Why

Once tasks die on arrival, the healthy fraction sets the capacity, not the
task count: the SRE book's example is a service healthy at 10,000 QPS that
must drop to about 1,000 QPS when only 10% of tasks are healthy, because
dropping to 9,000 QPS "will almost certainly not stop the crashes". The
book's recovery sequence is to fix the trigger (here, memory), reduce load
until crashing stops, let most servers become healthy, then ramp up, which
also warms caches and rebuilds connections before full load returns.

### Tradeoffs

- A) wins when the system runs at degraded capacity with idle resources and no death spiral — here the extra tasks already died on arrival, so the fleet size is not the limit.
- B) fits — accept: about 90% of users get errors for the minutes it takes the tasks to come up, and the memory trigger must be fixed first or the crash loop returns when traffic does.
- C) breaks at the first seconds after restart — every task starts with a cold cache and full load lands on all of them, which the book warns amplifies a cascade instead of ending it.
- D) wins when tasks are alive but the scheduler is killing them for failed health checks while they start — here they die on OOM, so no health check is in the loop.

## sre-L4-01-cascading-failures-q02

```yaml
id: sre-L4-01-cascading-failures-q02
format: predict-output
difficulty: 5
tags: [bimodal-latency, deadlines, thread-exhaustion]
source: https://sre.google/sre-book/addressing-cascading-failures/
last-verified: 2026-09-28
status: verified
trap: true
```

### Stem

A storage range went unreadable and 2% of your frontend's requests now hang
until the client deadline. What does this thread model print?

Constraints: 8 frontends with 200 worker threads each; 2,000 QPS; a normal
request holds a thread for 50 ms; the hung 2% hold one until the deadline.

### Code

```python
servers, threads_per_server = 8, 200
qps, normal_ms = 2000, 50
hang_share = 0.02
threads = servers * threads_per_server
for deadline_s in (60, 10, 2):
    normal = qps * (1 - hang_share) * normal_ms / 1000   # threads busy with normal requests
    hung = qps * hang_share * deadline_s                 # threads parked until the deadline
    served = min(1.0, threads / (normal + hung))
    print(f"deadline={deadline_s:>2}s hung_threads={hung:>6.0f} served={served:.1%} shortfall={1-served:.1%}")
```

### Options

- A) shortfall 2.0% at 60 s, 2.0% at 10 s and 2.0% at 2 s, because only the hung requests are lost
- B) shortfall 35.9% at 60 s, 20.0% at 10 s and 4.0% at 2 s, shrinking in step with the deadline
- C) shortfall 35.9% at 60 s, 0.0% at 10 s and 0.0% at 2 s, because the pool absorbs 400 parked threads
- D) shortfall 50.0% at 60 s, 0.0% at 10 s and 0.0% at 2 s, because 800 more threads are parked than exist

### Answer

C

### Why

Thread demand is arrival rate times hold time: the healthy 98% need 98
threads, but 40 hung requests per second at a 60 s deadline park 2,400
threads against a pool of 1,600, so the frontend can serve only 1,600 / 2,498
of its demand and a 2% fault becomes a 36% shortfall. At 10 s the parked
demand is 400 threads and the pool still fits everything. The SRE book's
bimodal-latency example makes the same point with a 100 s deadline turning a
5% fault into an 80.4% error rate, and its remedies are to fail fast on the
unavailable backend and to keep deadlines within an order of magnitude or two
of mean latency.

### Why not

- A) Counts only the requests that hang; the threads they hold are what starves the other 98%.
- B) Assumes the shortfall scales with the deadline; it vanishes as soon as the parked threads fit in the pool.
- D) Divides the excess parked threads by the pool size, forgetting that the pool also has to serve the healthy requests.

### Verified-output

```
deadline=60s hung_threads=  2400 served=64.1% shortfall=35.9%
deadline=10s hung_threads=   400 served=100.0% shortfall=0.0%
deadline= 2s hung_threads=    80 served=100.0% shortfall=0.0%
```

Python 3.13.11 (darwin/arm64); the ratio was recomputed by hand as 1,600 / (98 + 2,400) = 64.1%.

## sre-L4-01-cascading-failures-q03

```yaml
id: sre-L4-01-cascading-failures-q03
format: cloze-config
difficulty: 4
tags: [retry-budget, prometheus-rules, retry-ratio]
source: https://sre.google/sre-book/handling-overload/
last-verified: 2026-09-28
status: verified
also: [system-design-L3-06-idempotency-retries]
```

### Stem

Your checkout client implements the SRE book's per-client retry budget, and
you want a ticket when a client is at the point where the budget stops it
retrying. Fill in the ratio at which the book's budget cuts retries off.

Constraints: the recording rule below tracks retries as a share of all
attempts over 2 minutes, the window the book's adaptive clients use; the
alert must fire at the book's cutoff, not before.

### Config

```yaml
groups:
  - name: retry-budget
    rules:
      - record: job:rpc_client_retry:ratio_rate2m
        expr: |
          sum by (job) (rate(rpc_client_attempts_total{attempt!="1"}[2m]))
          /
          sum by (job) (rate(rpc_client_attempts_total[2m]))
      - alert: RetryBudgetExceeded
        expr: job:rpc_client_retry:ratio_rate2m{job="checkout"} > ____
        labels:
          severity: ticket
```

### Answer

`0.1` (accepted: `0.10`, `.1`)

### Why

The book's per-client budget tracks the ratio of requests that are retries
and allows a retry "only as long as this ratio is below 10%". With that cap,
a datacenter rejecting most requests grows offered load to about 1.1× instead
of the near-3× a per-request budget of three attempts allows on its own,
which is what keeps a local overload from becoming a fleet-wide one.

### Verified-output

```
Checking retry_budget.yml
  SUCCESS: 2 rules found
```

promtool 3.15.0 (prom/prometheus image, linux/arm64), with `0.1` filled in.

## sre-L4-01-cascading-failures-q04

```yaml
id: sre-L4-01-cascading-failures-q04
format: debug-snippet
difficulty: 4
tags: [deadline-propagation, wasted-work, rpc-tree]
source: https://sre.google/sre-book/addressing-cascading-failures/
last-verified: 2026-09-28
status: verified
```

### Stem

During a storage slowdown your API gateway (A) times out most requests, yet
the storage tier (C) stays busy serving them and its queue keeps growing.
This trace of one request through gateway, backend (B) and storage shows why;
what is the defect?

Constraints: A sets a 1,000 ms deadline; B and C each queue requests before a
worker picks them up.

### Code

```
  873ms B: calling C with a 2000ms deadline (140ms of A's deadline left)
 1012ms A: gave up (TimeoutError)
 1515ms C: did the work and replied
```

### Options

- A) A's 1,000 ms deadline is too short for a three-hop request; raising it to 3,000 ms lets C's reply arrive in time
- B) B sends C a fixed 2,000 ms deadline instead of the 140 ms left on A's, so C works on a request A has already abandoned
- C) C checks the deadline only when the request arrives, so it should re-check after its own 100 ms of work
- D) A should retry after the timeout with a fresh deadline, since C is healthy and the first attempt only missed by 500 ms

### Answer

B

### Why

The SRE book's rule is deadline propagation: every RPC in the tree carries the
same absolute deadline, so a server that spent 7 s of a 30 s deadline hands
the next hop 23 s. Here B invents a 2,000 ms deadline, C dequeues after 500 ms
and does the work at 1,515 ms, 500 ms after A gave up, and "you don't get
credit for late assignments with RPCs". With the 140 ms propagated, C sees on
dequeue that the deadline has passed and drops the request without work,
which is what stops the storage queue growing on abandoned requests.

### Why not

- A) A longer deadline holds A's resources longer and makes the wasted work legal instead of preventing it; the book warns high deadlines let lower-level trouble consume the upper stack.
- C) The check that matters is before the work, on dequeue; C already had the chance and passed it because the deadline it was given had 1,500 ms to spare.
- D) A retry adds a second request to an overloaded tier while the first is still being processed; the book's retry advice is to stop, not to try again with more time.

### Verified-output

```
== hardcoded
  873ms B: calling C with a 2000ms deadline (140ms of A's deadline left)
 1012ms A: gave up (TimeoutError)
 1515ms C: did the work and replied
== propagated
  820ms B: calling C with a 184ms deadline (184ms of A's deadline left)
 1011ms A: gave up (TimeoutError)
 1327ms C: deadline 184ms already passed after queueing, giving up without work
```

Node v22.23.3 (docker node:22, linux/arm64): three `node:http` servers in one process; B sleeps 800 ms, C sleeps 500 ms before checking the `x-deadline-ms` header it received, A uses `AbortSignal.timeout(1000)`.

## sre-L4-01-cascading-failures-q05

```yaml
id: sre-L4-01-cascading-failures-q05
format: mcq
difficulty: 4
tags: [queue-management, thread-pool, early-rejection]
source: https://sre.google/sre-book/addressing-cascading-failures/
last-verified: 2026-09-28
status: verified
```

### Stem

Your thread-per-request order service has 100 worker threads and a request
queue of 1,000; under a 20% traffic overshoot its p99 hits 1.1 s and clients
give up. How do you size the queue?

Constraints: traffic is steady through the day with no bursts; latency SLO
p99 under 300 ms; clients time out at 1 s; a request holds a thread for
100 ms.

### Options

- A) Keep the queue at 1,000 and add threads until the queue drains, since the threads are the bottleneck
- B) Remove the bound so the queue absorbs any overshoot and no request is rejected at the door
- C) Keep the queue at 1,000 but pop the newest request first, so fresh requests see low latency
- D) Cap the queue at 50 or fewer and reject with 503 when it is full, so overshoot fails early

### Answer

D

### Why

A full queue of 10× the threads adds 10 × 100 ms of waiting, which is the
1.1 s the SRE book computes for exactly this shape, so almost every queued
request outlives the client's 1 s timeout and is wasted work. For steady
traffic the book recommends a queue small relative to the pool, 50% or less,
so the server rejects early when it cannot sustain the arrival rate; Gmail
goes further and runs queueless, failing over to other tasks.

### Tradeoffs

- A) wins when the pool is what saturates under steady load and the queue is already short — here the 1,000-slot queue adds up to 10 × the per-request time before a thread is reached, so the tail stays past the timeout whatever the thread count.
- B) breaks at sustained overload — the queue holds requests that will be abandoned, eats memory and delivers the same over-timeout latency to every request behind them.
- C) wins when load is bursty and deadlines are propagated, where LIFO or CoDel sheds the stale requests that clients have already given up on — here traffic is steady, and the old requests still occupy the queue.
- D) fits — accept: a 20% overshoot turns into 20% fast 503s the clients must handle. Requests that are served stay within 150 ms, inside the SLO and the client timeout.

## sre-L4-01-cascading-failures-q06

```yaml
id: sre-L4-01-cascading-failures-q06
format: what-breaks
difficulty: 4
tags: [cold-cache, capacity-cache, rollouts]
source: https://sre.google/sre-book/addressing-cascading-failures/
last-verified: 2026-09-28
status: verified
```

### Stem

Your catalog service serves 30,000 QPS from an in-process cache with a 95%
hit rate over a vendor database whose contract allows 2,000 QPS. Which change
do you make?

Constraints: the vendor will not raise the quota this quarter and counts
warm-up queries against the same 2,000 QPS; the autoscaler adds tasks several
times a day and the deployment tool replaces all 40 tasks inside two minutes;
the load balancer cannot weight individual tasks; cache entries are shared
across users.

### Scenario

Every rollout and every scale-up event brings up tasks with empty caches;
their misses exceed the database quota, the vendor rejects queries, misses
error out, and the cache never warms.

### Options

- A) Overprovision the database side by moving to a contract tier that serves 30,000 QPS with an empty cache
- B) Change the deployment tool to replace one task at a time and hold each at low weight until its cache warms
- C) Move the cache out of the task into a shared cache service, so restarts and new tasks find it already warm
- D) Add a startup step that replays the last hour's hot keys against the database before a task reports ready

### Answer

C

### Why

The SRE book separates a latency cache from a capacity cache: with a 95% hit
rate against a 2,000 QPS quota this cache is a capacity cache, so the service
cannot sustain its load whenever the cache is empty. The book's options are to
overprovision, to ramp load slowly onto cold tasks, or to move caching into a
separate binary like memcache, which "also allows cache sharing between many
servers" at the cost of one more RPC; only the last survives a two-minute
fleet replacement and per-task cold starts the load balancer cannot ramp.

### Tradeoffs

- A) wins when the database side can be provisioned for the empty-cache load, which turns the capacity cache into a latency cache — here the vendor has fixed the quota for the quarter.
- B) wins when rollouts are the only cold-cache event and the balancer can hold a task at low weight — here the autoscaler also adds cold tasks and the balancer has no per-task weights.
- C) fits — accept: one extra network hop on every hit and a cache service to run and size. A replaced or new task sees the same warm cache as the fleet.
- D) breaks at the warm-up itself — 40 tasks replaying hot keys during a rollout send tens of thousands of queries at a 2,000 QPS quota, so the warm-up is what gets rejected.

## sre-L4-01-cascading-failures-q07

```yaml
id: sre-L4-01-cascading-failures-q07
format: order-steps
difficulty: 4
tags: [drop-traffic, recovery-sequence, ramp-up]
source: https://sre.google/sre-book/addressing-cascading-failures/
last-verified: 2026-09-28
status: verified
```

### Stem

Your ads-serving fleet is in a crash loop after a memory regression: tasks
die within seconds of reporting healthy. Order the recovery so that each step
makes the next one possible.

Constraints: the load balancer can drop by traffic class and by percentage;
prefetch traffic is 30% of load; a memory-limit fix is ready and applies to
each task as it restarts; dropping traffic only recovers a service whose
trigger is already fixed, otherwise the loop returns with the traffic.

### Steps

- A) Push the memory-limit fix before touching traffic, so tasks that come back up can stay up
- B) Reduce load further, indiscriminately, until the crashing stops, down to about 1% if needed
- C) Ramp traffic back up gradually once most tasks are healthy, so caches warm and connections rebuild
- D) Drop the prefetch class first, since it is the least important load
- E) Hold the reduced load until the majority of tasks are healthy and staying healthy

### Answer

A, D, B, E, C

### Why

The SRE book warns that dropping traffic only lets you recover once the
underlying problem is fixed, otherwise the cascade returns when traffic does,
so the memory fix comes first. It then says to use any mechanism that drops
less important traffic before dropping indiscriminately, to be aggressive
enough that the crashing stops, to let most servers become healthy, and only
then to ramp load back up so caches and connections are ready for it.

## sre-L4-01-cascading-failures-q08

```yaml
id: sre-L4-01-cascading-failures-q08
format: mcq
difficulty: 4
tags: [intra-layer-communication, distributed-deadlock, thread-pools]
source: https://sre.google/sre-book/addressing-cascading-failures/
last-verified: 2026-09-28
status: verified
```

### Stem

Your mailbox backends proxy a request to the backend that owns the user
whenever the frontend guesses the owner wrong, and during last week's load
spike the whole backend layer stalled with every thread pool full. Which
design change do you ship?

Constraints: 8% of requests reach the wrong backend; the frontend is yours to
change; proxied requests use the same thread pool as user requests; a
separate proxy pool was tried last quarter and still stalled the layer under a
spike.

### Options

- A) Have the wrong backend return a redirect and let the frontend resend the request to the right one
- B) Give proxied backend-to-backend requests their own thread pool, separate from user requests
- C) Double the backend thread pool so that a full pool on one backend cannot stall its neighbours
- D) Put a 200 ms deadline on backend-to-backend proxying so a stalled neighbour releases threads

### Answer

A

### Why

The SRE book's rule is to go downward in the stack: intra-layer proxying is
"susceptible to a distributed deadlock", because backend B holds a thread
while waiting on backend A, whose pool is full of threads waiting on other
backends, so saturation spreads across the layer. Its remedy is for the
backend to tell the frontend to retry on the correct backend rather than
proxying, which removes the cycle from the request path.

### Tradeoffs

- A) fits — accept: 8% of requests pay a second frontend-to-backend round trip and the frontend gains redirect logic. No backend ever waits on another backend.
- B) wins when the proxying must stay, for instance because the frontend cannot be changed — a separate pool bounds how many user threads the deadlock can take, but the proxy pool still deadlocks under load.
- C) breaks at the next spike — the cycle is still there, so a larger pool only raises the load at which every pool fills at once.
- D) wins when intra-layer calls are rare and cheap enough that a short deadline bounds the damage — here 8% of requests would fail the moment neighbours slow, and the cycle remains.

## sre-L4-01-cascading-failures-q09

```yaml
id: sre-L4-01-cascading-failures-q09
format: mcq
difficulty: 4
tags: [gc-death-spiral, restarts, canary-restart]
source: https://sre.google/sre-book/addressing-cascading-failures/
last-verified: 2026-09-28
status: verified
```

### Stem

Your 60 Java frontends are in a GC death spiral: GC CPU climbs, requests
slow, in-flight requests pile up and RAM use rises further. A teammate wants
to restart all 60 now. What do you do?

Constraints: the fleet has 20% idle CPU when healthy; traffic is at its daily
peak; nothing has changed in the last 24 hours except the traffic level.

### Options

- A) Restart all 60 at once so every task starts from a clean heap before the peak grows further
- B) Restart tasks in small batches after confirming GC is the cause, and watch the first batch before the next
- C) Add 20 more tasks and leave the existing ones alone, since idle CPU in the fleet is the missing capacity
- D) Drop 30% of traffic at the load balancer and hold it there until the GC rate on every task returns to normal

### Answer

B

### Why

The SRE book lists a GC death spiral among the cases where restarting helps,
and adds two conditions: identify the source first, so the restart does not
just shift load around, and "canary this change, and make it slowly", because
a restart during an outage caused by something like a cold cache would amplify
the cascade. A batch that comes back healthy confirms the diagnosis; a batch
that spirals again says the cause is elsewhere.

### Tradeoffs

- A) breaks at the moment 60 cold tasks take the peak together — every restarted task starts with an empty cache and a cold JIT, so the whole fleet meets peak load at its slowest.
- B) fits — accept: recovery takes several batches instead of one restart, and the tasks not yet restarted keep serving slowly. The first batch proves whether the spiral is the cause.
- C) wins when the fleet is short of capacity without a death spiral — here the spiral is in the tasks themselves, and new tasks join a fleet that is still spiralling.
- D) wins when tasks crash as soon as they become healthy, where dropping load is the only way to let them stabilise — here the tasks are alive and a restart clears the heap directly.

## sre-L4-01-cascading-failures-q10

```yaml
id: sre-L4-01-cascading-failures-q10
format: predict-output
difficulty: 4
tags: [retry-growth, retry-budget, overload-model]
source: https://sre.google/sre-book/addressing-cascading-failures/
last-verified: 2026-09-28
status: verified
also: [backend-engineering-L3-01-idempotent-retries]
```

### Stem

Your frontend offers 10,100 QPS to a backend that accepts 10,000 QPS and
rejects the rest, and it retries every rejection one second later. This
model compares three retry policies; what does it print for `naive` and
`budget`?

Constraints: rejections cost the backend nothing in this model; the budget
policy caps retries at 1% of the request rate.

### Code

```python
cap, base = 10_000, 10_100      # backend accepts 10,000 QPS; the frontend offers 10,100 QPS of new requests
budget = int(base * 0.01)       # per-process retry budget: retries may add at most 1% to the request rate
def run(policy, seconds=30):
    pending = 0                  # requests rejected in the previous second, due for retry now
    for s in range(1, seconds + 1):
        if policy == "naive":
            retries = pending
        elif policy == "budget":
            retries = min(pending, budget)
        else:
            retries = 0
        offered = base + retries
        rejected = max(0, offered - cap)
        pending = rejected
    return offered, rejected, min(offered, cap)
for p in ("naive", "budget", "none"):
    offered, rejected, useful = run(p)
    print(f"{p:<6} t=30s offered={offered} rejected={rejected} useful={useful}")
```

### Options

- A) naive offers 10,200 with 200 rejected, budget offers 10,201 with 201 rejected: retries settle after one second
- B) naive offers 10,100 with 100 rejected, budget offers 10,100 with 100 rejected: rejected requests succeed on retry
- C) naive offers 20,200 with 10,200 rejected, budget offers 10,201 with 201 rejected: rejections double every second
- D) naive offers 13,000 with 3,000 rejected, budget offers 10,201 with 201 rejected: rejections grow by 100 a second

### Answer

D

### Why

Each second the backend rejects whatever exceeds 10,000, and under the naive
policy all of it comes back on top of the 10,100 new requests, so rejections
grow by 100 per second: 100, 200, 300, and 3,000 after 30 s, which is the SRE
book's "100 QPS of retries in the first second leads to 200 QPS, then to 300
QPS" with the same numbers. A retry budget bounds the feedback: retries never
exceed 101 per second, so offered load settles at 10,201. Useful work is
10,000 in every policy in this model; in a real backend the rejections cost
CPU and file descriptors, which is how the growth becomes a crash.

### Why not

- A) Assumes the retries of second one succeed and stop; they are rejected again along with 100 new requests, so the excess accumulates.
- B) Treats retries as free replacements; the backend cannot tell a retry from a new request, so every retry is over capacity too.
- C) Models exponential growth; the excess grows by a constant 100 a second because new demand exceeds capacity by a constant 100.

### Verified-output

```
naive  t=30s offered=13000 rejected=3000 useful=10000
budget t=30s offered=10201 rejected=201 useful=10000
none   t=30s offered=10100 rejected=100 useful=10000
```

Python 3.13.11 (darwin/arm64); the naive line was recomputed by hand as 10,000 + 100 × 30.

## sre-L4-01-cascading-failures-q11

```yaml
id: sre-L4-01-cascading-failures-q11
format: what-breaks
difficulty: 4
tags: [per-client-fairness, in-flight-limits, shared-backend]
source: https://sre.google/sre-book/addressing-cascading-failures/
last-verified: 2026-09-28
status: verified
```

### Stem

Your shared search backend serves 12 internal clients, and one client's new
report feature sends queries that take 40× longer than the rest. Which
protection do you add?

Constraints: query cost varies 100× across clients and changes with each
client release; the backend has 400 worker threads per task; you cannot fork
the deployment per client this quarter.

### Scenario

During the report feature's launch that client's queries occupied nearly every
worker thread; the other 11 clients timed out even though the backend's QPS
was below its usual peak.

### Options

- A) Cap the worker threads any one client may occupy at 25% of the pool, rejecting that client's excess
- B) Give each client a QPS quota sized from its usual traffic, rejecting requests above the quota
- C) Raise the worker thread pool to 1,600 per task so one client's long queries leave room for the rest
- D) Run a separate backend deployment for the reporting client so its queries cannot touch the others

### Answer

A

### Why

The SRE book's guidance for shared resources exhausted by one keyspace or
client is to limit in-flight requests per client, for example "only allowing
25% of your threads to be occupied by any one client" so heavy load from one
misbehaving client stays fair to the rest. Threads in flight track the real
cost, latency times rate, which is why a per-client QPS quota does not
protect a pool from queries that are 40× more expensive.

### Tradeoffs

- A) fits — accept: the reporting client sees rejections at 100 in-flight queries even when the pool has idle threads. The other 11 clients keep 300 threads whatever that client sends.
- B) wins when request cost is roughly uniform across clients — the handling-overload chapter calls QPS "a poor metric" when costs vary, and here a client under its quota still fills the pool.
- C) breaks at the next expensive query class — the reporting client's 40× queries fill 1,600 threads as readily as 400, and the extra threads cost RAM on every task.
- D) wins when the deployment can be split per client — a dedicated fleet isolates the client fully, but that is ruled out this quarter and would need repeating for the next heavy client.

## sre-L4-01-cascading-failures-q12

```yaml
id: sre-L4-01-cascading-failures-q12
format: mcq
difficulty: 4
tags: [load-testing, breaking-point, recovery-testing]
source: https://sre.google/sre-book/addressing-cascading-failures/
last-verified: 2026-09-28
status: verified
```

### Stem

Your team has one week of load-test time before a launch that will triple
traffic, and wants to know whether the checkout stack will cascade. Which test
plan do you run?

Constraints: the stack has three components with separate owners; caches sit
in front of two of them; no overload protection has been verified in
production; the plan must also tell you how far load has to drop for a
broken component to recover.

### Options

- A) Ramp each component gradually until it fails, then hold at that load and record the failure mode
- B) Send the expected peak as an impulse to the whole stack and check that the error rate stays under 1% throughout
- C) Ramp and impulse each component separately past its breaking point, then step load back down to nominal
- D) Blackhole one backend in a 1% production slice, since real traffic finds limits synthetic load misses

### Answer

C

### Why

The SRE book's most important exercise is to load test until failure and
beyond, per component, since each has its own breaking point; to test both
gradual and impulse patterns, because caches make them behave differently;
and to test the return to nominal load, which answers whether a degraded
component recovers on its own and how far load must drop after servers
crash. A failure test in production is its option only once protections are
believed to work and spare capacity exists to fail over.

### Tradeoffs

- A) wins when the launch traffic will arrive as a slow ramp, as organic growth does — here it arrives as a step, a gradual ramp warms caches the step will not, and stopping at failure tells nothing about recovery.
- B) breaks at the first component to hit its wall — a whole-stack pass at peak hides which component fails first and how, and an impulse alone misses the slow-growth failure mode.
- C) fits — accept: a week of test time spent per component and a recovery measurement for each. The team learns each breaking point, its failure mode and the load at which it recovers.
- D) wins when overload protections are already verified and extra capacity stands by to fail over — here nothing is verified, so a production failure test is a launch-week outage.
