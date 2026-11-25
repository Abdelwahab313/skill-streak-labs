# Redis Caching Under Pressure: Node.js angle

Shared notes: [NOTES.md](NOTES.md)

## Node.js angle
- Request coalescing is a `Map<key, Promise>`; because Node is single-threaded, the check-then-insert into the map is atomic between awaits, so no lock is needed *within one process*. Across N pods you still get N fills; use a short Redis lock (`SET key token NX PX 3000`) or serve-stale-while-revalidating for that.
- Always delete the in-flight entry in `.finally()`, or a rejected load is cached forever and every caller gets the same rejection.
- An in-process LRU (e.g. `lru-cache` v11: `new LRUCache({ max: 10_000, ttl: 2_000 })`) in front of Redis absorbs hot keys, but each pod holds its own copy: invalidation needs pub/sub or a short TTL.
- Keep the Redis client's offline queue in mind: when Redis is down, `ioredis` queues commands by default (`enableOfflineQueue: true`), so latency grows instead of failing fast. Set `commandTimeout`, consider `enableOfflineQueue: false`, and fall back to the DB behind a concurrency limit.
- Large cached JSON blobs cost `JSON.parse` time on the event loop; cache the smallest shape the endpoint needs.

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

## Notes on the shared text

- Shared text says "(one in-flight fill per key, the singleflight pattern)"; in Node that is a `Map<key, Promise>` of in-flight fills.
- Shared text says "request coalescing,"; in Node that is a `Map<key, Promise>` of in-flight fills.
- Shared text says "coalesce in-flight fills per instance"; in Node that is a `Map<key, Promise>` of in-flight fills.

## How to test your understanding here

2. Hands-on: `node lab/stampede.ts` (no Docker), then repeat against Redis plus Postgres in Docker with `ioredis` + `pg`:
   - 200 concurrent `get()` promises hit the same expired key. Count DB queries: 200 without coalescing, 1 with an in-flight `Map<key, Promise>`.
   - Recreate the stale-write race by adding a delay between the reader's DB read and its `SET`. Show the stale value persisting, then fix it with a versioned set-if-newer.
