# Gateway Throttling Service

Practice brief: [PROBLEM.md](PROBLEM.md)

_Blueprint · distributed · mid · 7 parts · 60 min_

## Prompt
A rate limiter that a shared API gateway calls before forwarding each request, protecting downstream services from abusive or runaway clients.

## Requirements to pin down
Functional
- Limits per API key and per endpoint class (read, write, search), from the tier (Free 100/min, Pro 6,000/min, Enterprise custom up to 100,000/s).
- Unauthenticated traffic limited per client IP at 20 requests/s.
- Bursts to 2× the rate for up to 10 seconds are allowed.
- Limits are global per key: a key's traffic can land in any of the 3 regions.
- 429 with `Retry-After` and `X-RateLimit-Limit/Remaining/Reset`.
- Config changes apply everywhere within 30 seconds; per-key rejection counts on a dashboard within 1 minute.

Non-functional
- The check adds at most 2 ms at p99.
- Up to 5% overshoot is fine; false rejects of compliant clients must stay under 0.1%. Prefer erring towards overshoot.
- Limiter outage: fail open for keyed traffic and page someone; per-IP abuse limits must keep working, so they cannot depend on the same store.
- Cost at most 10% of gateway infrastructure spend.

Questions to ask (each has an answer in the facts table)
- How many keys, tiers and dimensions? Global or per region?
- What overshoot is acceptable, and what does a false reject cost?
- What happens when the limiter itself is down?
- How fast must a limit change propagate?

## Back-of-envelope numbers
- 1.5M req/s at peak across 200 nodes ≈ 7,500 req/s per node, about 500K req/s per region.
- Counter operations: one per request per dimension that applies (key + endpoint class, or client IP), so roughly 1.5–3M counter ops/s if every check goes to a central store. That is 15–30 Redis shards' worth of Lua calls fleet-wide; local token leasing (below) cuts it by one to two orders of magnitude.
- Live counters: 50,000 keys × 3 endpoint classes = 150,000 keyed counters, plus per-IP counters (the botnet curveball alone is 400,000 IPs). At ~200 B each that is well under 1 GB. Memory is not the constraint; ops/s, latency and cross-region accuracy are.
- Latency: an in-region Redis round trip is about 0.3–1 ms, which fits 2 ms once per request. A cross-region round trip (tens of ms) never fits, so the global limit cannot be a synchronous global counter.
- Burst sizing: allowing 2× for 10 s means a token bucket with refill rate r and capacity 10·r. Free: r ≈ 1.67/s, capacity ≈ 17. Pro: 100/s, capacity 1,000. A 100,000/s enterprise key: capacity 1,000,000.

## API + data model sketch
```
Check(key_id | client_ip, endpoint_class, cost=1)
  -> {allowed bool, limit, remaining, reset_at, retry_after}
```
Token bucket state per (key, endpoint class) in a Redis hash `{tokens, last_refill_ms}` with a TTL of about two refill periods, updated by one Lua script that reads Redis `TIME`, refills, and decrements atomically.
Limit config: a config service holding `(tier, endpoint_class) -> rate, burst` plus per-key overrides, versioned. Gateways keep a local copy, receive changes by pub/sub, and poll every 10 s as a backstop, so a change applies within 30 s even if a push is lost.
Client contract: `429`, `Retry-After`, and `X-RateLimit-Limit/Remaining/Reset` as the facts require. The IETF httpapi work defines `RateLimit-Policy` and `RateLimit` fields if the contract is ever modernised.

