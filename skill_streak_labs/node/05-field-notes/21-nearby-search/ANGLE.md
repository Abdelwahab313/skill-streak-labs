# Nearby Search: Indexing Location: Node.js angle

Shared notes: [NOTES.md](NOTES.md)

## Hands-on lab

1. Redis GEO:

```bash
docker run -d --name geo-redis -p 6380:6379 redis:8
```

Load data with the zero-dep generator, which writes `GEOADD` commands in the Redis protocol for `redis-cli --pipe`:

```bash
node lab/geo-resp.ts 100000 | docker exec -i geo-redis redis-cli --pipe
```

- That is `GEOADD drivers` 100,000 random points within ~20 km of (31.2357 N, 29.9550 E), 1,000 per command (4.9 MB of protocol, measured 2026-10-27).
- Then run and time:

```
GEOSEARCH drivers FROMLONLAT 29.9550 31.2357 BYRADIUS 2 km ASC COUNT 10 WITHDIST
```

Expected: 10 results sorted by distance, sub-millisecond server time (check `SLOWLOG` / `--latency`).

2. PostGIS:

```bash
docker run -d --name geo-pg -e POSTGRES_PASSWORD=pw -p 5435:5432 postgis/postgis:17-3.5
```

```sql
CREATE EXTENSION IF NOT EXISTS postgis;
CREATE TABLE pois (id serial PRIMARY KEY, g geography(Point, 4326));
INSERT INTO pois (g)
SELECT ST_SetSRID(ST_MakePoint(29.955 + (random()-0.5)*0.4, 31.2357 + (random()-0.5)*0.4), 4326)::geography
FROM generate_series(1, 1000000);
EXPLAIN ANALYZE SELECT count(*) FROM pois
 WHERE ST_DWithin(g, ST_MakePoint(29.955, 31.2357)::geography, 2000);   -- expect Seq Scan
CREATE INDEX ON pois USING gist (g);
ANALYZE pois;
EXPLAIN ANALYZE SELECT count(*) FROM pois
 WHERE ST_DWithin(g, ST_MakePoint(29.955, 31.2357)::geography, 2000);   -- expect Index Scan / Bitmap on gist
```

3. Boundary bug, zero deps: `node lab/geohash-boundary.ts`.
   - It implements geohash encode, bounding box and the 8 neighbours, then places two points 10 m apart, 5 m either side of a precision-6 cell's east edge.
   - It asserts the two cells differ, so a prefix-only search misses one point, and that the second cell is among the first cell's neighbours.

   Output (Node 22.22.3, macOS, 2026-10-27):

```
cell A stt39w spans lng [29.948730, 29.959717] (~1046 m wide)
point a (5 m west of edge) -> stt39w
point b (5 m east of edge) -> stt39y
distance a-b: 10.0 m
prefix-only search on "stt39w" finds b? false
neighbours of stt39w: stt39m stt39t stt39v stt39q stt39y stt39r stt39x stt39z
OK: prefix search misses b; searching cell + 8 neighbours finds it
```

## Node.js angle

- Matching math over thousands of candidates per request blocks the event loop. Do the coarse filter in Redis or PostGIS and only rank a short candidate list in JavaScript, or move batch matching to a `worker_thread`.
- Location pings at 250k/s are a write-path problem: batch them per instance (one pipelined `GEOADD` per 50-100 ms) instead of one round trip per ping.
- H3 has a JavaScript binding, `h3-js` (`latLngToCell`, `gridDisk`), for hex-grid cells; geohash needs no library (the lab implements it in ~60 lines).
- JS numbers are doubles, precise enough for coordinates; serialise with fixed precision (6 decimals is ~0.1 m) to keep payloads small.

## How to test your understanding here

2. Hands-on: docker `redis`; `GEOADD drivers` 100k random points around a city, then `GEOSEARCH drivers FROMLONLAT ... BYRADIUS 2 km ASC COUNT 10`. Compare with docker `postgis/postgis`: `ST_DWithin` with and without a GiST index, `EXPLAIN ANALYZE` shows seq scan vs index scan. Run `node lab/geohash-boundary.ts`: two points 10 m apart across a geohash boundary, and a prefix-only search misses one.
