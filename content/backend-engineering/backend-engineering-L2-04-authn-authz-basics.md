---
lesson: backend-engineering-L2-04-authn-authz-basics
title: Authentication vs authorization
skill: backend-engineering
track: access-security
level: L2
status: verified
version-pin: "Node 22.22.3, jsonwebtoken 9.0.3 (code items); concepts unpinned"
question-count: 12
updated: 2026-09-28
---

## backend-engineering-L2-04-authn-authz-basics-q01

```yaml
id: backend-engineering-L2-04-authn-authz-basics-q01
format: mcq
difficulty: 2
tags: [401-vs-403, bearer-errors, token-refresh]
source: https://www.rfc-editor.org/rfc/rfc6750.html#section-3.1
last-verified: 2026-09-28
status: verified
```

### Stem

The mobile app refreshes its access token and retries whenever the API
signals a bad token, and shows "you don't have access" when the API signals
a missing permission; today both cases return the same status. Which
mapping do you ship?

Constraints: tokens expire after 15 minutes; permissions come from token
scopes; the app must never loop on refresh for a user who lacks a scope.

### Options

- A) 401 for both cases, with the reason in the body so the app can tell them apart
- B) 403 for both cases, since in each case the server understood the request and refuses to fulfil it
- C) Expired: 401 with `error="invalid_token"`; missing scope: 403 with `error="insufficient_scope"`
- D) 404 for both cases, so a caller cannot learn which resources exist behind the API

### Answer

C

### Why

RFC 6750 assigns each case its own status: `invalid_token` means the token
is "expired, revoked, malformed, or invalid for other reasons" and "the
resource SHOULD respond with the HTTP 401 (Unauthorized) status code", after
which "the client MAY request a new access token and retry"; for
`insufficient_scope` the request "requires higher privileges than provided
by the access token" and the server "SHOULD respond with the HTTP 403". A
refresh fixes the first and cannot fix the second, so the status is exactly
the branch the app needs.

### Tradeoffs

- A) breaks at the missing scope — a 401 tells the app a new token will help, so it refreshes, gets the same scopes, and loops on the body it was told to parse.
- B) breaks at token expiry — RFC 9110 says a client that got 403 "SHOULD NOT automatically repeat the request with the same credentials", so the app shows "no access" to a user whose token merely aged out.
- C) fits — accept: two error paths in every client, and a `WWW-Authenticate` challenge to send with each (q07).
- D) wins when hiding a resource's existence matters more than the client's recovery (RFC 9110 allows 404 for a forbidden resource) — here the app loses both signals it needs.

## backend-engineering-L2-04-authn-authz-basics-q02

```yaml
id: backend-engineering-L2-04-authn-authz-basics-q02
format: debug-snippet
difficulty: 2
tags: [jwt-verify, jwt-decode, signature-check]
source: https://www.rfc-editor.org/rfc/rfc7519.html#section-7.2
last-verified: 2026-09-28
status: verified
```

### Stem

A pentest report says any user can become admin by editing their token,
and the auth middleware below is the only check on the admin routes; the
replay shows a real token and one with its payload edited to `role: admin`.
What is the fix?

### Code

```js
import jwt from 'jsonwebtoken'
function auth(req, res, next) {
  const token = req.headers.authorization?.replace('Bearer ', '')
  const claims = jwt.decode(token)
  if (!claims) return res.status(401).end()
  req.user = claims
  next()
}
```

```
real: decode() -> role=member
forged: decode() -> role=admin
```

### Options

- A) Call `jwt.verify(token, key)`, which checks signature and `exp`, and reject when it throws
- B) Keep `decode` and also check that the token has three dot-separated segments before trusting it
- C) Encrypt the token as a JWE so users cannot read or edit the payload in the first place
- D) Look up the user's role in the database on admin routes and ignore the role claim entirely

### Answer

A

### Why

`jwt.decode` base64-decodes the payload and nothing else; the signature,
which is the only thing that proves the issuer wrote those claims, is never
checked. RFC 7519's validation steps end in verifying the JWS, and "if any
of the listed steps fail, then the JWT MUST be rejected". In the replay,
`verify()` accepted the real token and rejected the forged one with
`JsonWebTokenError: invalid signature`.

### Why not

- B) The forged token has three segments; the defect is that the third, the signature, is never checked against the key.
- C) Encryption hides the payload but is not what proves who issued it; the fix for trusting claims is verifying the signature, which `decode` still skips.
- D) It closes the admin role but not the rest: `sub` is still unverified, so an edited token impersonates any user whose role is looked up.

### Verified-output

