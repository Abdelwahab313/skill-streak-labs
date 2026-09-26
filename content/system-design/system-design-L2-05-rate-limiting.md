---
lesson: system-design-L2-05-rate-limiting
title: Rate limiting
skill: system-design
track: fundamentals
level: L2
status: verified
version-pin: none
question-count: 12
updated: 2026-09-26
---

## system-design-L2-05-rate-limiting-q01

```yaml
id: system-design-L2-05-rate-limiting-q01
format: mcq
difficulty: 2
tags: [rate-limiting, http-429]
source: https://www.rfc-editor.org/rfc/rfc6585.html#section-4
last-verified: 2026-09-26
status: verified
```

### Stem

Which HTTP status code tells a client it has sent too many requests and
should slow down, and which header tells it how long to wait?

### Options

- A) 429 with `Keep-Alive`
- B) 503 with `X-Slow-Down`
- C) 429 with `Retry-After`
- D) 403 with `Retry-After`

### Answer

C

### Why

RFC 6585 defines 429 Too Many Requests specifically for rate limiting
and notes the response MAY include a `Retry-After` header indicating how
long to wait before retrying. Well-behaved clients and SDKs key their
backoff on exactly this pair, which is why returning anything else
degrades ecosystem behavior.

### Why not

- A) `Keep-Alive` is a connection-management header, unrelated to
  retrying.
- B) 503 signals server-side unavailability, not client misbehavior;
  `X-Slow-Down` is invented.
- D) 403 means the request is refused for authorization-type reasons —
  it tells the client "never", not "later".

## system-design-L2-05-rate-limiting-q02

```yaml
id: system-design-L2-05-rate-limiting-q02
format: mcq
difficulty: 3
tags: [token-bucket, bursts]
source: https://stripe.com/blog/rate-limiters
last-verified: 2026-09-26
status: verified
```

### Stem

A token bucket has capacity 60 and refills at 1 token/second. A client
that has been idle for 10 minutes suddenly sends 80 requests in one
second. What happens?

### Options

- A) 60 requests pass immediately (the full bucket), 20 are rejected;
  then the client can sustain about 1 request/second
- B) All 80 pass, because the client "saved up" 600 tokens while idle
- C) All 80 are rejected until the bucket refills from zero
- D) Exactly 1 request passes, because the rate is 1/second

### Answer

A

### Why

The bucket caps accumulated credit at its capacity: idle time fills it
to 60, never beyond. A burst spends whatever is in the bucket instantly,
and after that the client is throttled to the refill rate. This is the
token bucket's defining property — it permits bounded bursts while
enforcing a long-term average — and why Stripe chose it for API rate
limiting.

### Why not

- B) Unbounded saving is precisely what the capacity parameter prevents.
- C) The bucket was full, not empty — idle clients are the best-funded
  ones.
- D) 1/second is the *refill* rate, not a per-second admission cap; the
  stored tokens are spendable at once.

## system-design-L2-05-rate-limiting-q03

```yaml
id: system-design-L2-05-rate-limiting-q03
format: mcq
difficulty: 3
tags: [leaky-bucket, token-bucket, smoothing]
source: https://nginx.org/en/docs/http/ngx_http_limit_req_module.html
last-verified: 2026-09-26
status: verified
```

### Stem

When would you pick a leaky bucket (queue drained at a constant rate)
over a token bucket for admission control?

### Options

- A) When downstream must see a smooth, constant request rate and bursts
  are unacceptable — e.g. feeding a fragile legacy system
- B) When you cannot afford any memory per client
- C) When clients need to burst after idle periods
- D) When requests over the limit must be rejected immediately with an
  error rather than delayed, so clients get instant feedback

### Answer

A

### Why

The leaky bucket's output side is a constant drain: whatever arrives,
downstream sees at most the configured rate, with excess queued (adding
delay) or dropped. That smoothing is its distinguishing feature — and
its cost, since bursty-but-legitimate traffic gets delayed. A token
bucket makes the opposite choice: bursts up to bucket size pass
untouched. nginx's `limit_req`, which uses the leaky bucket method, shows
the shaping: over-rate requests are "delayed such that requests are
processed at a defined rate".

### Why not

