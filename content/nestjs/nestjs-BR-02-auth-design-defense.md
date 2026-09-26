---
lesson: nestjs-BR-02-auth-design-defense
title: "Auth design: defend your choice"
skill: nestjs
track: security-auth
level: BR
status: verified
version-pin: "NestJS 12.x (Node 22)"
question-count: 10
updated: 2026-09-26
---

## nestjs-BR-02-auth-design-defense-q01

```yaml
id: nestjs-BR-02-auth-design-defense-q01
skill: nestjs
level: BR
lesson: nestjs-BR-02-auth-design-defense
format: mcq
difficulty: 5
tags: [jwt, refresh-tokens, session-revocation]
source: https://www.rfc-editor.org/rfc/rfc9700
last-verified: 2026-09-26
status: verified
```

### Stem

A B2B dashboard must cut off a disabled user within one minute. The team
proposes 24-hour JWTs kept in `localStorage`. You chose 5-minute access
tokens plus a rotating refresh token in an `httpOnly` cookie. Which argument
best defends your design?

### Options

- A) Short JWTs are smaller, so every request's `Authorization` header is lighter
- B) Cookies are never sent cross-site, so the design needs no CSRF defence at all
- C) Refresh tokens let the server skip signature checks on the access token
- D) A JWT stays valid until `exp`, and `localStorage` is readable by any XSS

### Answer

D

### Why

A stateless JWT verifies until it expires no matter what the server decides
(real run: a token still verified after "logout"), so the access lifetime is
the revocation delay; 5 minutes plus a refresh check against the user's status
meets the budget. OWASP: "Do not store session identifiers in local storage
as the data is always accessible by JavaScript. Cookies can mitigate this risk
using the `httpOnly` flag." Rotation lets the server detect a replayed refresh
token (RFC 9700 §4.14.2). For the probe: a cross-site SPA needs `SameSite=None`
cookies, CORS with credentials, and the SPA's origin in CSRF `trustedOrigins`.

### Why not

- A) Header size is not the constraint being defended.
- B) Cookie-based auth is exactly what CSRF protection exists for.
- C) Access tokens are verified on every request regardless.

### Probe

What changes if the SPA moves to `app.example.net` while the API stays on
`api.example.com`?

## nestjs-BR-02-auth-design-defense-q02

```yaml
id: nestjs-BR-02-auth-design-defense-q02
skill: nestjs
level: BR
lesson: nestjs-BR-02-auth-design-defense
format: what-breaks
difficulty: 4
trap: true
tags: [jwt, logout, revocation]
source: https://docs.nestjs.com/security/authentication
last-verified: 2026-09-26
status: verified
```

### Stem

Access tokens live 15 minutes. `POST /auth/logout` only returns 200 and the
SPA deletes its copy. A token was copied by malware before logout. What
happens when the attacker uses it 5 minutes later?

### Scenario

```ts
@Post('logout') logout() { return { ok: true }; } // no server-side state

// guard
const payload = await this.jwtService.verifyAsync(token);
```

### Options

- A) It is rejected, since `verifyAsync()` checks a server-side session list
- B) It is rejected, since logout changes the signing key for that user only
- C) It works until `exp`, since nothing on the server records the logout
- D) It works indefinitely, since logout removes the token's expiry claim

### Answer

C

### Why

`verifyAsync()` checks only the signature and the claims such as `exp`
(real run: the token verified after the no-op logout). Revocation needs state:
a deny-list keyed by `jti` until `exp`, a per-user "tokens issued before"
timestamp checked in `validate()`, or shorter lifetimes. For the probe: the
per-user timestamp is one read per request and needs no per-token storage.

### Why not

- A) Nest keeps no session list for JWTs.
- B) The key is shared by all tokens and unchanged by logout.
- D) The token is immutable; logout cannot touch its claims.

### Probe

Which revocation mechanism costs the least storage when a user can have
tokens on ten devices?

## nestjs-BR-02-auth-design-defense-q03

```yaml
id: nestjs-BR-02-auth-design-defense-q03
skill: nestjs
level: BR
lesson: nestjs-BR-02-auth-design-defense
format: what-breaks
difficulty: 5
trap: true
tags: [jwt, hs256, microservices]
source: https://github.com/nestjs/jwt/blob/12.0.2/README.md
last-verified: 2026-09-26
status: verified
```