```
real: decode() -> role=member
real: verify() -> role=member
forged: decode() -> role=admin
forged: verify() -> JsonWebTokenError: invalid signature
```

Node v22.22.3, jsonwebtoken 9.0.3; the forged token keeps the real header
and replaces the payload segment.

## backend-engineering-L2-04-authn-authz-basics-q03

```yaml
id: backend-engineering-L2-04-authn-authz-basics-q03
format: predict-output
difficulty: 2
tags: [jwt-payload, confidentiality, signed-not-encrypted]
source: https://www.rfc-editor.org/rfc/rfc7519.html#section-1
last-verified: 2026-09-28
status: verified
```

### Stem

A PR adds the user's social security number to the access token "so
services stop querying the profile table". You run the script below on a
token the PR's code issued: what does it print?

### Code

```js
import jwt from 'jsonwebtoken'
const token = jwt.sign({ sub: 'u-17', ssn: '078-05-1120', role: 'member' },
                       'server-secret', { algorithm: 'HS256', expiresIn: '1h' })
const [, payload] = token.split('.')
console.log(Buffer.from(payload, 'base64url').toString())
```

### Options

- A) Unreadable bytes, since HS256 encrypts the payload with the server secret
- B) `{"sub":"u-17","role":"member",...}` without `ssn`, since sign() drops sensitive claims
- C) An error, since the payload segment cannot be decoded without the signing key
- D) `{"sub":"u-17","ssn":"078-05-1120","role":"member","iat":...,"exp":...}`

### Answer

D

### Why

RFC 7519 lets claims be "digitally signed or integrity protected with a
Message Authentication Code (MAC) and/or encrypted"; this token is only
signed: HS256 produces a MAC over the base64url header and payload so that
tampering is detected, and anyone who
holds the token can decode the payload with no key. Bearer tokens travel
through browsers, logs and proxies, and RFC 6750's first recommendation is
that clients "MUST ensure that bearer tokens are not leaked to unintended
parties"; a claim you put in one is readable wherever it leaks.

### Why not

- A) HS256 is a keyed hash for integrity; the payload stays plain base64url.
- B) The library signs whatever claims it is given; nothing is filtered.
- C) Decoding needs no key; verifying the signature does, which is a different operation (q02).

### Verified-output

```
{"sub":"u-17","ssn":"078-05-1120","role":"member","iat":1790588686,"exp":1790592286}
```

Node v22.22.3, jsonwebtoken 9.0.3.

## backend-engineering-L2-04-authn-authz-basics-q04

```yaml
id: backend-engineering-L2-04-authn-authz-basics-q04
format: what-breaks
difficulty: 2
tags: [object-level-authz, idor, tenant-scoping]
source: https://www.rfc-editor.org/rfc/rfc9110.html#name-403-forbidden
last-verified: 2026-09-28
status: verified
```

### Stem

A customer found they could read another company's invoices by changing
the number in `GET /invoices/1042`; the handler verifies the token and then
loads the invoice by id. Which fix do you ship?

Constraints: invoice URLs are emailed to customers and forwarded inside
companies; every user belongs to one account; the fix ships today.

### Scenario

```
GET /invoices/1042  Bearer <valid token, account 7>   -> 200, account 7's invoice
GET /invoices/1043  Bearer <valid token, account 7>   -> 200, account 12's invoice
```

### Options

- A) Switch invoice ids to random UUIDs so that neighbouring invoices can no longer be guessed
- B) Load with `WHERE id = $1 AND account_id = $2` from the token, and answer 404 when no row matches
- C) Rate-limit `/invoices/:id` per user so that walking through the id space takes weeks
- D) Allow the route only for users with the `billing` role, since only billing staff read invoices

### Answer

B

### Why

A valid token proves who is calling; it says nothing about whether this
caller may read this invoice, so the check has to be made per object, on
every request, from data the server trusts. Scoping the query by the
token's account makes another account's invoice indistinguishable from a
missing one, and RFC 9110 allows exactly that answer: a server that wishes
to "hide" the existence of a forbidden resource "MAY instead respond with a
status code of 404 (Not Found)".

### Tradeoffs

- A) wins when ids never leave their owner — here invoice URLs are emailed and forwarded, so a leaked link still opens another company's invoice.
- B) fits — accept: every invoice query must carry the account filter, and a missed one reopens the hole; a shared query helper keeps it from being forgotten.
- C) breaks at a single known id — one forwarded link is enough, and no rate limit applies to one request.
- D) breaks at billing staff of account 7 — they hold the role and still read account 12's invoices, because the role says what, not whose.

## backend-engineering-L2-04-authn-authz-basics-q05

