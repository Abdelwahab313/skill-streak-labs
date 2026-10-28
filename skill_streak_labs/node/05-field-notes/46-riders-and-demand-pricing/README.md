# Matching Riders and Pricing Demand

Full notes: [NOTES.md](NOTES.md)

_Field Note · Geospatial, Distributed Systems · ~38 min_

## What it covers
A rider taps a button and a nearby driver gets a request within seconds. Underneath:
- a live map of moving supply;
- a matching decision that works better in batches;
- a price that has to clear the market block by block.

## Core ideas to own
- Location ingest: drivers ping every few seconds, a huge write rate.
  - Keep only the latest location in memory or Redis geo (`GEOADD`/`GEOSEARCH`) with a TTL.
  - Send the history to a stream and cold storage. Never do one row `UPDATE` per ping in the OLTP DB.
- Spatial index: geohash, S2 or H3 cells. H3 hexagons give uniform neighbour distance. Query the k-ring of cells around the rider.
- Rank candidates by ETA over the road network, not straight-line distance.
- Batch matching: collect requests for about 1–2 s and solve the assignment globally. That beats greedy nearest-driver on total pickup time.
- Offer flow:
  - Atomically move the driver from available to offered, so they can't get two offers.
  - The offer times out. On decline or timeout, offer to the next candidate.
- Partition by city or region. Dispatch is local, so services shard geographically. Big cities are hot shards.
- Surge:
  - Per-cell demand/supply ratio over short windows (stream processing), smoothed to avoid oscillation.
  - The multiplier is locked into a quote token with an expiry, so the price can't change between quote and confirm.
- Trip state machine with idempotent transitions. Filter out stale driver locations (TTL).

## Classic traps interviewers probe
- Writing every GPS ping to Postgres.
- Greedy matching causing global inefficiency.
- Double-dispatching one driver.
- Surge changing after the rider saw a price.
- Ignoring city boundaries and shard hot spots.

## How to test your understanding here
1. Self-quiz
   1. How do you find the 10 nearest available drivers fast?
   2. Why can batch matching beat greedy?
   3. How do you guarantee a driver gets one offer at a time?
   4. How is surge computed and kept stable?
   5. What happens to the price if surge changes mid-request?
   <details><summary>Answers</summary>

   1. A geo index over the latest locations (Redis `GEOSEARCH`, or the H3 k-ring then filter), then re-rank by ETA.
   2. Greedy gives each rider the closest driver, which can strand a later rider with no nearby driver. A global assignment minimizes the total.
   3. A compare-and-set on the driver state (available → offered) in one atomic op, with an expiry.
   4. Demand/supply per cell per window, smoothed (EWMA), capped, with hysteresis.
   5. Nothing. The quoted multiplier is locked in a signed quote token until it expires.
   </details>
2. Hands-on: Redis in Docker.
   - `GEOADD` 100k random drivers inside a city bounding box, then time `GEOSEARCH ... BYRADIUS 2 km COUNT 10 ASC`.
   - `node lab/dispatch.ts`: simulate 20 riders and 25 drivers. Compare greedy against optimal (Hungarian) assignment on total distance. Expect batch ≤ greedy, often clearly lower (lab: 14.5% less on average).

## Links to practice items
- Blueprints: City Rides Matchmaker
- Field Notes: Nearby Search: Indexing Location (21); Batches and Streams (32); One Worker at a Time: Distributed Locks (25)
