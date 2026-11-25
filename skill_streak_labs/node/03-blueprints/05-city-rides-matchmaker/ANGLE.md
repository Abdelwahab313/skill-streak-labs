# City Rides Matchmaker: Node.js angle

Shared notes: [README.md](README.md)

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
