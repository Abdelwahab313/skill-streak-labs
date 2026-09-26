---
lesson: system-design-BR-04-rate-limiter-what-breaks
title: "Rate limiter: what breaks"
skill: system-design
track: fundamentals
level: BR
status: verified
version-pin: none
question-count: 10
updated: 2026-09-26
---

## system-design-BR-04-rate-limiter-what-breaks-q01

```yaml
id: system-design-BR-04-rate-limiter-what-breaks-q01
format: what-breaks
difficulty: 4
tags: [race-condition, read-modify-write, atomicity]
source: https://redis.io/docs/latest/develop/programmability/eval-intro/
last-verified: 2026-09-26
status: verified
```

### Stem

A limiter is implemented as: `GET counter` → application checks
`count < limit` → `INCR` and admit. It runs on 30 gateway instances
against one Redis. Under a burst, keys blow through their limits.
What breaks?

### Scenario

Limit: 100/min. A burst delivers 400 requests for one key within
50 ms, spread across the 30 gateways. Redis round trip: ~1 ms.

### Options

- A) The check and the increment are separate operations — dozens of
  gateways read the same pre-increment count concurrently, all see
  "99 < 100", and all admit; the fix is making the
  check-and-increment atomic at the store (a Lua script or
  INCR-then-check-the-returned-value), so concurrency cannot
  interleave between decision and effect
- B) The gateways' clocks disagree about the current minute
- C) The counter key expires mid-burst
- D) Redis is too slow for rate limiting at this volume — 400 requests
  in 50 ms exceed what one single-threaded Redis can serve, so the GET
  and INCR commands queue behind each other, gateways time out waiting
  for counts, and their fallback path admits every request whose count
  lookup did not return within its timeout during the 50 ms burst

### Answer

A

### Why

The check-then-act gap is the limiter's version of the classic
read-modify-write race: correctness requires the *decision* to see
the count that includes itself, which only an atomic operation
provides. `INCR` returns the post-increment value — deciding on
that returned value (admit if ≤ limit) is atomic for free; Lua
scripts extend the same atomicity to token-bucket math ("Redis
guarantees the script's atomic execution"). Under
burst-with-concurrency, non-atomic limiters don't degrade
gracefully — they fail open by exactly the amount of concurrency,
which is highest at the moment protection matters most.

### Why not

- B) Window-boundary clock skew is a real but different bug; this
  overshoot happens within one window on one authoritative store.
- C) Expiry would *reset* the count, a slower steadier leak — not a
  concurrent blow-through.
- D) 400 requests in 50 ms is a light load for one Redis instance;
  the ordering, not the throughput, is broken.

### Probe

Your Lua-scripted token bucket is now atomic. What new problem
appears when you shard the limiter across a Redis Cluster and a
key's bucket lands on a different node than your script assumed?

## system-design-BR-04-rate-limiter-what-breaks-q02

```yaml
id: system-design-BR-04-rate-limiter-what-breaks-q02
format: what-breaks
difficulty: 4
tags: [fixed-window, boundary-burst, sizing]
source: https://blog.cloudflare.com/counting-things-a-lot-of-different-things/
last-verified: 2026-09-26
status: verified
```

### Stem

Your fixed-window limiter (1,000/min per key) protects a backend
sized for exactly 1,100 requests/minute of one key's traffic. An
attacker understands your windows. What breaks?

### Scenario

The attacker sends 1,000 requests in the last two seconds of minute
N and 1,000 in the first two seconds of minute N+1 — all admitted.

### Options

- A) The limiter crashes from counting too fast
- B) The attacker is blocked in minute N+1 because the previous
  window overflowed
- C) The backend is fine since each window's count was legal — the
  limiter admitted exactly 1,000 requests in minute N and exactly 1,000
  in minute N+1, both within the per-minute contract, and because the
  backend is sized at 1,100 per minute for this key, each window stays
  under capacity with headroom to spare, so no layer is ever overloaded
- D) 2,000 admitted requests land within four seconds — nearly
  double the per-minute contract, at 500/s against the ~18/s the
  backend was sized for; fixed windows enforce calendar quotas,
  not instantaneous rate, so an adversary schedules against the
  reset — sliding-window or token-bucket limiting closes the
  exploit

### Answer

D

### Why

The boundary burst is worst-case-legal behavior under fixed
windows: 2x volume in an arbitrarily small span straddling the
reset. Against an *adversary* (the BR framing), worst-case-legal is
expected behavior — attackers read your reset semantics from your
`X-RateLimit-Reset` headers. Sliding-window counters bound any
60-second span; token buckets bound burst size explicitly via
capacity. The deeper lesson: a limiter's guarantee must be stated
in the same units as the resource's tolerance (concurrent/instant
rate), not in calendar quotas.

