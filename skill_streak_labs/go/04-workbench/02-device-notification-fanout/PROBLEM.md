# Device Notification Fan-out

_Workbench · api · 4 stages · 100 min_

Practice brief written for this repo. Answer notes live in [README.md](README.md) — don't open them until you finish.

## Overview

Build the delivery core of a push-notification service in Go. Product teams hand you a notification and an audience; you deliver it to every registered device through a `Provider` (an APNs/FCM stand-in). The interviewer gives you one stage at a time. Stage 3 is the make-or-break one.

- Package: `starter/` (`package notify`). Implement the stubs in `starter/notify.go`; do not change the test files.
- Dependencies are injected: `Provider` and `Clock` (`Now`, `Sleep`). Tests use fakes, so no test sleeps in real time except stage 3.
- Time box: stage 1 ~20 min, stage 2 ~20 min, stage 3 ~35 min, stage 4 ~25 min.

```go
type Provider interface {
	Send(ctx context.Context, token string, n Notification) error
}
type Clock interface {
	Now() time.Time
	Sleep(ctx context.Context, d time.Duration) error
}
type Notification struct {
	ID, UserID, Category, Body string
	CreatedAt time.Time
	TTL       time.Duration // 0 = never expires
}
type Config struct {
	Concurrency int           // stage 3
	MaxAttempts int           // stage 4
	BaseBackoff time.Duration // stage 4
}
type Report struct { Delivered, Failed, Skipped, Expired int } // one count per device token

func New(p Provider, c Clock, cfg Config) *Service
```

## Stage 1 — Devices and fan-out

Requirements:
- A user registers device tokens. A token belongs to exactly one user. Registering a token that another user owns moves it to the new user, and the old owner stops reaching it.
- Registering the same token twice is a no-op.
- `Send` delivers to every device of `n.UserID`. `SendToUsers` delivers to every device of every listed user (`n.UserID` is ignored).
- `Devices` returns a user's tokens sorted.

```go
func (s *Service) RegisterDevice(userID, token string) error
func (s *Service) UnregisterDevice(token string) error
func (s *Service) Devices(userID string) []string
func (s *Service) Send(ctx context.Context, n Notification) (Report, error)
func (s *Service) SendToUsers(ctx context.Context, userIDs []string, n Notification) (Report, error)
```

| Case | Error |
|---|---|
| empty user ID, token, or notification ID | `ErrInvalidArgument` |
| unregistering a token nobody owns | `ErrUnknownToken` |

Examples:
- u1 has t1, t2, t3 → `Send(n for u1)` → `Report{Delivered: 3}`; u2's devices untouched
- `RegisterDevice("u1","shared")` then `RegisterDevice("u2","shared")` → `Devices("u1") == []`, `Devices("u2") == ["shared"]`

Hidden tests: 6 tests.

<details><summary>Stage 2 (open after finishing stage 1)</summary>

## Stage 2 — Preferences and cancellation

Requirements:
- Users opt out of a category. Opted-out devices are counted as `Skipped` and never reach the provider. Opting back in works.
- Preferences are checked **at send time for each device**, not once when `Send` starts. If the user opts out while a fan-out is running, the remaining devices are skipped.
- `Cancel(id)` stops a notification. Devices not yet attempted are `Skipped`. `Send` returns `ErrCancelled` along with the partial report. Cancelling one notification doesn't affect others.
- `Cancel` may arrive before `Send`, and a cancelled ID stays cancelled: a later `Send` of that ID skips every device, makes no provider call and returns `ErrCancelled`.

```go
func (s *Service) SetPreference(userID, category string, enabled bool)
func (s *Service) Cancel(notificationID string)
```

Examples (Concurrency 1, user has 10 devices):
- the provider blocks on device 1; the test calls `Cancel`, then unblocks → `Report{Delivered: 1, Skipped: 9}`, `ErrCancelled`
- the user opts out during device 1's send → `Report{Delivered: 1, Skipped: 4}` (5 devices)

Hidden tests: 4 tests; one runs `Send` in a goroutine and cancels it mid-flight.

</details>

<details><summary>Stage 3 (open after finishing stage 2)</summary>

## Stage 3 — Bounded concurrent delivery

Requirements:
- One `Send` call runs at most `Config.Concurrency` provider calls in flight, never more. Delivery must actually be concurrent; a sequential loop fails.
- Every device gets exactly one outcome in the report: no lost results, no double counts. The audience is the set of tokens owned by the listed users, so a user listed twice still means one send per device.
- Within one `Send`/`SendToUsers` call, a device is sent the notification at most once, even when other `Send` and `RegisterDevice` calls run at once or a token moves to another listed user mid fan-out. Ownership is checked at send time: a token that moved away from its user is skipped for that user. (Sending the same notification ID in a new call is a new send; deduplicating across calls is the caller's job.)
- Respect `ctx`: on cancel or deadline, stop dispatching, return `ctx.Err()` with the partial report, and leave no goroutines behind. Devices without a final outcome by then (never dispatched, or interrupted) count as `Skipped`, so the report still sums to the audience size.

No new methods.

Hidden tests: 5 tests, run with `-race`:
- 10,000 devices (2,000 users × 5), Concurrency 20: a fake provider measures peak in-flight calls, which must be ≤ 20 and ≥ 2
- 1,000 devices, half return `ErrInvalidToken` → `Delivered 500, Failed 500`
- 100 goroutines each register 5 devices and `Send` concurrently → 500 deliveries, each (notification, token) exactly once
- `SendToUsers([u1, u1, u2])` sends once per device; a token the provider callback moves from u1 to u2 mid fan-out is sent once (and `RegisterDevice` must not block while a provider call is in flight)
- 5,000 devices with a 20 ms deadline → `context.DeadlineExceeded`, a partial report that still sums to 5,000 with the rest `Skipped`, goroutine count back to baseline

</details>

<details><summary>Stage 4 (open after finishing stage 3)</summary>

## Stage 4 — Retry, invalid tokens, expiry

Requirements:
- A provider error wrapping `ErrInvalidToken` is **permanent**: count `Failed`, do not retry, and remove the token from the registry.
- Any other error is **transient**: retry up to `MaxAttempts` total attempts per device, then count `Failed`. Transient failures never remove the token.
- Backoff uses `Clock.Sleep`. Before retry *k* (1-based), sleep for a duration in `[Base·2^(k-1), 1.5·Base·2^(k-1)]` (exponential backoff plus jitter).
- A notification with `TTL > 0` expires at `CreatedAt + TTL`. Check before **every** attempt, including retries. Expired devices count as `Expired` and never reach the provider.

Examples (Base 100 ms):
- the provider fails twice, then succeeds → 3 calls, sleeps ≈ [100–150 ms, 200–300 ms], `Delivered 1`
- TTL 250 ms, always failing → attempt at t0, retry at ~100–150 ms, then the TTL passes → 2 calls, `Expired 1`
- `CreatedAt` 2 h ago, TTL 1 h → `Expired` for every device, 0 provider calls

Hidden tests: 6 tests using the fake clock (`Sleep` advances `Now` instantly).

</details>

## How to run

From `skill_streak_labs/go/`:

```sh
go test -race ./04-workbench/02-device-notification-fanout/...
go test -race -run 'TestStage3' -count=10 ./04-workbench/02-device-notification-fanout/...
```

A reference solution is in `starter/reference.go.txt`. It's a spoiler; read it only after you finish.
