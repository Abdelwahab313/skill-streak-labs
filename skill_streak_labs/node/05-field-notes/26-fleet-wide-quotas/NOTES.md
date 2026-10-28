# Quotas Across a Fleet
_Field Note · Distributed Systems, Infrastructure · ~40 min_

## Mental model

A rate limiter is a counter with a clock attached, and the hard part is that both the counter and the clock are shared across many gateway nodes. Every design answers four questions:
1. **What shape of traffic is allowed?** That's the algorithm: steady rate, bursts, smoothing.
2. **Where does the count live?** Local memory, a central store, or a hybrid. This decides accuracy versus latency.
3. **How is read-modify-write made atomic?** Lua script, atomic increment, or CAS.
4. **What happens when the counter store is unavailable?** Fail open or fail closed, per route.

The limiter sits on the hot path of every request, so its latency and availability budget is tiny: about a millisecond, and it must never be the reason the API is down.

```
 client ─▶ [LB] ─▶ gateway node 1 ─┐   key = rl:{api_key}:{route}
                  gateway node 2 ─┼─▶ Redis (Lua token bucket, server TIME)  ── 1 RTT
                  gateway node N ─┘        │
                                            └─ on timeout/error: local fallback bucket (limit/N)
 allowed  → forward + RateLimit / RateLimit-Policy headers
 rejected → 429 + Retry-After
```

## Mechanics

1. **Fixed window.** `INCR rl:{key}:{floor(now/60)}`, with `EXPIRE` set on the first increment. Cheap, one key per window. Flaw: a client can use the full limit at 0:59 and again at 1:00, so 2× the limit within about a second.
2. **Sliding log.** A sorted set of request timestamps.
   - On each request: `ZREMRANGEBYSCORE` drops entries older than the window, `ZCARD` counts what's left, `ZADD` adds the new one.
   - Exact, but memory is O(limit) per key, so it's costly for high limits.
3. **Sliding-window counter.**
   - Keep the counts for the current and previous fixed windows.
   - Estimate = prev × (1 − elapsed fraction of the current window) + curr.
   - Two counters per key. The error is small, and it assumes requests in the previous window were spread evenly.
4. **Token bucket.**
   - State is `(tokens, last_refill)`, with capacity C and refill rate r.
   - On each request: `tokens = min(C, tokens + (now − last)·r)`. If tokens ≥ 1, decrement and allow; otherwise reject.
   - Allows bursts up to C with an average rate of r. This is the most common API limiter: AWS API Gateway documents token-bucket throttling, and Stripe's public write-up on its limiters uses it.
   - Two numbers per key; no timers needed, since refill is computed lazily.
5. **Leaky bucket.** A queue drained at a constant rate. It smooths output, e.g. for calls into a fragile downstream. As a limiter it behaves like a token bucket with C = queue size, but it delays requests rather than rejecting them.
6. **GCRA (generic cell rate algorithm).**
   - Stores a single "theoretical arrival time" per key and is equivalent to a token bucket.
   - Allow if `now ≥ TAT − burst_tolerance`, then set `TAT = max(TAT, now) + interval`.
   - One value per key. `redis-cell` and several libraries use it.
7. **Atomicity.** Every algorithm is read-compute-write. Two gateways reading `tokens = 1` at once would both allow. Run it as one Lua script (`EVAL` / `EVALSHA`): Redis executes scripts atomically. Inside the script:
   - read the time with `redis.call('TIME')` so all nodes share one clock;
   - set a TTL on the key so idle keys disappear.
8. **Cluster considerations.** In Redis Cluster, all keys a script touches must be in the same hash slot. Use hash tags: `rl:{user123}:tokens` and `rl:{user123}:ts`. A very hot key lands on one shard. Options: split the limit across sub-keys (`{user123}:0..3`, each with limit/4), or put a local pre-limiter in front.
9. **Latency reduction.**
   - Pipelining.
   - Local token leasing: a node takes, say, 20 tokens per Redis call and spends them locally. Overshoot is bounded by nodes × lease size.
   - Purely local limits with limit/N per node. Cheap, but inaccurate when the LB is uneven or N changes during autoscaling.