## High-level design
- Gateway middleware → limiter library → regional Redis cluster sharded by key. Each region enforces its share of a key's global limit.
- Global limits across 3 regions: give each region a budget equal to the key's limit × its recent traffic share, recomputed every few seconds from counts the regions exchange asynchronously. Overshoot is bounded by how fast traffic shifts between regions within one rebalance interval; give a little extra headroom (for example 2%) so a shift causes overshoot, not false rejects.
- Local token leasing for hot keys: a node takes a lease of tokens from Redis (sized so that nodes × lease stays under about 1% of the key's limit per refill interval) and spends it in memory. This turns an 80,000 req/s enterprise key from 80,000 Redis ops/s into hundreds.
- Per-IP limits run in a separate failure domain: a regional store independent of the keyed counters, and an in-memory per-node limiter as the fallback. The fallback over-admits by up to the number of nodes a single IP's traffic is spread across, but it keeps single-IP floods in check when every store is down.
- Fail open for keyed traffic when Redis is unreachable or slow (a client timeout well under 2 ms), increment a fallback metric, and page.
- Rejection counts flow to the dashboard through a metrics pipeline aggregated per minute.

## Hard parts / where it breaks
- Read-then-write race (`GET`, compare, `INCR`) across nodes overshoots. One atomic Lua script per check fixes it.
- Fixed windows allow 2× the limit across a window edge. The weighted two-window "sliding window counter" is an approximation: it assumes the previous window's requests were spread evenly, so it can overshoot or under-count. Only a sliding log is exact, at much higher memory cost. A token bucket (or GCRA) matches the burst fact directly.
- Clock skew between gateways: compute refill with Redis `TIME` inside the script, so the 2-second skew curveball changes nothing.
- Failover to a lagging replica loses recent decrements: clients get a few seconds of extra allowance, which is overshoot, not false rejects.
- The botnet curveball: 5M req/s from 400,000 IPs is 12.5 req/s per IP, under the 20/s per-IP limit. The per-IP limiter does not stop it. Defences: edge DDoS protection, IP reputation, aggregate limits per /24 or ASN, and a global budget for unauthenticated traffic. The limiter must shed in memory before calling Redis, or it becomes the bottleneck.
- "Throttled at 90 on a 100/min plan": check per-endpoint-class limits, whether denied retries count, regional budget skew after a traffic shift, and any approximation in the algorithm; per-key decision logs answer it.
- Monthly billing quotas are a different problem (durable and exact): meter usage asynchronously from logs into a billing store and enforce with a coarse check, not the per-request limiter.
- Every counter key needs a TTL.

## How to test the design here
- Node note: JavaScript in one process runs on one thread, so "concurrent" tests interleave only at `await` points. Put a random `await setTimeout(Math.random() * 3)` between every read and write to surface races (import it from `node:timers/promises`; the global `setTimeout` needs a callback and can't be awaited), fire callers with `Promise.all`, and use `worker_threads` or several processes against the shared store (Redis/Postgres) for real parallelism. Run with `node --test`; the `TestXxx` names below are labels, written as `test('concurrent gateways never exceed the limit', ...)` titles in `node:test`.
- TypeScript prototype: `limiter.ts` with a `TokenBucket` against Redis via a Lua script (`ioredis` `defineCommand` or `eval`, local Docker Redis).
  - `TestConcurrentGatewaysNeverExceedLimit`: 20 simulated gateways (20 Redis clients, or 20 `worker_threads`) × 1000 requests on one key with a limit of 100/window; assert allowed ≤ 100 (+ documented slack for the leasing variant). A version that reads the count, then `await`s, then writes fails this even in one process; the Lua script makes read-modify-write atomic.
  - `TestWindowBoundaryBurst`: a fixed window allows 2× at the boundary (demonstrates the flaw); the token bucket stays within limit + burst capacity, and the sliding-window counter stays within limit + its documented approximation slack.
  - `TestRefillUsesServerClock`: inject a skewed gateway clock; the result must not change.
  - `TestRedisDownFailsOpen`: stop Redis; keyed requests are allowed and the fallback metric increments, while per-IP limits still reject a flood.
- Load: vegeta at 7.5 K rps (one node's share) against a gateway stub; assert added p99 < 2 ms.
- Chaos: pause the Redis primary (`docker pause`) mid-load; watch the fail-open behaviour and the recovery.

## Interview follow-ups
- Token bucket vs leaky bucket vs sliding log? Bucket allows bursts; leaky smooths output; sliding log is exact but memory-heavy.
- Where does the limiter live: gateway, sidecar, or service? Gateway for coarse limits, service for business quotas.
- Global limit across regions? Per-region budgets rebalanced every few seconds from exchanged counts; bounded overshoot, which the 5% allowance covers.
- How do clients behave well? Honour `Retry-After`, plus client-side exponential backoff with jitter.
- How do you roll it out? Shadow mode first (log decisions, reject nothing), compare against expected limits, then enforce per tier with per-key overrides ready.
