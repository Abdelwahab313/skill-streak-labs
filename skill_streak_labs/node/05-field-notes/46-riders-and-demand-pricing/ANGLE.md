# Matching Riders and Pricing Demand: Node.js angle

Shared notes: [NOTES.md](NOTES.md)

## Node.js angle
- Location ingest is high-rate, tiny messages (every driver every few seconds): batch `GEOADD`s through a pipeline or a short buffer instead of one round trip per ping, and keep the WebSocket handler free of synchronous work.
- The batch matcher is CPU-bound (Hungarian is O(n²m)); running it on the main thread stalls every socket on that process. Run it in a `worker_thread` per city/zone and pass cost matrices as `Float64Array` (transferable) rather than nested arrays.
- H3 has an official JS binding, `h3-js` (4.5.0; v4 API: `latLngToCell(lat, lng, res)`, `gridDisk(cell, k)` for neighbours), for hex-cell surge zones; compute cell ids at ingest so surge counts are `INCR`s per cell rather than geo queries per request.
- Driver offers are timeouts: track them with a deadline in Redis/DB plus a sweeper, not only an in-memory `setTimeout`, so a pod restart doesn't leave drivers "reserved" forever.

## Hands-on lab
```bash
docker run -d --name geolab -p 6380:6379 redis:8
```

Node with `ioredis` 6 (scratch dir: `npm i ioredis`; v6 needs Node 20+ and speaks RESP3 by default, with the default `replyMapping: "legacy"` keeping RESP2-shaped replies, so the array result below is unchanged; set `protocol: 2` to stay on RESP2). `pipeline().geoadd(key, lon, lat, member)` and `redis.call(command, ...args)` are in the v6 typings (`lib/utils/RedisCommander.ts`, checked 2026-10-29):

```ts
// 100k drivers in a Cairo-ish bounding box, pipelined in batches
const pipe = redis.pipeline();
for (let i = 0; i < 100_000; i++) {
  const lon = 31.15 + Math.random() * 0.35, lat = 29.95 + Math.random() * 0.2;
  pipe.geoadd('drivers', lon, lat, `d${i}`);
}
await pipe.exec();
const t0 = performance.now();
const res = await redis.call('GEOSEARCH', 'drivers', 'FROMLONLAT', '31.235', '30.044',
  'BYRADIUS', '2', 'km', 'ASC', 'COUNT', '10');
console.log((res as unknown[]).length, performance.now() - t0);
```

Expected: 10 results in well under a few milliseconds locally; record the number. Repeat with `COUNT 10 ANY` and compare latency (faster, results may be unsorted — per Redis docs). The same docs add the part that matters for dispatch: with `ANY` "the results returned may not be the ones closest to the specified point" (redis.io GEOSEARCH, checked 2026-10-28). So `ANY` is fine for "are there any drivers nearby" or surge counts, but not for picking the nearest candidates; for matching, keep the sort and narrow the radius instead.

Matching experiment (no Redis): `node lab/dispatch.ts`. 20 riders, 25 drivers, random points in a 5×5 km square, cost = Euclidean distance.
- Greedy: riders in arrival order each take their nearest free driver.
- Optimal: Hungarian algorithm (O(n²m), ~60 lines in the lab; cross-checked against brute force on 500 random small cases, 0 mismatches).

Output on Node v22.22.3, 2026-10-27 (seeded, so reproducible):

```
1000 trials, 20 riders x 25 drivers in 5x5 km
mean total pickup distance: greedy 17.15 km, optimal 14.66 km
optimal saves 14.5% on average; strictly better in 997/1000 trials
optimal never worse than greedy: true
```

## How to test your understanding here

2. Hands-on: Redis in Docker.
   - `GEOADD` 100k random drivers inside a city bounding box, then time `GEOSEARCH ... BYRADIUS 2 km COUNT 10 ASC`.
   - `node lab/dispatch.ts`: simulate 20 riders and 25 drivers. Compare greedy against optimal (Hungarian) assignment on total distance. Expect batch ≤ greedy, often clearly lower (lab: 14.5% less on average).