### Why not

- A) Counting is trivial; the failure is semantic, not mechanical.
- B) Fixed windows carry no memory across the reset — that amnesia
  is the exploit.
- C) Per-window legality is the letter; the backend experiences
  arrival *rate*, which doubled.

### Probe

You switch to a token bucket with capacity 1,000, refill
1,000/min. The attacker adapts. What is the new worst-case burst
they can land, and is your backend's four-second story actually
better?

## system-design-BR-04-rate-limiter-what-breaks-q03

```yaml
id: system-design-BR-04-rate-limiter-what-breaks-q03
format: what-breaks
difficulty: 5
tags: [redis-outage, fail-open, fail-closed]
source: https://stripe.com/blog/rate-limiters
last-verified: 2026-09-26
status: verified
```

### Stem

Your limiter fails open (admit when Redis is unreachable) —
defensible per Stripe's guidance. Six months later, a credential-
stuffing botnet attacks your login endpoint *during* a Redis
outage. What breaks, and what should the design have been?

### Scenario

Fail-open applies uniformly to all endpoints. Login abuse
protection depends entirely on the rate limiter. The Redis outage
lasts 25 minutes; the botnet's attempts go unthrottled.

### Options

- A) Nothing breaks — botnets can't detect that limiting is down
- B) Fail-open was simply wrong; everything should fail closed — when
  the limiter cannot reach Redis it cannot know whether any request is
  within its limits, so the only safe default across every endpoint,
  login and checkout alike, is to reject traffic until the shared store
  is back and counters can be verified, accepting a full outage as the
  price of protection
- C) Uniform fail-open turned the limiter outage into an
  authentication-attack window — the policy should be per-endpoint:
  fail open for ordinary API traffic (availability wins) but fail
  closed or fall back to local per-instance limits for
  abuse-critical endpoints (login, OTP, signup), where unthrottled
  minutes cost more than refused requests
- D) Redis outages and attacks never coincide, so the design was
  sound

### Answer

C

### Why

The fail-open/fail-closed choice is a per-endpoint value judgment,
not an architecture-wide constant: the question is "which is worse
here — refusing good traffic or admitting bad?" — and login flips
the answer that checkout gives. The layered fallback (each gateway
enforces a crude local limit when the shared store is gone)
provides degraded protection without full closure: imprecise,
per-instance-multiplied, but it bounds the botnet at fleet-size ×
local-limit instead of infinity. Stating the endpoint taxonomy up
front is what the bar-raiser grades.

### Why not

- A) Attackers probe continuously; a 25-minute unthrottled window is
  found by automation in seconds, coincidence unneeded.
- B) Uniform fail-closed re-creates the total-outage coupling of a
  fail-closed limiter — the login fix shouldn't take checkout down with
  Redis.
- D) Correlated or not, the *product* of probability and cost was
  the design input that got skipped — abuse endpoints made the cost
  side enormous.

### Probe

Your local-fallback limit is 10/min per gateway across 200
gateways. An attacker rotating through all gateways gets 2,000/min.
Is that acceptable for login, and what parameter do you actually
tune?

## system-design-BR-04-rate-limiter-what-breaks-q04

```yaml
id: system-design-BR-04-rate-limiter-what-breaks-q04
format: what-breaks
difficulty: 5
tags: [sync-lag, distributed-counters, global-limits]
source: https://blog.cloudflare.com/counting-things-a-lot-of-different-things/
last-verified: 2026-09-26
status: verified
```

### Stem

To cut Redis round trips from the hot path, each gateway counts
locally and syncs deltas to the shared store every 500 ms, reading
back the global count. What breaks, and why might you defend it
anyway?

### Scenario

Global limit: 10,000/min per key. 40 gateways. A key's burst
arrives uniformly across the fleet at 3,000 requests in the first
400 ms — before any gateway has synced.

### Options

- A) The sync traffic itself overloads the shared store
- B) Nothing breaks — 500 ms is too short for meaningful error
- C) Each gateway sees only its local slice (~75 requests) against
  the 10,000 limit and admits everything — overshoot is bounded by
  fleet size × per-sync-interval traffic; you defend it *if* the
  protected resource tolerates transient overshoot (capacity
  limits), because it removes a synchronous dependency and a
  round trip from every request — but never for billing-exact
  quotas or abuse ceilings
- D) The design is strictly wrong; limits must be exact

### Answer

C

### Why

