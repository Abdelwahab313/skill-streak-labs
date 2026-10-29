# City Rides Matchmaker

Practice brief: [PROBLEM.md](PROBLEM.md)

_Blueprint · distributed · senior · 7 parts · 60 min_

## Prompt
Backend that tracks drivers, matches riders to nearby drivers, and prices rides when demand outstrips supply in a city.

## Requirements to pin down
Functional
- Drivers stream location every 4 s while online; riders send location with the request and every 10 s while waiting.
- Rider requests a ride, sees an upfront price (with surge), and is matched to a driver; each offer gives the driver 15 s to accept, and on decline or timeout the request moves on.
- Ride lifecycle: requested, offered, accepted, en route, in trip, completed or cancelled.
- Surge multiplier per small area, recalculated every 60 s; the price shown is honoured for 2 minutes; some cities cap surge by law.
- Location history kept 30 days for disputes and safety.

Non-functional
- The rider sees an assigned driver within 10 s at p95.
- A driver is never assigned two rides at the same time.
- Driver phones are on flaky networks: duplicate, late and out-of-order messages are normal.
- 300 cities; a city is the natural failure and scaling boundary.

Out of scope for v1: pooled rides.

Questions to ask (each has an answer in the facts table)
- Online drivers globally and in the largest city? Request rate?
- Update frequency for drivers and riders?
- Matching latency target and the offer timeout?
- Surge recompute interval, price validity, legal caps?
- How long is location history kept?

## Back-of-envelope numbers
- Location updates: 1.5M drivers / 4 s = 375K updates/s globally; the largest city has 60,000 / 4 s = 15K updates/s. At ~100 B each, global ingest is about 37.5 MB/s. Too many writes for a relational OLTP database; keep the latest location in memory and stream history to cheap storage.
- Live driver state: ~200 B per driver ≈ 300 MB globally and about 12 MB for the largest city, so one city fits comfortably in one process's memory.
- Matching: the largest city peaks at 40,000 requests/hour ≈ 11 requests/s. The stadium curveball is 30,000 requests in 5 minutes = 100 requests/s inside one square kilometre.
- ETA calls: ~20 candidates per request in one batched call (the service takes 100 pairs, ~20 ms). At the stadium peak that is about 2,000 pairs/s, around 20 batched calls/s. Cheap.
- Location history: 375K/s × 86,400 × 30 days ≈ 9.7 × 10^11 points; at ~100 B each about 97 TB before compression, so columnar files in object storage partitioned by city and day.
- Latency tension: an offer can take up to 15 s, but p95 matching is 10 s. A request whose first driver lets the offer time out has already missed the target, so the first offer must succeed in well over 95% of cases. Choose candidates with a high recent acceptance rate, keep the batching window to 1–2 s, and track first-offer acceptance as a key metric.

