# Vanishing Clicks

Practice brief: [PROBLEM.md](PROBLEM.md) · code: [app/](app/)

_Incident Drill · distributed · 22 min_

## Symptom
The click-tracking endpoint undercounts. Some events disappear, and the concurrent handler that increments the counter sometimes crashes.

## Likely root causes
1. **Unsynchronised map or counter.** A `map[string]int` incremented from many goroutines. Go panics with `fatal error: concurrent map writes` (the crash), and the non-atomic `m[k]++` read-modify-write loses updates (the undercount). Smell: a shared map or `int` field with no `sync.Mutex` and no `atomic`.
2. **Lost update at the storage layer.** `SELECT count`, then `UPDATE SET count = :n+1` in app code. Concurrent requests overwrite each other. Smell: read-then-write instead of `UPDATE ... SET count = count + 1`.
3. **Buffered channel with non-blocking send.** `select { case ch <- ev: default: }` silently drops events when the buffer is full. Smell: `default:` in a send without a metric.
4. **Flusher swaps the buffer without a lock.** A background flush reads and resets the map while handlers write to it, so increments between the read and the reset are lost.
5. **Fire-and-forget goroutine per request** that dies on shutdown before it flushes.

## How to reproduce and test it here
Go `testing` against `Counter` (`Inc`, `Snapshot`, `Flush`) and `MemorySink`.

- `TestCounter_ConcurrentIncAndFlushConservesClicks` (the shipped `app/solution_test.go.txt`): 50 writers × 1,000 `Inc` over 5 campaigns, released together by closing a `start` channel, while a flusher goroutine calls `Flush` in a loop. After a final `Flush`, assert the sink total is 50,000. Run with `go test -race`: the race detector fails it even on a run where the count happens to match, and without `-race` the buggy version usually dies with `fatal error: concurrent map writes`. That is a runtime fatal, not a recoverable panic, so the whole test binary exits; that is itself the failing signal.
- `TestFlush_SinkErrorKeepsBatch`: a sink that fails once, then succeeds. `Inc` 10 times, `Flush` (error), `Flush` again; assert the sink total is 10. The buggy `Flush` has already replaced the map, so the 10 clicks are gone after the first error.
- HTTP level: `httptest.NewServer(c.Handler())`, N concurrent POSTs while `Run` flushes, then assert stored == N.

## Fix
- Guard the map with a `sync.Mutex` (or shard it with per-shard locks when the profile shows contention). `Inc`, `Snapshot` and the swap in `Flush` all take the lock.
- Flush by swapping the map under the lock (`batch := c.counts; c.counts = map[string]int64{}`), then call `sink.Write(batch)` outside the lock so slow I/O never blocks `Inc`.
- On a sink error, merge the batch back under the lock (`for k, v := range batch { c.counts[k] += v }`), or hand it to a capped retry buffer with a `dropped` metric. Today `Run` logs the error and the batch is lost.
- In the DB: an atomic `UPDATE ... SET n = n + $1` (or `INSERT ... ON CONFLICT DO UPDATE SET n = t.n + EXCLUDED.n`), or append-only event rows aggregated later.
- Make any drop explicit: count it in a metric and alert.
- Lock it with the race test in CI (`-race`) and the sink-error test.
- Verified 2026-10-28 in a scratch copy: mutex + swap + merge-back makes the repro and `TestFlush_SinkErrorKeepsBatch` pass under `-race -count=3`, with the 3 existing tests green. On the buggy code the race detector fails the repro and the sink-error test stores 0 of 10 clicks.

## Debugging approach to narrate in the interview
1. Crash logs: look for `concurrent map writes` in the stack trace. That pins it to an unsynchronised map.
2. Compare the request count (LB or access logs) with the stored count. Measure the gap as a % against load.
3. Run with `-race` locally under fan-out and read the reported write/write sites.
4. Check every path between request and storage for silent drops (non-blocking sends, swallowed errors).

## Interview follow-ups
- Mutex vs atomic vs sharding? Atomic is for single values. Mutex+map is simplest. Shard when lock contention shows in the profile.
- At 1M clicks/s? Aggregate locally, flush periodically to Kafka or Redis `INCRBY`, and accept a small loss window, or write to a WAL.
- Exactly-once counts? Give each event an id and dedup downstream (or use HyperLogLog for unique counts).
- Loss window after the fix? At most one flush interval (1 s here) of clicks per instance on a hard crash (SIGKILL, OOM); a graceful SIGTERM loses nothing because `Run` flushes on ctx cancel. State it in the SLO, or write a local WAL if it is not acceptable.
- How would you prove the fix? Run the race detector, a conservation test, and a load test showing a zero delta.

## Verification
- Planted bugs: `Counter.counts` is a plain map written by every request goroutine and swapped by the flusher with no lock (hypotheses 1 and 4); `Flush` swaps before writing and never restores the batch on a sink error.
- `go vet` and `go test -race` pass on `app/` (2026-10-27).
- `app/solution_test.go.txt` copied to a `_test.go` file fails on the buggy code.
- repro verified failing: yes