Batched-sync limiting is an accuracy-for-latency trade with a
computable error bound: worst-case overshoot ≈ fleet-wide arrivals
during one sync interval. Protecting *capacity* only needs
approximately-right, and the bound shrinks with the sync period. Cloudflare's edge limiter makes
a related trade, counting in "an isolated counting system inside each
PoP" rather than globally, which "mostly solves the latency problem and
greatly improves the availability". The defense must name the
non-fits: monetized quotas ("you paid for 10,000 calls") and
security ceilings want the atomic central path, possibly only for
keys near their limit (hybrid: local counting far from the limit,
synchronous checks close to it).

### Why not

- A) Delta syncs are 80 small writes/second per key (40 gateways,
  twice a second) — negligible; the store
  *load* was never the issue.
- B) 500 ms at high fleet-wide rates is thousands of requests —
  meaningful is a function of traffic, not of milliseconds.
- D) "Exact" costs a round trip per request; declaring one point on
  the accuracy/latency curve universally right ignores the axis.

### Probe

Design the hybrid: what triggers a key's promotion from local
counting to synchronous checking, and what races on the way back
down?

## system-design-BR-04-rate-limiter-what-breaks-q05

```yaml
id: system-design-BR-04-rate-limiter-what-breaks-q05
format: what-breaks
difficulty: 4
tags: [key-choice, nat, shared-ips]
source: https://developers.cloudflare.com/waf/rate-limiting-rules/
last-verified: 2026-09-26
status: verified
```

### Stem

Your public API limits by client IP address. Two incidents arrive
the same week: a university reports mass blocking of its students,
and a scraper is cheerfully harvesting your catalog. What broke,
both ways?

### Scenario

The university NATs 40,000 students behind a handful of IPs. The
scraper rotates through a residential-proxy pool of 100,000 IPs,
staying under the per-IP limit on each.

### Options

- A) The limits were simply set too low, and raising them fixes
  both incidents
- B) IP is a poor proxy for "one actor" in both directions — NAT
  aggregates many users into one key (false positives), proxy pools
  split one abuser across thousands of keys (false negatives); the
  fix is keying by the best available identity per tier
  (API key/account/session when authenticated, IP plus behavioral
  and fingerprint signals only as the unauthenticated fallback)
- C) Universities should be allowlisted and residential IPs blocked
  wholesale
- D) Rate limiting cannot work on public endpoints

### Answer

B

### Why

A rate limit is only as meaningful as its key's mapping to actors.
Authenticated traffic has real identities — use them and the NAT
problem vanishes (each student is their own key). The rotating
scraper is the harder truth: per-IP limits are structurally
defeated by IP abundance, so unauthenticated abuse control must
aggregate on other dimensions (behavioral patterns, fingerprints,
ASN-level heuristics, cost challenges) — which is why serious
platforms treat rate limiting as one layer of bot defense, not the
whole of it.

### Why not

- A) Raising limits helps the university by exactly as much as it
  helps the scraper — the key, not the number, is wrong.
- C) Static lists rot instantly (proxies rotate, universities
  multiply) and blocking residential ASNs blocks customers.
- D) It works fine — per key-that-means-something; the defeatism
  skips the actual fix.

### Probe

Product refuses mandatory registration for the catalog endpoint.
Sketch the layered anonymous-tier defense — which layer catches
the 100k-IP scraper, and what does it cost legitimate anonymous
users?

## system-design-BR-04-rate-limiter-what-breaks-q06

```yaml
id: system-design-BR-04-rate-limiter-what-breaks-q06
format: what-breaks
difficulty: 4
tags: [retry-after, client-behavior, headers]
source: https://www.rfc-editor.org/rfc/rfc6585.html#section-4
last-verified: 2026-09-26
status: verified
```

### Stem

Your limiter returns bare 429s: no `Retry-After`, no rate-limit
headers, no documentation of limits. The limiter itself is
flawless. What breaks anyway, at the ecosystem level?

### Scenario

Thousands of third-party integrations. Their SDKs see opaque 429s.
Some retry immediately, some abandon operations, some page their
on-call. Support tickets about "random API failures" pile up.

### Options

- A) The fix is returning 503 instead, which clients understand
  better
- B) Nothing — 429 semantics are complete without headers: the status
  code alone tells every client it is being throttled, well-written SDKs
  already apply exponential backoff on any 429, and integrations that
  retry immediately or page their on-call are misbehaving clients whose
  owners should read the HTTP specification rather than expect extra
  response metadata from the server