## API + data model sketch
```
WS (or gRPC stream)  driver -> {lat, lng, heading, speed, ts, seq}; server -> offers
POST /quotes {pickup, dropoff}             -> {quote_id, price, surge, expires_at (now + 2 min), signature}
POST /rides  {quote_id}                    -> {ride_id, status: matching}
POST /offers/{id}/accept | /decline         (driver; idempotent, carries offer_id and version)
rider status: push notification + WebSocket/SSE while the app is open
```
- Live driver state (memory in the city's dispatch service, replicated to Redis): `driver_id -> {cell (H3), lat, lng, status: available|offered|on_trip|offline, last_seen}`.
- Geo index: `cell -> set(driver_id)`, updated on every location change.
- Rides (Postgres, partitioned by city): `rides(id, rider_id, driver_id, status, quote_id, version)`; `offers(id, ride_id, driver_id, expires_at, status)`.
- Surge: `surge(city, cell, multiplier, computed_at)`; demand and supply counters per cell per minute.
- History: location points appended to a stream, compacted into city/day files.

## High-level design
- Location gateway holds long-lived connections and publishes to Kafka `driver-locations`, partitioned by city. Each city's dispatch service consumes its partition and maintains the geo index in memory; history consumers write to object storage.
- Dispatch is single-writer per city: one leader process (elected per city shard) owns driver state, so "available → offered" is a local compare-and-set with no cross-node race. A standby rebuilds state from the location stream and the offers table on failover.
- Matching: collect requests for 1–2 s, take candidates from the rider's cell and a k-ring of neighbours, get batched ETAs, and solve the assignment for the batch (greedy is the baseline; batch assignment avoids crossing pairings).
- Offers: reserve the driver (`available → offered`), persist the offer with `expires_at = now + 15 s`, push it. Accept succeeds only if the offer is still open and the driver still `offered` for this ride; otherwise it returns "offer expired". On timeout or decline, release and move on.
- Pricing: per-cell multiplier from the demand/supply ratio, smoothed, recomputed every 60 s, clamped by a per-city legal cap from config. A signed quote locks the price for 2 minutes.
- Cities are isolated deployments of dispatch and pricing; airport or border zones are assigned to one city, and cross-boundary requests query the neighbour's index read-only.

## Hard parts / where it breaks
- Double assignment: two dispatchers offer the same driver. Single-writer per city removes the race; if you shard a city, use an atomic reservation (CAS in Redis or a conditional DB update).
- Cell boundary: the nearest driver is in the adjacent cell. Query a k-ring, not one cell.
- Stale presence: a driver who lost connectivity still looks available. Expire presence after a few missed updates (for example 15–20 s).
- GPS jumps of 3 km and back: reject points that imply impossible speed, and snap to roads before using them for matching.
- Late accept: a driver in a tunnel accepts 40 s later; the offer expired at 15 s, so the accept is refused and the app shows that the ride went to someone else.
- Dispatch node crash with 2,000 offers out: offers are persisted, so the standby reloads them, honours accepts that arrive before `expires_at`, and re-dispatches the rest.
- Stadium exit: 100 requests/s in one cell; batch matching, widen the k-ring, raise surge, and queue requests rather than over-offering the same drivers.
- Surge oscillation and gaming; smoothing, minimum durations, and the 2-minute quote.

## How to test the design here
- Node note: JavaScript in one process runs on one thread, so "concurrent" tests interleave only at `await` points. Put a random `await setTimeout(Math.random() * 3)` between every read and write to surface races (import it from `node:timers/promises`; the global `setTimeout` needs a callback and can't be awaited), fire callers with `Promise.all`, and use `worker_threads` or several processes against the shared store (Redis/Postgres) for real parallelism. Run with `node --test`; the `TestXxx` names below are labels, written as `test('no driver double-booked', ...)` titles in `node:test`.
- TypeScript prototype: in-memory geo index (geohash buckets) + dispatcher.
  - `TestNoDriverDoubleBooked`: 1000 concurrent requests and 200 drivers; each driver appears in ≤ 1 active offer/trip. The in-process race is a check-then-assign split by an `await` (an ETA lookup); then run two dispatchers in `worker_threads` that claim drivers through a shared store with an atomic claim.
  - `TestNeighborCellCandidates`: rider on a cell edge; nearest driver just across the boundary is found.
  - `TestStaleDriverExcluded`: fake clock advances 30 s with no update; the driver is not a candidate.
  - `TestOfferTimeoutReleasesDriver`: driver ignores the offer; after 15 s the driver is available and the ride is offered to the next candidate.
  - `TestLateAcceptRejected`: accept arrives after the offer expired; it is refused and the driver stays free.
  - `TestBatchBeatsGreedy`: crafted 2×2 case where greedy total ETA > batch total ETA.
  - `TestQuoteExpiry`: expired quote rejected; price is not recomputed silently.
- Load: replay 60 K simulated drivers (the largest city) at 1 update/4 s into the location service; measure index update and query latency.

## Interview follow-ups
- Geohash vs H3 vs quadtree? H3 has uniform neighbour distances; geohash is simple and prefix-queryable; a quadtree adapts to density.
- Why batch matching? Better total ETA and fewer conflicts; costs 1–2 s of the 10 s budget.
- What if the dispatch node for a city dies? A standby takes over by leader election, rebuilds driver state from the location stream, and reloads open offers.
- How to prevent surge gaming? Smoothing, minimum duration, caps, and quotes that lock the price.
- How would pooled rides change things? A driver holds several rides, the ride gets an ordered list of stops, and matching becomes inserting a rider into existing routes.
