---
lesson: sre-L3-05-load-shedding
title: Load shedding & graceful degradation
skill: sre
track: capacity-cost
level: L3
status: verified
version-pin: "nginx 1.31.6 (docker nginx) for limit_req items; Kubernetes autoscaling/v2 for the HPA item; Python 3.13 for the simulation; practice facts unpinned"
question-count: 12
updated: 2026-09-28
---

## sre-L3-05-load-shedding-q01

```yaml
id: sre-L3-05-load-shedding-q01
format: mcq
difficulty: 3
tags: [load-shedding, concurrency-limit, overload]
source: https://sre.google/sre-book/handling-overload/
last-verified: 2026-09-28
status: verified
also: [system-design-L2-05-rate-limiting]
```

### Stem

At 03:10 a TV spot sends 3× normal traffic to the product API; every
instance is at 96% CPU, p99 is 6 s and 30% of requests time out at the
client, including the ones the server finishes. What do you change first?

Constraints: the autoscaler adds instances in about 8 minutes and the spike
is expected to last 40; the API has no cheaper form of its responses; clients
give up at 3 s; each instance serves about 200 requests/s when healthy.

### Options

- A) Raise the per-instance request queue from 200 to 5,000 so no request is refused while the autoscaler catches up
- B) Cap in-flight requests per instance near its healthy 200 req/s and answer the excess with 503 at once
- C) Wait for the autoscaler; 8 minutes of 30% timeouts is cheaper than deliberately failing requests
- D) Serve a cached copy of each product page for the 40 minutes, refreshed in the background every minute

### Answer

B

### Why

The SRE book's overload goal is that "a backend task provisioned to serve a
certain traffic rate should continue to serve traffic at that rate without
any significant impact on latency, regardless of how much excess traffic is
thrown at the task", and that it "should accept only the requests that it can
process and reject the rest gracefully". At 3× load with no cap, every
request waits behind two it cannot serve, so the 30% that time out are
wasted work and the 70% served were slow. A cap keeps 200 req/s fast and
fails the rest cheaply.

### Tradeoffs

- A) breaks at a 3 s client deadline — a 5,000-deep queue at 200 req/s is 25 s of waiting, so the server does 25 s of work per request for clients that gave up at 3 s.
- B) fits — accept: about two thirds of requests get a 503 for the 8 minutes before capacity arrives, and clients need a retry policy that respects it.
- C) wins when the spike is shorter than the autoscaler's lag — here it is 40 minutes, and the 8 minutes cost 30% timeouts plus 6 s waits for everyone else.
- D) wins when a degraded response exists — the constraint says the API has none this quarter, so there is nothing cheaper to serve.

## sre-L3-05-load-shedding-q02

```yaml
id: sre-L3-05-load-shedding-q02
format: what-breaks
difficulty: 4
tags: [load-shedding, load-balancing, feedback-loop]
source: https://sre.google/workbook/managing-load/
last-verified: 2026-09-28
status: verified
```

### Stem

Your three regions each run per-instance CPU-based load shedding behind a
utilization-aware global load balancer. Pick the change.

Constraints: the balancer estimates fullness from per-request CPU cost as
reported by the instances; shed requests return 503 in under 1 ms; regions
B and C have spare capacity.

### Scenario

Region A crosses its shedding threshold first; each rejected request costs
almost no CPU, so A's per-request cost falls, the balancer reads A as the
most efficient region and sends it more traffic, and A ends up at 400 rps
returning mostly 503s while B and C idle at 40 rps.

### Options

- A) Raise region A's shedding threshold from 80% to 95% CPU so it stops shedding before the balancer reroutes to it
- B) Turn off load shedding everywhere and let the balancer alone spread the load, since the two systems fight each other
- C) Have the balancer count each shed request as a full-cost request, 120% CPU, so a shedding region reads as overloaded
- D) Shed at the balancer instead of the instances, dropping a fixed 20% of traffic whenever any region sheds

