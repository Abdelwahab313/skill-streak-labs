# Quotas Across a Fleet: Go angle

Shared notes: [NOTES.md](NOTES.md)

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

Go harness (`github.com/redis/go-redis/v9`; create a scratch module with `go mod init rllab`, since the labs module is stdlib only):
- Two "gateway" structs, each with 50 goroutines hammering key `rl:{demo}` for 5 s, with capacity 100 and refill 100/s.
- **Version A (racy):** `HGET` tokens → compute in Go → `HSET`. Count admitted. Expect clearly more than 100 + 100×5 = 600; the exact count changes on every run.
- **Version B (Lua):** expect admitted ≤ 600.
- **Fixed-window edge test:** limit 100/min with `INCR rl:fw:{minute}`. Send 100 requests at second 59.9 and 100 at second 60.1 (sleep until the boundary using Redis `TIME`). Expect 200 admitted within 200 ms.

Cleanup: `docker rm -f rl-redis`.

## How to test your understanding here

2. Hands-on: `docker run -p 6379:6379 redis:8`. In a scratch module (the labs module is stdlib only), write a Go program with two "gateway" structs sharing Redis, each running 50 goroutines that hit limit 100/s.
   - Version A uses `GET` then `SET`. Expect noticeably more than 100 admitted per second (the count varies run to run).
   - Version B uses a Lua token bucket. Expect at most capacity + rate admitted.
   - Fixed-window edge test: limit 100/min with `INCR rl:fw:{minute}`. Send 100 requests at second 59.9 and 100 at second 60.1, timing the boundary with Redis `TIME`. Expect all 200 admitted within 200 ms: twice the limit.
