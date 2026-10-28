# Matching Riders and Pricing Demand

_Field Note · Geospatial, Distributed Systems · ~38 min_

## Mental model

Dispatch is a **real-time market over a constantly moving map**. Three loops run at different speeds: a **location loop** (every driver pings every few seconds; the system keeps only the latest position in a geospatial index), a **matching loop** (every second or two, collect open requests and nearby idle drivers per area and solve an assignment, rather than greedily grabbing the nearest), and a **pricing loop** (every minute or so per cell, compare demand to supply and set a multiplier that both rations demand and pulls drivers in). Each loop tolerates staleness differently, which is why they are separate systems.

```
 driver app ──GPS every ~4 s──> location ingest ──> geo index (cell -> idle drivers)  [in-memory, sharded by region]
 rider app ──request──> dispatch ──(batch per cell, 1-2 s window)──> assignment solver
                                        │ offer to driver (timeout 10-15 s) ─> accept? ─> trip service (DB)
                                        └─ decline/timeout -> next candidate
 pricing: per H3 cell, every ~1 min: demand (requests, app opens) vs supply (idle drivers, ETA) -> multiplier
```

## Mechanics

1. **Location ingest.** Millions of pings/minute. Write only the latest position per driver into an in-memory geo index (Redis GEO, or a custom grid service), sharded by city/region. Persist the stream separately (Kafka → storage) for ETAs, fraud and analytics; the index itself is ephemeral and rebuildable.
2. **Geospatial index.** Options: geohash prefixes, Google S2 cells, Uber H3 hexagons, or Redis GEO. Redis stores geo members in a sorted set scored by a 52-bit geohash and `GEOSEARCH` (Redis ≥ 6.2) answers radius/box queries in O(N + log M) (verified redis.io GEOSEARCH docs, 2026-10-27). Hexagons (H3) have uniform neighbor distances, which suits supply/demand aggregation.
3. **Candidate search.** For a request, take k nearest idle drivers within radius r, then rank by **ETA on the road network** (routing engine), not straight-line distance — a driver across a river is "close" but 15 minutes away.
4. **Batched matching.** Collect requests and drivers in a cell over a short window and solve min-total-ETA assignment (Hungarian algorithm / min-cost flow, or a greedy approximation at scale). Greedy nearest-first looks optimal per rider but globally strands riders; batching trades ~1–2 s of latency for better global ETAs.
5. **Offer protocol.** Assignment produces an *offer*; the driver must accept within a timeout. The driver is soft-locked (not offered to others) during that window. Decline/timeout → next candidate. Use idempotent trip creation keyed by request id; double-accept is resolved by a conditional write on the request state.
6. **Surge pricing.** Per cell per interval: compute demand (requests + app opens) and supply (idle drivers, expected free-ups) → multiplier via a damped function, capped, smoothed across neighboring cells and time to avoid flicker. The price shown is **locked at quote time** for the rider (quote id with expiry), so a re-price doesn't change what they accepted.
7. **Partitioning.** Cities are natural shards: dispatch for Cairo never needs London's state. Within a big city, shard by cell ranges; requests near shard borders query neighbors.
8. **Failure handling.** Driver pings stop → mark stale after N seconds and remove from idle set. Region shard dies → rebuild index from the next pings within seconds (state is soft).

## Trade-offs

| Decision | Option A | Option B |
|---|---|---|
| Matching | Greedy immediate (lowest latency) | Batched assignment (better global ETA) |
| Distance | Haversine (cheap) | Road ETA (accurate, needs routing calls) |
| Cells | Geohash (simple, prefix queries, edge distortion) | H3 hex (uniform neighbors, library dependency) |
| Location store | Redis GEO (simple) | Custom in-memory grid service (control, ops cost) |
| Surge granularity | Fine cells (precise, noisy) | Coarse cells (stable, less precise) |

## Failure modes in production

1. **Riders wait while drivers idle one street away** → straight-line nearest ignores road network/one-ways → ETA-based ranking.
2. **Two riders assigned the same driver** → concurrent matching without driver soft-lock → atomic driver state transition `idle → offered` (conditional write).
3. **Surge flickers 1.0 ↔ 2.5 every minute** → no smoothing/hysteresis → damping, neighbor smoothing, minimum duration.
4. **Rider charged more than quoted** → price recomputed at trip start → quote id locks price until expiry.
5. **Ghost drivers matched** → stale positions from dead app/background-killed → TTL on positions, require a recent ping for idle status.
6. **Hot shard during stadium event** → one cell's demand spike → finer partitioning in hotspots, pre-positioning, queueing pickup zones.

