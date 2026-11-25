# Cache Patterns and Their Trade-offs: Node.js angle

Shared notes: [NOTES.md](NOTES.md)

## Notes on the shared text

- "One in-flight fill per key per process" is a `Map<key, Promise>` of in-flight fills: the first miss stores the promise, later misses await it, `.finally` removes it. Node's equivalent of Go's `singleflight`.
- "Request coalescing" in the failure-modes fix: in-flight promise coalescing.
- In the worked answer, say "one in-flight promise per key in each process".
- Further reading: `golang.org/x/sync/singleflight` package docs, the pattern the `Map<key, Promise>` reproduces.

## Hands-on lab

**Part A — runnable now, zero dependencies:** [`lab/stampede.ts`](lab/stampede.ts) runs cache-aside against an in-memory "Redis" (1 ms per call) and a 50 ms "Postgres".

```bash
node lab/stampede.ts
```

Measured output (Node v22.22.3, 2026-10-27):

```
500 concurrent misses, coalescing=false: db hits=500
500 concurrent misses, coalescing=true: db hits=1
stale race, versioned=false: db=gadget cache=widget
stale race, versioned=true: db=gadget cache=gadget
```

- Coalescing in Node is a `Map<key, Promise>` of in-flight fills: the first miss stores the promise, every later miss awaits the same one, and `.finally` removes it. That's the per-process equivalent of Go's `singleflight`; with N instances you still get up to N DB hits unless you add a Redis refill lock.
- Stale-forever race: the reader reads `widget`, stalls 200 ms, the writer updates the row to `gadget` and `DEL`s the key, then the reader's late `SET` puts `widget` back, and it stays until the TTL. A versioned write (only overwrite an older version, done atomically in Redis with a Lua script) rejects the late write.

**Part B — with real Redis + Postgres (needs Docker; not run here).**

```bash
docker run -d --name redis -p 6379:6379 redis:8
docker run -d --name cachepg -e POSTGRES_PASSWORD=x -p 5436:5432 postgres:18
npm i ioredis pg   # not installed in this repo
```

```ts
// Same load() as Part A, with real clients: `redis` is an ioredis client, `pool` a pg.Pool
async function loadProduct(id: string, coalesce: boolean): Promise<string> {
  const cached = await redis.get(`p:${id}`);
  if (cached !== null) return cached;
  const fill = async () => {
    dbHits++;
    const { rows } = await pool.query("SELECT pg_sleep(0.05), 'widget' AS name");
    await redis.set(`p:${id}`, rows[0].name, 'EX', 300);
    return rows[0].name as string;
  };
  if (!coalesce) return fill();
  let p = inflight.get(id);
  if (!p) { p = fill().finally(() => inflight.delete(id)); inflight.set(id, p); }
  return p;
}
```

Fire 500 calls with `Promise.all` at a cold key (`redis.del` first). Expected: `dbHits` ≈ 500 without coalescing, `1` with it (per process); the `pg.Pool` size caps how many of the 500 actually reach Postgres at once, which is its own (accidental) form of backpressure. Then repeat the stale race with a Lua `EVAL` that compares versions.

## Node.js angle

- An in-process LRU (`lru-cache`) is per process: 16 processes = 16 copies, 16× the misses after a deploy, and invalidation that reaches only one of them. Use it for tiny, immutable data; use Redis for shared state.
- Coalesce refills with a `Map<key, Promise>` (see the lab); it is per process, so pair it with a short Redis lock (`SET key token NX PX 5000`) if N instances must not all refill.
- Redis clients queue commands while disconnected: ioredis `enableOfflineQueue` defaults to `true`, and a queued command only fails after `maxRetriesPerRequest` (default 20) reconnect attempts. When Redis is down, requests pile up in memory instead of failing fast. For a cache, set `enableOfflineQueue: false` or a low `maxRetriesPerRequest` plus `commandTimeout`, and fall through to the DB with load shedding.
- Large cached values cost event-loop time: `JSON.parse` of a 5 MB blob blocks every other request for milliseconds. Cache smaller objects or precomputed responses.

## How to test your understanding here

2. Hands-on: `node lab/stampede.ts` (in-memory, runs now; measured 500 DB hits without coalescing, 1 with), then docker Redis + Postgres + a small Node cache-aside service. (a) Expire a hot key and fire 500 concurrent requests: count DB queries (expect ~500); add in-flight promise coalescing — a `Map<key, Promise>` (expect 1). (b) Inject a sleep between the reader's DB read and cache set and run a concurrent update: observe stale value persisting until TTL.
