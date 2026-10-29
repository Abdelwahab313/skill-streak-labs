# Authenticate mobile clients with bearer tokens

Practice brief: [PROBLEM.md](PROBLEM.md) · code: [pr/](pr/)

_Review Room · security · 12 min · 5 issues_

## Scenario
Cutover from session cookies to JWT so mobile clients authenticate without cookies. PR adds middleware that validates the bearer token, extracts the user and attaches it to the request.

## Issues planted in `pr/`
1. **Algorithm confusion** — `checkSignature` trusts `header.alg`. An attacker signs an `HS256` token using the *public* PEM (published at `/.well-known/keys`) as the HMAC secret, and it verifies. Must pin `RS256` regardless of the header.
2. **Claims not validated** — `iss` and `aud` are never checked, so a token minted for `billing` or `internal-tools` (same keys) is accepted here; a token with no `exp` is accepted forever (`now > undefined` is `false`).
3. **Signature bypass on unknown `kid`** — the "don't log people out during rotation" branch treats `unknown_kid` as success: any token with `kid: "nope"`, unsigned, with `role: "admin"` passes. This is parse-without-verify.
4. **Next runs after a 401** — on `signature`/`expired` errors the middleware sends 401 but has no `return`, so the downstream handler still runs with the forged/expired user. `send` swallows the second write, so the client sees 401 while the side effect (refund, impersonation) happens. Also: no revocation story with 24h tokens.
5. **Request plumbing and error handling** — user stored as untyped `(req as any).user`, which the legacy session middleware also sets (collision/overwrite); error text (`invalid token: signature mismatch`) tells attackers which check failed; user existence/disabled state never checked. Node-specific: a malformed token returns `claims: null`, and `claims!.sub` throws a `TypeError` synchronously inside the `node:http` request listener — an uncaught exception that crashes the whole process (one curl = pod restart). A second crash path: `KeySet` is a plain object, so `this.keys[h.kid]` with `kid` set to `constructor`, `toString` or `__proto__` returns an inherited function instead of `undefined`; `createHmac`/`verify` then throw `TypeError: The "key" argument must be of type string…` synchronously, with the same result. Look keys up in a `Map` or guard with `Object.hasOwn`.

## How to test it here
Write `pr/review.test.ts` (node:test + a real `http.createServer` on port 0 + `fetch`, as in the author's tests). Run `node --test "01-review-room/11-*/**/*.test.ts"` from `skill_streak_labs/node/`.
- `test('HS256 signed with the public key is rejected')` — `createHmac('sha256', publicKeyPem)` over header+payload with `alg: 'HS256'` — expect 401.
- `test('unknown kid is rejected and handler not called')` — unsigned token, `kid: 'nope'`, `role: 'admin'` — expect 401 and a spy handler never called.
- `test('expired token never reaches the handler')` — spy handler — assert call count 0 (status is already 401, which is why the author's test passes).
- `test('wrong audience rejected')`, `test('wrong issuer rejected')`, `test('missing exp rejected')`.
- `test('malformed token returns 401 without crashing')` — call `authMiddleware` directly with a stub req/res and token `"a.b.c"` — `assert.doesNotThrow`.
- `test('kid naming an Object.prototype member returns 401')` — `new Verifier({ k1: 'pem' })`; tokens with `kid` `constructor`, `toString` and `__proto__`, each fetched with `AbortSignal.timeout(1000)` — each 401 and the spy handler never called. On the PR `node:test` reports `TypeError: The "key" argument must be of type string…`.
- `test('disabled user rejected')` — needs the seam your fix introduces: a user lookup; valid token for a disabled user — 401.
- `test('error body is generic')` — 401 body equals `unauthorized`.

## What a good fix looks like
- Pin algorithms: verify only `RS256`; reject anything else before looking at keys. With a library: `jose`'s `jwtVerify(token, keySet, { algorithms: ['RS256'], issuer, audience })`.
- Unknown `kid` → refetch the key set once (rate-limited), then 401. Never skip verification.
- `return` after every 401; validate `exp` presence, `iss`, `aud`, small clock leeway.
- Store the user with a module-private `Symbol`/`WeakMap` (or `AsyncLocalStorage`) and an exported accessor.
- Generic 401 body, structured log of the reason. Never let request-path code throw synchronously; wrap the listener so one bad request can't kill the process.
- Short access TTL (≤15 min) + refresh token; check disabled users on sensitive routes.

## Review comment drafts
- **blocker**: `unknown_kid` is treated as success — an unsigned token with any `kid` and `role: "admin"` gets through. Refetch keys instead.
- **blocker**: `alg` comes from the token; HS256 with the public PEM as secret forges admin tokens. Pin RS256.
- **blocker**: missing `return` after the 401 — the handler still runs for expired/forged tokens.
- **major**: `aud`/`iss` not validated; tokens for other products work here.
- **major**: `"a.b.c"` crashes the process (`claims!` on null in the request listener), and so does `kid: "constructor"` (prototype lookup on the key object).
- **nit**: don't put the user on `(req as any).user`; use a private symbol + accessor.

Verdict: block. An unsigned token with an unknown `kid` is an admin session, and the handler runs even after a 401.

## Interview follow-ups
- JWT vs opaque session tokens? JWT = stateless verify, hard revoke; opaque = lookup per request, easy revoke.
- Why does a sync throw in a `node:http` handler hurt more than in Go? Go's `net/http` recovers panics per request; Node has no per-request isolation, so an uncaught exception kills every in-flight request on the process.
- How do you rotate signing keys? JWKS with multiple active `kid`s and overlap; refetch on unknown `kid` with a rate limit.
- Symmetric vs asymmetric? Asymmetric when multiple services verify but only one issues.
