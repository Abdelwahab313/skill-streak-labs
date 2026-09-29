---
lesson: appsec-L3-01-jwt-verification
title: Verifying JWTs
skill: appsec
track: tokens-and-oauth
level: L3
status: verified
version-pin: "Node 22.23.3 (fast-jwt 3.3.1/3.3.2, jose 6.2.12), Python 3.12.14 (PyJWT 2.15.1) for code items; concepts unpinned"
question-count: 12
updated: 2026-09-29
---

## appsec-L3-01-jwt-verification-q01

```yaml
id: appsec-L3-01-jwt-verification-q01
format: debug-snippet
difficulty: 4
tags: [jwt, algorithm-confusion, verification]
source: https://github.com/advisories/GHSA-c2ff-88x2-x9pg
last-verified: 2026-09-29
status: verified
also: [nestjs-BR-02-auth-design-defense]
```

### Stem

Advisory triage reproduces a forged admin token against the verifier
below, which loads the RSA public key the service publishes. What is the
defect?

### Code

```js
const { createVerifier } = require('fast-jwt');        // 3.3.1
const pubPem = fs.readFileSync('/etc/keys/jwt-pub.pem', 'utf8');
// -----BEGIN RSA PUBLIC KEY-----

const verify = createVerifier({ key: pubPem });
module.exports = (token) => verify(token);             // returns { sub, role }
```

### Options

- A) The key is read once at boot, so a rotated signing key keeps verifying tokens that the issuer has since revoked and should refuse
- B) The public key sits on disk unencrypted, so any process sharing the host can read it and start minting its own tokens at will
- C) With no algorithms option the library reads alg from the token, so an HS256 header is checked using the public key as an HMAC secret
- D) Expiry is never checked, so an admin token keeps working long after the session that first issued it has ended and closed

### Answer

C

### Why

Given no `algorithms` option, fast-jwt selects the algorithm from the
token header. The attacker sends `alg: HS256` and signs with the published
public-key bytes as the shared secret; verification recomputes that HMAC
and passes. RFC 8725 3.1 requires the caller to specify a supported set of
algorithms and the library to use no others. CVE-2023-48223 is the same
bug one layer down: fast-jwt 3.3.1's PEM matcher recognised
`BEGIN PUBLIC KEY` but not `BEGIN RSA PUBLIC KEY`, so a PKCS#1-formatted
key fell through to the HMAC path; 3.3.2 rejects that key.

### Why not

- A) Rotation matters elsewhere, but the reproduction forges against the current key.
- B) A public key verifies signatures; it forges nothing until the verifier is willing to treat it as a secret.
- D) fast-jwt checks `exp` by default, and the forged token carries a fresh one anyway.

### Verified-output

```
fast-jwt 3.3.1 | -----BEGIN RSA PUBLIC KEY-----
createVerifier({ key })                         -> accepted {"sub":"42","role":"admin"}
createVerifier({ key, algorithms: ['RS256'] })  -> FAST_JWT_INVALID_KEY Invalid public key provided for algorithms RS256.
fast-jwt 3.3.2 | -----BEGIN RSA PUBLIC KEY-----
createVerifier({ key })                         -> FAST_JWT_INVALID_KEY Unsupported PEM public key.
```
docker node:22 (v22.23.3), fast-jwt 3.3.1 then 3.3.2, RSA-2048 key exported as PKCS#1 PEM locally, --network none

## appsec-L3-01-jwt-verification-q02

```yaml
id: appsec-L3-01-jwt-verification-q02
format: predict-output
difficulty: 3
tags: [jwt, algorithm-allowlist, pyjwt]
source: https://pyjwt.readthedocs.io/en/stable/api.html
last-verified: 2026-09-29
status: verified
```

### Stem

A PR trims the verify call to `jwt.decode(token, key)`, dropping the
argument a teammate called "boilerplate". What does the snippet print?

### Code

