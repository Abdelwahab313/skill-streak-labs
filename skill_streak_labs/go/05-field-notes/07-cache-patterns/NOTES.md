# Cache Patterns and Their Trade-offs

_Field Note · Caching, Fundamentals · ~10 min_

## Mental model

A cache is a copy of data kept closer to the reader, and every copy can be wrong. Each caching pattern is defined by three answers: **who fills it** (the app on a miss, or the cache itself), **who invalidates it** (TTL, the writer, or a change stream), and **what happens when it's empty** (cold start, expiry of a hot key, a node restart). Most cache incidents come from that third question: the database was sized for the cache's hit rate, not for the full load it gets when the cache disappears.

```
cache-aside (lazy):          read-through:               write-through:          write-behind:
app -> cache? miss           app -> cache                app -> cache -> DB      app -> cache
app -> DB                    cache -> DB on miss         (sync, both updated)    cache --async--> DB
app -> cache.set             cache fills itself                                  (fast, can lose writes)

the race in cache-aside (stale forever until TTL):
 reader: miss → read DB (v1) ........................ SET cache=v1   ← lands last
 writer:              UPDATE DB=v2 → DEL cache
```

## Mechanics

**Cache-aside** (the default with Redis/Memcached): on read, `GET`; on miss, query the DB and `SET` with a TTL. On write, update the DB and then *delete* the key (not set it). Deleting is safer than setting because two concurrent writers setting values can leave the older one in the cache. Even delete-on-write has the race above, where a slow reader writes an old value back after the delete. Mitigations: a short TTL as a backstop, a delayed second delete, version-stamped values (only set if the version is newer), or invalidation driven by CDC from the DB log.

**Read-through / write-through**: a caching layer or library owns the DB access. This centralises logic, but every write pays both latencies, and the cache becomes part of the write path's availability.

**Write-behind (write-back)**: writes are acknowledged once in the cache and flushed to the DB later. Lowest write latency and natural batching, but a cache node crash loses acknowledged writes, so use it only for data you can lose or rebuild (counters, analytics).

**TTL and eviction.** The TTL bounds staleness. Add jitter (e.g. 300 s ± 10%) so keys filled together don't expire together. Eviction applies when memory is full: LRU/LFU approximations in Redis are configured via `maxmemory-policy`. The shipped defaults are a trap for a cache: `maxmemory-policy` defaults to `noeviction` (Redis returns errors for commands that add data once `maxmemory` is reached, while reads keep working), and `maxmemory` defaults to 0, meaning no limit on 64-bit builds, so an unbounded cache grows until the kernel OOM-kills Redis. A cache must set both deliberately: a `maxmemory` below the container limit (leave room for replication and AOF buffers) and a policy such as `allkeys-lru` or `allkeys-lfu`.

**Empty-cache failure modes.**
- *Stampede (dogpile):* a hot key expires and 1,000 concurrent requests miss and all hit the DB. Fixes: request coalescing (Go `singleflight` per process, or a short Redis lock so one request refills), early probabilistic refresh (refresh before expiry with a probability that rises near the TTL), or serving stale while one request refreshes.
- *Cold start:* a new cache cluster or a full flush sends 100% of traffic to the DB. Fixes: warm the cache before cutover, ramp traffic gradually, keep the DB sized for a degraded hit rate.
- *Penetration:* requests for keys that don't exist always miss and hit the DB. Fix: cache negative results with a short TTL, or a Bloom filter in front.

**Hit ratio arithmetic.** DB load = request rate × (1 − hit ratio). Going from 99% to 98% *doubles* DB load. Monitor the hit ratio and alert on drops.

**What not to cache.** Data that must be strongly consistent (balances at the point of decision), per-user data with low reuse, or cheap queries. Cache keys must include every input that changes the result, such as tenant, locale, permissions, and API version.

## Trade-offs

| Pattern | Read latency | Write latency | Staleness | Data-loss risk | Complexity |
|---|---|---|---|---|---|
| Cache-aside + TTL | Fast on hit | DB only | Up to TTL / race window | None | Low |
| Cache-aside + delete on write | Fast on hit | DB + delete | Small race window | None | Low-medium |
| Read-through | Fast on hit | DB | Up to TTL | None | Medium (library) |
| Write-through | Fast | DB + cache, sync | Low | None | Medium |
| Write-behind | Fast | Cache only | Low for readers | Yes (unflushed writes) | High |
| CDC-driven invalidation | Fast | DB only | Seconds (replication lag) | None | High (pipeline) |