- B) Both need per-client state (queue or counter); neither is free.
- C) Burst tolerance is the token bucket's selling point, not the leaky
  bucket's.
- D) The classic leaky bucket *shapes* (delays) traffic; immediate
  reject-over-delay is more natural with token buckets or windows.

## system-design-L2-05-rate-limiting-q04

```yaml
id: system-design-L2-05-rate-limiting-q04
format: what-breaks
difficulty: 3
tags: [fixed-window, boundary-burst]
source: https://blog.cloudflare.com/counting-things-a-lot-of-different-things/
last-verified: 2026-09-26
status: verified
```

### Stem

A limiter allows 100 requests per fixed one-minute window, resetting the
counter at the top of each minute. What breaks?

### Scenario

A client sends 100 requests at 11:59:30–11:59:59, and another 100 at
12:00:00–12:00:30. All 200 are admitted.

### Options

- A) Requests in the second window are wrongly rejected
- B) The limit is effectively doubled across window boundaries — 200
  requests land in 60 seconds, so backends sized for 100/min get twice
  the burst the limit promised to prevent
- C) The counter overflows and blocks all clients
- D) Nothing — each calendar window admitted exactly 100 requests, so the
  limiter honored its contract and the backend saw only the promised load
  in every accounting period it defines

### Answer

B

### Why

Fixed windows count against calendar buckets, not against "any 60-second
span": traffic packed around a boundary legally achieves ~2x the
intended rate. Cloudflare's rate-limiter writeup describes moving to a
sliding-window approximation (weighting the previous window's count) for
exactly this reason. If the limit exists to protect capacity, the
boundary burst defeats its purpose while technically obeying its letter.

### Why not

- A) Both windows admitted exactly their quota — nothing is wrongly
  rejected; too much is *accepted*.
- C) Counters reset per window; there is no overflow mechanism at these
  magnitudes.
- D) "Honored per window" is the trap: the protected resource
  experiences rate over sliding time, not calendar buckets.

## system-design-L2-05-rate-limiting-q05

```yaml
id: system-design-L2-05-rate-limiting-q05
format: mcq
difficulty: 3
tags: [sliding-window, approximation]
source: https://blog.cloudflare.com/counting-things-a-lot-of-different-things/
last-verified: 2026-09-26
status: verified
```

### Stem

Cloudflare's sliding-window counter estimates the current rate using two
fixed-window counters. How?

### Options

- A) It stores an individual timestamp for every request in a per-key
  sorted log and, on each check, counts the entries that fall within the
  trailing 60-second span
- B) It doubles the current window's count as a safety margin
- C) It averages the last ten windows' counts
- D) It adds the current window's count to the previous window's count
  weighted by how much of the previous window still overlaps the sliding
  60-second span

### Answer

D

### Why

With the sliding span 40% into the current window, the estimate is
`current_count + 0.6 × previous_count` — two counters and a weight
instead of a per-request timestamp log. It assumes requests were evenly
spread through the previous window, an approximation Cloudflare measured
as accurate enough in production while keeping memory O(1) per key.

### Why not

- A) That is the exact sliding *log* algorithm — accurate but O(requests)
  memory per key, which is what the counter variant avoids.
- B) A fixed multiplier isn't rate estimation at all.
- C) Long-run averaging would react far too slowly to bursts.

## system-design-L2-05-rate-limiting-q06

```yaml
id: system-design-L2-05-rate-limiting-q06
format: what-breaks
difficulty: 3
tags: [distributed-state, local-counters]
source: https://stripe.com/blog/rate-limiters
last-verified: 2026-09-26
status: verified
```

### Stem

A "100 req/min per API key" limit is enforced with in-memory counters on
each of 20 stateless API servers behind a round-robin load balancer.
What breaks?

### Scenario

Each server tracks its own counter per key. Requests from one key are
spread evenly across all 20 servers.

### Options

- A) Each server rejects everything past 5 req/min, so the key is
  over-throttled
- B) Counters conflict and the load balancer starts pinning the key to
  one server
- C) The effective limit becomes ~2,000 req/min — each server sees only
  1/20th of the key's traffic and none of them trips its local threshold
- D) Memory usage explodes because keys are duplicated

### Answer

C

### Why

