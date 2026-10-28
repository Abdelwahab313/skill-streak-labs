# Redis Caching Under Pressure

_Field Note · Caching, Infrastructure · ~45 min_

## Mental model

A cache is a second copy of data with weaker guarantees, kept because reading it is cheaper than reading the source. Everything hard about caching at scale comes from three facts: the copy can be **stale** (writes to the source don't atomically update it), the copy can be **absent** (cold start, eviction, expiry — and absence is correlated, many keys vanish at once), and the copy is **unevenly loaded** (a few keys take most traffic). A good design states, per key family, the staleness it tolerates, who repopulates it, and what protects the source when the cache doesn't help.

```
 client -> app -> [ L1 in-process LRU ] -> [ Redis cluster (16384 slots) ] -> Postgres
                     ms-level TTL              hash slot = CRC16(key) mod 16384
                                               primary + replica per shard
 writes:  app -> Postgres --(commit)--> DEL key  (or CDC -> invalidator -> DEL)
```

## Mechanics

1. **Cache-aside (lazy loading)** is the default: read → miss → load from DB → `SET key value EX ttl`. Writes go to the DB then **delete** the key (not set it), because delete is idempotent and order-insensitive.
2. **The stale-set race** in cache-aside: reader R misses, reads old value from DB; writer W updates DB and deletes key; R then `SET`s the old value — stale until TTL. Mitigations: short TTL as a backstop; versioned values (`SET` only if version newer, via Lua or `WATCH`); delayed double delete; or lease tokens (Facebook memcache "leases") where only the holder of the miss token may fill.
3. **Stampede (dogpile)** when a hot key expires: thousands of concurrent misses hit the DB. Fixes: request coalescing per process (`singleflight`), a short distributed lock (`SET lock NX PX 3000`) so one filler loads while others serve stale or wait, probabilistic early refresh (refresh with probability rising as TTL nears 0 — "XFetch"), and TTL jitter so keys written together don't expire together.
4. **Hot keys.** One key on one Redis shard caps at that shard's CPU (Redis executes commands on a single main thread). Fixes: L1 in-process cache with very short TTL, key replication (`key#0..key#N` chosen randomly on read), read from replicas for tolerant reads.
5. **Cluster sharding.** Redis Cluster maps keys to 16384 hash slots via CRC16; multi-key commands only work when keys share a slot — force with hash tags `{user:42}:profile`. (`HASH_SLOT = CRC16(key) mod 16384`, verified redis.io cluster specification, 2026-10-27)
6. **Eviction.** With `maxmemory` set, policy decides who dies: `allkeys-lru`/`allkeys-lfu` for pure caches; `volatile-*` only evicts keys with TTL; `noeviction` returns errors on writes. A cache with `noeviction` turns memory pressure into an outage.
7. **Negative caching.** Cache "not found" for a short TTL so lookups of nonexistent ids (or attacks) don't hit the DB every time.
8. **Persistence & failover.** Async replication means a failover can lose recent writes and serve older values; never treat Redis as the source of truth for money or inventory unless you've designed for that (AOF `appendfsync`, `WAIT`).
9. **Keeping an in-process L1 fresh: client-side caching.** `CLIENT TRACKING` (Redis 6+) makes the server remember which keys a connection read and push an invalidation message when any of them changes (RESP3 push frames, or a redirect to a second connection on RESP2). `BCAST` mode tracks key prefixes instead of individual keys, so the server keeps no per-key state. This replaces "short TTL plus pub/sub" for L1 invalidation; the client must flush its whole L1 when the tracking connection drops, because invalidations sent while it was disconnected are lost.
10. **Redis or Valkey.** Valkey is the Linux Foundation fork created in 2024 from Redis 7.2.4 after Redis changed its license; it speaks the same protocol, and the managed offerings on AWS and Google Cloud now include it. Redis 8 added AGPLv3 as a license option. Everything in this note applies to both; check version-specific features (for example Redis 8's built-in probabilistic data types) against the one you run.

## Trade-offs

| Pattern | Staleness | Write cost | Complexity | Failure if cache down |
|---|---|---|---|---|
| Cache-aside + delete | Bounded by race + TTL | Low | Low | All reads hit DB (need protection) |
| Write-through | Low (if same txn semantics) | Every write hits cache | Medium | Writes fail or diverge |
| Write-behind | DB lags cache | Lowest latency | High; data loss risk | Lost writes |
| CDC-driven invalidation (Debezium → DEL) | Seconds, but ordered | None on app | Medium | Invalidations delayed |
| Refresh-ahead | Very low for hot keys | Background load | Medium | Falls back to aside |

## Failure modes in production

1. **DB CPU spikes every hour on the hour** → keys set with identical TTL in a batch job → add ±10–20% TTL jitter.
2. **One Redis shard at 100% CPU, others idle** → hot key (homepage config, celebrity profile) → L1 cache + key fan-out copies.
3. **Users see old price for 10 minutes after update** → stale-set race; long TTL → delete after commit, version check on set, shorter TTL for mutable data.
4. **Cache restart → DB falls over** → cold cache, no request coalescing, no load shedding → warm-up from snapshot, singleflight, rate-limit DB fills, serve stale on DB timeout.
5. **Random write errors "OOM command not allowed"** → `maxmemory-policy noeviction` on a cache → `allkeys-lfu`.
6. **CROSSSLOT errors after moving to cluster** → `MGET` across slots → hash tags or per-slot pipelines.

## Worked interview answer

"Product page reads are slow; you add Redis. What can go wrong and how do you design it?"

"I'd use cache-aside: read from Redis, on miss load from Postgres and set with a TTL. On writes I update Postgres first, then delete the key — delete, not set, so concurrent writers can't leave an older value. The known race is a reader that loaded the old row before the write and sets it after the delete; I bound that with a TTL appropriate to the data, and for prices I'd add a version and only accept a set if the version is newer. Second problem is stampedes: a hot key expiring sends every concurrent request to the DB. I'd coalesce with singleflight per instance, use a short lock so one request refills while others get the stale value, and jitter TTLs. Third is hot keys: a single product on the homepage maps to one shard; a few seconds of in-process cache in front of Redis absorbs that. Fourth is the cache being down: the DB must survive a cold cache, so I'd keep a concurrency limit on DB fills and serve degraded responses instead of melting the database. Eviction policy `allkeys-lfu`, never `noeviction`, and I'd watch hit ratio, p99 of misses, and evictions per second."

## Hands-on lab

```bash
docker run -d --name redislab -p 6379:6379 redis:8
docker run -d --name pglab -e POSTGRES_PASSWORD=pw -p 55433:5432 postgres:18
```

**No-Docker version first:** `node lab/stampede.ts` runs both experiments against an in-memory fake cache and a fake DB with 50–100 ms latency. Output on Node v22.22.3, 2026-10-27:

```
stampede, 200 concurrent misses, no coalescing: db hits = 200
stampede, 200 concurrent misses, in-flight promise map: db hits = 1
stale-set race, delete-on-write: cached value after both finish = old-name
stale-set race, versioned set-if-newer: cached value after both finish = new-name
```

Node has no `singleflight` package in the standard library; the idiom is a `Map<key, Promise>` of in-flight loads, deleted in `.finally()`:

```ts
const inflight = new Map<string, Promise<string>>();
async function get(id: string): Promise<string> {
  const hit = await redis.get(`p:${id}`);
  if (hit !== null) return hit;
  let p = inflight.get(id);
  if (!p) {
    p = (async () => {
      const { rows } = await pg.query('SELECT name FROM products WHERE id=$1', [id]);
      await redis.set(`p:${id}`, rows[0].name, 'EX', 30);
      return rows[0].name as string;
    })().finally(() => inflight.delete(id));
    inflight.set(id, p);
  }
  return p;
}
// Promise.all 200 calls to get('1') after DEL p:1
```

**Real Redis + Postgres version:** same code with `ioredis` and `pg` installed in a scratch dir (`npm i ioredis pg`; ioredis v6 `redis.get(key)` / `redis.set(key, value, 'EX', 30)`, pg `pool.query(text, values)` → `{ rows }`). Expected: without the in-flight map the DB sees ≈ 200 queries; with it, 1 per process.

Stale-set race: reader R reads the DB (old), waits 100 ms, then `SET`; writer W updates the DB then `DEL` during R's wait. After both finish, `GET p:1` returns the old value and stays stale until TTL. Then add a version column and a Lua script (`redis.eval`) that only sets if the cached version is lower — the stale value no longer persists.

Hot key: `redis-cli --hotkeys` requires an LFU policy: `CONFIG SET maxmemory-policy allkeys-lfu` first.

## Node.js angle

- Request coalescing is a `Map<key, Promise>`; because Node is single-threaded, the check-then-insert into the map is atomic between awaits, so no lock is needed *within one process*. Across N pods you still get N fills; use a short Redis lock (`SET key token NX PX 3000`) or serve-stale-while-revalidating for that.
- Always delete the in-flight entry in `.finally()`, or a rejected load is cached forever and every caller gets the same rejection.
- An in-process LRU (e.g. `lru-cache` v11: `new LRUCache({ max: 10_000, ttl: 2_000 })`) in front of Redis absorbs hot keys, but each pod holds its own copy: invalidation needs pub/sub or a short TTL.
- Keep the Redis client's offline queue in mind: when Redis is down, `ioredis` queues commands by default (`enableOfflineQueue: true`), so latency grows instead of failing fast. Set `commandTimeout`, consider `enableOfflineQueue: false`, and fall back to the DB behind a concurrency limit.
- Large cached JSON blobs cost `JSON.parse` time on the event loop; cache the smallest shape the endpoint needs.

## Further reading

- Redis docs — Eviction policies and Cluster specification: https://redis.io/docs/latest/
- Nishtala et al., "Scaling Memcache at Facebook", NSDI 2013 (leases, thundering herds, regional invalidation).
- Vattani, Chierichetti, Lowenstein, "Optimal Probabilistic Cache Stampede Prevention", VLDB 2015.