10. **Failure policy.**
    - Set a tight timeout on the limiter call (a few ms).
    - On error: for general read endpoints, fail open with a local fallback limit. For login, OTP, password reset and expensive or abusable endpoints, fail closed or use a strict local limit.
    - Alert either way.
11. **Client contract.**
    - Rejections return `429 Too Many Requests` with `Retry-After`.
    - Expose quota state with the IETF HTTPAPI draft "RateLimit header fields for HTTP" (draft-ietf-httpapi-ratelimit-headers-11, May 2026). It defines two fields:
      - `RateLimit-Policy: "permin";q=50;w=60` — the policy: quota `q`, window `w` in seconds, optional unit `qu` and partition key `pk`.
      - `RateLimit: "permin";r=12;t=30` — the current state for that named policy: `r` remaining, `t` seconds until the window resets.
    - Older drafts used `RateLimit-Limit` / `RateLimit-Remaining` / `RateLimit-Reset`, and many APIs still send `X-RateLimit-*`. Clients should tolerate all three.
    - Decide whether rejected requests consume quota. Usually they shouldn't, or a client's retries lock it out forever.
12. **Layering.** A burst limit per second plus a quota per day; per-IP limits for unauthenticated traffic; per-tenant limits for fairness; a global limit protecting the backend. Check from cheapest to most expensive.

## Trade-offs

| Algorithm | Burst behaviour | Accuracy | State per key | Typical use |
|---|---|---|---|---|
| Fixed window | 2× at window edges | Low | 1 counter | Daily/monthly quotas, coarse limits |
| Sliding log | No edge burst | Exact | O(limit) timestamps | Low limits that must be exact (login attempts) |
| Sliding-window counter | Mostly smooth | ~Approximate | 2 counters | General API limits at scale |
| Token bucket / GCRA | Controlled burst up to C | Exact for the model | 2 numbers / 1 number | Public APIs, gateways |
| Leaky bucket (queue) | Smooths, adds delay | Exact | Queue | Protecting fragile downstreams |

| Placement | Latency | Accuracy | Failure impact |
|---|---|---|---|
| Local only | ~0 | Off by up to N× and skewed by LB | None |
| Central Redis | +1 RTT | Exact | Must choose open/closed |
| Hybrid lease | ~0 amortised | Bounded overshoot | Degrades to local |

## Failure modes in production

- **Customers exceed their contract limit by 10×** → per-node limit with 10 gateway nodes → central counter, or limit/N with awareness of the node count.
- **Bursts slip through at minute boundaries** → fixed window → sliding-window counter or token bucket.
- **Limit not enforced under concurrency** → `GET` then `SET` from the app → single Lua script.
- **Keys that never expire; Redis memory grows** → `INCR` and `EXPIRE` sent separately and the process died between them, or no TTL in the script → set the TTL inside the same atomic script.
- **API p99 +50 ms during a Redis failover; then full outage** → limiter call had no timeout and failed closed globally → few-ms timeout, local fallback, per-route policy.
- **One celebrity tenant overloads one Redis shard** → hot key in a single slot → sub-key split, local pre-limit, dedicated shard.
- **Inconsistent limits across nodes** → each gateway used its own wall clock → `redis.call('TIME')` in the script.

## Worked interview answer

*"Design the rate limiter for our public API gateway: per-API-key limits, 30 gateway nodes."*

"I'd use a token bucket per API key, because customers expect to burst a little and average out. Capacity and refill come from the key's plan, cached in the gateway.

State lives in a Redis cluster. Each request runs one Lua script against `rl:{apikey}`. The script reads tokens and last refill time, refills based on Redis's own `TIME`, decrements if possible, writes both values back with a TTL, and returns remaining tokens and the reset time. That's one round trip, atomic, with one clock for all 30 nodes.

The gateway calls it with a 2–3 ms timeout. If Redis is slow or down, we fall back to an in-memory bucket at the plan rate divided by the node count:
- for normal endpoints we fail open on that local limit;
- for auth and OTP endpoints we fail closed.

Responses carry `RateLimit` and `RateLimit-Policy` headers, and rejections get `429` with `Retry-After` so well-behaved clients back off.

