# Device Notification Fan-out

Practice brief: [PROBLEM.md](PROBLEM.md) · starter: [starter/](starter/)

_Workbench · api · 4 stages · 100 min_

## Problem
A notification delivery service in four stages: devices + fan-out, then preferences + cancellation, then bounded concurrent delivery, then retry/invalid-token/expiry. The listing calls Stage 3 the make-or-break: fan out to a large audience without unbounded concurrency.

## Stages
### Stage 1: Devices + fan-out
- Constraint: register/unregister device tokens per user; send a notification to all of a user's devices (and to a list of users).
- Naive pitfalls: duplicate token registration, the same token moved to another user still delivering to the old one, sequential sends.
- Design: `devices map[userID]set[token]` + reverse index `token -> userID`; registering an existing token reassigns it.

### Stage 2: Preferences + cancellation
- Constraint: users opt out per category/channel; a scheduled/in-progress notification can be cancelled.
- Naive violations: preference checked once at enqueue (stale), cancel ignored for jobs already queued.
- Design: check preferences at send time; notification status `pending | sending | cancelled | done`; workers check status (or a `context` per notification) before each send.

### Stage 3: Bounded concurrent delivery
- Constraint: fan out to 100 K devices quickly but with at most N concurrent provider calls.
- Naive violations: one goroutine per device (memory/FD blowup, provider throttles); unbounded `go send()` with no error collection; `WaitGroup` misuse; results written to a shared slice without a lock.
- Design: snapshot the audience once (dedup tokens across listed users), then a worker pool or semaphore (`chan struct{}` of size N / `errgroup.SetLimit`), a jobs channel, and a result channel aggregated by one goroutine. Propagate context cancellation, and count devices that never got dispatched as `Skipped` so the report keeps one outcome per device. Don't hold the registry lock across provider calls.

### Stage 4: Retry / invalid token / expiry
- Constraint: transient failures retried with backoff; permanently invalid tokens removed; notifications that are too old are dropped.
- Naive violations: retrying invalid-token errors forever; retry with no backoff (provider hammered); sending a stale "your ride is here" an hour later.
- Design: classify errors (transient vs permanent), exponential backoff with jitter and max attempts, invalid token removed from both indexes, `expires_at` checked before each attempt (injected clock).

## How to test it here
`starter/stage1_test.go` … `stage4_test.go` (package `notify`) with a fake `Provider` that records every call and a fake `Clock` whose `Sleep` advances `Now` instantly. Run `go test -race -count=10 ./04-workbench/02-device-notification-fanout/...` from `skill_streak_labs/go/`.
- Stage 1: fan-out reaches all of a user's devices, `SendToUsers`, a token reassigned to a new user stops reaching the old one, duplicate registration is a no-op, unregister, invalid arguments.
- Stage 2: opt-out per category, preference checked at send time for each device, `Cancel` mid fan-out skips the remaining devices, `Cancel` before `Send` skips everything and leaves other notifications alone.
- Stage 3: peak in-flight ≤ 20 and ≥ 2 over 10,000 devices; 500 delivered + 500 failed; 100 concurrent register-and-send goroutines deliver each (notification, token) exactly once; a repeated user and a token moved mid fan-out still mean one send per device; a 20 ms deadline returns `context.DeadlineExceeded` with a report summing to 5,000 and no leaked goroutines (`runtime.NumGoroutine` before and after).
- Stage 4: transient errors retried with sleeps inside the jitter bounds, invalid token removed and not retried, max attempts then `Failed`, expired notification never reaches the provider, expiry during retries, `TTL == 0` never expires.

## Interview follow-ups
- Why a semaphore not a goroutine per device? Memory, sockets, and provider rate limits; backpressure.
- How would you persist it? A queue (per-device jobs) plus workers with leases; same classification rules.
- How do you avoid duplicate sends on retry? Deduplicate yourself: record (notification, device) in durable storage when a send succeeds and check it before any retry. A crash between the send and the record can still duplicate, so choose at-least-once (record after) or at-most-once (record before) deliberately. Neither APNs nor FCM deduplicates delivery. An APNs collapse ID (FCM collapse key) only replaces a notification that's still pending or on screen, which limits visible duplicates but doesn't prevent a second delivery.
- Ordering per user? Partition jobs by user so one worker handles a user's jobs in order.

## Verification
- acceptance tests pass against reference (go test -race -count=30), 2026-10-28
- 21 (stage 1: 6, 2: 4, 3: 5, 4: 6) acceptance tests in `starter/stage*_test.go`; all fail against the stubs with "not implemented"; `go vet` clean
- reference solution: `starter/reference.go.txt` (not compiled; copy over the stub file to run it)
