# Quotas Across a Fleet

Full notes: [NOTES.md](NOTES.md)

_Field Note · Distributed Systems, Infrastructure · ~40 min_

## What it covers
A gateway has to decide whether each caller is over quota, and it has only a tiny latency budget to do it. Counting correctly across many gateway nodes, with clock skew and bursty traffic, is the real problem.

## Core ideas to own
- Algorithms and their failure shapes:
  - Fixed window: cheap, but allows a 2x burst across a window boundary.
  - Sliding log: exact, but costs O(requests) memory.
  - Sliding-window counter: weighted mix of current and previous window; cheap and close enough, but it assumes the previous window was evenly spread, so it can overshoot slightly.
  - Token bucket: average rate plus an allowed burst.
  - Leaky bucket: smooths the output rate.
- Where the counter lives:
  - Local per node: fastest, but N nodes means up to N× the limit, and uneven load balancing skews it.
  - Central Redis: exact, costs one round trip.
  - Hybrid: each node leases a batch of tokens and syncs periodically.
- Read-modify-write must be atomic. Use a Lua script (or `INCR` plus an atomic TTL). Plain `INCR` then `EXPIRE` can leave a key with no TTL if the process dies between the two calls.
- Use one clock, the store's (`redis.call('TIME')`), not each gateway's wall clock.
- Decide fail-open vs fail-closed when the store is down, per route. Typical: fail open with a conservative local limit; fail closed for login and OTP routes.
- Keys can be per API key, user, IP, tenant, or route. Layer them (per-second burst plus per-day quota). A hot key needs sharding.
- Contract with clients: `429` + `Retry-After`, plus the IETF draft's `RateLimit-Policy` and `RateLimit` headers (older APIs: `X-RateLimit-*`) so clients back off instead of hammering.
- Multi-region global limits: either split the quota per region, or accept overshoot from async sync.

## Classic traps interviewers probe
- "Limit is 100/s" implemented per node behind a load balancer with 10 nodes.
- Fixed window 2x boundary burst.
- Non-atomic `GET` then `SET`: concurrent requests all read 99 and all pass.
- The limiter becomes a single point of failure. No timeout on the Redis call means the limiter adds latency to every request.
- Counting rejected requests, so retry storms keep the caller locked out. Know which behaviour you want.

## How to test your understanding here
1. Self-quiz
   1. Why does fixed window allow 2x the limit?
   2. How do you make token bucket atomic in Redis?
   3. Gateway has 20 nodes and Redis adds 1 ms. How do you cut that cost?
   4. Redis is down. What does your limiter do for `/login` vs `/products`?
   5. Why use the store's clock instead of the gateway's?
   <details><summary>Answers</summary>

   1. Limit used at the end of window N, then again at the start of N+1: two windows' worth in a few milliseconds.
   2. One Lua script reads tokens and last refill time, refills by elapsed × rate, decrements if ≥1, writes both back and sets a TTL, all in one `EVAL`.
   3. Local token leases: each node takes, say, 50 tokens per Redis call and spends them locally. That trades a bounded overshoot for fewer round trips.
   4. `/login` fails closed (or uses a strict local limit), since abuse is the risk. `/products` fails open with a local fallback limit, since availability matters more.
   5. Gateway clocks skew, so windows would disagree across nodes. Redis `TIME` gives one reference.
   </details>
2. Hands-on: `docker run -p 6379:6379 redis:8`. Run `node lab/ratelimit-race.ts` (simulated store), then a Node program with two "gateway" objects sharing Redis via ioredis, each running 50 concurrent async loops that hit limit 100/s.
   - Version A uses `GET` then `SET`. Expect noticeably more than 100 admitted per second (the count varies run to run).
   - Version B uses a Lua token bucket. Expect at most capacity + rate admitted.
   - Fixed-window edge test: limit 100/min with `INCR rl:fw:{minute}`. Send 100 requests at second 59.9 and 100 at second 60.1, timing the boundary with Redis `TIME`. Expect all 200 admitted within 200 ms: twice the limit.

## Links to practice items
- Blueprints: Gateway Throttling Service
- Field Notes: Failing Gracefully: Breakers, Bulkheads, Backpressure (27), The Front Door: API Gateways (33)