### Answer

C

### Why

This is the workbook's "when load shedding attacks" case study, where "the
load balancer didn't know that the 'efficient' requests were errors because
the load shedding and load balancing systems weren't communicating". Its fix
is the one the constraints allow: "let's say each 'error' request counts as
120% CPU utilization (any number over 100 will work). Now region A looks
overloaded. Requests will spread to B and C, and the system will equalize."

### Tradeoffs

- A) breaks at 95% — the feedback loop is unchanged, only later; once A sheds at all its cost per request drops and the balancer piles on again.
- B) wins when every region has headroom for the whole peak — then the balancer alone suffices; here the shedding exists because a region can be overrun, and without it A falls over instead of returning 503s.
- C) fits — accept: an error-aware cost model in the balancer, and a region that sheds briefly reads as full until its real cost recovers.
- D) wins when the balancer has no per-region fullness signal at all — a flat 20% drop sheds in B and C, which are idle, and A still gets its share of the remaining 80%.

## sre-L3-05-load-shedding-q03

```yaml
id: sre-L3-05-load-shedding-q03
format: predict-output
difficulty: 3
tags: [queue-depth, latency, load-shedding]
source: https://sre.google/sre-book/addressing-cascading-failures/
last-verified: 2026-09-28
status: verified
```

### Stem

To settle a review comment your team simulates one server under 1.5× its
capacity with an unbounded queue and with a queue capped at 20. What does
the script print?

Constraints: as in the script; Python 3.13.

### Code

```python
# One server, 100 requests/s of capacity, offered 150 requests/s for 60 s,
# FIFO queue, 100 ms of work per request. Unbounded queue vs a queue capped at 20.
def run(cap):
    q, done, rejected, worst = [], 0, 0, 0.0
    for tick in range(60 * 150):              # one arrival per tick, 150 per second
        now = tick / 150
        q.append(now)
        if cap is not None and len(q) > cap:
            q.pop(); rejected += 1
        # the server finishes 100 requests per second: every 1.5 ticks
        if tick % 3 != 1:                       # 2 of every 3 ticks finish one request
            if q:
                started = q.pop(0)
                worst = max(worst, now - started)
                done += 1
    return done, rejected, len(q), worst

for cap in (None, 20):
    done, rejected, queued, worst = run(cap)
    print(f"cap={cap}: served={done} rejected={rejected} still_queued={queued} worst_wait={worst:.1f}s")
```

### Options

- A) `cap=None: served=6000 rejected=0 still_queued=3000 worst_wait=20.0s` then `cap=20: served=6000 rejected=2981 still_queued=19 worst_wait=0.2s`
- B) `cap=None: served=9000 rejected=0 still_queued=0 worst_wait=0.0s` then `cap=20: served=6000 rejected=3000 still_queued=0 worst_wait=0.2s`
- C) `cap=None: served=6000 rejected=0 still_queued=3000 worst_wait=30.0s` then `cap=20: served=6000 rejected=2981 still_queued=19 worst_wait=0.1s`
- D) `cap=None: served=6000 rejected=3000 still_queued=0 worst_wait=20.0s` then `cap=20: served=6000 rejected=2981 still_queued=19 worst_wait=0.2s`

### Answer

A

### Why

Both servers serve 6,000 requests in 60 s, the capacity. The difference is
what happens to the other 3,000: unbounded, they wait, and the backlog grows
by 50 a second to 3,000, so the last request served had waited 20 s and
3,000 are still queued for clients that have long gone. Capped at 20, the
same 3,000 are refused at once and nobody served waits more than 0.2 s. The
SRE book's queue guidance is the same arithmetic: queued requests "consume
memory and increase latency", so keep queues small relative to the thread
pool "which results in the server rejecting requests early".

### Why not