### Stem

The auth service issues HS256 tokens, and six other services verify them with
the same `JWT_SECRET`. The reporting service, which only reads tokens, is
compromised. What can the attacker do?

### Scenario

```ts
// every verifying service
JwtModule.register({ secret: process.env.JWT_SECRET })
```

### Options

- A) Only read the claims of tokens that pass through the reporting service
- B) Nothing, since HS256 verification keys cannot be used to create tokens
- C) Replay tokens, but not create new ones, since the key is verify-only
- D) Mint valid tokens for any user and role that every service will accept

### Answer

D

### Why

With HMAC the verification key *is* the signing key: any holder can sign
(real run: a second `JwtService` with the same secret minted
`{ role: 'admin' }`, and the issuer's service verified it). Asymmetric
algorithms such as RS256 let verifiers hold only the public key. For the
probe: publish keys with a `kid`, and verifiers accept both old and new keys
during the overlap.

### Why not

- A) Holding the secret allows signing, not just reading.
- B) HMAC has no separate verify-only key.
- C) With the signing key, replay is the least of the problems.

### Probe

How would you rotate the signing key without logging every user out?

## nestjs-BR-02-auth-design-defense-q04

```yaml
id: nestjs-BR-02-auth-design-defense-q04
skill: nestjs
level: BR
lesson: nestjs-BR-02-auth-design-defense
format: what-breaks
difficulty: 4
variant-of: nestjs-BR-02-auth-design-defense-q03
tags: [jwt, rs256, key-separation]
source: https://github.com/nestjs/jwt/blob/12.0.2/README.md
last-verified: 2026-09-26
status: verified
```

### Stem

After the migration, verifiers are configured as shown. The attacker again
owns the reporting service and calls `signAsync()` there. What happens?

### Scenario

```ts
new JwtService({ publicKey, verifyOptions: { algorithms: ['RS256'] } })
// attacker:
await jwtService.signAsync({ sub: 2 }, { algorithm: 'RS256' });
```

### Options

- A) Signing fails: `secretOrPrivateKey must have a value`, no private key
- B) Signing succeeds with the public key, but the other services reject it
- C) Signing succeeds, since `@nestjs/jwt` derives a key from `publicKey`
- D) Signing succeeds only if the attacker switches `algorithm` to HS256

### Answer

A

### Why

A verifier holding only the public key has nothing to sign with (real run:
`secretOrPrivateKey must have a value`), and an HS256 token forged with the
public key text as the HMAC secret was rejected with `invalid algorithm`. For the probe: the blast radius shrinks to the
issuer, which is where the private key and strict access controls belong.

### Why not

- B) No token is produced at all.
- C) No key derivation happens.
- D) The verifier rejected an HS256 token forged with the public key.

### Probe

With RS256 in place, which single service still has to be treated as
crown-jewel infrastructure, and why?

## nestjs-BR-02-auth-design-defense-q05

```yaml
id: nestjs-BR-02-auth-design-defense-q05
skill: nestjs
level: BR
lesson: nestjs-BR-02-auth-design-defense
format: what-breaks
difficulty: 5
trap: true
min-version: "NestJS 12.1"
tags: [csrf, cors, cookie-auth]
source: https://docs.nestjs.com/security/csrf
last-verified: 2026-09-26
status: verified
```

### Stem

Cookie sessions, and the SPA runs at `https://spa.example` on another site.
The PR below goes out. What happens to the SPA's `POST /transfer` calls?

### Scenario

```ts
app.enableCors({ origin: 'https://spa.example', credentials: true });
app.enableCsrfProtection();
```

### Options

- A) They succeed, since CORS already allows that origin along with credentials
- B) They are rejected with 403, since CORS origins are not trusted for CSRF
- C) They succeed, since the CSRF check skips requests that carry cookies
- D) They are rejected by the browser, since CORS and CSRF options conflict

### Answer

B

### Why

