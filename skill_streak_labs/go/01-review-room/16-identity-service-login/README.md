# Delegate login lookups to the identity service

Practice brief: [PROBLEM.md](PROBLEM.md) · code: [pr/](pr/)

_Review Room · api · 25 min · 6 issues_

## Scenario
Auth team's identity-service client is stable; PR moves login lookup to it. Auth team now owns user lifecycle, so this lets the team delete its own bookkeeping. Last review before merge.

## Issues planted in `pr/`
1. **New network hop on the login path with no timeout policy** — `NewHTTPIdentityClient` builds `&http.Client{}` (no `Timeout`), and `Login` passes `r.Context()`, which is only cancelled when the caller disconnects. No deadline, no retry, no circuit breaker. During the next 10–20 minute identity incident, every login hangs; at 600 req/s that's tens of thousands of stuck goroutines and connections across the 12 pods until clients give up.
2. **Error mapping** — any error other than `ErrNotFound` (timeout, 5xx, decode) returns 401 "invalid email or password" *and* calls `recordFailure`. An identity blip locks out every user who retries 5 times. Unavailability must be 503 and must not count toward lockout.
3. **Deleted bookkeeping still needed** — `userstore.go.deleted` rejected `Suspended` (403 + audit) and unverified emails (403), and wrote `login_ok` / `login_failed` / `login_suspended` audit events. The new path ignores `u.Status` and `u.EmailVerified`, so suspended fraud accounts (about 200 a week), `deleted` and `pending_verification` users can log in, and the SOC 2 audit trail is gone; identity-service explicitly does neither ("callers own login policy"). Lockout moved from a persisted `LockedUntil` with a 15-minute expiry to the in-memory `failures` map: per pod (5 failures × 12 pods = 60 guesses per account), reset on every deploy, and it never expires, so a locked user stays locked until that pod restarts. The map gains an entry per existing email with failures, and per *any* email during an identity outage, because errors call `recordFailure`.
4. **ID / data mismatch** — `s.sessions.Create(r.Context(), u.ID)` now gets the identity UUID, where the old path passed `strconv.FormatInt(u.ID, 10)`. Sessions, orders, addresses and carts all key on the local bigint `users.id`; map through the backfilled `identity_id` column. The email is no longer normalized (`normalizeEmail` = lower-case + trim), so ` Ana@Example.com ` stops matching. Since identity-service stores emails exactly as typed, normalizing on our side only works if its lookup is case-insensitive; confirm with the auth team.
5. **No migration/rollout safety** — big-bang switch with no feature flag, no shadow reads comparing old and new results, and no check for local users missing from identity-service. Dropping write access to `users` next sprint removes the rollback path.
6. **User enumeration and timing** — an unknown email returns 404 "no account with that email". The old path returned the same 401 as a wrong password and ran `s.pw.Compare(dummyHash, …)` so both paths cost one hash. Now unknown emails are both labelled and fast. The 423 lockout response also only ever appears for existing accounts.

## How to test it here
Write `pr/review_test.go` in package `login`, reusing `fakeIdentity`, `plainPW`, `fakeSessions` and `post` from the author's tests. For the timeout, point `NewHTTPIdentityClient` at an `httptest.Server` whose handler blocks until a channel you close at the end of the test. Run from `skill_streak_labs/go/`:

```
go test -race ./01-review-room/16-identity-service-login/...
```

- `TestIdentityTimeoutReturns503` — hanging identity server; run `Login` in a goroutine — want 503 within 2 s. Today it is still waiting after 2 s.
- `TestIdentityOutageDoesNotCountTowardLockout` — identity fails 5 times, then works — the correct password returns 200. Today: 423.
- `TestUnknownEmailLooksLikeWrongPassword` — same status and body for `bob@example.com` as for a wrong password. Today: 404 vs 401.
- `TestSuspendedUserRejected` — `Status: "suspended"` — 403 and no session. Today: 200 and a session.
- `TestUnverifiedEmailRejected` — `Status: "pending_verification"`, `EmailVerified: false` — 403. Today: 200.
- `TestSessionCreatedWithLocalUserID` — the id passed to `Sessions.Create` parses as an int64. Today: the UUID.
- `TestEmailIsCaseAndWhitespaceInsensitive` — ` Ana@Example.com ` logs in. Today: 404.

Two more once the fix adds the seams they need (a lockout store with a clock, an audit interface): `TestLockoutExpiresAfter15Minutes` (locked at t, unlocked at t+15 min) and `TestLoginEventsAudited` (fake audit log records `login_ok` / `login_failed` / `login_suspended`).

## What a good fix looks like
- `&http.Client{Timeout: …}` plus `context.WithTimeout(r.Context(), 300*time.Millisecond)` per lookup, one retry for this idempotent GET, a circuit breaker that fails fast with 503; typed errors (`ErrNotFound`, `ErrUnavailable`).
- Inventory every deleted behaviour and keep it on our side: status and verification checks, audit events, lockout persisted in Redis or the DB with a 15-minute TTL, keyed on the normalized email or the user id.
- Map identity UUID → local `users.id` through `identity_id` before creating the session.
- Unknown email: same 401 and body as a wrong password, with a dummy hash compare.
- Rollout: feature flag, shadow mode (run both paths, serve the old result, emit a mismatch metric), ramp by percentage, then delete `userstore.go`, then drop write access to `users`.

## Review comment drafts
- **blocker**: suspended, deleted and unverified users can log in; identity-service doesn't check status. Restore the checks.
- **blocker**: identity timeouts map to "invalid credentials" and count toward lockout; an identity incident locks users out.
- **blocker**: sessions get the identity UUID, while everything downstream keys on `users.id`.
- **major**: no deadline on the identity call; an identity incident hangs every login.
- **major**: lockout is an in-memory per-pod map with no expiry; audit events are gone (SOC 2 control).
- **major**: 404 for an unknown email enables enumeration and skips the dummy hash compare.
- **major**: no flag or shadow comparison before a big-bang cutover.

Verdict: block. Suspended accounts can log in, an identity outage locks everyone out, and sessions point at the wrong user ids.

## Interview follow-ups
- How do you migrate a critical path safely? Flag, shadow, compare, ramp, then delete.
- What if the identity service is down? Fail closed for login with 503; keep existing sessions working.
- How do you avoid user enumeration? Same response and timing for unknown user and wrong password.
- Where should lockout state live? In a shared store with a TTL (Redis `INCR` + `EXPIRE`, or a DB row), keyed so it survives deploys and is the same on every pod.
- Ownership boundaries? Contract tests with the auth team's client.
