# Matching Riders and Pricing Demand: Go angle

Shared notes: [NOTES.md](NOTES.md)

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

## How to test your understanding here

2. Hands-on: Redis in Docker.
   - `GEOADD` 100k random drivers inside a city bounding box, then time `GEOSEARCH ... BYRADIUS 2 km COUNT 10 ASC`.
   - In Go, simulate 20 riders and 25 drivers. Compare greedy against brute-force optimal assignment (small N) on total distance. Expect batch ≤ greedy, often clearly lower.