```python
import time
import jwt  # PyJWT 2.15.1
key = "s" * 40
exp = int(time.time()) + 900
token = jwt.encode({"sub": "u-17", "role": "admin", "exp": exp}, key, algorithm="HS256")
try:
    print(jwt.decode(token, key)["role"])
except Exception as e:
    print(type(e).__name__)
```

### Answer

`DecodeError`

### Why

PyJWT refuses to decode without an explicit `algorithms` argument:
`It is required that you pass in a value for the "algorithms" argument`.
That argument is the allowlist RFC 8725 3.1 requires, and the PyJWT docs
warn against ever computing it from the token's own `alg`. The "boilerplate"
is the control that stops an attacker choosing how the token is verified;
the fix is to restore `algorithms=["HS256"]`, not to remove the check.

### Verified-output

```
DecodeError
```
docker python:3.12 (Python 3.12.14), PyJWT 2.15.1, --network none

## appsec-L3-01-jwt-verification-q03

```yaml
id: appsec-L3-01-jwt-verification-q03
format: fill-blank
difficulty: 3
tags: [jwt, exp-claim, jose]
source: https://github.com/panva/jose/blob/v6.2.12/docs/jwt/verify/interfaces/JWTVerifyOptions.md
last-verified: 2026-09-29
status: verified
```

### Stem

A pentest finds that a token a 2024 migration script minted with no `exp`
still authenticates today. Fill the jose 6.2.12 option that makes the
verifier refuse any token lacking `exp`.

### Code

```js
const { jwtVerify } = require('jose');
const { payload } = await jwtVerify(token, secret, {
  algorithms: ['HS256'],
  ____: ['exp'],
});
```

### Answer

`requiredClaims`

### Why

jose validates `exp` only when the claim is present, so a token minted
without one never expires. `requiredClaims` lists "additional claim names
required in the JWT Claims Set", and with `['exp']` the old token fails
with `missing required "exp" claim`. RFC 7519 makes `exp` optional, so
requiring it is the verifier's decision, not the library's default.

### Verified-output

```
jose 6.2.12
{ algorithms } -> accepted svc-report
{ algorithms, requiredClaims: ['exp'] } -> ERR_JWT_CLAIM_VALIDATION_FAILED missing required "exp" claim
```
docker node:22 (v22.23.3), jose 6.2.12, HS256 token signed without exp, --network none

## appsec-L3-01-jwt-verification-q04

```yaml
id: appsec-L3-01-jwt-verification-q04
format: debug-snippet
difficulty: 4
tags: [jwt, jwk-header, untrusted-key]
source: https://cheatsheetseries.owasp.org/cheatsheets/JSON_Web_Token_Cheat_Sheet.html
last-verified: 2026-09-29
status: verified
```

### Stem

A PR adds the verifier below "so we don't have to preconfigure keys". A
pentester submits a token they signed themselves and it authenticates.
What is the defect?

### Code

```js
const { jwtVerify, EmbeddedJWK } = require('jose');   // 6.2.12
async function verify(token) {
  const { payload } = await jwtVerify(token, EmbeddedJWK, { algorithms: ['ES256'] });
  return payload;                                     // { sub, role }
}
```

### Options

- A) EmbeddedJWK reads only the kid hint from the header, so the token is still checked against a key that was configured ahead of time
- B) ES256 signatures are malleable, so the pentester turned a real token's signature into a second valid form and edited its claims
- C) The exp claim is never validated in this path, so an old token keeps verifying long past the lifetime that it was meant to have
- D) EmbeddedJWK takes the key from the token's own jwk header, so an attacker signs with a key they generated and it verifies

### Answer

D

### Why