```yaml
id: backend-engineering-L2-04-authn-authz-basics-q05
format: what-breaks
difficulty: 3
tags: [audience-restriction, jwt-aud, token-reuse]
source: https://www.rfc-editor.org/rfc/rfc9700.html#section-2.3
last-verified: 2026-09-28
status: verified
```

### Stem

A token issued to the read-only reporting API was replayed against the
payments API and accepted, because both verify tokens signed by the same
issuer. Which change do you make?

Constraints: one authorization server issues tokens for 6 APIs; the
reporting API is run by a contractor; the payments API must refuse tokens
that were not issued for it.

### Scenario

```
token claims: {"sub":"u-17","aud":"reporting-api","scope":"reports:read"}
payments, signature only:     accepted (aud=reporting-api)
```

### Options

- A) Give each API its own signing key, so a token signed for reporting fails at payments
- B) Shorten every access token to 5 minutes so a replayed token expires quickly
- C) Refuse tokens without a payments scope, and keep accepting any audience the issuer signed
- D) Verify `aud` equals `payments-api` on every request and refuse any other audience

### Answer

D

### Why

RFC 9700: access tokens "SHOULD be audience-restricted to a specific
resource server", and "every resource server is obliged to verify, for
every request, whether the access token sent with that request was meant to
be used for that particular resource server. If it was not, the resource
server MUST refuse to serve the respective request." RFC 7519 makes the
same rule for `aud`. The token already names its audience; payments just
never read it. With the audience option set, the replay failed with
`jwt audience invalid`.

### Tradeoffs

- A) wins when each API runs its own authorization server — here one issuer signs for six APIs, and per-API keys push that issuer to sign one token per API anyway, which is what `aud` expresses.
- B) breaks at the first 5 minutes — a replayed token works for its whole lifetime, and the contractor's service sees fresh tokens all day.
- C) breaks at scope names that overlap — any token whose scopes include a payments scope passes, whichever API it was issued for, and scopes answer "what" rather than "where".
- D) fits — accept: one more claim to configure per API, and tokens that must be requested per audience.

### Verified-output

```
payments, signature only: reporting-api
payments, audience checked: JsonWebTokenError: jwt audience invalid. expected: payments-api
```

Node v22.22.3, jsonwebtoken 9.0.3; `jwt.verify(token, key, { audience: 'payments-api' })`.

## backend-engineering-L2-04-authn-authz-basics-q06

```yaml
id: backend-engineering-L2-04-authn-authz-basics-q06
format: order-steps
difficulty: 2
tags: [client-credentials, machine-to-machine, token-validation]
source: https://www.rfc-editor.org/rfc/rfc6749.html#section-4.4
last-verified: 2026-09-28
status: verified
```

### Stem

A partner's nightly job will call your API with no user present, using
OAuth's client credentials grant. Order the steps of one call, from the job
starting to your API answering.

### Steps

- A) The job authenticates to the token endpoint with its client id and secret and asks for a token
- B) The authorization server authenticates the client and issues a scoped, short-lived access token
- C) The job calls `GET /exports` with `Authorization: Bearer <token>`
- D) Your API verifies the token's signature, `exp` and `aud`
- E) Your API checks that the token's scope covers `exports:read`, then serves the request

### Answer

A, B, C, D, E

### Why

RFC 6749's client credentials flow is two steps: "(A) The client
authenticates with the authorization server and requests an access token
from the token endpoint. (B) The authorization server authenticates the
client, and if valid, issues an access token." The API then authenticates
the token before authorizing the action: signature, expiry and audience say
whether the token is genuine and meant for this API (q02, q05), and only
then does its scope decide what it may do.

## backend-engineering-L2-04-authn-authz-basics-q07

```yaml
id: backend-engineering-L2-04-authn-authz-basics-q07
format: cloze-config
difficulty: 2
tags: [www-authenticate, 401, bearer-challenge]
source: https://www.rfc-editor.org/rfc/rfc9110.html#name-www-authenticate
last-verified: 2026-09-28
status: verified
```

### Stem

The partner SDK's generic HTTP layer refuses to treat your 401 responses as
an authentication challenge because a required header is missing. Fill in
the header name.

### Config

```
HTTP/1.1 401 Unauthorized
____: Bearer realm="api", error="invalid_token", error_description="The access token expired"
Content-Type: application/problem+json
```

### Answer

`WWW-Authenticate`

### Why

RFC 9110: "A server generating a 401 (Unauthorized) response MUST send a
WWW-Authenticate header field containing at least one challenge." The
challenge names the scheme the client must use (`Bearer`) and, per RFC
6750, the reason (`invalid_token`), which is what lets a generic client
refresh and retry without endpoint-specific code. `Authorization` is the
request header that carries the credentials, the other half of the same
exchange.

