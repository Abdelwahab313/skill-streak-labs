# Batches and Streams: Go angle

Shared notes: [NOTES.md](NOTES.md)

## Hands-on lab
Pure Go, no infra. `main.go`:

```go
type Event struct {
	ID        int
	EventTime time.Time
	Arrival   time.Time
}

// generate 10k events over 10 minutes of event time, each delayed 0-20s (10% delayed 20-60s)
// sort by Arrival to simulate the stream order
```

Compute per-minute counts three ways:
- **(a) Processing time:** bucket by `Arrival.Truncate(time.Minute)`.
- **(b) Event time with watermark:**
  - Iterate in arrival order, tracking `wm = maxEventTime − lateness`.
  - Keep open windows in a map.
  - When `wm >= windowEnd`, emit and close the window.
  - An event for a closed window counts as dropped (late).
- **(c) Batch truth:** bucket all events by `EventTime.Truncate(time.Minute)` after all have arrived.

Print a table: minute, a, b, c, dropped.

Expected:
- (a) differs from (c) at every minute boundary, by roughly the fraction of events delayed across it.
- (b) with lateness = 5 s equals (c) minus the dropped events, all of them delayed more than 5 s.
- (b) with lateness = 60 s equals (c) exactly, but windows emit ~60 s later.

Then add a `Duplicate` flag (5% of events resent with the same ID). Show:
- an append sink (sum of emitted counts) overcounts;
- deduping by ID in a per-window set restores (c), at the cost of state you must TTL.

## How to test your understanding here

2. Hands-on: write a Go program that emits 10k events with event timestamps and random delivery delay (0–20 s, 10% delayed 20–60 s). Compute per-minute counts three ways:
   - (a) processing-time windows;
   - (b) event-time windows with watermark = max event time − 5 s, dropping later events;
   - (c) batch truth after all events arrive.
   Expect (a) to deviate from (c). (b) should match (c) except for events delayed more than 5 s. Then raise allowed lateness to 60 s: (b) should equal (c), but windows emit ~60 s later.