- C) Headers are unsafe because they help attackers
- D) Clients can't behave well without information — blind
  immediate retries amplify load (the throttling makes traffic
  *worse*), while conservative clients over-back-off and
  underutilize their quota; `Retry-After`, limit/remaining/reset
  headers, and documented limits turn every client into a
  cooperating participant, which is half of what makes limiting
  effective

### Answer

D

### Why

A rate limiter is a *protocol* between server and clients, and RFC
6585 designed 429 with `Retry-After` as its cooperative half:
telling the client *when* converts a rejection into scheduling.
Without it, each SDK author guesses — and the aggregate of guesses
is retry storms plus support load plus wasted quota. Attackers, by
contrast, probe empirically and never needed the headers. Publishing
limits is the rare measure that simultaneously reduces your load
and improves your customers' experience.

### Why not

- A) 503 misattributes the cause (server trouble vs client pace)
  and steers monitors and retry logic wrong on both sides.
- B) Semantically complete, operationally hostile — the ecosystem's
  behavior is part of your system.
- C) Security-through-header-omission stops no one who can count
  their own requests; it only blinds the well-behaved.

### Probe

An SDK team asks whether to honor `Retry-After` exactly or add
jitter on top. Which is right when 10,000 clients get throttled in
the same second, and why?

## system-design-BR-04-rate-limiter-what-breaks-q07

```yaml
id: system-design-BR-04-rate-limiter-what-breaks-q07
format: what-breaks
difficulty: 5
tags: [memory-growth, key-cardinality, expiry]
source: https://redis.io/docs/latest/develop/reference/eviction/
last-verified: 2026-09-26
status: verified
```

### Stem

Your limiter creates a Redis key per (client, endpoint) with no
TTLs — "the counters are tiny". A year in, Redis evictions begin
and the *limiter's own state* starts vanishing mid-window. What
broke?

### Scenario

Key cardinality grew with clients × endpoints × key-rotation ×
abandoned API keys. Redis reached maxmemory and began evicting
under its configured policy. Evicted counters reset limits
mid-window; some tenants burst through, others' buckets vanish.

### Options

- A) Eviction is impossible if counters are INCR-based
- B) Unbounded key cardinality met finite memory — rate-limit state
  is inherently ephemeral and every key needed a TTL of roughly its
  window (making the working set proportional to *active* clients,
  not all-time clients); without TTLs, eviction policy — not your
  limiter logic — now decides which limits exist
- C) Redis cannot hold more than a few million keys — its main
  dictionary is a fixed-size hash table, so once the (client, endpoint)
  key count passes that ceiling Redis evicts existing entries to make
  room regardless of free memory, which is why counters began vanishing
  mid-window after a full year of key growth
- D) The counters grew too large individually

### Answer

B

### Why

A limiter's state has a natural lifetime — the window — and
encoding that as a TTL makes memory self-bounding: keys for
inactive clients expire themselves, and the working set tracks
concurrency rather than history. Skipping the TTL converts a
bounded design into a slow leak whose failure mode is maximally
confusing (eviction is effectively random from the limiter's
perspective — enforcement becomes probabilistic per tenant). The
general rule: any per-entity state keyed by an unbounded identifier
space needs an explicit lifetime or it *is* a memory leak with
extra steps.

### Why not

- A) Eviction operates on keys under memory pressure regardless of
  their type or how they're updated.
- C) Redis holds hundreds of millions of keys happily — within
  memory; the ceiling is bytes, not key count.
- D) Each counter stays a few bytes; the multiplication across
  cardinality is the growth.

### Probe

Adding TTLs fixes growth but creates a new subtle bug with sliding
window counters that span two windows. What is it?

## system-design-BR-04-rate-limiter-what-breaks-q08

```yaml
id: system-design-BR-04-rate-limiter-what-breaks-q08
format: mcq
difficulty: 4
tags: [placement, defense-in-depth, layers]
source: https://aws.amazon.com/builders-library/using-load-shedding-to-avoid-overload/
last-verified: 2026-09-26
status: verified
```

### Stem

Where should rate limiting live: edge/CDN, API gateway, or inside
each service? Defend the layered answer over any single placement.

### Options

- A) All three, doing different jobs: the edge absorbs volumetric
  abuse cheaply before it costs compute; the gateway enforces
  authenticated per-client business quotas; per-service local
  shedding protects each backend from aggregate overload that
  per-client limits can't see — any single layer alone leaves the
  other two failure classes open
- B) Only the edge — earliest is always best
- C) Only in-service — closest to the resource being protected
- D) Only the gateway — it has the most context: it sees every
  authenticated request with its API key, plan tier, and endpoint, so it
  can enforce volumetric abuse rules, per-customer quotas, and backend
  protection in one place, and a single enforcement point is simpler to
  reason about, deploy, and audit than three separate overlapping
  layers

