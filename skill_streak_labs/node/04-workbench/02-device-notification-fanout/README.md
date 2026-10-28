# Device Notification Fan-out

Practice brief: [PROBLEM.md](PROBLEM.md) · starter: [starter/](starter/)

_Workbench · api · 4 stages · 100 min_

Node/TypeScript mirror of `../../../go/04-workbench/02-device-notification-fanout/` (Go).

## Problem
A notification delivery service in four stages: devices and fan-out, then preferences and cancellation, then bounded concurrent delivery, then retry, invalid tokens and expiry. Stage 3 is the make-or-break: fan out to a large audience without unbounded concurrency.

## Stages
### Stage 1: Devices and fan-out
- Constraint: register and unregister device tokens per user; send to all of a user's devices, and to a list of users.
- Naive pitfalls: duplicate token registration, a token moved to another user still delivering to the old one, a sequential `for ... await` loop.
- Design: `Map<user, Set<token>>` plus a reverse index `Map<token, user>`. Registering an existing token reassigns it.

### Stage 2: Preferences and cancellation
- Constraint: users opt out per category; an in-progress notification can be cancelled.
- Naive violations: preferences checked once before the fan-out (stale); cancel ignored for devices already queued.
- Design: check preference and cancellation right before each provider call. A cancelled-IDs set (or an `AbortController` per notification). Throw an error class that carries the partial report.

### Stage 3: Bounded concurrent delivery
- Constraint: fan out to 10K+ devices quickly, with at most N provider calls in flight.
- Naive violations:
  - `Promise.all(devices.map(send))` starts every call at once: sockets, memory and provider rate limits blow up.
  - A sequential loop is bounded but slow.
  - Batching with `Promise.all` per chunk of N is bounded, but every batch waits for its slowest call (head-of-line blocking).
  - Not awaiting in-flight calls before rejecting on abort leaves work running after `send` has returned (the Node version of a goroutine leak).
- Design: a pool of N async workers pulling from a shared cursor (`queue[next++]` is synchronous, so two workers never take the same device), or a semaphore (`p-limit` style). Pass the `AbortSignal` down to the provider and to `clock.sleep`. `await Promise.all(workers)` before throwing `AbortedError`. Snapshot the audience once into a `Map<token, user>` (dedups repeated users), re-check ownership right before each send, and count devices without an outcome at abort time as `skipped`.
- Node gotcha found while writing the tests: `total += (await send()).delivered` reads `total` before the `await`. With concurrent tasks that's a lost update in one line. Await into a local first.

### Stage 4: Retry, invalid tokens, expiry
- Constraint: retry transient failures with backoff; remove permanently invalid tokens; drop notifications that are too old.
- Naive violations: retrying invalid-token errors forever; retry with no backoff (hammering the provider); sending a stale "your ride is here" an hour later; checking the TTL once instead of before each attempt.
- Design: classify errors (`instanceof InvalidTokenError` is permanent); exponential backoff with jitter `d + Math.random() * d/2`; max attempts; remove the token from both indexes; check `now >= createdAt + ttlMs` before every attempt, using the injected clock.

## How to test it here
`starter/stage1.test.ts` … `stage4.test.ts` (node:test). Run `node --test "04-workbench/02-device-notification-fanout/starter/*.test.ts"` from `skill_streak_labs/node/`.
- Stage 1: fan-out, `sendToUsers`, token reassignment, duplicate registration, unregister (sorted `devices()`), invalid arguments.
- Stage 2: opt-out per category, preference checked per device, cancel in flight, cancel before send.
- Stage 3: peak in-flight ≤ 20 and ≥ 2 over 10,000 devices; 500/500 outcomes; 100 concurrent senders deliver each pair once; a repeated user and a token moved mid fan-out still mean one send per device; an aborted send leaves nothing running and its report sums to 5,000.
- Stage 4: backoff ranges via the fake clock, invalid token removed and not retried, max attempts, expired before sending, expires during retries, zero TTL.

## Interview follow-ups
- Why a bounded pool instead of `Promise.all`? Memory, sockets (the agent's `maxSockets`), provider rate limits; it gives backpressure.
- How would you persist it? A queue of per-device jobs plus workers with leases (see Workbench 04); same error classification.
- How do you avoid duplicate sends on retry? Deduplicate yourself: record (notification, device) in durable storage when a send succeeds and check it before any retry. A crash between the send and the record can still duplicate, so choose at-least-once (record after) or at-most-once (record before) deliberately. Neither APNs nor FCM deduplicates delivery. An APNs collapse ID (FCM collapse key) only replaces a notification that's still pending or on screen, which limits visible duplicates but doesn't prevent a second delivery.
- Ordering per user? Partition jobs by user so one worker handles a user's jobs in order.
- When are `worker_threads` relevant? Not here: the work is I/O-bound. Use them for CPU-heavy payload rendering.

## Verification
- 21 acceptance tests (stage 1: 6, 2: 4, 3: 5, 4: 6) in `starter/stage*.test.ts`.
- Reference (`starter/reference.ts.txt`) copied over `notify.ts` in a scratch copy: 21/21 pass, 3 runs, Node 22.22.3, 2026-10-28.
- A reference that builds the audience as a plain array (no dedup) fails the once-per-send test; one that doesn't count undispatched devices fails the abort test.
- Naive variants of the reference fail stage 3. An unbounded pool fails the peak-in-flight and abort tests. A pool of 1 (sequential) fails the "≥ 2 in flight" check.
- Stubs as shipped: 21/21 fail, each with "not implemented". `tsc --noEmit` clean for this folder.