## backend-engineering-L2-04-authn-authz-basics-q08

```yaml
id: backend-engineering-L2-04-authn-authz-basics-q08
format: mcq
difficulty: 3
tags: [bearer-in-url, presigned-urls, token-leakage]
source: https://www.rfc-editor.org/rfc/rfc6750.html#section-2.3
last-verified: 2026-09-28
status: verified
```

### Stem

The "Download export" button links to `/exports/88.zip?access_token=<the
user's API token>`, because a browser link cannot set an `Authorization`
header. How do you authorize the download instead?

Constraints: exports are up to 2 GB and are stored in S3; the API token
grants full account access for an hour; the download starts in a new tab
from a link click.

### Options

- A) Keep the token in the query string, and add `Cache-Control: no-store` so no cache keeps the URL or file
- B) Fetch the file with the `Authorization` header in JavaScript and save the response as a blob
- C) After an authorization check, redirect to an S3 presigned URL for that object, valid 5 minutes
- D) Set the session cookie for the download host so the browser attaches credentials to the link

### Answer

C

### Why

RFC 6750 on the query-string method: "Because of the security weaknesses
associated with the URI method ... including the high likelihood that the
URL containing the access token will be logged, it SHOULD NOT be used
unless it is impossible to transport the access token in the
`Authorization` request header field", and a leaked URL here carries
an hour of full account access. A presigned URL "uses security credentials
to grant time-limited permission to download objects" (S3 docs): the API
checks the user may read export 88, then hands out a link that opens one
file for 5 minutes, so a logged copy is worth almost nothing.

### Tradeoffs

- A) breaks at the logs — the URL still lands in access logs, browser history and proxy logs, and `no-store` governs caches, not logs.
- B) wins when files are small — a 2 GB export would be held in the tab's memory before the save dialog appears.
- C) fits — accept: a redirect per download and an S3 signing step in the API; the link is useless after 5 minutes, including to the user who copied it.
- D) wins when the download host is same-site with the app and already uses cookie sessions — here files come from S3, which cannot read your session cookie.

## backend-engineering-L2-04-authn-authz-basics-q09

```yaml
id: backend-engineering-L2-04-authn-authz-basics-q09
format: cloze-config
difficulty: 2
tags: [bearer-errors, insufficient-scope, 403]
source: https://www.rfc-editor.org/rfc/rfc6750.html#section-3.1
last-verified: 2026-09-28
status: verified
```

### Stem

A valid token with only `invoices:read` calls `POST /invoices`, which
needs `invoices:write`, and the client should learn which scope to ask for.
Fill in the RFC 6750 error code.

### Config

```
HTTP/1.1 403 Forbidden
WWW-Authenticate: Bearer realm="api", error="____", scope="invoices:write"
```

### Answer

`insufficient_scope`

### Why

RFC 6750: `insufficient_scope` means "the request requires higher
privileges than provided by the access token. The resource server SHOULD
respond with the HTTP 403 (Forbidden) status code and MAY include the
`scope` attribute with the scope necessary to access the protected
resource." The token is genuine, so `invalid_token` and a 401 would send
the client to refresh a token that will come back with the same scopes;
naming the missing scope tells it what to request instead.

## backend-engineering-L2-04-authn-authz-basics-q10

```yaml
id: backend-engineering-L2-04-authn-authz-basics-q10
format: mcq
difficulty: 2
tags: [delegated-access, oauth, third-party-apps]
source: https://www.rfc-editor.org/rfc/rfc6749.html#section-1
last-verified: 2026-09-28
status: verified
```

### Stem

A bookkeeping partner reads your users' invoices by asking each user to
type their password into the partner's app, and users want to cut the
partner off without changing their password. What do you offer partners?

Constraints: 30,000 users have connected the partner; partners must see
only invoices, not payment settings; a user may connect several partners.

### Options

- A) Keep password sharing, and add a per-user setting that disables password logins from partner IPs
- B) The OAuth authorization code grant with an `invoices:read` scope, revocable per partner
- C) Personal API keys that users generate with full account access and paste into the partner's app
- D) One master API key per partner that reads the invoices of every user who opted in

### Answer

B

### Why

RFC 6749 opens with the problems of sharing credentials with a third
party: it must store "the resource owner's credentials for future use", it
gains "overly broad access", and "resource owners cannot revoke access to
an individual third party without revoking access to all third parties, and
must do so by changing the third party's password". OAuth issues the
partner its own token, limited to what the user granted and revocable on
its own, while the password never leaves your login page.

### Tradeoffs

