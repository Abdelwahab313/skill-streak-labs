# Authenticate mobile clients with bearer tokens

Practice brief: [PROBLEM.md](PROBLEM.md) · code: [pr/](pr/)

_Review Room · security · 12 min · 5 issues_

## Scenario
Cutover from session cookies to JWT so mobile clients authenticate without cookies. PR adds middleware that validates the bearer token, extracts the user and attaches them to the request context.

## Issues planted in `pr/`
1. **Signature bypass on unknown `kid`** — `Middleware` treats `errUnknownKID` as success (the "don't log people out during rotation" branch). `checkSignature` returns `errUnknownKID` before it looks at the signature, and `Verify` returns before the expiry check, so an unsigned token with `kid: "nope"`, `role: "admin"` and any `exp` reaches the handler as an admin.
2. **`next` runs after a 401** — the error branch calls `http.Error` but has no `return`. For `errSignature`, `errExpired` and `unsupported alg` (`alg: none`), the client sees 401 while the handler still runs with the claimed user, because `Verify` returns the claims alongside the error. The author's `TestExpiredTokenIs401` passes because it only checks the status; the refund or impersonation has already happened.
3. **Algorithm confusion** — `checkSignature` switches on the token's own `h.Alg`. `HS256` uses the PEM bytes of the RSA *public* key as the HMAC secret, and those bytes are published at `/.well-known/keys`. Anyone can mint an admin token. Pin `RS256` regardless of the header.
4. **Claims not validated** — `Claims.Iss` and `Claims.Aud` are decoded but never checked. The auth service signs `billing`, `partner-portal` and `internal-tools` tokens with the same keys, so a token minted for any of them is accepted here. (A missing `exp` decodes to 0 and is rejected as expired, so that case is fine in Go.) No clock leeway either.
5. **Request plumbing and error handling**
   - A malformed token or a non-Bearer header makes `Verify` return `nil, errMalformed`. The middleware then dereferences `claims.Sub` (`middleware.go:34`) and panics. `net/http` recovers a handler panic per request, logs a stack trace and closes the connection, so the client gets no response instead of a 401, and the logs fill with stack traces on demand.
   - `strings.TrimPrefix(..., "Bearer ")` doesn't check that the prefix was there, so `Authorization: Basic …` goes to the verifier.
   - The context key is the bare string `"user"`, which any package can collide with (staticcheck SA1029 flags it).
   - The 401 body (`invalid token: signature mismatch`) tells an attacker which check failed.
   - With 24-hour tokens there's no revocation story, and the user's current state (disabled, role changed) is never looked up.

## How to test it here
Write `pr/review_test.go` in package `auth`, reusing `newKey`, `sign` and the unexported `header` from the author's tests. Use a spy handler that records whether it ran. Run from `skill_streak_labs/go/`:

```
go test -race ./01-review-room/11-bearer-token-auth/...
```

- `TestUnknownKidRejectedAndHandlerNotCalled` — unsigned token (`alg: none`, `kid: "nope"`, `role: "admin"`, `exp` an hour ago, empty signature) — want 401 and the spy never called. Today: 200, handler called.
- `TestExpiredTokenNeverReachesHandler` — RS256 token signed with the real key, `exp` a minute ago — assert the spy did not run. Today it runs.
- `TestHS256SignedWithPublicKeyRejected` — `hmac.New(sha256.New, pubPEM)` over `header.payload` with `alg: "HS256"`, `kid: "k1"`, `role: "admin"` — want 401, spy not called. Today: 200.
- `TestWrongAudienceRejected` — validly signed RS256 token with `aud: "internal-tools"` — want 401. Today: 200.
- `TestMalformedTokenIs401NotPanic` — `Bearer a.b.c` and `Basic dXNlcjpwYXNz` — want 401. Today the handler panics (call `ServeHTTP` inside a func with `defer recover()` so the test reports it instead of crashing the test binary).
- `TestErrorBodyIsGeneric` — expired token — body equals `unauthorized\n`. Today: `invalid token: token expired`.

The author's `TestValidTokenAttachesUser` signs a token with no `aud`; once `aud` is enforced, update it to set `Aud: "accounts-api"`.

## What a good fix looks like
- `return` after every 401. Build the user only from claims that passed every check; make `Verify` return `nil` claims on any error.
- Unknown `kid` → refetch the key set once (singleflight, rate-limited), retry, then 401. Never skip verification.
- Verify only `RS256`; reject any other `alg` before touching keys. Check `iss`, `aud == "accounts-api"`, `exp` present, ≤60 s leeway. With a library: `jwt.Parse(tok, keyFunc, jwt.WithValidMethods([]string{"RS256"}), jwt.WithAudience("accounts-api"), jwt.WithIssuer(iss), jwt.WithExpirationRequired(), jwt.WithLeeway(30*time.Second))` from `golang-jwt/jwt/v5`.
- Require the `Bearer ` prefix (case-insensitive scheme per RFC 6750 / RFC 9110 §11.1); otherwise 401.
- Unexported context key type (`type ctxKey struct{}`) behind the `UserFrom` accessor.
- Generic 401 body; log the reason as a structured field.
- Short access TTL (≤15 min) plus refresh tokens, and a user-state check (disabled, role) on admin routes.

## Review comment drafts
- **blocker**: `errUnknownKID` is treated as success — `checkSignature` returns it before verifying anything, so an unsigned token with `kid: "nope"` and `role: "admin"` is an admin. Refetch keys on an unknown `kid`; never skip verification.
- **blocker**: no `return` after `http.Error` — expired, forged and `alg: none` tokens still reach the handler with the claimed user. The 401 the author's test sees hides the side effect.
- **blocker**: `alg` comes from the token. HS256 keyed with the public PEM forges admin tokens. Pin RS256.
- **major**: `aud`/`iss` are never checked; tokens for `billing` and `internal-tools` work here.
- **major**: `Bearer a.b.c` (or any `Basic` header) panics at `claims.Sub`; every such request drops the connection and dumps a stack trace.
- **nit**: string context key `"user"` — use an unexported key type.

Verdict: block. An unsigned token with an unknown `kid` is an admin session, and the handler runs even after a 401.

## Interview follow-ups
- JWT vs opaque session tokens? JWT = stateless verify, hard to revoke; opaque = lookup per request, easy to revoke.
- What does `net/http` do when a handler panics? Recovers it for that request, logs the stack, closes the connection (or RST_STREAM on HTTP/2). The process survives, unlike an uncaught throw in a Node `node:http` listener; `http.ErrAbortHandler` aborts without the log.
- How do you rotate signing keys? Publish the new `kid` before signing with it, keep several active keys, refetch on unknown `kid` with a rate limit.
- Symmetric vs asymmetric? Asymmetric when several services verify but only one issues; with HS256 every verifier can also mint.