`EmbeddedJWK` resolves the key from the token's `jwk` header; the jose docs
state it "opts JWS and JWT verification into trusting a public key supplied
by the token". Pinning the algorithm does not help, because the attacker
signs their forged token with ES256 and the matching private key they made.
RFC 8725 3.10 and the OWASP cheat sheet's "Trusting key material named in
the token header" say the key must be tied to a trust anchor for the issuer
(a pinned key or the issuer's `jwks_uri`), never taken from the token.

### Why not

- A) EmbeddedJWK reads the whole embedded key, not a kid pointer into a configured set.
- B) ECDSA malleability yields another valid signature for the same payload only; edited claims break it, and the token here was signed from scratch.
- C) Expiry is a separate check; here the token verifies because the wrong key was trusted.

### Verified-output

```
jose 6.2.12
jwtVerify(token, EmbeddedJWK) -> accepted {"sub":"42","role":"admin"}
jwtVerify(token, trustedKey)  -> ERR_JWS_SIGNATURE_VERIFICATION_FAILED
```
docker node:22 (v22.23.3), jose 6.2.12, attacker ES256 keypair generated locally, --network none

## appsec-L3-01-jwt-verification-q05

```yaml
id: appsec-L3-01-jwt-verification-q05
format: what-breaks
difficulty: 4
tags: [jwt, kid-header, key-selection]
source: https://www.rfc-editor.org/rfc/rfc8725.txt
last-verified: 2026-09-29
status: verified
```

### Stem

The verifier picks its key file from the token's `kid`, as below. An
uploads directory on the same host is world-writable. What breaks?

### Scenario

```js
// header.kid comes straight from the unverified token header
const pem = fs.readFileSync(`/etc/jwt-keys/${header.kid}.pem`, 'utf8');
const claims = jwt.verify(token, pem, { algorithms: ['RS256'] });
```

### Options

- A) A wrong kid simply fails verification, so the signature check by itself still protects each of the routes that sit behind it
- B) kid is attacker text used to build a file path, so a crafted kid loads a key the attacker planted and their token verifies
- C) The verifier caches the first key it loads, so tokens signed by a newly rotated key get rejected until the next process restart
- D) kid must index a JWKS, so reading a .pem file named by kid will always throw an error long before any token can be trusted

### Answer

B

### Why

RFC 8725 3.10 warns that `kid` "is used by the relying application to
perform key lookup" and must be validated or sanitized, because it reaches
file paths, databases and directories as attacker input. A `kid` such as
`../../var/uploads/mykey` steers `readFileSync` to a PEM the attacker wrote;
they then sign the token with the matching private key and `verify` succeeds
against their own key. The fix is to treat `kid` as a lookup into a fixed,
trusted key set, never as a path segment.

### Why not

- A) The signature is checked against whatever key the kid selected, and the attacker chose that key.
- C) A rotation cache bug is a different failure; here a fresh crafted kid loads a fresh planted key.
- D) `readFileSync` will happily read any path the kid forms, including one under the writable directory.

## appsec-L3-01-jwt-verification-q06

```yaml
id: appsec-L3-01-jwt-verification-q06
format: predict-output
difficulty: 4
trap: true
tags: [jwt, audience, pyjwt]
source: https://pyjwt.readthedocs.io/en/stable/usage.html
last-verified: 2026-09-29
status: verified
```

### Stem

The issuer stopped stamping `aud`, and the payments service verifies with
the call below. A token minted for the reporting service is replayed at
payments. What does `jwt.decode` return?

### Code

```python
import jwt
# reporting token, no aud claim, valid signature and exp
print(jwt.decode(token, key, algorithms=["HS256"]))
```

### Options

- A) `InvalidAudienceError`, since verify_aud defaults on and rejects a token that names no audience of its own at all
- B) the decoded claims, since with no audience argument and no aud claim there is nothing for the check to compare
- C) `MissingRequiredClaimError`, since a bearer token that is missing aud is refused once its signature has been validated
- D) the decoded claims, but only after PyJWT logs a warning that no expected audience was supplied to the decode call

### Answer

B

### Why

PyJWT's `verify_aud` is on by default, but it only compares against an
expected audience when you pass the `audience` argument; on its own it
requires nothing. A token that carries no `aud` claim therefore sails
through, and payments accepts a token minted for reporting. RFC 8725 3.9
says every recipient MUST reject a token whose audience is absent or not
its own; enforce it with `audience="payments-api"` plus
`options={"require": ["aud"]}`.

