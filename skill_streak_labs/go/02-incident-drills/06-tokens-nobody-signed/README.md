# Tokens Nobody Signed

Practice brief: [PROBLEM.md](PROBLEM.md) · code: [app/](app/)

_Incident Drill · security · 18 min_

## Symptom
P1 from security: an attacker can forge admin tokens that the auth middleware accepts.

## Likely root causes
1. **`alg: none` accepted.** The verifier trusts the header's `alg`; a `switch` with no `default` silently skips verification for anything it does not recognise. Smell: a `switch h.Alg` whose fall-through path returns `nil`.
2. **Algorithm confusion (RS256 → HS256).** In a system that issues RS256 tokens, a verifier that lets the header pick the routine will use the RSA **public** key as an HMAC secret when the attacker sets `alg: HS256`. It does not apply here: this system only has an HMAC secret. With `golang-jwt/jwt/v5`, smell: a keyfunc that returns the key without checking `token.Method`.
3. **Decoded but not verified.** `ParseUnverified`, or base64-decoding the payload and reading `role` without checking the signature; errors from `Parse` ignored while `token.Claims` is still used.
4. **Signature compared with `bytes.Equal` or `==`** instead of `hmac.Equal`, or checked only when present.
5. **Claims not validated:** `exp`, `nbf`, `iss`, `aud`.
6. **Weak or hard-coded HMAC secret** (`"secret"`), brute-forceable offline with hashcat.
7. **`kid`/`jku` header trusted** to pick a key from a path or URL.

Walking the evidence: the first segment decodes to `{"alg":"none","typ":"JWT"}`, the payload to `{"sub":"usr_9001","role":"admin","iss":"auth.skillstreak.test","exp":1793102400}` (2026-10-27T12:00Z), and the signature segment is empty. `checkSignature` only handles `HS256` and `HS512` and returns `nil` for anything else, so the forged token skips the HMAC check, passes the issuer and expiry checks at 09:12, and `RequireRole("admin")` trusts its `role`. The researcher's note fits: a tampered HS256 token still hits `checkHMAC` and is rejected.

## How to reproduce and test it here
Go `testing` with `httptest`, against `Routes(NewVerifier(...))` and the fixed clock in `app_test.go` (09:12Z on the attack day).

- Helper `craft(alg, claims, sig)`: base64url the header and payload by hand so the tests do not depend on `Sign`.
- `TestRejects_ForgedAdminTokens` (the shipped `app/solution_test.go.txt`): `alg` = `none`, `None`, empty, `RS256` with a junk signature, and `HS256` with an empty signature, all against `POST /admin/users/usr_7/ban`; expect 401 for each.
- `TestRejects_EvidenceTokenVerbatim`: paste the attacker's token from the brief; expect 401 (200 on the buggy code).
- Also worth having: unknown `alg` such as `HS384`, expired and foreign-issuer tokens (already in `app_test.go`), and the existing valid-token tests to guard against over-fixing.
- Fuzz: `FuzzVerify` seeded with a valid token; the property is that any input whose signature does not verify under the server key returns an error.

## Fix
Let the server, not the token, decide the algorithm. Default-deny in `checkSignature`:

```go
var ErrBadAlg = errors.New("unexpected alg")

// Server-side allow-list; HS512 stays for the planned migration.
var allowedAlgs = map[string]func() hash.Hash{
	"HS256": sha256.New,
	"HS512": sha512.New,
}

func (v *Verifier) checkSignature(alg, signingInput string, sig []byte) error {
	h, ok := allowedAlgs[alg]
	if !ok {
		return ErrBadAlg
	}
	return v.checkHMAC(h, signingInput, sig)
}
```

- Once the migration is done, shrink the list to one algorithm. Better still, bind algorithm and key together (a key object that knows its algorithm), so a key can never be used with a routine it was not made for.
- Keep `hmac.Equal` (constant time). Validate `exp`, plus `nbf` and `aud` if you add them, with a small leeway for clock skew.
- If you move to a library: `jwt.Parse(tok, keyfunc, jwt.WithValidMethods([]string{"HS256"}), jwt.WithIssuer(...), jwt.WithExpirationRequired())` in `golang-jwt/jwt/v5`, and in the keyfunc assert `token.Method` is `*jwt.SigningMethodHMAC`.
- If keys rotate by `kid`, pick from a fixed server-side key set only, never from a path or URL in the header.
- Lock it with the forged-token table in CI.
- Verified 2026-10-28 in a scratch copy: the repro and the verbatim-evidence test fail on the buggy code and pass with this fix; all 7 existing tests stay green.

## Incident response beyond the code (task 4)
- Ship the fix, then revert the 31 bans and audit every admin action in the abuse window (filter access logs for tokens whose header is not the login service's `eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9`).
- Treat `usr_9001` as hostile: disable it, keep the evidence, block the source IP range at the edge while investigating.
- The key did not leak, but rotate it anyway once the fix is live, which also invalidates every outstanding token.
- Check whether forged tokens were possible before the last rotation; search logs back to the commit that introduced the verifier.
- Add detection: alert on any `alg` other than the issued one, and on admin actions by accounts whose stored role is not admin.

## Debugging approach to narrate in the interview
1. Get the attacker's token from logs and decode the header. Note `alg` and `kid`.
2. Re-run verification locally with that token and step through: which branch returns ok?
3. Grep for `ParseUnverified`, ignored `err`, and a keyfunc that does not check the method.
4. Assess blast radius: which endpoints trusted the role, and audit admin actions taken with forged tokens. Rotate keys and invalidate sessions.

## Interview follow-ups
- Why is the RS256→HS256 attack possible where it applies? The verifier picks the routine from the attacker-controlled header, and the public key is public.
- JWT revocation? Short TTL + refresh tokens, a denylist by `jti` for emergencies, and key rotation.
- Should role live in the token? Keep claims minimal; re-check authorization server-side for sensitive actions.
- HS256 vs RS256 for microservices? Asymmetric, so verifiers cannot mint tokens.
- Where to store the token on web? An httpOnly secure cookie + CSRF protection, rather than localStorage (XSS).

## Verification
- Planted bug: `checkSignature` returns nil for any `alg` it does not recognise, so `none`, `None`, empty and `RS256` headers skip verification (hypothesis 1). The evidence token decodes to `alg: none` with `exp` 2026-10-27T12:00Z; the test clock is 09:12Z, so the verbatim token is accepted on the buggy code.
- `go vet` and `go test` pass on `app/` (2026-10-27).
- `app/solution_test.go.txt` copied to a `_test.go` file fails on the buggy code.
- repro verified failing: yes