Local counters measure local traffic; a key spraying across N servers
gets N times the intended allowance. Enforcing a global limit requires
shared state (a central store like Redis with atomic increments), sticky
routing of each key to one enforcement point, or accepting an
approximation (e.g. dividing the limit by N works only when traffic is
perfectly even and the fleet size is stable).

### Why not

- A) Servers enforce 100/min *each*, not 100/20 — nothing divides the
  threshold automatically.
- B) Load balancers don't observe rate-limit counters; no such feedback
  exists.
- D) 20 small counters per key is trivial memory; the failure is
  correctness, not cost.

## system-design-L2-05-rate-limiting-q07

```yaml
id: system-design-L2-05-rate-limiting-q07
format: what-breaks
difficulty: 3
tags: [retry-storm, backoff, client-behavior]
source: https://aws.amazon.com/builders-library/timeouts-retries-and-backoff-with-jitter/
last-verified: 2026-09-26
status: verified
```

### Stem

A service starts returning 429s under load. Its clients are configured
to retry immediately on any error, up to 5 times. What breaks?

### Scenario

Thousands of client instances share the service. The 429s begin when
the service reaches its capacity limit. No client honors `Retry-After`
or uses backoff.

### Options

- A) The 429 responses automatically slow the clients down through TCP
  backpressure, since each rejected request leaves unread bytes on the
  connection that stall the next send
- B) Nothing — retries are free because 429 responses are small
- C) Clients crash after five failures, reducing load
- D) Every throttled request multiplies into up to 5 more — a retry
  storm that amplifies exactly the overload the 429s were shedding, and
  synchronized retries arrive in waves

### Answer

D

### Why

Rate limiting only sheds load if rejected work stays rejected for a
while; immediate retries convert one unit of offered load into up to
six. AWS's Builders' Library prescribes the standard remedy — capped
exponential backoff with jitter (to de-synchronize the waves) — and,
deeper, limiting retries locally with a token bucket so clients stop
amplifying when errors persist. Honoring the server's `Retry-After` adds
the server's own estimate of when to come back.

### Why not

- A) TCP backpressure applies to unread bytes on a connection, not to
  application-level request loops.
- B) The response is cheap; the *request processing* (connection, TLS,
  auth, limiter check) at 6x volume is not.
- C) Failing after 5 attempts doesn't stop them re-entering via new
  requests; and crashing clients is not a load-shedding strategy.

## system-design-L2-05-rate-limiting-q08

```yaml
id: system-design-L2-05-rate-limiting-q08
format: what-breaks
difficulty: 3
tags: [fail-open, fail-closed, redis-outage]
source: https://stripe.com/blog/rate-limiters
last-verified: 2026-09-26
status: verified
```

### Stem

An API's rate limiter checks counters in a central Redis. Redis goes
down, and the limiter is coded to reject requests when it cannot check
the counter. What breaks?

### Scenario

The API itself and its backing services are healthy. Every request now
requires a successful Redis round trip to be admitted.

### Options

- A) Only abusive clients are affected
- B) The whole API goes down with Redis — an availability dependency on
  an auxiliary protection system turned a limiter outage into a full
  outage
- C) Redis restarts automatically, because the limiter's health checks
  detect the outage and trigger the store's built-in recovery procedure
  within seconds
- D) Requests slow down slightly but succeed

### Answer

B

### Why

Failing closed makes the limiter a single point of failure for traffic
that is overwhelmingly legitimate. Stripe's write-up of their rate
limiters emphasizes degrading gracefully: if the limiting backend is
unavailable, fail open (admit) — brief unlimited traffic is usually a
smaller risk than total unavailability, and the origin still has its own
overload protections. The right choice can differ for abuse-critical
endpoints (login, OTP), which argues for per-endpoint fail policies.

### Why not

- A) The limiter cannot distinguish anyone without its counters — it
  rejects everyone equally.
- C) Limiters do not manage Redis lifecycle.
- D) The coded behavior is reject-on-error, not slow-path.

## system-design-L2-05-rate-limiting-q09

```yaml
id: system-design-L2-05-rate-limiting-q09
format: mcq
difficulty: 2
tags: [load-shedding, limiter-placement]
source: https://aws.amazon.com/builders-library/using-load-shedding-to-avoid-overload/
last-verified: 2026-09-26
status: verified
```