## Worked interview answer

"Design the dispatch system for a ride-hailing app."

"Three loops. Location: drivers ping every few seconds; I keep only their latest position in an in-memory geo index sharded by city — Redis GEO or H3-bucketed maps — with a TTL so silent drivers drop out; the raw stream goes to Kafka for ETAs and analytics. Matching: instead of grabbing the nearest driver per request, I collect requests and idle drivers per area over a one-to-two-second window and solve an assignment that minimizes total pickup ETA, using road-network ETAs for the top-k candidates rather than straight-line distance. The result is an offer; the driver is soft-locked via a conditional state change, accepts within ~15 seconds, and declines roll to the next candidate. Trip creation is idempotent on request id. Pricing: per hex cell every minute, compare demand to supply and compute a capped, smoothed multiplier; the rider gets a quote that locks the price until it expires. Cities are independent shards, and the geo index is soft state I can rebuild from the next round of pings."

**Likely follow-ups**

- *How do you compute ETA at scale?* Precomputed road-graph routing (contraction hierarchies) plus live traffic speeds per segment and an ML correction trained on actual trip times; call it only for top-k candidates.
- *What if the driver doesn't accept?* Offer timeout, release the soft lock, re-run matching for the request with the driver excluded; count declines toward driver quality metrics.
- *How do you prevent surge manipulation?* Use supply/demand signals that drivers can't fake cheaply (requests, verified idle time), smooth over time and neighbors, and detect coordinated logoffs.
- *How does dispatch survive a region outage?* The geo index is soft state; failover rebuilds it from the next round of pings within seconds; trips in progress live in the durable trip service.

## Hands-on lab

```bash
docker run -d --name geolab -p 6380:6379 redis:8
```

Go with `github.com/redis/go-redis/v9`, in a scratch module (the labs module is stdlib-only):

```go
// 100k drivers in a Cairo-ish bounding box
for i := 0; i < 100_000; i++ {
    lon := 31.15 + rand.Float64()*0.35; lat := 29.95 + rand.Float64()*0.20
    pipe.GeoAdd(ctx, "drivers", &redis.GeoLocation{Name: fmt.Sprint("d", i), Longitude: lon, Latitude: lat})
}
start := time.Now()
res, _ := rdb.GeoSearch(ctx, "drivers", &redis.GeoSearchQuery{
    Longitude: 31.235, Latitude: 30.044, Radius: 2, RadiusUnit: "km", Sort: "ASC", Count: 10}).Result()
fmt.Println(len(res), time.Since(start))
```

Expected: 10 results in well under a few milliseconds locally; record the number. Repeat with `Count: 10` + `ANY` and compare latency (faster, results may be unsorted — per Redis docs). The same docs add the part that matters for dispatch: with `ANY` "the results returned may not be the ones closest to the specified point" (redis.io GEOSEARCH, checked 2026-10-28). So `ANY` is fine for "are there any drivers nearby" or surge counts, but not for picking the nearest candidates; for matching, keep the sort and narrow the radius instead.

Matching experiment (pure Go, no Redis): 20 riders, 25 drivers, random points in a 5×5 km square, cost = Euclidean distance.
- Greedy: riders in arrival order each take their nearest free driver.
- Optimal: Hungarian algorithm (or brute force via min-cost assignment library) on the 20×25 cost matrix.
Run 1,000 trials; report mean total distance for each and the % improvement. Expected: optimal ≤ greedy in every trial, typically noticeably lower on average.

## Further reading

- Uber Engineering, "H3: Uber's Hexagonal Hierarchical Spatial Index" (2018) and https://h3geo.org/docs/
- Redis docs, GEOADD / GEOSEARCH: https://redis.io/docs/latest/commands/geosearch/
- Google S2 Geometry library documentation (s2geometry.io).
- Kuhn, "The Hungarian Method for the Assignment Problem", 1955.
- Castillo, Knoepfle, Weyl, "Surge Pricing Solves the Wild Goose Chase", EC 2017.