- B) Assumes the queue lets the server exceed its capacity; it serves 100 a second either way.
- C) Reads the worst wait as the final backlog divided by throughput; the last request served at t=60 entered at t=40, and a 20-deep queue at 100 req/s is 0.2 s.
- D) Gives the unbounded run rejections it cannot make; with no cap nothing is refused, which is why 3,000 are still queued.

### Verified-output

```
cap=None: served=6000 rejected=0 still_queued=3000 worst_wait=20.0s
cap=20: served=6000 rejected=2981 still_queued=19 worst_wait=0.2s
```

Python 3.13.11 (darwin/arm64); the backlog of 3,000 was derived separately as 50 excess arrivals a second for 60 s.

## sre-L3-05-load-shedding-q04

```yaml
id: sre-L3-05-load-shedding-q04
format: cloze-config
difficulty: 3
tags: [limit-req, burst, nginx]
source: https://nginx.org/en/docs/http/ngx_http_limit_req_module.html
last-verified: 2026-09-28
status: verified
also: [system-design-L2-05-rate-limiting]
```

### Stem

Your mobile app fires about 15 requests when it opens, then a few a minute.
Fill in the parameter so an opening burst is served at once while a client
that sustains more than the rate is refused rather than queued.

Constraints: nginx 1.x; the limit is per client address; excess beyond the
burst must be rejected.

### Config

```nginx
limit_req_zone $binary_remote_addr zone=api:10m rate=10r/s;

server {
    location /api/ {
        limit_req zone=api burst=20 ____;
        proxy_pass http://app;
    }
}
```

### Answer

`nodelay`

### Why

`limit_req` shapes by default: excessive requests "are delayed such that
requests are processed at a defined rate" until their number exceeds the
burst, and only then rejected. The docs add that "if delaying of excessive
requests while requests are being limited is not desired, the parameter
nodelay should be used": the 20 burst slots are then spent immediately and
the 21st request in the same instant gets the error. In the reproduction
below, 30 simultaneous requests got 21 successes and 9 rejections either
way; with `nodelay` they finished in 10 ms, without it the last success came
2 s later.

### Verified-output

```
noburst  30 requests at once: {200: 1, 503: 29} elapsed=0.11s
shaped   30 requests at once: {200: 21, 503: 9} elapsed=2.01s
nodelay  30 requests at once: {200: 21, 503: 9} elapsed=0.01s
```

docker nginx (nginx/1.31.6), `rate=10r/s`; three locations with no burst, `burst=20`, and `burst=20 nodelay`; 30 requests sent at once from one address by a 30-thread Python client.

## sre-L3-05-load-shedding-q05

```yaml
id: sre-L3-05-load-shedding-q05
format: mcq
difficulty: 3
tags: [criticality, priority-shedding, batch-traffic]
source: https://sre.google/sre-book/handling-overload/
last-verified: 2026-09-28
status: verified
```

### Stem

Your catalog backend serves the storefront and, from 02:00, a nightly
re-index job that alone can drive it to capacity; on busy nights both fail
together. Which shedding rule do you add?

Constraints: the re-index can run hours late without harm; storefront
requests are the ones users see; every request carries a caller label; one
backend fleet serves both.

### Options

- A) Tag requests by criticality at the frontends; an overloaded task rejects re-index requests before storefront ones
- B) Reject requests oldest-first when a task is overloaded, so the queue stops holding work the caller has already abandoned
- C) Give both callers an equal per-second rate limit, so neither can take more than half the backend's capacity at peak
- D) Move the re-index to a 01:00 start, so its load finishes well before the morning storefront traffic arrives

### Answer

A

### Why

The SRE book's criticality levels exist for this split: storefront traffic is
CRITICAL, "the default value for requests sent from production jobs", and
the re-index is SHEDDABLE_PLUS, "the default for batch jobs, which can retry
requests minutes or even hours later". Under overload "a task ... will reject
requests of lower criticalities sooner", and criticality is set "as close as
possible to the browsers or mobile clients" and propagated, so the backend
does not need to know callers by name.