### Stem

What distinguishes per-client rate limiting from load shedding?

### Options

- A) Load shedding applies only to databases
- B) They are two names for the same mechanism
- C) Rate limiting is enforced on the server side of the connection, while
  load shedding is the same protection implemented on the client side
  before requests are ever sent over the network
- D) Rate limiting enforces a per-client contract regardless of server
  health; load shedding drops excess work based on the server's own
  overload state regardless of who sent it

### Answer

D

### Why

The two protect different things: a rate limit is a fairness/abuse
contract ("your key gets 100/min") that fires even when the server is
idle, while load shedding is self-preservation ("I am beyond capacity,
reject cheaply before doing expensive work") that fires even when every
client is within its limit. Mature services need both — limits alone
don't help when the *sum* of within-limit traffic exceeds capacity.

### Why not

- A) Load shedding applies to any server that can be overloaded.
- B) Conflating them leaves a real gap: aggregate overload from
  compliant clients.
- C) Both are server-side admission decisions; the client-side twin is
  backoff.

## system-design-L2-05-rate-limiting-q10

```yaml
id: system-design-L2-05-rate-limiting-q10
format: fill-blank
difficulty: 2
tags: [token-bucket, parameters]
source: https://stripe.com/blog/rate-limiters
last-verified: 2026-09-26
status: verified
```

### Stem

Complete the token-bucket admission rule for a request costing one
token.

### Code

```
tokens = min(capacity, tokens + elapsed * refill_rate)
if tokens >= 1: admit; tokens -= 1
else: ____
```

### Answer

`reject` (accepted: `reject the request`, `throttle`, `return 429`)

### Why

The lazy-refill formulation needs no background timer: on each request,
credit tokens for the time elapsed since the last check (capped at
capacity), then spend one if available. An empty bucket means the client
has exhausted both its burst allowance and its steady-state rate, so the
request is rejected (HTTP 429) — or, in a shaping design, queued until a
token accrues.

## system-design-L2-05-rate-limiting-q11

```yaml
id: system-design-L2-05-rate-limiting-q11
format: order-steps
difficulty: 2
tags: [request-path, limiter-placement]
source: https://stripe.com/blog/rate-limiters
last-verified: 2026-09-26
status: verified
```

### Stem

Order the steps an API gateway takes to enforce a per-key rate limit on
an incoming request.

### Steps

- A) Identify the client (extract and validate the API key)
- B) Atomically read-and-update the key's counter/bucket in the shared
  store
- C) Compare the result against the key's limit
- D) Forward the request upstream, or return 429 with `Retry-After`
- E) Emit metrics for the decision (admitted/throttled per key)

### Answer

A, B, C, D, E

### Why

Identity comes first — a limit is meaningless until you know whose it
is — and the counter update must be atomic (e.g. a Redis
INCR-with-expiry or Lua script) so concurrent gateways don't both admit
the "last" token. The decision then routes or rejects, and metrics
close the loop: throttle rates per key are how limits get tuned and
abuse gets spotted.

## system-design-L2-05-rate-limiting-q12

```yaml
id: system-design-L2-05-rate-limiting-q12
format: order-steps
difficulty: 3
tags: [rollout, shadow-mode, tuning]
source: https://stripe.com/blog/rate-limiters
last-verified: 2026-09-26
status: verified
```

### Stem

You must introduce rate limits to a busy public API that has never had
them, without breaking legitimate integrations. Order the rollout.

### Steps

- A) Analyze traffic to pick candidate limits above observed legitimate
  peaks
- B) Run the limiter in shadow mode — evaluate and log would-be
  throttles without rejecting
- C) Review shadow results and adjust limits where real users would have
  been hit
- D) Enforce the limits, returning 429 with documented headers
- E) Communicate limits and retry guidance to API consumers before
  enforcement begins

### Answer

A, B, C, E, D

### Why

Data first (limits are empirical, not aesthetic), then shadow mode —
Stripe describes dark-launching limiters and watching what *would* have
been rejected — then tuning, then telling consumers what is coming, and
only then enforcement. Flipping to enforcement before the communication
step converts a protection feature into a surprise outage for your
best-integrated customers.