### Why not

- A) `InvalidAudienceError` is raised when the token has an `aud` the caller did not name; this token has none.
- C) PyJWT does not require `aud` unless you list it in `require`.
- D) No warning is emitted; the claims are returned silently.

### Verified-output

```
reporting token, no audience arg   -> InvalidAudienceError: Invalid audience
no-aud token, no audience arg      -> {'sub': 'u-17', 'exp': 1790633297}
reporting token, audience=payments -> InvalidAudienceError: Audience doesn't match
```
docker python:3.12 (Python 3.12.14), PyJWT 2.15.1, --network none

## appsec-L3-01-jwt-verification-q07

```yaml
id: appsec-L3-01-jwt-verification-q07
format: what-breaks
difficulty: 4
tags: [jwt, jwks, key-rotation]
source: https://github.com/panva/jose/blob/v6.2.12/docs/jwks/remote/functions/createRemoteJWKSet.md
last-verified: 2026-09-29
status: verified
```

### Stem

A hand-rolled JWKS cache refetches the issuer's key set on any `kid` it has
not seen, as below. What breaks?

### Scenario

```js
function keyFor(kid) {
  if (cache.has(kid)) return cache.get(kid);
  const jwks = fetchJson(ISSUER + '/.well-known/jwks.json'); // network call, every miss
  for (const k of jwks.keys) cache.set(k.kid, importKey(k));
  return cache.get(kid);                                     // undefined -> token rejected
}
```

### Options

- A) Rotated keys are never picked up at all, since the cache is only ever populated the one time at process startup
- B) The cache keeps serving a stale key after rotation, so freshly signed tokens fail to verify right up until a restart
- C) An unknown kid forces a fresh JWKS fetch every time, so random kids make each verify hammer the issuer's endpoint
- D) Verification blocks on the fetch, so a single slow JWKS response can deadlock every one of the requests already in flight

### Answer

C

### Why

Refetching on every unseen `kid` lets unauthenticated input drive outbound
traffic: an attacker sends tokens carrying random `kid` values and each one
triggers a full JWKS fetch, so the verifier floods its own issuer. jose's
`createRemoteJWKSet` guards this by refetching for an unmatched key only
after `cooldownDuration` (default 30s) has elapsed since the last
successful fetch, which bounds the amplification while still picking up a
genuine rotation.

### Why not

- A) The cache does refill on a miss; the flaw is that it refills too eagerly, not never.
- B) It fetches fresh keys, so rotation is picked up; the problem is the unbounded fetching.
- D) Whether the fetch blocks is a concurrency choice; the security break is the attacker-driven refetch.

## appsec-L3-01-jwt-verification-q08

```yaml
id: appsec-L3-01-jwt-verification-q08
format: mcq
difficulty: 4
tags: [jwt, jwe, signature-verification]
source: https://cheatsheetseries.owasp.org/cheatsheets/JSON_Web_Token_Cheat_Sheet.html
last-verified: 2026-09-29
status: verified
```

### Stem

A PR "encrypts the token as a JWE so users cannot read the claims", then
reads `role` from the decrypted payload to authorize admin routes, with no
signature step. A pentester still reaches the admin routes. Why?

### Options

- A) A JWE that decrypts proves only that it was encrypted to the recipient public key, which anyone can do, so its claims are forgeable
- B) The claims stay readable because a JWE only base64url-encodes the payload rather than genuinely encrypting it end to end for transit
- C) TLS already protects the token while it is in transit, so wrapping it in a JWE only adds CPU cost and otherwise changes nothing
- D) A JWE built with a public-key alg cannot be decrypted on the server, so every incoming request fails authentication instead here

### Answer

A

### Why