### Tradeoffs

- A) fits — accept: a criticality field carried on every request and honored by the backend's rejection order, and a re-index that sometimes finishes late.
- B) wins when abandoned requests are the waste — an age-based drop treats a user's fresh request and the batch job's alike, so storefront requests still fail whenever the job has the queue.
- C) wins when both callers deserve equal service — here one is a batch job that can wait, and a fixed half for it leaves the storefront failing at 60% of capacity.
- D) wins when the overload is only a scheduling collision — the job can already drive the backend to capacity alone, so an earlier start moves the failures rather than removing them.

## sre-L3-05-load-shedding-q06

```yaml
id: sre-L3-05-load-shedding-q06
format: mcq
difficulty: 3
tags: [graceful-degradation, degraded-responses, overload]
source: https://sre.google/sre-book/handling-overload/
last-verified: 2026-09-28
status: verified
```

### Stem

Product search ranks results by calling a personalization service that is
now overloaded and answering at 4 s; without it, results still return in 80
ms in default order. Which behavior do you ship for the overload case?

Constraints: search has a 1 s deadline; unpersonalized results are
acceptable to product for up to an hour; the personalization team needs the
afternoon to add capacity.

### Options

- A) Keep calling personalization and raise search's deadline to 5 s so every result stays personalized
- B) Fail the search with a 503 while personalization is overloaded, so users know to retry later
- C) Queue personalized ranking work until personalization recovers, serving it in arrival order afterwards
- D) Serve results in default order whenever the personalization call fails or exceeds a short budget

### Answer

D

### Why

The SRE book's first option for handling overload is to "serve degraded
responses: responses that are not as accurate as or that contain less data
than normal responses, but that are easier to compute", and the cascading
failures chapter names the search case: a less accurate but faster ranking
when overloaded. The constraints say product accepts exactly that, so the
degraded path is the one that keeps every search inside its 1 s deadline.

### Tradeoffs

- A) breaks at the 5 s deadline — every search now waits on a 4 s call, and the personalization fleet gets no relief while it is being repaired.
- B) wins when an unpersonalized result would mislead the user — the constraint says default order is acceptable, so a 503 fails a request that could have succeeded.
- C) wins when callers can wait hours for the result, as a nightly batch can — search is interactive, so work held for the afternoon misses every 1 s deadline.
- D) fits — accept: an hour of default-order results and a code path that must be exercised regularly so it works when it is needed.

## sre-L3-05-load-shedding-q07

```yaml
id: sre-L3-05-load-shedding-q07
format: what-breaks
difficulty: 4
tags: [client-side-throttling, adaptive-throttling, reject-cost]
source: https://sre.google/sre-book/handling-overload/
last-verified: 2026-09-28
status: verified
also: [backend-engineering-L3-01-idempotent-retries]
```

### Stem

Your key-value lookup backend rejects a request with "out of quota" in
about the same CPU time as it takes to serve one. Pick the change that keeps
it healthy when a client runs far over quota.

Constraints: a rejection costs 90% of a lookup's CPU; clients are internal
services you can change; the offending client keeps sending at 4× its quota
until told otherwise.

### Scenario

A client at 4× quota gets 75% of its requests rejected; the backend spends
most of its CPU producing rejections, and other clients' requests slow
down.

### Options

- A) Raise the offender's quota to its actual demand, so the backend stops paying for rejections it cannot afford
- B) Add adaptive throttling in the client library: count requests and accepts over two minutes, refuse locally past 2× accepts
- C) Make rejections cheaper by checking quota in a proxy in front of the backend, before the backend parses the request
- D) Have the backend drop over-quota requests silently without a response, so it spends nothing on writing a reply

### Answer

B

### Why

