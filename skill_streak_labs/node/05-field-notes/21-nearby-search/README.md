# Nearby Search: Indexing Location

Full notes: [NOTES.md](NOTES.md)

_Field Note · Distributed Systems, Fundamentals · ~22 min_

## What it covers
"Find everything near this point" isn't efficient on a B-tree because location is 2D and a B-tree sorts on one dimension. Each geospatial index is a different way to collapse 2D into something searchable.

## Core ideas to own
- Two separate range filters (lat between, lng between) each select a huge stripe; intersection is expensive.
- Geohash: interleave lat/lng bits → base32 string; shared prefix ≈ nearby. Edge problem: neighbours across a cell boundary have different prefixes → always query the 8 neighbouring cells.
- Quadtree: recursively split dense regions; adapts to density; good in memory.
- S2 (sphere cells, Hilbert curve) and H3 (hexagons, uniform neighbour distance) used by Google and Uber.
- R-tree (PostGIS GiST): bounding boxes, good for shapes and kNN.
- Moving objects (drivers): high write rate; keep current locations in memory (Redis GEO, in-process grid), not in a disk B-tree with constant updates.
- kNN: expand ring of cells until enough candidates, then exact distance filter.
- Distances: haversine for great-circle; lat/lng degrees aren't equal-length.

## Classic traps interviewers probe
- Forgetting neighbour cells at geohash boundaries.
- Storing every GPS ping in Postgres with an index updated per ping.
- Using Euclidean distance on lat/lng degrees.
- Hot cells (airport, stadium) in a uniform grid.

## How to test your understanding here
1. Self-quiz:
   1. Why does a single B-tree on (lat, lng) perform poorly for radius queries?
   2. What's the geohash boundary problem?
   3. Why hexagons in H3?
   4. Where do you keep live driver locations?
   5. How do you answer "nearest 10" with a cell index?
   <details><summary>Answers</summary>

   1. It can only range-scan on lat efficiently; lng filter scans the whole lat stripe.
   2. Close points across a cell edge share no prefix; must search neighbour cells.
   3. All 6 neighbours equidistant from center; better for smoothing/aggregation.
   4. In memory (Redis GEO / sharded in-memory grid) with TTL; persist history asynchronously.
   5. Search the cell + rings of neighbours until ≥10 candidates, sort by exact distance.
   </details>
2. Hands-on: docker `redis`; `GEOADD drivers` 100k random points around a city, then `GEOSEARCH drivers FROMLONLAT ... BYRADIUS 2 km ASC COUNT 10`. Compare with docker `postgis/postgis`: `ST_DWithin` with and without a GiST index, `EXPLAIN ANALYZE` shows seq scan vs index scan. Run `node lab/geohash-boundary.ts`: two points 10 m apart across a geohash boundary, and a prefix-only search misses one.

## Links to practice items
- City Rides Matchmaker (design it)
- Matching Riders and Pricing Demand
