# Nearby Search: Indexing Location
_Field Note · Distributed Systems, Fundamentals · ~22 min_

## Mental model

A B-tree sorts on one dimension, but "near me" is a two-dimensional question. Every geospatial index collapses two dimensions into something you can bucket or sort. There are two ways to do it:
- **Divide space into cells** (grid, geohash, quadtree, S2, H3) and give each cell an id. "Nearby" becomes "these few cell ids", which any key-value store or B-tree can look up.
- **Group objects into bounding boxes** (R-tree) and prune boxes that can't intersect the query.

Either way, the index only produces candidates. An exact distance check filters them.

```
  query: 2 km around X                    geohash precision 6 (~1.2 km x 0.6 km cells)
  +------+------+------+
  | u4pr | u4pu | u4pv |                  1. cell(X) = u4pu
  +------+------+------+                  2. + 8 neighbours (X may sit on an edge)
  | u4pq |  X   | u4ps |   -> candidates  3. fetch all points in those 9 cells
  +------+------+------+                  4. haversine(X, p) <= 2 km  -> results
  | u4pn | u4pp | u4p0 |
  +------+------+------+    (cell labels illustrative)
```

## Mechanics

1. **Why two range filters fail.** With a B-tree on `(lat, lng)`, `lat BETWEEN a AND b` narrows to a latitude stripe that spans the whole globe. The `lng` predicate then filters every row in that stripe. Two separate indexes intersected by bitmap still read both stripes.
2. **Geohash.**
   - Alternately bisect longitude and latitude, emitting one bit per split.
   - Interleave the bits and encode in base32: each character adds 5 bits, so cells shrink by about 32× in area per character.
   - Points sharing a longer prefix are usually close.
   - Two catches:
     - **Boundary problem.** Two points 1 m apart across a cell edge can share almost no prefix. Always search the cell plus its 8 neighbours.
     - **Distortion.** Cells are rectangles in degrees, so they get narrower toward the poles.
3. **Space-filling curves.** Geohash is a Z-order (Morton) curve. Hilbert curves (used by S2) keep nearby cells nearer on the 1-D line, so a region becomes fewer contiguous ranges to scan.
4. **Quadtree.** Recursively split a square into 4 when it holds more than K points. Dense downtown areas get small cells and the desert gets huge ones. Great in memory; adapts to density; rebalancing is needed as points move.
5. **S2 (Google).** Projects the sphere onto 6 cube faces, then a Hilbert curve on each face. 64-bit cell ids at levels 0–30 (level 30 cells are about 1 cm across). A region is approximated by a "covering" of cells of mixed levels; each becomes an id range.
6. **H3 (Uber).** Hexagonal hierarchical grid with resolutions 0–15. Every resolution also has exactly 12 pentagons (at the vertices of the underlying icosahedron, placed over water), so traversal code such as `gridDisk` must handle a cell with 5 neighbours. All 6 neighbours of a hexagon are equidistant from its centre, which makes ring queries (`gridDisk(k)`) and aggregations like supply/demand per cell smooth. The hierarchy isn't exact, since children don't perfectly tile the parent.
7. **R-tree (PostGIS GiST).** Leaf entries are object bounding boxes; parents hold boxes that cover their children. A query descends only into boxes that intersect. Handles polygons and lines, not just points, and supports kNN (`ORDER BY geom <-> point LIMIT k`).
8. **Distance.** Degrees aren't uniform: one degree of longitude is about 111 km × cos(latitude). Use haversine (or a spheroid model) for exact filtering. PostGIS `geography` type does this; `ST_DWithin(geog, geog, meters)` uses the index.
9. **Moving objects.** Drivers report every few seconds. Writing each ping to a disk B-tree or R-tree means constant index churn. Keep current positions in memory:
   - Redis `GEOADD` (a sorted set scored by a 52-bit interleaved geohash) or an in-process grid sharded by cell.
   - Each entry carries a TTL / last-seen time.
   - Persist location history asynchronously to a log or warehouse.
10. **kNN with cells.** Search the query's cell. If there are fewer than k candidates, expand ring by ring. Sort candidates by exact distance. Stop once the k-th best distance is smaller than the distance to the nearest unexplored ring.

## Trade-offs

| Index | Shape | Density adaptive | Distributed-friendly | Moving points | Best for |
|---|---|---|---|---|---|
| Fixed grid | Squares | No | Yes (cell = shard key) | Easy | Simple city-scale apps |
| Geohash | Rectangles, strings | No (pick precision) | Yes (prefix ranges) | OK | KV stores, Redis GEO, grid aggregations (Elasticsearch indexes `geo_point` in Lucene BKD trees and uses geohash only for `geohash_grid` aggregations) |
| Quadtree | Squares, variable | Yes | Harder | Needs rebalancing | In-memory matching services |
| S2 | Curved quads, Hilbert | Covering of mixed levels | Yes (id ranges) | OK | Region coverings, Spanner/Bigtable |
| H3 | Hexagons | Fixed resolution | Yes | OK | Aggregation, pricing, ring queries |
| R-tree (GiST) | Bounding boxes | Yes | Single node | Poor (churn) | Polygons, PostGIS, static POIs |

## Failure modes in production

- **"Nearby" misses drivers standing right next to the rider** → prefix search on one geohash cell; neighbour cells skipped → always query cell + 8 neighbours, or use ring search.
- **Database CPU pegged by location updates** → every GPS ping does an `UPDATE` on an indexed geometry column → in-memory location store with TTL; batch history writes.
- **Matching is slow at the airport and stadium** → a hot cell holds thousands of points while most cells are empty → adaptive cells (quadtree), finer resolution for dense areas, shard hot cells.
- **Distances wrong in Oslo, fine in Singapore** → Euclidean distance on degrees ignores the cos(latitude) shrink → haversine or `geography` type.
- **Ghost drivers who went offline** → positions never expire → TTL or last-seen filter on read; heartbeat-driven removal.

## Worked interview answer

*"Design 'find the 10 nearest available drivers' for a ride-hailing app."*

"Let me separate the write path from the read path, because they have different shapes.

Write path: about a million active drivers each send a location every 4 seconds, so roughly 250k updates per second. I won't put those in Postgres with a spatial index; that's constant index churn. Instead I keep current positions in memory, sharded by region, either in Redis GEO or in a custom service with an H3 or geohash grid. Each entry has a last-seen timestamp so drivers who drop off expire. Raw pings go to Kafka for history and analytics.

Read path:
1. Compute the rider's cell at a resolution where a cell is roughly a few hundred metres.
2. Fetch available drivers in that cell and its neighbour ring.
3. If there are fewer than 10, expand one more ring.
4. Compute exact haversine distance, or better, ETA from a routing service, since straight-line distance across a river is misleading.
5. Return the top 10.

The neighbour ring is non-negotiable: a driver 20 metres away can be in a different cell.

Hot spots like airports get a finer resolution or their own shard. For consistency, a driver can show up as available to two riders at once. Matching then needs an atomic claim on the driver, e.g. compare-and-set of their status, and the loser retries with the next candidate."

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

## Further reading

- PostGIS docs, `ST_DWithin` and spatial indexing: https://postgis.net/docs/ST_DWithin.html
- H3 docs, overview and grid traversal: https://h3geo.org/docs/
- S2 Geometry library docs: https://s2geometry.io/
- Redis docs, `GEOSEARCH`: https://redis.io/docs/latest/commands/geosearch/
- Guttman, "R-Trees: A Dynamic Index Structure for Spatial Searching" (SIGMOD 1984)