The SRE book introduces client-side throttling for exactly this backend:
when rejecting costs about as much as serving, "the backend can become
overloaded even though the vast majority of its CPU is spent just rejecting
requests". Adaptive throttling has each client keep two counters over the
last two minutes and refuse locally once requests reach K × accepts, with K
= 2 preferred; "requests above the cap fail locally without even reaching
the network", so the backend's spend on rejections stays bounded.

### Tradeoffs

- A) wins when the quota was simply set wrong — here the client is at 4× and the backend has no spare capacity, so the raise moves the overload onto every other client.
- B) fits — accept: a client that refuses locally keeps refusing for up to two minutes after the backend recovers, and about one request is still rejected per request served while state propagates.
- C) wins when a rejection is far cheaper than the work it avoids — here the lookup is a RAM read, so protocol handling is most of the cost and the proxy pays it again for every rejected request.
- D) breaks at the client's timeout — an unanswered request holds the connection until the deadline and is then retried, so the offender's 4× becomes more, not less.

## sre-L3-05-load-shedding-q08

```yaml
id: sre-L3-05-load-shedding-q08
format: debug-snippet
difficulty: 3
tags: [autoscaling, shedding-threshold, thresholds]
source: https://sre.google/workbook/managing-load/
last-verified: 2026-09-28
status: verified
```

### Stem

Since last week's rollout of load shedding, the order API returns 503s
during every lunchtime peak, yet the autoscaler never adds a pod and CPU
never passes 72%. What is the defect?

### Code

```yaml
# order-api HPA
apiVersion: autoscaling/v2
kind: HorizontalPodAutoscaler
metadata:
  name: order-api
spec:
  scaleTargetRef:
    apiVersion: apps/v1
    kind: Deployment
    name: order-api
  minReplicas: 6
  maxReplicas: 40
  metrics:
    - type: Resource
      resource:
        name: cpu
        target:
          type: Utilization
          averageUtilization: 85
---
# order-api container args (from the Deployment)
args:
  - --shed-cpu-threshold=0.70
  - --shed-reject-status=503
```

### Options

- A) `averageUtilization: 85` is too high for a latency-sensitive service; lower it to 60 and keep the shedding threshold at 70% as it is
- B) The HPA scales on average CPU while shedding is per pod, so a single hot pod sheds before the average moves; shed on the fleet average instead
- C) Shedding starts at 70% CPU and holds it there, below the 85% the autoscaler needs, so the HPA does not scale; shed above the scaling target
- D) `maxReplicas: 40` is being hit at every lunchtime peak, so the fleet cannot grow any further; raise it to 80 and the 503s stop

### Answer

C

### Why

The workbook's precaution for combining the two: "set your thresholds such
that your system autoscales before load shedding kicks in. Otherwise, your
system might start shedding traffic it could have served had it scaled up
first." Here shedding caps CPU at about 70%, the HPA waits for 85%, and the
observed 72% ceiling with no scale-up is the signature. Scaling at 70% and
shedding at, say, 90% lets capacity arrive first and keeps shedding for what
the fleet still cannot serve.

### Why not

- A) Lowering the scale target to 60 fixes the order by accident and leaves the two numbers five points apart; the defect is their order, and the fix is to state it.
- B) A fleet-average shedding signal would let a hot pod fall over while the average looks fine; per-pod shedding is right, and the ordering is what is wrong.
- D) The fleet never left `minReplicas`; CPU capped at 72% by shedding never gave the HPA a reason to grow, so the ceiling was never reached.

## sre-L3-05-load-shedding-q09

```yaml
id: sre-L3-05-load-shedding-q09
format: order-steps
difficulty: 3
tags: [overload-protection, rollout, capacity-model]
source: https://sre.google/sre-book/handling-overload/
last-verified: 2026-09-28
status: verified
```

### Stem

Your team is adding overload protection to a backend that has none. Order
the steps.

Constraints: the backend serves interactive and batch callers; its capacity
is currently described as "about 8,000 QPS".

