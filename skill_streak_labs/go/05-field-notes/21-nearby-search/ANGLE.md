# Nearby Search: Indexing Location: Go angle

Shared notes: [NOTES.md](NOTES.md)

## Hands-on lab

1. Redis GEO:

```bash
docker run -d --name geo-redis -p 6380:6379 redis:8
```

Go program:
- `GEOADD drivers` 100,000 random points within ~20 km of (31.2357 N, 29.9550 E).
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

3. Boundary bug test in Go, using `github.com/mmcloughlin/geohash` (in a scratch module, since the labs module is stdlib only):
   - Encode two points 10 m apart that straddle a precision-6 cell edge. Construct them by taking `geohash.BoundingBox(cell)` and stepping 5 m either side of `MaxLng`.
   - Assert `geohash.EncodeWithPrecision(a.lat, a.lng, 6) != geohash.EncodeWithPrecision(b.lat, b.lng, 6)`, so a prefix-only search misses one of them.
   - Then assert that `geohash.Neighbors(cellA)` contains `cellB`.

## How to test your understanding here

2. Hands-on: docker `redis`; `GEOADD drivers` 100k random points around a city, then `GEOSEARCH drivers FROMLONLAT ... BYRADIUS 2 km ASC COUNT 10`. Compare with docker `postgis/postgis`: `ST_DWithin` with and without a GiST index, `EXPLAIN ANALYZE` shows seq scan vs index scan. Write a Go test placing two points 10 m apart across a geohash boundary and confirm a prefix-only search misses one.
