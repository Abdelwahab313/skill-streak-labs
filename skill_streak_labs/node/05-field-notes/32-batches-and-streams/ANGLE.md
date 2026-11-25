# Batches and Streams: Node.js angle

Shared notes: [NOTES.md](NOTES.md)

## Node.js angle
- Node streams carry backpressure: `pipeline()` from `node:stream/promises` honours `highWaterMark`, and a `write()` that returns `false` means wait for `'drain'`. Ignoring that buffers the whole backlog in memory.
- Batch jobs over big tables should iterate a cursor (`pg-cursor` reading batches of, say, 1,000 rows, or keyset pages), never `SELECT *` into one array.
- Windowed aggregation state in a Node consumer is just Maps; bound it with TTLs and checkpoint it, or a restart replays from the last committed offset with empty state.
- CPU-heavy transforms belong in `worker_threads` so the consumer's event loop keeps heartbeating to the broker and is not kicked from the group.

## Hands-on lab
Pure Node, no infra: `node lab/windows.ts`. It generates 10k events over 10 minutes of event time; each is delivered 0-20 s late, and 10% are 20-60 s late. A seeded PRNG keeps runs reproducible, and events are processed in arrival order.

Compute per-minute counts three ways:
- **(a) Processing time:** bucket by `Math.floor(arrival / 60_000)`.
- **(b) Event time with watermark:**
  - Iterate in arrival order, tracking `wm = maxEventTime − lateness`.
  - Keep open windows in a map.
  - When `wm >= windowEnd`, emit and close the window.
  - An event for a closed window counts as dropped (late).
- **(c) Batch truth:** bucket all events by `Math.floor(eventTime / 60_000)` after all have arrived.

Print a table: minute, a, b, c, dropped.

Expected:
- (a) differs from (c) at every minute boundary, by roughly the fraction of events delayed across it.
- (b) with lateness = 5 s equals (c) minus the dropped events, all of them delayed more than 5 s.
- (b) with lateness = 60 s equals (c) exactly, but windows emit ~60 s later.

Then add a `Duplicate` flag (5% of events resent with the same ID). Show:
- an append sink (sum of emitted counts) overcounts;
- deduping by ID in a per-window set restores (c), at the cost of state you must TTL.

Output (Node 22.22.3, macOS, 2026-10-27):

```
min  (a)proc  (b)wm5s dropped  (b)wm60s  (c)truth
  0      763      854     122       976       976
  1     1031      928     113      1041      1041
  2     1019      878     146      1024      1024
  3     1028      878     138      1016      1016
  4     1008      882     135      1017      1017
  5     1013      874     136      1010      1010
  6     1044      930      97      1027      1027
  7      940      823     116       939       939
  8      972      845     134       979       979
  9      957      971       0       971       971
wm5s: 8863 counted + 1137 dropped = 10000; truth 10000
wm60s equals truth for every minute: true
avg emit lag after window end: wm5s 6.4 s, wm60s 61.6 s
with 5% duplicates: append sink total 10490, deduped total 10000, truth 10000
```

Minute 9 drops nothing at 5 s lateness because it is the last window: it is flushed at end of input rather than closed by the watermark.

## How to test your understanding here

2. Hands-on: run `node lab/windows.ts`, which emits 10k events with event timestamps and random delivery delay (0–20 s, 10% delayed 20–60 s). Compute per-minute counts three ways:
   - (a) processing-time windows;
   - (b) event-time windows with watermark = max event time − 5 s, dropping later events;
   - (c) batch truth after all events arrive.
   Expect (a) to deviate from (c). (b) should match (c) except for events delayed more than 5 s. Then raise allowed lateness to 60 s: (b) should equal (c), but windows emit ~60 s later.