### Steps

- A) Load-test to several times the provisioned rate and confirm latency for accepted requests holds
- B) Measure CPU per request for each criticality tier, replacing the 8,000 QPS capacity figure
- C) Turn the protection on in production
- D) Tag requests with a criticality at the frontends and propagate it
- E) Pick a utilization signal and set a rejection threshold per criticality

### Answer

D, B, E, A, C

### Why

Per-tier costs cannot be measured until requests carry a tier, so tagging
comes first: the SRE book sets criticality "as close as possible to the
browsers or mobile clients" and propagates it. It then warns that modeling
capacity as queries per second "often makes for a poor metric" because
request costs shift, and measures it in CPU instead; with both in place a
task can "reject requests of lower criticalities sooner" as utilization
approaches per-level thresholds. Its acceptance test is that a task keeps serving its rate
"somewhere above 2x or even 10x what the task is provisioned to process",
which is run before the protection is trusted in production.

## sre-L3-05-load-shedding-q10

```yaml
id: sre-L3-05-load-shedding-q10
format: mcq
difficulty: 4
tags: [deadlines, deadline-propagation, wasted-work]
source: https://sre.google/workbook/managing-load/
last-verified: 2026-09-28
status: verified
```

### Stem

During overload your search frontend's 3 s client deadline expires on 40%
of requests, yet the backend's own metrics show it completing every one of
them, many at 8 to 12 s. Which change do you make?

Constraints: the frontend sets a deadline; backend calls are made with a
hardcoded 30 s timeout; the backend cannot be scaled this week.

### Options

- A) Raise the client deadline to 15 s so the backend's completed answers arrive before the client gives up waiting
- B) Shorten the backend call's hardcoded timeout from 30 s to 3 s so no call can outlive the frontend's deadline
- C) Propagate the frontend's remaining deadline on each backend call; the backend drops queued work already past it
- D) Have the frontend cancel and immediately retry, on another backend task, any call not answered within 1 s

### Answer

C

### Why

The workbook's rule for load management with RPC: "we recommend that the
server terminates requests that take too long, and that clients cancel
requests that are no longer useful to them. For example, a server shouldn't
start an expensive search operation if the client already returned an error
to the user." The SRE book adds the mechanism, deadline propagation, and the
cost of skipping it: "you don't get credit for late assignments with RPCs".
Here 40% of the backend's work is for clients that left at 3 s; dropping it
frees that capacity for the requests still alive.

### Tradeoffs

- A) breaks at the user — 15 s searches are an outage in a slower form, and the backend still spends its capacity on answers nobody waits for.
- B) wins when every call starts the instant the request arrives — a fixed 3 s on a call that starts 2 s into the request still lets the backend work 2 s past the client's deadline; propagation carries the remaining time.
- C) fits — accept: a deadline field on every call, a deadline check before each expensive stage in the backend, and a few hundred milliseconds of margin for transit.
- D) wins when only a few backend tasks are overloaded, where the book retries on another task at once — here the whole backend is overloaded, so each search arrives up to three times and none finishes sooner.

## sre-L3-05-load-shedding-q11

```yaml
id: sre-L3-05-load-shedding-q11
format: what-breaks
difficulty: 3
tags: [per-customer-quotas, global-overload, isolation]
source: https://sre.google/sre-book/handling-overload/
last-verified: 2026-09-28
status: verified
```

### Stem

Your internal geocoding backend serves 12 teams; a global overload today
made every team's requests fail together. Pick the protection to add.

Constraints: capacity is 10,000 CPU-seconds per second across the fleet;
each team's usage is negotiated and known; the shedding signal is CPU.

### Scenario

One team's new pipeline ran at 6× its agreed usage; the backend shed at its
CPU threshold in arrival order, so eleven well-behaved teams saw the same
error rate as the offender.

### Options

