# The Front Door: API Gateways: Go angle

Shared notes: [NOTES.md](NOTES.md)

## Hands-on lab
`docker-compose.yml`: `nginx` (gateway), `auth` (Go JWT validator), `orders` (Go service echoing the identity it sees). Put the three Go programs in their own scratch module (`go mod init gwlab`, then `go get github.com/golang-jwt/jwt/v5`); the labs module is stdlib only.

`auth/main.go`:
- `GET /validate` reads `Authorization: Bearer <jwt>`.
- Verifies HS256 with a shared secret, for the lab only; production uses RS256/ES256 with JWKS. Use `github.com/golang-jwt/jwt/v5` (v5.3) with `jwt.WithValidMethods([]string{"HS256"})`, `jwt.WithExpirationRequired()`, `jwt.WithIssuer("lab-auth")`, `jwt.WithAudience("lab-api")` and `jwt.WithLeeway(30*time.Second)`.
- Returns 200 with header `X-Auth-User: <sub>`, or 401.

`mint/main.go`: a CLI that prints a test token signed with the same secret.
- Flags: `-sub` (default `42`), `-ttl` (default `15m`), `-noexp` (omit the `exp` claim), `-alg none` (emit an unsigned `alg: none` token).
- Claims: `sub`, `iss: lab-auth`, `aud: lab-api`, `iat`, and `exp = now + ttl` unless `-noexp`.
- Core: `jwt.NewWithClaims(jwt.SigningMethodHS256, claims).SignedString(secret)`; for `-alg none`, `jwt.NewWithClaims(jwt.SigningMethodNone, claims).SignedString(jwt.UnsafeAllowNoneSignatureType)`.

`orders/main.go`: `GET /orders` returns `{"seen_user": r.Header.Get("X-User-Id")}`.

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
2. `curl -H "Authorization: Bearer $(go run ./mint -sub 42)" -H 'X-User-Id: 1' localhost:8089/orders` → `{"seen_user":"42"}`. The forged header is overwritten.
3. A token with `alg: none` (`go run ./mint -alg none`) → `401`.
4. A correctly signed token with no `exp` (`go run ./mint -noexp`) → `401`. Drop `WithExpirationRequired()` and it returns 200: that token never expires.
5. Comment out `proxy_set_header X-User-Id` and repeat test 2 → `{"seen_user":"1"}`. Forgery works: this is the bug.
6. Latency tax: `hey -n 5000 -c 50` directly against `orders` versus through `nginx`. Record p50/p99 and compute the difference.

## Notes on the shared text

- Require `exp` to be present. Many libraries only check it if it exists: golang-jwt v5 accepts a token with no `exp` unless you pass `jwt.WithExpirationRequired()`, so a leaked token without one is valid forever.

## How to test your understanding here

2. Hands-on: put nginx in front of two Go services with Docker Compose.
   - Use `auth_request` to an auth service that validates a JWT.
   - Add `proxy_set_header X-User-Id $auth_user` and clear any client-sent value.
   - `curl -H 'X-User-Id: 1'` with no token: expect `401`.
   - With a valid token: the service should see the gateway-set ID, not the forged one.
   - Measure added p50/p99 with `hey`.
