# City Rides Matchmaker: Go angle

Shared notes: [README.md](README.md)

## How to test the design here

- Go prototype: in-memory geo index (geohash buckets) + dispatcher.
  - `TestNoDriverDoubleBooked`: 1000 concurrent requests and 200 drivers; each driver appears in ≤ 1 active offer/trip. Run with `-race`.
  - `TestNeighborCellCandidates`: rider on a cell edge; nearest driver just across the boundary is found.
  - `TestStaleDriverExcluded`: fake clock advances 30 s with no update; the driver is not a candidate.
  - `TestOfferTimeoutReleasesDriver`: driver ignores the offer; after 15 s the driver is available and the ride is offered to the next candidate.
  - `TestLateAcceptRejected`: accept arrives after the offer expired; it is refused and the driver stays free.
  - `TestBatchBeatsGreedy`: crafted 2×2 case where greedy total ETA > batch total ETA.
  - `TestQuoteExpiry`: expired quote rejected; price is not recomputed silently.

- Load: replay 60 K simulated drivers at 1 update/4 s (the largest city) into the location service; measure index update and query latency.