- A) Per-customer CPU quotas from the negotiated usage, enforced at the backend so only a team over its quota gets errors during global overload
- B) A single global rate limit at 10,000 CPU-seconds per second, so no caller can drive the backend past its capacity
- C) A separate backend fleet per team, sized from its negotiated usage, so one team's overload cannot reach the others' capacity
- D) A lower CPU shedding threshold, so the backend starts rejecting earlier, before it reaches the point where every team fails

### Answer

A

### Why

The SRE book: "When global overload does occur, it's vital that the service
only delivers error responses to misbehaving customers, while other customers
remain unaffected. To achieve this outcome, service owners provision their
capacity based on the negotiated usage with their customers and define
per-customer quotas according to these agreements." The quotas may sum to
more than capacity, since customers rarely peak together; what matters is
that a team at 6× is the one rejected.

### Tradeoffs

- A) fits — accept: real-time aggregation of per-customer usage across every backend task, and quota negotiations that must be kept current as teams grow.
- B) breaks at the same overload — a global cap without customer identity still rejects in arrival order, so all twelve teams share the errors exactly as today.
- C) wins when a few large customers justify dedicated capacity — twelve fleets for twelve teams multiplies idle capacity and leaves each small fleet easier to overrun.
- D) wins when the failure is the fleet falling over rather than the fairness of who fails — an earlier threshold sheds sooner, still in arrival order, still from everyone.

## sre-L3-05-load-shedding-q12

```yaml
id: sre-L3-05-load-shedding-q12
format: predict-output
difficulty: 3
tags: [limit-req, burst, shaping]
source: https://nginx.org/en/docs/http/ngx_http_limit_req_module.html
last-verified: 2026-09-28
status: verified
also: [system-design-L2-05-rate-limiting]
```

### Stem

A teammate expects the location below to "let the first 30 requests through
and only then start limiting". A client sends 30 requests at the same
instant from one address. What does nginx do?

Constraints: nginx 1.x; nothing else has hit the zone; each request is
independent.

### Code

```nginx
limit_req_zone $binary_remote_addr zone=api:10m rate=10r/s;

server {
    location /shaped/ {
        limit_req zone=api burst=20;
        alias /usr/share/nginx/html/;
    }
}
```

### Options

- A) All 30 get a 200 within a few milliseconds; limiting only starts with the 31st request in that same second
- B) 10 get a 200 at once, the rest a 503, since 10r/s is the most the zone admits in any one second
- C) 21 get a 200 within a few milliseconds and 9 get a 503 at once, since the burst is spent instantly
- D) 21 get a 200 and 9 get a 503 at once, but the 200s are spread out, the last one about 2 s after the first

### Answer

D

### Why

The module works as a leaky bucket: one request passes at once, excess
requests "are delayed such that requests are processed at a defined rate"
until their number exceeds the burst, and those beyond it get the error
immediately. With `burst=20` and 10r/s, 20 requests queue and drain at one
per 100 ms, so the last success arrives about 2 s in, and the 9 over the
burst are rejected without waiting. Only `nodelay` makes the 21 successes
immediate.

### Why not

- A) Reads `burst` as a free allowance before any limiting; the burst is a queue drained at the configured rate, not an exemption.
- B) Reads the rate as a per-second admission cap; the rate sets the drain speed, and the burst queue holds 20 more.
- C) Describes `burst=20 nodelay`, which this location does not set; without it the burst slots are served at 10 per second.

### Verified-output

```
noburst  30 requests at once: {200: 1, 503: 29} elapsed=0.11s
shaped   30 requests at once: {200: 21, 503: 9} elapsed=2.01s
nodelay  30 requests at once: {200: 21, 503: 9} elapsed=0.01s
```

docker nginx (nginx/1.31.6); the `shaped` location is the one shown, the other two differ only in `burst`; 30 requests sent at once from one address by a 30-thread Python client, elapsed measured until the last response.