JWE gives confidentiality, not issuer authenticity. With a public-key
`alg`, anyone holding the recipient's public key can produce a token that
decrypts successfully, so the OWASP cheat sheet says never make
authorization decisions on claims from an unsigned JWE. Authenticity comes
from a signature: use a nested JWT, signing the claims (JWS) and then
encrypting the result (JWE), and verify both on receipt.

### Why not

- B) That describes an unencrypted JWS; a JWE payload is genuinely encrypted, but encryption is not authentication.
- C) TLS protects transit only; the flaw is trusting unauthenticated claims, which TLS does nothing about.
- D) Public-key JWE decrypts fine server-side with the private key; the miss is the absent signature check.

## appsec-L3-01-jwt-verification-q09

```yaml
id: appsec-L3-01-jwt-verification-q09
format: predict-output
difficulty: 3
tags: [jwt, hmac-secret, key-entropy]
source: https://pyjwt.readthedocs.io/en/stable/usage.html
last-verified: 2026-09-29
status: verified
```

### Stem

A config review finds `JWT_SECRET=changeme` feeding an HS256 signer on
PyJWT 2.15.1 with default options. What does the snippet below do?

### Code

```python
import jwt  # PyJWT 2.15.1, default options
token = jwt.encode({"sub": "u-17"}, "changeme", algorithm="HS256")
print(jwt.decode(token, "changeme", algorithms=["HS256"]))
```

### Options

- A) `jwt.encode` raises `InvalidKeyError`, since the 8-byte key is under HS256's 32-byte minimum, so no token is issued
- B) It prints `{'sub': 'u-17'}` after an `InsecureKeyLengthWarning` that 8 bytes is under the 32-byte SHA256 minimum
- C) It prints `{'sub': 'u-17'}` with no warning at all, since PyJWT leaves HMAC secret strength to the caller
- D) It prints `{'sub': 'u-17'}` after an `InsecureKeyLengthWarning` that 8 bytes is under a 64-byte HMAC minimum

### Answer

B

### Why

PyJWT emits `InsecureKeyLengthWarning` and still proceeds: an 8-byte secret
is below the 32-byte (256-bit) minimum RFC 7518 3.2 sets for HS256. A
human-memorable secret has too little entropy, and RFC 8725 2.2 notes such
keys fall to offline brute-force or dictionary attacks once an attacker
holds one token. The fix is a random secret at least as long as the hash
output, e.g. `secrets.token_bytes(32)`.

### Why not

- A) In 2.15.1 the refusal is opt-in (`enforce_minimum_key_length`); the default is a warning, not an error.
- C) That is PyJWT up to 2.10.1; the key-length warning arrived in 2.11.0, so 2.15.1 warns.
- D) 64 bytes is PyJWT's minimum for HS512 (the SHA-512 output); for HS256 it is the 32-byte SHA-256 output, per RFC 7518 3.2.

### Verified-output

```
InsecureKeyLengthWarning: The HMAC key is 8 bytes long, which is below the minimum recommended length of 32 bytes for SHA256. See RFC 7518 Section 3.2.
{'sub': 'u-17'}
```
docker python:3.12 (Python 3.12.14), PyJWT 2.15.1, --network none

## appsec-L3-01-jwt-verification-q10

```yaml
id: appsec-L3-01-jwt-verification-q10
format: mcq
difficulty: 4
tags: [jwt, cross-jwt-confusion, explicit-typing]
source: https://www.rfc-editor.org/rfc/rfc9068.txt
last-verified: 2026-09-29
status: verified
```

### Stem

A pentest shows a long-lived refresh token accepted at a resource endpoint
that expects access tokens. Both token kinds come from the same
authorization server and are signed with the same RS256 key; which check
stops it?

### Options

- A) Require `iss` to exactly match the authorization server's issuer URL before the endpoint accepts a token
- B) Pin the verify call to `RS256` and to the authorization server's public key, rejecting any other key or alg
- C) Shorten the refresh token lifetime so that a replayed one expires before it can be misused at the endpoint
- D) Require the header `typ` to be `at+jwt`, which the authorization server sets only on access tokens