"Origins allowed by CORS are not trusted automatically. If a cross-origin
frontend sends state-changing requests with credentials, list its origin in
`trustedOrigins` too" (real run: 403 `Cross-origin request detected from
Sec-Fetch-Site header`, then 201 once `trustedOrigins` listed it). For the
probe: excluding `/transfer` would also let every malicious site post to it.

### Why not

- A) CORS controls reading responses; it does not exempt the CSRF check.
- C) Cookies are what make CSRF possible; the check targets them.
- D) The server returns 403; the browser is not the one rejecting.

### Probe

Why is excluding `/transfer` from the check a worse fix than listing the
SPA's origin?

## nestjs-BR-02-auth-design-defense-q06

```yaml
id: nestjs-BR-02-auth-design-defense-q06
skill: nestjs
level: BR
lesson: nestjs-BR-02-auth-design-defense
format: predict-output
difficulty: 4
min-version: "NestJS 12.1"
tags: [csrf, fetch-metadata, server-to-server]
source: https://docs.nestjs.com/security/csrf
last-verified: 2026-09-26
status: verified
```

### Stem

`app.enableCsrfProtection()` with no options. Four `POST /transfer`
requests arrive with these headers. What statuses come back, in order?

### Code

```text
1) Sec-Fetch-Site: cross-site   Origin: https://evil.example
2) Sec-Fetch-Site: same-origin
3) (no Sec-Fetch-Site, no Origin)   Authorization: Bearer …
4) Sec-Fetch-Site: same-site    Origin: https://admin.example.com
```

### Answer

`403 201 201 403`

### Why

`same-origin` passes, any other `Sec-Fetch-Site` value "including
`same-site`" is rejected, and a request with neither header "is allowed,
because it does not come from a browser". For the probe: that last rule is
safe because CSRF needs a victim's browser to attach ambient credentials; a
script calling the API directly must hold a credential of its own.

### Verified-output

```text
csrf cross-site 403 {"message":"Cross-origin request detected from Sec-Fetch-Site header","error":"Forbidden","statusCode":403}
csrf same-origin 201 {"ok":true}
csrf server-to-server 201 {"ok":true}
csrf same-site 403 {"message":"Cross-origin request detected from Sec-Fetch-Site header","error":"Forbidden","statusCode":403}
```

docker node:22 (v22.23.3), @nestjs/core 12.1.0, @nestjs/platform-express 12.1.0

### Probe

An attacker can send request 3's headers with `curl`. Why is allowing it not
a CSRF hole?

## nestjs-BR-02-auth-design-defense-q07

```yaml
id: nestjs-BR-02-auth-design-defense-q07
skill: nestjs
level: BR
lesson: nestjs-BR-02-auth-design-defense
format: order-steps
difficulty: 5
tags: [refresh-tokens, rotation, replay-detection]
source: https://www.rfc-editor.org/rfc/rfc9700
last-verified: 2026-09-26
status: verified
```

### Stem

Refresh-token rotation is on. An attacker has stolen RT1, and the legitimate
client refreshes first. Order what happens.

### Steps

- A) The attacker presents the stolen RT1
- B) The server sees RT1 was already invalidated
- C) The client presents RT1; the server issues AT2 and RT2
- D) The server revokes the active RT2 for that session
- E) The server invalidates RT1 but keeps its link to RT2

### Answer

C, E, A, B, D

### Why

With rotation "the previous refresh token is invalidated, but information
about the relationship is retained", so a replay of an old token reveals the
breach; the server "cannot determine which party submitted the invalid
refresh token, but it will revoke the active refresh token" (RFC 9700
§4.14.2). For the probe: if the attacker refreshes first, the legitimate
client's later RT1 use trips the same detection and ends the attacker's
session too.

### Probe

What happens if the attacker is the one who refreshes first?

## nestjs-BR-02-auth-design-defense-q08

```yaml
id: nestjs-BR-02-auth-design-defense-q08
skill: nestjs
level: BR
lesson: nestjs-BR-02-auth-design-defense
format: what-breaks
difficulty: 4
tags: [guards, default-deny, public-routes]
source: https://docs.nestjs.com/security/authentication
last-verified: 2026-09-26
status: verified
```

### Stem

Policy: each controller adds `@UseGuards(JwtAuthGuard)`. A new
`ExportsController` ships without it. What is exposed, and what design
prevents it?

### Scenario

```ts
@Controller('exports')
export class ExportsController {
  @Get(':id') download(@Param('id') id: string) { return this.exports.file(id); }
}
```

### Options

- A) Nothing; Nest applies the guards of the importing module automatically
- B) Nothing; unguarded routes are rejected unless marked with `@Public()`
- C) The route is public; a CI lint rule on `@UseGuards` is the only real fix
- D) The route is public; a global `APP_GUARD` plus `@Public()` opt-outs

### Answer

D

### Why

Per-route guards fail open: a missing decorator leaves the route public. The
docs' pattern registers the guard as `APP_GUARD` ("Nest binds the AuthGuard to
all endpoints") and marks exceptions with `@Public()`, read through
`getAllAndOverride`, so forgetting a decorator fails closed. For the probe:
health checks and webhooks need `@Public()`, and a global `ThrottlerGuard`
still applies to them.

### Why not

- A) Guards are bound per route, controller or globally, not by module import.
- B) That is only true once a global guard with a `@Public()` check exists.
- C) Lints help, but default-deny removes the failure mode instead.

### Probe

Which routes must be `@Public()` on day one, and what still protects them?

## nestjs-BR-02-auth-design-defense-q09

```yaml
id: nestjs-BR-02-auth-design-defense-q09
skill: nestjs
level: BR
lesson: nestjs-BR-02-auth-design-defense
format: mcq
difficulty: 4
tags: [password-hashing, bcrypt, event-loop]
source: https://docs.nestjs.com/security/encryption-and-hashing
last-verified: 2026-09-26
status: verified
```

### Stem

Passwords are stored as salted SHA-256 today. You chose bcrypt (async API,
cost 12) over the teammate's "SHA-256 with a longer salt". Which argument
defends it?

### Options

- A) bcrypt hashes are shorter, so the users table and its index shrink
- B) bcrypt is deliberately slow and tunable, so a leak cracks far slower
- C) bcrypt output is reversible by the server, so resets become simpler
- D) bcrypt skips the salt, so identical passwords can be found and fixed

### Answer

B

### Why

The docs recommend bcrypt or argon2 because they are password-hashing
functions with a work factor; a fast hash lets an attacker test billions of
guesses per second against a leaked table. For the probe: hashing is
CPU-heavy, and it would "cause the sync APIs to block the event loop", so use the async API,
which runs on the libuv thread pool, and tune the cost against the login
budget.

### Why not

- A) Size is not the security property being argued.
- C) A password hash must not be reversible.
- D) bcrypt embeds a random salt in every hash.

### Probe

Login p99 must stay under 100 ms at 300 logins per second. How do you keep
bcrypt from hurting every other request?

## nestjs-BR-02-auth-design-defense-q10

```yaml
id: nestjs-BR-02-auth-design-defense-q10
skill: nestjs
level: BR
lesson: nestjs-BR-02-auth-design-defense
format: what-breaks
difficulty: 4
tags: [jwt, alg-none, algorithm-pinning]
source: https://github.com/auth0/node-jsonwebtoken/blob/v9.0.3/README.md
last-verified: 2026-09-26
status: verified
```

### Stem

A pentester sends an unsigned token (`"alg":"none"`, payload
`{"sub":1,"admin":true}`, empty signature) to an API that verifies with
`jwtService.verifyAsync(token)` and a secret. What happens?

### Scenario

```text
eyJhbGciOiJub25lIiwidHlwIjoiSldUIn0.eyJzdWIiOjEsImFkbWluIjp0cnVlfQ.
```

### Options

- A) It is rejected: `jwt signature is required` when a secret is configured
- B) It is accepted, since `alg` is taken from the token header as stated
- C) It is accepted, but only when the payload carries no `exp` claim at all
- D) It crashes the guard with a JSON parse error because the signature is empty

### Answer

A

### Why

`jsonwebtoken` 9 refuses unsigned tokens when a key is supplied (real run:
`jwt signature is required`). The broader defence is to pin the accepted
algorithms (`verifyOptions: { algorithms: [...] }`) so the token header never
chooses how it is verified. For the probe: jsonwebtoken 9 already infers the
allowed algorithms from the key type (real run: an HS256 token forged with an
RSA public key was rejected with `invalid algorithm`, pinned or not), but
pinning keeps that guarantee explicit when keys, libraries or options such as
`allowInvalidAsymmetricKeyTypes` change.

### Why not

- B) The library does not accept `none` with a key configured.
- C) Expiry has nothing to do with the missing signature.
- D) The token parses fine; it fails the signature requirement.

### Probe

Why pin `algorithms` even though `none` is already rejected?
