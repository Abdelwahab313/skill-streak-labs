# Device Notification Fan-out

_Workbench · api · 4 stages · 100 min_

Practice brief written for this repo, mirrored from the Go version in `../../../go/04-workbench/02-device-notification-fanout/`. Answer notes live in [README.md](README.md). Don't open them until you finish.

## Overview

Build the delivery core of a push-notification service in TypeScript on Node. Product teams hand you a notification and an audience. You deliver it to every registered device through a `Provider`, which stands in for APNs or FCM. The interviewer gives you one stage at a time, and stage 3 is the make-or-break one.

- Implement `starter/notify.ts`. `types.ts`, `testkit.ts` and the tests are provided; don't change them.
- Dependencies are injected: `Provider` and `Clock` (`now()`, `sleep(ms, signal)`). Tests use fakes. The only real waits are in stage 3.
- Registry methods are synchronous; `send` and `sendToUsers` return promises.
- Time box: stage 1 ~20 min, stage 2 ~20 min, stage 3 ~35 min, stage 4 ~25 min.

```ts
interface Provider { send(token: string, n: Notification, signal: AbortSignal): Promise<void> }
interface Clock { now(): number; sleep(ms: number, signal?: AbortSignal): Promise<void> }
interface Notification { id: string; userId: string; category: string; body: string; createdAt: number; ttlMs?: number }
interface Config { concurrency?: number; maxAttempts?: number; baseBackoffMs?: number }
interface Report { delivered: number; failed: number; skipped: number; expired: number } // one count per device token

class NotificationService { constructor(provider: Provider, clock: Clock, config?: Config) }
```

## Stage 1: Devices and fan-out

Requirements:
- A user registers device tokens. A token belongs to exactly one user. Registering a token that another user owns moves it to the new user, and the old owner stops reaching it.
- Registering the same token twice is a no-op.
- `send` delivers to every device of `n.userId`. `sendToUsers` delivers to every device of every listed user, and ignores `n.userId`.
- `devices` returns a user's tokens sorted.

```ts
registerDevice(userId: string, token: string): void
unregisterDevice(token: string): void
devices(userId: string): string[]
send(n: Notification, opts?: { signal?: AbortSignal }): Promise<Report>
sendToUsers(userIds: string[], n: Notification, opts?: { signal?: AbortSignal }): Promise<Report>
```

| Case | Error |
|---|---|
| empty user ID, token, or notification ID | `InvalidArgumentError` |
| unregistering a token nobody owns | `UnknownTokenError` |

Examples:
- u1 has t1, t2, t3 → `send(n for u1)` → `{delivered: 3, ...zeros}`; u2's devices untouched
- `registerDevice('u1','shared')` then `registerDevice('u2','shared')` → `devices('u1')` is `[]`, `devices('u2')` is `['shared']`

Hidden tests: 6 tests.

<details><summary>Stage 2 (open after finishing stage 1)</summary>

## Stage 2: Preferences and cancellation

Requirements:
- Users opt out of a category. Opted-out devices are counted as `skipped` and never reach the provider. Opting back in works.
- Preferences are checked **at send time for each device**, not once when `send` starts. If the user opts out while a fan-out is running, the remaining devices are skipped.
- `cancel(id)` stops a notification. Devices not yet attempted are `skipped`. `send` rejects with `CancelledError`, whose `.report` holds the partial report. Cancelling one notification doesn't affect others.
- `cancel` may arrive before `send`, and a cancelled ID stays cancelled: a later `send` of that ID skips every device, makes no provider call and rejects with `CancelledError`.

```ts
setPreference(userId: string, category: string, enabled: boolean): void
cancel(notificationId: string): void
```

Examples (concurrency 1, the user has 10 devices):
- the provider blocks on device 1, the test calls `cancel`, then unblocks it → rejects `CancelledError`, `report = {delivered: 1, skipped: 9}`
- the user opts out during device 1's send (5 devices) → `{delivered: 1, skipped: 4}`

Hidden tests: 4 tests. One cancels a send while it's in flight.

</details>

<details><summary>Stage 3 (open after finishing stage 2)</summary>

## Stage 3: Bounded concurrent delivery

Requirements:
- One `send` call runs at most `config.concurrency` provider calls in flight, never more. Delivery must actually be concurrent: a sequential loop fails.
- Every device gets exactly one outcome in the report. No lost results, no double counts. The audience is the set of tokens owned by the listed users, so a user listed twice still means one send per device.
- Within one `send`/`sendToUsers` call, a device is sent the notification at most once, even when other `send` and `registerDevice` calls run at once or a token moves to another listed user mid fan-out. Ownership is checked at send time: a token that moved away from its user is skipped for that user. (Sending the same notification ID in a new call is a new send; deduplicating across calls is the caller's job.)
- Respect `opts.signal`: when it aborts, stop dispatching and reject with `AbortedError` (`.report` = partial report, `.cause` = `signal.reason`). By the time `send` rejects, **no provider call may still be running**, and none may start afterwards. Devices without a final outcome by then count as `skipped`, so the report still sums to the audience size.

No new methods.

Hidden tests: 5 tests:
- 10,000 devices (2,000 users × 5), concurrency 20: a fake provider measures peak in-flight calls, which must be ≤ 20 and ≥ 2
- 1,000 devices, half throw `InvalidTokenError` → `{delivered: 500, failed: 500}`
- 100 concurrent tasks each register 5 devices and `send` → 500 deliveries, each (notification, token) exactly once
- `sendToUsers(['u1', 'u1', 'u2'])` sends once per device; a token the provider moves from u1 to u2 mid fan-out is sent once
- 5,000 devices, `AbortSignal.timeout(20)` → `AbortedError` with a partial report that still sums to 5,000 (the rest `skipped`), nothing in flight, no new calls 50 ms later

Hint: `Promise.all(devices.map(send))` is the unbounded version. What bounds it?

</details>

<details><summary>Stage 4 (open after finishing stage 3)</summary>

## Stage 4: Retry, invalid tokens, expiry

Requirements:
- A provider error that is `instanceof InvalidTokenError` is **permanent**: count it `failed`, don't retry, and remove the token from the registry.
- Any other error is **transient**: retry up to `maxAttempts` total attempts per device, then count it `failed`. Transient failures never remove the token.
- Backoff uses `clock.sleep`. Before retry *k* (1-based), sleep for a duration in `[base·2^(k-1), 1.5·base·2^(k-1)]` (exponential backoff plus jitter).
- A notification with `ttlMs > 0` expires at `createdAt + ttlMs`. Check before **every** attempt, retries included. Expired devices count as `expired` and never reach the provider.

Examples (base 100 ms):
- the provider fails twice, then succeeds → 3 calls, sleeps ≈ [100–150 ms, 200–300 ms], `delivered: 1`
- TTL 250 ms, always failing → attempt at t0, retry at ~100–150 ms, then the TTL passes → 2 calls, `expired: 1`
- `createdAt` 2 h ago, TTL 1 h → `expired` for every device, 0 provider calls

Hidden tests: 6 tests using the fake clock (`sleep` advances `now()` instantly).

</details>

## How to run

From `skill_streak_labs/node/`:

```sh
node --test "04-workbench/02-device-notification-fanout/starter/*.test.ts"
node --test "04-workbench/02-device-notification-fanout/starter/stage3.test.ts"
npm run typecheck
```

A reference solution is in `starter/reference.ts.txt`. It's a spoiler, so read it only after you finish.
