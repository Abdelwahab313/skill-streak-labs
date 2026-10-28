# Tokens Nobody Signed

Practice brief: [PROBLEM.md](PROBLEM.md) · code: [app/](app/)

_Incident Drill · security · 18 min_

## Symptom
P1 from security: an attacker can forge admin tokens that the auth middleware accepts.

## Likely root causes
1. **`alg: none` accepted.** The verifier trusts the header's `alg`; a `switch` with no `default` silently skips verification for anything it doesn't recognise. Smell: a `switch (header.alg)` whose fall-through path returns normally.
2. **Algorithm confusion (RS256 → HS256).** In a system that issues RS256 tokens, the server's RSA **public** key gets used as the HMAC secret when the attacker sets `alg: HS256`. It does not apply here (this system only has an HMAC secret), but it is the next question. With `jsonwebtoken`, smell: `jwt.verify(token, publicKey)` without `{ algorithms: ['RS256'] }`.
3. **Decoded but not verified.** `jwt.decode()` (which never verifies) used for authorization, or a `try { verify } catch {}` that still reads the payload.
4. **Signature compared with `===` on strings**, or only checked when present.
5. **Claims not validated:** `exp`, `nbf`, `iss`, `aud`.
6. **Weak or hard-coded HMAC secret**, brute-forceable offline with hashcat.
7. **`kid`/`jku` header trusted** to choose a key from a path or URL.

## How to reproduce and test it here
`node:test` against `routes(verifier)` on an ephemeral port, with `fetch`.

- Helper `craft(alg, claims, sig)`: base64url header and payload by hand so the tests don't depend on `sign()`.
- `rejects forged admin tokens`: `alg` = `none`, `None`, empty, `RS256` with junk sig, `HS256` with empty sig → all 401.
- `rejects the evidence token verbatim`: paste the attacker's token from the brief; expect 401 (200 on the buggy code, because the fixture clock is 09:12Z on the attack day, before the token's `exp`).
- Also worth having: HS256 signed with an RSA public key PEM (if you add RS256), unknown `kid`, expired/foreign issuer with a fixed clock, and a valid-token test to guard against over-fixing.
- Property test: random header/payload/sig never verifies (`fast-check` if you allow a dev dependency).

## Fix
- Allow-list algorithms server-side. Minimal fix: add `default: throw new AuthError('unexpected alg')` to the `switch` in `checkSignature` (HS512 stays only while the planned migration needs it); after the migration, `if (header.alg !== 'HS256') throw new AuthError('unexpected alg')`. With a library, `jwtVerify(token, key, { algorithms: ['HS256'], issuer, audience })` (`jose`) / `jwt.verify(token, key, { algorithms: ['HS256'] })` (`jsonwebtoken`).
- Bind key and algorithm together (a key object per alg), so an RSA key can never be fed to HMAC.
- Constant-time compare (`timingSafeEqual` after a length check), validate `exp`/`nbf`/`iss`/`aud` with a small leeway.
- Pick keys by `kid` from a fixed allow-listed JWKS only; strong secret from the secrets manager, rotated.
- Verified 2026-10-28: the `default` branch fix in a scratch copy passes the repro, the verbatim-evidence test and all 7 existing tests.

## Incident response beyond the code (task 4)
- Ship the fix, then revert the 31 bans and audit every admin action in the abuse window (filter access logs for tokens whose header is not the login service's `eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9`).
- Disable `usr_9001`, keep the evidence, block the source IP range at the edge while investigating.
- The key did not leak, but rotate it once the fix is live, which also invalidates every outstanding token.
- Search logs back to the commit that introduced the verifier for earlier abuse.
- Add detection: alert on any `alg` other than the issued one, and on admin actions by accounts whose stored role is not admin.

## Debugging approach to narrate in the interview
1. Pull the attacker's token from logs and decode the header: `{"alg":"none","typ":"JWT"}`, empty signature segment.
2. Feed it to `verify()` locally and step through: which branch returns without throwing?
3. Grep for `decode(`, empty `catch {}`, and verification code that reads `alg` from the token.
4. Blast radius: every endpoint trusting `role`; audit and revert admin actions by forged tokens; rotate the key and invalidate sessions anyway.

## Interview follow-ups
- Why is RS256→HS256 possible? The verifier picks the routine from the attacker-controlled header, and the public key is public.
- Revocation? Short TTL + refresh tokens, `jti` denylist for emergencies, key rotation.
- Should role live in the token? Keep claims minimal; re-check authorization server-side for sensitive actions.
- HS256 vs RS256 between services? Asymmetric, so verifiers cannot mint tokens.
- Browser storage? httpOnly secure SameSite cookie + CSRF protection, not localStorage (XSS).

## Verification
- Planted bug: `checkSignature` has no `default` branch, so any `alg` other than HS256/HS512 (`none`, `None`, empty, `RS256`) skips verification (hypothesis 1).
- `node --test` passes on `app/` (7 tests) and `tsc --noEmit` is clean (2026-10-27).
- `app/solution.test.ts.txt` copied to `app/zz_repro.test.ts` fails on the buggy code; the evidence token decodes to `alg: none` with `exp` 2026-10-27T12:00Z (checked with node), and the fixture clock is 09:12Z, so the verbatim token is accepted on the buggy code.
- repro verified failing: yes
