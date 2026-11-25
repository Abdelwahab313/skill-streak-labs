# Quotas Across a Fleet: Node.js angle

Shared notes: [NOTES.md](NOTES.md)

## Node.js angle
- The event loop does not make read-modify-write safe: each `await` to Redis is an interleaving point. The lab's racy limiter admits tens of thousands of requests (28,568 in one run; it varies) against a bound of 400.
- In-process limiters (for example `express-rate-limit`, whose default store is the in-process `MemoryStore`) multiply the effective limit by the number of replicas.
- Load the Lua script once with ioredis `defineCommand` or `evalsha`, so each check is one round trip.
- Answer with `429` plus `Retry-After`, and put the limiter before body parsing and auth work so rejected requests stay cheap.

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

## How to test your understanding here

2. Hands-on: `docker run -p 6379:6379 redis:8`. Run `node lab/ratelimit-race.ts` (simulated store), then a Node program with two "gateway" objects sharing Redis via ioredis, each running 50 concurrent async loops that hit limit 100/s.
   - Version A uses `GET` then `SET`. Expect noticeably more than 100 admitted per second (the count varies run to run).
   - Version B uses a Lua token bucket. Expect at most capacity + rate admitted.
   - Fixed-window edge test: limit 100/min with `INCR rl:fw:{minute}`. Send 100 requests at second 59.9 and 100 at second 60.1, timing the boundary with Redis `TIME`. Expect all 200 admitted within 200 ms: twice the limit.