### Answer

D

### Why

This is cross-JWT confusion (RFC 8725 2.8): one kind of JWT is accepted
where another is expected, because every check the endpoint runs is one
both kinds pass. RFC 8725 3.11 recommends explicit typing through the `typ`
header, and RFC 9068 section 4 requires a resource server to verify that
`typ` is `at+jwt` (or `application/at+jwt`) and reject anything else, which
a refresh token does not carry.

### Why not

- A) Both kinds are issued by the same server, so the refresh token carries the matching `iss` and passes.
- B) Both kinds are signed with that key and alg, so the refresh token verifies under the pin.
- C) A shorter lifetime narrows the window but still accepts a fresh refresh token as an access token.

## appsec-L3-01-jwt-verification-q11

```yaml
id: appsec-L3-01-jwt-verification-q11
format: order-steps
difficulty: 3
tags: [jwt, verification-order, claims-validation]
source: https://www.rfc-editor.org/rfc/rfc8725.txt
last-verified: 2026-09-29
status: verified
```

### Stem

Your API trusts one issuer whose keys are pinned locally, each key bound to
exactly one algorithm. Order the verifier's steps so that no step acts on
data an earlier step has not produced or verified.

### Steps

- A) Verify the signature with that key and its bound algorithm
- B) Authorize the request for the user named by `sub`
- C) Split the token and base64url-decode its header to read `kid`
- D) Validate `exp`, `nbf`, `aud` and `iss` in the verified payload
- E) Look up `kid` in the locally pinned key set, rejecting unknown ids

### Answer

C, E, A, D, B

### Why

The `kid` lives in the header, so decoding it comes first; the lookup then
treats `kid` only as an index into a trusted set (RFC 8725 3.10), and the
key's single bound algorithm (3.1) drives the signature check. Claims are
attacker text until that signature verifies (RFC 7519 7.2), so `exp`,
`nbf`, `aud` and `iss` are validated only after it, and authorization uses
`sub` only once every claim check has passed.

## appsec-L3-01-jwt-verification-q12

```yaml
id: appsec-L3-01-jwt-verification-q12
format: mcq
difficulty: 5
tags: [jwt, issuer-confusion, jwks]
source: https://cheatsheetseries.owasp.org/cheatsheets/JSON_Web_Token_Cheat_Sheet.html
last-verified: 2026-09-29
status: verified
```

### Stem

Your API accepts staff tokens from IdP A and contractor tokens from a
partner's IdP B, checks signatures against whichever loaded key matches
`kid`, and admits admin routes only when
`iss` is A's URL and `aud` is `api`. The partner's IdP administrator signs a
token with a B key, sets `iss` to A's URL and `aud` to `api`, and reaches
the admin routes; which fix closes it?

### Options

- A) Pin `RS256` in the verify call, since the partner's signer picked an algorithm the API should never have accepted
- B) Rotate IdP A's signing key, since a token naming A as issuer can only verify if A's private key has leaked
- C) Verify each token only against the JWKS of the issuer its `iss` names, so a B key cannot verify a token claiming A
- D) Give the API a unique `aud` per issuer, since the shared `api` audience lets either provider's tokens through

### Answer

C

### Why

This is the OWASP cheat sheet's issuer-confusion case: the verifier looks up
the key across the union of both issuers' JWK Sets, so any trusted key
verifies a token whatever `iss` it claims. The partner controls B's signing
key and can write any `iss` and `aud` into a token it signs, so the claim
comparisons pass. The fix is to select the key from the set bound to the
validated `iss` (that issuer's `jwks_uri`), never from a union.

### Why not

- A) Pinning an algorithm constrains how a key is used, not which issuer's key is trusted; a B key used with the pinned algorithm still verifies.
- B) A's key was never used; the token verified under B's key, which the merged key set trusts.
- D) Whoever signs the token writes its `aud` too, so a per-issuer audience is set just as easily as `iss`.