### Answer

A

### Why

The three layers answer three different questions. Edge: "is this
traffic worth processing at all?" (DDoS-scale, IP/geo signals, no
auth context). Gateway: "is this *customer* within their
contract?" (identity, tiers, billing). Service: "am *I* about to
fall over?" (aggregate load from all compliant clients — the gap
per-client limits leave, closed by load shedding). Each layer's blind spot
is another's specialty; collapsing them into one point either
pushes auth context to the edge (impossible) or volumetric floods
inward (expensive).

### Why not

- B) The edge lacks identity — it cannot enforce "the $99 plan gets
  10k/day", and it never sees intra-VPC service-to-service load.
- C) By the service, abuse has traversed and billed the entire
  stack; per-service views also can't enforce cross-service
  customer quotas.
- D) Volumetric floods reaching the gateway already consumed TLS
  and compute; and gateways don't know each backend's live
  capacity.

### Probe

A request passes the edge and gateway, then gets shed by the
service layer. The customer was within contract. What do you return
to them, and does it count against their quota?

## system-design-BR-04-rate-limiter-what-breaks-q09

```yaml
id: system-design-BR-04-rate-limiter-what-breaks-q09
format: order-steps
difficulty: 4
tags: [incident-response, limiter-outage, degradation]
source: https://stripe.com/blog/rate-limiters
last-verified: 2026-09-26
status: verified
```

### Stem

Mid-incident: the shared limiter store just died, gateways are in
local-fallback mode, and an abuse spike is hitting login. Order the
response.

### Steps

- A) Confirm the mode: dashboards show limiter-store errors and
  fallback activation, distinguishing "limiter down" from "traffic
  anomaly"
- B) Tighten local fallback limits on abuse-critical endpoints
  (login, OTP) via config push, accepting some false positives
- C) Engage the next defense layer for the spike (edge rules or WAF
  challenges on the login path)
- D) Restore or fail over the limiter store and verify counters
  resume before relaxing fallbacks
- E) Post-incident: encode the endpoint-tiered fail policy and the
  fallback drill into config and runbooks

### Answer

A, B, C, D, E

### Why

Diagnosis before action (A) prevents fighting the wrong fire —
fallback mode plus a spike looks identical to a pure traffic
anomaly on most dashboards. The two mitigations (B, C) map to the
layered-placement model: tighten what you still control locally,
then push the problem outward to the layer that still has shared
state. Relaxing fallbacks *after* verified restoration (D) avoids
the re-opening race, and E is the difference between an incident
and a lesson — the endpoint-tiered fail policy becoming config rather
than opinion.

### Probe

During step B, support reports legitimate users locked out of
login in one country where carrier-grade NAT is universal. Do you
loosen for that region mid-attack? Walk the tradeoff.

## system-design-BR-04-rate-limiter-what-breaks-q10

```yaml
id: system-design-BR-04-rate-limiter-what-breaks-q10
format: order-steps
difficulty: 4
tags: [algorithm-choice, requirements-mapping]
source: https://stripe.com/blog/rate-limiters
last-verified: 2026-09-26
status: verified
```

### Stem

An interviewer asks you to *choose and defend* a limiter algorithm
for a new public API. Order the defensible decision sequence.

### Steps

- A) Characterize the traffic contract: is bursting legitimate for
  clients, and what instantaneous rate can backends absorb?
- B) Pick the algorithm family from that contract (token bucket for
  burst-friendly average-rate contracts; sliding window for strict
  span guarantees; leaky bucket for smoothing-sensitive backends)
- C) Decide enforcement precision per endpoint tier: atomic-central
  for quotas and abuse ceilings, batched-local where overshoot is
  tolerable
- D) Define the failure policy per endpoint (fail open vs closed vs
  local fallback)
- E) Specify the client contract: 429 + Retry-After + limit headers
  + documentation

### Answer

A, B, C, D, E

### Why

The sequence subordinates every mechanism choice to a stated
requirement: the algorithm follows the burst contract (B from A),
precision follows the cost of being wrong (C — exact central counting
versus batched local counting), failure policy follows per-endpoint
abuse economics (D), and the client protocol (E) is a first-class
deliverable, not an
afterthought. An answer that starts at B ("token bucket, because
Stripe uses it") inverts the reasoning and collapses under the
first "what if bursts are unacceptable?" probe — the ordering *is*
the defense.

### Probe

Your interviewer changes one requirement: the API is internal,
called only by three known services you also own. Which steps'
answers change, and which stay?
