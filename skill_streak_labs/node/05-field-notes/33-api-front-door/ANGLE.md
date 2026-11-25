# The Front Door: API Gateways: Node.js angle

Shared notes: [NOTES.md](NOTES.md)

## Node.js angle
- Verify JWTs with an explicit algorithm allow-list, for example `jsonwebtoken` (v9) `jwt.verify(token, key, { algorithms: ['RS256'] })` or `jose`'s `jwtVerify` with `algorithms: ['RS256']`. Trusting the token's own `alg` header is the classic forgery bug.
- Express's `trust proxy` setting decides whether `req.ip` and `req.protocol` come from `X-Forwarded-*` headers; set it to the exact proxy hops, or clients can spoof their IP.
- A Node BFF behind the gateway is common; keep auth, rate limiting and routing at the gateway and let the BFF do aggregation only.
- Services behind the gateway must only accept traffic from it (network policy or mTLS); otherwise anyone can call them with forged identity headers, as the lab's direct call shows.

## Hands-on lab
`docker-compose.yml`: `nginx` (gateway), `auth` (Node JWT validator, `lab/auth.ts`), `orders` (Node service echoing the identity it sees, `lab/orders.ts`). Both are zero-dep and can run in a `node:22` image.

`lab/auth.ts` with `lab/jwt.ts`:
- `GET /validate` reads `Authorization: Bearer <jwt>`.
- Verifies HS256 with a shared secret via `createHmac` + `timingSafeEqual`, for the lab only. It allow-lists `alg: HS256` instead of trusting the header, and rejects tokens whose `exp` is missing or past. Production uses RS256/ES256 with JWKS, for example `jose` (v6): `jwtVerify(token, createRemoteJWKSet(url), { algorithms: ['RS256'], issuer, audience, requiredClaims: ['exp'], clockTolerance: 30 })`.
- Returns 200 with header `X-Auth-User: <sub>`, or 401.

`lab/orders.ts`: `GET /orders` returns `{"seen_user": req.headers['x-user-id']}`.

`lab/mint.ts`: `node lab/mint.ts --sub 42` prints a signed token; `--none` prints an `alg: none` token; `--ttl=-10` an expired one; `--noexp` a signed token with no `exp` claim.

`nginx.conf`:

```nginx
events {}
http {
  server {
    listen 80;
    location = /_auth {
      internal;
      proxy_pass http://auth:8080/validate;
      proxy_pass_request_body off;
      proxy_set_header Content-Length "";
      proxy_set_header Authorization $http_authorization;
    }
    location /orders {
      auth_request /_auth;
      auth_request_set $auth_user $upstream_http_x_auth_user;
      proxy_set_header X-User-Id $auth_user;   # overwrites any client-sent value
      proxy_pass http://orders:8080;
    }
  }
}
```

Tests:
1. `curl -i -H 'X-User-Id: 1' localhost:8089/orders` → `401` (no token).
2. `curl -H "Authorization: Bearer $(node lab/mint.ts --sub 42)" -H 'X-User-Id: 1' localhost:8089/orders` → `{"seen_user":"42"}`. The forged header is overwritten.
3. A token with `alg: none` → `401`.
4. A correctly signed token with no `exp` (`node lab/mint.ts --noexp`) → `401`.
5. Comment out `proxy_set_header X-User-Id` and repeat test 2 → `{"seen_user":"1"}`. Forgery works: this is the bug.
6. Latency tax: `hey -n 5000 -c 50` directly against `orders` versus through `nginx`. Record p50/p99 and compute the difference.

Checked without nginx (Node 22.22.3, macOS, 2026-10-27), auth on :18091 and orders on :18092: no token → 401; valid token → 200 with `X-Auth-User: 42`; `alg: none` → 401; expired → 401; no `exp` claim → 401; tampered signature → 401; `orders` called directly with a forged `X-User-Id: 1` → `{"seen_user":"1"}`. That last one is why only the gateway may set identity headers, and why `orders` must not be reachable around it.

## Notes on the shared text

- Require `exp` to be present. Many libraries only check it if it exists (`jose`'s `jwtVerify` needs `requiredClaims: ['exp']`), so a leaked token without one is valid forever.

## How to test your understanding here

2. Hands-on: put nginx in front of two Node services (`lab/auth.ts`, `lab/orders.ts`) with Docker Compose.
   - Use `auth_request` to an auth service that validates a JWT.
   - Add `proxy_set_header X-User-Id $auth_user` and clear any client-sent value.
   - `curl -H 'X-User-Id: 1'` with no token: expect `401`.
   - With a valid token: the service should see the gateway-set ID, not the forged one.
   - Measure added p50/p99 with `hey`.