For very hot keys I'd add a local lease: the node grabs 20 tokens at a time, accepting a small bounded overshoot to save round trips.

I'd also layer a per-IP limit for unauthenticated traffic and a global concurrency limit per backend service. The per-key limit protects fairness; the global one protects the backend.

Metrics: allowed vs rejected per key, limiter latency, fallback activations."

## Hands-on lab

```bash
docker run -d --name rl-redis -p 6383:6379 redis:8
```

Token bucket Lua (`tb.lua`):

```lua
-- KEYS[1]=bucket  ARGV[1]=capacity ARGV[2]=refill_per_sec ARGV[3]=cost
local cap, rate, cost = tonumber(ARGV[1]), tonumber(ARGV[2]), tonumber(ARGV[3])
local t = redis.call('TIME')
local now = tonumber(t[1]) + tonumber(t[2]) / 1e6
local s = redis.call('HMGET', KEYS[1], 'tokens', 'ts')
local tokens = tonumber(s[1]) or cap
local ts = tonumber(s[2]) or now
tokens = math.min(cap, tokens + (now - ts) * rate)
local allowed = 0
if tokens >= cost then tokens = tokens - cost; allowed = 1 end
redis.call('HSET', KEYS[1], 'tokens', tokens, 'ts', now)
redis.call('EXPIRE', KEYS[1], math.ceil(cap / rate) * 2)
return {allowed, tostring(tokens)}
```

Note: Redis 7+ replicates only a script's effects (verbatim script replication was removed in 7.0), so calling `TIME` before a write inside a script is safe; replicas receive the resulting `HSET`, not the script.

Zero-dep simulation first: `node lab/ratelimit-race.ts`. Two gateways x 50 async workers share a simulated remote store where every call costs a 1-2 ms hop, for 3 s, with capacity 100 and refill 100/s.

Output (Node 22.22.3, macOS, 2026-10-27):

```
bound: capacity 100 + 100/s x 3s = 400
racy   GET -> compute -> SET : admitted 28568   (varies run to run; always far above 400)
atomic one-step (Lua-style)  : admitted 399
fixed window 100/min, 100 req at 59.9s + 100 at 60.1s: admitted 200 within 200 ms
```

Then the real thing, Node harness with ioredis (`set`, `eval` and pipeline signatures checked via ctx7 docs, 2026-10-27):
- Two "gateway" objects, each with 50 concurrent async loops hammering key `rl:{demo}` for 5 s, with capacity 100 and refill 100/s.
- **Version A (racy):** `HGET` tokens → compute in Node → `HSET`. Count admitted. Expect clearly more than 100 + 100×5 = 600; the exact count changes on every run.
- **Version B (Lua):** expect admitted ≤ 600.
- **Fixed-window edge test:** limit 100/min with `INCR rl:fw:{minute}`. Send 100 requests at second 59.9 and 100 at second 60.1 (sleep until the boundary using Redis `TIME`). Expect 200 admitted within 200 ms.

Cleanup: `docker rm -f rl-redis`.

## Node.js angle

- The event loop does not make read-modify-write safe: each `await` to Redis is an interleaving point. The lab's racy limiter admits tens of thousands of requests (28,568 in one run; it varies) against a bound of 400.
- In-process limiters (for example `express-rate-limit`, whose default store is the in-process `MemoryStore`) multiply the effective limit by the number of replicas.
- Load the Lua script once with ioredis `defineCommand` or `evalsha`, so each check is one round trip.
- Answer with `429` plus `Retry-After`, and put the limiter before body parsing and auth work so rejected requests stay cheap.

## Further reading

- Stripe engineering blog, "Scaling your API with rate limiters" (2017)
- Cloudflare blog, "How we built rate limiting capable of scaling to millions of domains" (sliding-window counter)
- Redis docs, `EVAL` / scripting: https://redis.io/docs/latest/develop/programmability/eval-intro/
- IETF HTTPAPI working group draft, "RateLimit header fields for HTTP"
- Envoy docs, global rate limiting: https://www.envoyproxy.io/docs/envoy/latest/intro/arch_overview/other_features/global_rate_limiting
