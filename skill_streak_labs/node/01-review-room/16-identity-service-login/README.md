# Delegate login lookups to the identity service

Practice brief: [PROBLEM.md](PROBLEM.md) · code: [pr/](pr/)

_Review Room · api · 25 min · 6 issues_

## Scenario
Auth team's identity-service client is stable; PR moves login lookup to it. Auth team now owns user lifecycle, so this lets the team delete its own bookkeeping. Last review before merge.

## Issues planted in `pr/`
1. **New network hop on the login path with no timeout policy** — `HttpIdentityClient.lookupByEmail` calls `fetch` with no `signal` (`AbortSignal.timeout(...)`), no retry and no circuit breaker. During an identity incident every login request hangs, holding sockets and memory on the Node process until the client gives up.
2. **Error mapping** — any error other than `NotFoundError` (timeout, 5xx, JSON decode) returns 401 "invalid email or password" *and* calls `recordFailure`, so an identity-service blip locks out every user who retries 5 times. Unavailability must be 503 and must not count toward lockout. Input errors aren't mapped either: the body is cast, not checked, so valid JSON that isn't an object (`null`, `42`) makes `body.email` throw a `TypeError` inside the async handler. The rejected promise is never caught, and Node 22 exits the process: one anonymous request restarts a pod of the most-attacked endpoint.
3. **Deleted bookkeeping still needed** — the old path (`userstore.ts.deleted`) checked `suspended` and `email_verified` and wrote an audit log; the new path ignores `user.status`/`user.email_verified` (suspended and deleted users can log in) and drops auditing (a SOC 2 control). Lockout moved from a persisted `locked_until` with a 15-minute expiry to an in-memory per-process `Map` with no expiry: it resets on deploy, isn't shared across the 12 pods (5 failures × 12 = 60 guesses), and never unlocks. It gains an entry per existing email with failures (only a later success removes it), and per *any* email during an identity outage, because errors call `recordFailure`.
4. **ID / data mismatch** — sessions are now created with the identity UUID while sessions, orders and everything else key on the local bigint `users.id`; the email is no longer normalised (`trim().toLowerCase()`), so ` Ana@Example.com ` stops matching. Since identity-service stores emails exactly as typed, normalizing on our side only works if its lookup is case-insensitive; confirm with the auth team, and key lockout on the normalized email or the user id.
5. **No migration/rollout safety** — big-bang switch, no feature flag, no shadow reads comparing old vs new results, no backfill of users missing from the identity service.
6. **User enumeration / timing** — unknown email returns 404 "no account with that email" (the old path returned the same 401 and ran a dummy hash compare to keep timing uniform); identity errors are indistinguishable from bad passwords for the client but differ in latency.

## How to test it here
Write `pr/review.test.ts`, copying the fakes from `login.test.ts` (it exports nothing, and importing a test file would also run its tests), with a real `http.createServer(svc.handle)`. For timeouts, point `HttpIdentityClient` at a local `http.createServer` that never responds. Run `node --test "01-review-room/16-*/**/*.test.ts"`. Each test fails on the PR as submitted; the last three need the seam your fix introduces (an id mapping, a clock, an audit log), so write them alongside the fix.
- `test('identity timeout returns 503, not invalid credentials')` — hanging fake server — response within a 2 s budget, status 503.
- `test('non-object JSON body returns 400')` — POST `null` and `42` with `AbortSignal.timeout(1000)` — each 400. On the PR `node:test` reports `TypeError: Cannot read properties of null (reading 'email')`; outside the test runner the process exits.
- `test('identity outage does not count toward lockout')` — fake throws 5 times, then works — correct password returns 200, not 423.
- `test('unknown email looks the same as wrong password')` — same status (401) and body.
- `test('suspended user rejected')` — identity returns `status: 'suspended'` — 403.
- `test('unverified email rejected')` — `email_verified: false` — 403.
- `test('email is case- and whitespace-insensitive')` — identity fake matches `ana@example.com` exactly — ` Ana@Example.com ` logs in.
- `test('session created with the local user id')` — needs the seam your fix introduces: a fake id mapping — `sessions.created[0] === '42'`.
- `test('lockout expires after 15 minutes')` — needs the seam your fix introduces: an injected clock — locked at t, unlocked at t+15 min.
- `test('login events are audited')` — needs the seam your fix introduces: a fake audit log records `login_ok` / `login_failed`.

## What a good fix looks like
- `fetch(url, { signal: AbortSignal.timeout(300) })`, one retry for this idempotent GET, circuit breaker; typed errors (`NotFoundError`, `UnavailableError`).
- Inventory every deleted behaviour and confirm identity-service equivalents (lockout persisted in Redis/DB with TTL, status checks, audit).
- Feature flag + shadow reads + mismatch metric; map identity UUID → local `users.id` during transition.
- Uniform failure responses and timing for login.

## Review comment drafts
- **blocker**: Removing the local `suspended` check — identity-service doesn't enforce it, so suspended fraud accounts can log in.
- **blocker**: Timeout maps to "invalid credentials" and counts toward lockout; an identity outage locks users out.
- **blocker**: Sessions created with the identity UUID; everything downstream keys on `users.id`.
- **major**: In-memory per-pod lockout map — no expiry, not shared, unbounded.
- **major**: Add a flag and shadow-compare before cutover; no deadline on the client call.
- **major**: 404 for unknown email enables user enumeration.
- **major**: a `null` JSON body crashes the process; validate the body shape and return 400.

Verdict: block. Suspended accounts can log in, an identity outage locks everyone out, and sessions point at the wrong user ids.

## Interview follow-ups
- How do you migrate a critical path safely? Flag, shadow, compare, ramp, then delete.
- What if the identity service is down? Fail closed for login with 503; keep existing sessions working.
- How do you avoid user enumeration? Same response and timing for unknown user and wrong password.
- Why is an in-memory `Map` a bad place for lockout state in Node? Per-process, lost on restart, unbounded, and you scale by adding processes.
- Ownership boundaries? Contract tests with the auth team's client.