- A) breaks at the partner's database — it still stores 30,000 passwords, and a breach there exposes every account, payment settings included.
- B) fits — accept: an authorization server with a consent screen, per-partner client registration and a place for users to revoke grants.
- C) wins when the owner automates their own account with a script — here keys with full access would reach payment settings, and a user connecting several partners cannot tell which key leaked.
- D) breaks at a partner breach — one key reads every opted-in user's invoices, and a user cannot revoke the partner's access without the partner's help.

## backend-engineering-L2-04-authn-authz-basics-q11

```yaml
id: backend-engineering-L2-04-authn-authz-basics-q11
format: debug-snippet
difficulty: 3
tags: [clock-skew, nbf, jwt-validation]
source: https://www.rfc-editor.org/rfc/rfc7519.html#section-4.1.4
last-verified: 2026-09-28
status: verified
```

### Stem

About 2% of requests fail with 401 right after login, all served by one of
eight API hosts, whose clock is 40 s behind the issuer's; the token and the
verify call are below. What is the fix?

### Code

```js
// issuer stamps iat and nbf at its own "now", 40 s ahead of this host
const token = jwt.sign({ sub: 'u-17', iat: now, nbf: now, exp: now + 900 }, key)
jwt.verify(token, key)
```

```
verify {} -> NotBeforeError: jwt not active
```

### Options

- A) Verify with `clockTolerance: 60`, and fix the host's time sync so the skew stops growing
- B) Pass `ignoreNotBefore: true`, since a token signed a few seconds ago cannot be misused
- C) Lengthen `exp` from 15 to 60 minutes so fewer requests land near a token boundary
- D) Retry any 401 once after a one-second pause, since the token becomes valid a moment later on its own

### Answer

A

### Why

`nbf` is "the time before which the JWT MUST NOT be accepted", and for both
`exp` and `nbf` RFC 7519 lets implementers "provide for some small leeway,
usually no more than a few minutes, to account for clock skew". The host
compares against a clock 40 s slow, so for the first 40 s of every token
it believes `nbf` is still in the future. A 60 s tolerance accepted the
same token in the rerun, and fixing the clock removes the cause.

### Why not

- B) Dropping the check also drops it for tokens deliberately issued for later, and leaves the skew to break `exp` at the other end of the token's life.
- C) The failure is at the start of each token, 40 s after issue; a longer lifetime still starts with the same 40 s.
- D) A one-second pause is 39 s short of the skew, and the retry fails the same way.

### Verified-output

```
verify {} -> NotBeforeError: jwt not active
verify {"clockTolerance":60} -> ok
```

Node v22.22.3, jsonwebtoken 9.0.3; token `iat`/`nbf` set 40 s ahead of the
verifying clock.

## backend-engineering-L2-04-authn-authz-basics-q12

```yaml
id: backend-engineering-L2-04-authn-authz-basics-q12
format: mcq
difficulty: 3
tags: [step-up-auth, recent-authentication, sensitive-actions]
source: https://www.rfc-editor.org/rfc/rfc9470.html
last-verified: 2026-09-28
status: verified
```

### Stem

An attacker with a stolen session cookie changed a seller's payout account
and received a week of payouts; sessions last 30 days so sellers stay
logged in. What do you require for the payout change?

Constraints: sellers use the dashboard daily and complain about logins;
the authorization server supports OIDC `max_age`; payout changes happen a
few times a year per seller.

### Options

- A) Shorten every session to 15 minutes so a stolen cookie expires before it can be used
- B) Show a CAPTCHA on the payout form so an automated attacker cannot submit the change
- C) Require an authentication under 5 minutes old for this change, and re-authenticate if older
- D) Apply the change at once and email the seller a notice with a link to undo it within 24 hours

### Answer

C

### Why

RFC 9470 defines this for APIs: a resource server can answer
`insufficient_user_authentication` when "the authentication event
associated with the access token presented with the request does not meet
the authentication requirements", and use `max_age` "to explicitly
communicate to the client the required authentication ... recentness". The
payout change demands a fresh login; the other 364 days a year the 30-day
session stays as it is, and a stolen cookie alone no longer moves money.

### Tradeoffs

- A) wins when every action is as sensitive as a payout change (an online bank) — here sellers use the dashboard daily, and a 15-minute session means a login for every visit.
- B) breaks at a human attacker — a CAPTCHA proves a person is typing, not which person, and the attacker with the cookie is one.
- C) fits — accept: a login prompt a few times a year per seller, and a token that must carry the time of the last authentication.
- D) wins when a change can be reversed before it takes effect — here payouts start flowing to the new account at once, and a seller who reads the email a week later has already lost them.