## Failure modes in production

- **Symptom:** every few minutes the DB CPU spikes to 100% and p99 jumps. **Cause:** a hot key's TTL expires and the stampede hits the DB. **Fix:** singleflight or a refill lock, TTL jitter, serve stale while revalidating.
- **Symptom:** users see an old price for hours after an update. **Cause:** a stale set after delete (the cache-aside race) with a long TTL, or the invalidation forgot one key variant (locale). **Fix:** versioned values, short TTL backstop, key builder that covers every variant.
- **Symptom:** user A sees user B's data. **Cause:** the cache key omitted the user/tenant id (e.g. `profile:me`). **Fix:** include identity in the key; a test with two users.
- **Symptom:** a Redis restart takes the site down. **Cause:** the DB was sized for a 99% hit ratio; a cold cache sends 100x load. **Fix:** warm-up, gradual ramp, circuit breaker and load shedding on the DB path.
- **Symptom:** Redis returns `OOM command not allowed`. **Cause:** `maxmemory` reached with `noeviction`, keys without TTL. **Fix:** set `allkeys-lru` or `allkeys-lfu` for a pure cache; always set TTLs.

## Worked interview answer

*Prompt: "The product listing endpoint is slow. Add a cache."*

"I'd use cache-aside with Redis. The key includes everything that changes the response: `listing:{category}:{page}:{locale}:{currency}`. On a miss I query Postgres and set the value with a TTL, say 5 minutes plus about 10% jitter so keys don't all expire together.

For invalidation, when a product changes I delete the affected listing keys, and the TTL is my backstop for anything I miss. I'd accept a few seconds of staleness for listings; prices at checkout would always come from the DB, not this cache.

The main risk is what happens when the cache is empty. A hot category page expiring means hundreds of simultaneous misses, so I'd coalesce refills: singleflight in each process, plus optionally a short Redis lock so only one instance rebuilds. I could also serve the stale value while one request refreshes.

I'd also plan for a Redis outage: time out cache calls quickly, fall back to the DB through a circuit breaker with load shedding, because the DB was never sized for full traffic. And I'd set an eviction policy explicitly, allkeys-lru for a pure cache, and alert on the hit ratio, since going from 99% to 98% doubles DB load."

## Hands-on lab

```bash
docker run -d --name redis -p 6379:6379 redis:8
docker run -d --name cachepg -e POSTGRES_PASSWORD=x -p 5436:5432 postgres:18
```

Run it in a scratch module, since the labs module is stdlib only: `mkdir /tmp/stampede && cd /tmp/stampede && go mod init scratch && go get github.com/redis/go-redis/v9 github.com/jackc/pgx/v5 golang.org/x/sync/singleflight`.

```go
// stampede_test.go — go test -run Stampede -v
func loadProduct(ctx context.Context, rdb *redis.Client, db *pgxpool.Pool, id string, dbHits *atomic.Int64, sf *singleflight.Group, useSF bool) (string, error) {
	if v, err := rdb.Get(ctx, "p:"+id).Result(); err == nil {
		return v, nil
	}
	fill := func() (any, error) {
		dbHits.Add(1)
		var name string
		err := db.QueryRow(ctx, "SELECT pg_sleep(0.05), 'widget'").Scan(nil, &name)
		if err == nil {
			rdb.Set(ctx, "p:"+id, name, 5*time.Minute)
		}
		return name, err
	}
	if useSF {
		v, err, _ := sf.Do(id, fill)
		return v.(string), err
	}
	v, err := fill()
	return v.(string), err
}
```

Fire 500 goroutines at a cold key (`rdb.Del` first), then wait. Expected: `dbHits` ≈ 500 without singleflight, `1` with it (per process).

Stale-forever race: make the reader sleep 200 ms between the DB read and `SET`; in parallel, update the row and `DEL` the key. Expected: after both finish, the cache holds the *old* value until the TTL. Then switch to a versioned `SET` (only write if the stored version is lower, via a Lua script) and the stale write is rejected.

## Further reading

- Redis docs, "Key eviction": https://redis.io/docs/latest/develop/reference/eviction/
- Nishtala et al., "Scaling Memcache at Facebook" (NSDI 2013): leases, stampedes, regional invalidation.
- Vattani, Chierichetti, Lowenstein, "Optimal Probabilistic Cache Stampede Prevention" (VLDB 2015).
- AWS whitepaper, "Database Caching Strategies Using Redis".
- `golang.org/x/sync/singleflight` package docs.
