# The Front Door: API Gateways
_Field Note · Microservices, Infrastructure · ~26 min_

## Mental model

An API gateway is the single front door for north-south traffic, from clients into your system. It exists to do the cross-cutting jobs every service would otherwise reimplement slightly differently:
- terminate TLS;
- authenticate the caller;
- enforce coarse authorization and rate limits;
- route to the right backend;
- add request IDs and the root trace;
- shift traffic for canaries.

Because every request passes through it, it's also the system's biggest shared blast radius and a latency tax on every call. A good gateway is therefore boring: stateless, horizontally scaled, configured as code, free of business logic, and changed with staged rollouts. Anything domain-specific belongs behind it, in services or in per-client BFFs.

```
 mobile ─┐                ┌──────────────── API gateway (N replicas, stateless) ────────────────┐
 web    ─┼─ TLS ─▶ [LB] ─▶│ strip X-User-*  → verify JWT (cached JWKS) → rate limit → route     │
 partner ┘                │ add X-Request-Id, traceparent, X-Internal-Identity (signed)          │
                          └──────┬───────────────────┬─────────────────────┬──────────────────────┘
                                 ▼                   ▼                     ▼
                            [mobile BFF]        [orders svc]          [catalog svc]
                          aggregates 4 calls,                       (mesh handles east-west:
                          partial-failure aware                       mTLS, retries, LB)
```

## Mechanics

1. **What belongs in the gateway.**
   - TLS termination and certificates.
   - Routing by host/path/header/version.
   - Request size and timeout limits.
   - Authentication: validate JWT signature, issuer, audience and expiry; or API keys; or mTLS for partners.
   - Coarse authorization (scope `orders:read` required for `/orders`).
   - Rate limits and quotas.
   - CORS.
   - Request ID and the root span (W3C `traceparent`).
   - Access logs.
   - Canary / weighted routing.
   - Optionally response caching for public GETs, and request/response compression.
   - In front of it, usually at the CDN edge: a WAF (managed rules for injection and known CVE payloads, IP reputation, rate-based rules) and bot management (challenges, fingerprinting, credential-stuffing detection on login routes). Blocking abuse there keeps it off the gateway's CPU and out of the rate-limit budget of real clients.
2. **What doesn't.** Domain rules ("users in Germany can't order X"), data transformations specific to one service, orchestration of business workflows, and fine-grained authorization on resources (can user 7 read order 42?). That last one needs domain data, so it lives in the service.
3. **JWT validation at the edge.**
   - Fetch the identity provider's JWKS, cache it keyed by `kid`, and refresh on an unknown `kid` (with rate limiting) to handle key rotation.
   - Pin allowed algorithms (`RS256`/`ES256`). Never accept `alg: none` and never let the token choose HMAC with a public key.
   - Check `exp` and `nbf` with small clock-skew leeway, and check `iss` and `aud`.
   - Require `exp` to be present. Many libraries only check it if it exists (`jose`'s `jwtVerify` needs `requiredClaims: ['exp']`), so a leaked token without one is valid forever.
   - Reject quickly and cheaply.
4. **Identity propagation.**
   - The gateway **removes** any client-supplied internal identity headers (`X-User-Id`, `X-Tenant-Id`, `X-Internal-*`).
   - It then injects either:
     - verified claims as headers, trusted only because the network guarantees services are reachable only through the gateway (mesh mTLS + authorization policy); or
     - a short-lived signed internal token (the gateway re-mints a JWT with internal audience) that services verify.
   - The second option survives network-policy mistakes.
5. **BFF (backend for frontend).**
   - One aggregation layer per client type (mobile, web, partner), owned by the team that owns that client.
   - Shapes responses for the client, aggregates several backend calls, caches.
   - Must handle partial failure: return available sections with explicit markers, with per-call timeouts inside the overall deadline.
   - Avoid one giant "generic BFF" that becomes a monolith.
6. **Timeouts and retries.**
   - Every route has an upstream timeout under the client's expectation.
   - Retries at the gateway only for idempotent methods (`GET`, `PUT` with care) and connection failures before the request was sent. Never automatically retry `POST /charges`.
   - If services or the mesh retry too, pick one layer.
7. **Large payloads.** Stream request bodies to the upstream instead of buffering whole uploads in gateway memory, or bypass the gateway with pre-signed object-storage URLs. Enforce max body size.
8. **Versioning and routing.** Path (`/v2/...`) or header-based routing. Route a percentage of traffic to a new version (canary). Shadow traffic (mirror requests, discard responses) to test new backends.
9. **Gateway vs mesh vs load balancer.**
   - L4/L7 LB: spreads traffic.
   - Gateway: edge concerns for external clients.
   - Mesh: service-to-service mTLS, retries, discovery.
   - They stack: LB → gateway → (mesh) → services. Envoy can play gateway and mesh roles, managed through different control planes or the Kubernetes Gateway API.
10. **Operating it.**
    - Stateless replicas behind an LB, autoscaled on CPU and connections.
    - Config in git, validated in CI (schema plus a test suite of requests).
    - Staged rollout: canary gateway replicas first, automatic rollback on error-rate increase.
    - The gateway's own SLO is stricter than any backend's.
    - Products: Kong, Envoy Gateway, NGINX, AWS API Gateway, Apigee, Traefik.

## Trade-offs

| Choice | Option A | Option B | Consider |
|---|---|---|---|
| Identity to services | Trusted headers + network policy | Signed internal token | B is defence in depth; A is simpler, and fragile if a service is ever exposed |
| Aggregation | In gateway | BFF per client | Gateway aggregation turns into a monolith; BFF keeps ownership with the client team |
| Gateway type | Managed (AWS API GW, Apigee) | Self-hosted (Envoy, Kong) | Managed: less ops, per-request cost, limits. Self-hosted: control, ops burden |
| Retries | At gateway | At service/mesh | One layer only; never non-idempotent |
| Authorization | Coarse at gateway | Fine-grained in service | Both: gateway checks scopes; service checks resource ownership |
| Config deploy | All replicas at once | Canary replicas + auto-rollback | Always B for anything shared |

## Failure modes in production

- **Anyone can act as any user** → services trust `X-User-Id`, gateway doesn't strip client-sent copies → strip inbound identity headers; signed internal identity.
- **Every route 5xx for 12 minutes** → one bad routing config deployed to all gateway replicas → validation in CI, canary, automatic rollback.
- **Gateway pods OOM during video uploads** → request bodies buffered in memory → streaming proxying, body size limits, pre-signed upload URLs.
- **Login outage after key rotation** → JWKS cached forever; new `kid` unknown → refresh on unknown `kid`, overlap old and new keys at the identity provider.
- **Duplicate orders** → gateway retried `POST` on upstream timeout → retry policy restricted to idempotent methods / idempotency keys.
- **Gateway is a 40k-line monolith** → business rules added "just this once" → ownership rules; push logic to services and BFFs.
- **p99 +40 ms** → synchronous auth introspection call per request → local JWT verification; cache introspection results with short TTL.

## Worked interview answer

*"We're splitting a monolith into services. Design the API gateway layer."*

"The gateway's job is the edge concerns that every service would otherwise duplicate, and nothing else.

On each request it:
1. terminates TLS;
2. assigns a request ID and starts the trace;
3. strips any client-sent internal headers;
4. authenticates;
5. applies per-client rate limits;
6. routes by path to the service.

For end-user JWTs it verifies the signature locally against cached JWKS, with refresh on unknown key IDs so rotation doesn't cause an outage, and checks issuer, audience and expiry. API-key partners get their own route group.

It checks coarse scopes like `orders:write`. Whether this user may touch this order stays in the orders service, which owns that data.

Services get identity as a short-lived signed internal token rather than a bare header, so a misconfigured network path can't be used to forge users.

For clients, the web and mobile teams each own a BFF behind the gateway that aggregates calls with per-call timeouts and returns partial data with explicit markers. That keeps aggregation logic out of the shared gateway.

Operationally: stateless replicas autoscaled behind the load balancer; route config in git with a CI test suite of sample requests; canary rollout of config with automatic rollback, since a bad push would otherwise take down every route. Retries only on idempotent methods. Uploads go straight to object storage via pre-signed URLs.

I'd also measure the gateway's added latency at p99 and treat it as a budget."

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

## Node.js angle

- Verify JWTs with an explicit algorithm allow-list, for example `jsonwebtoken` (v9) `jwt.verify(token, key, { algorithms: ['RS256'] })` or `jose`'s `jwtVerify` with `algorithms: ['RS256']`. Trusting the token's own `alg` header is the classic forgery bug.
- Express's `trust proxy` setting decides whether `req.ip` and `req.protocol` come from `X-Forwarded-*` headers; set it to the exact proxy hops, or clients can spoof their IP.
- A Node BFF behind the gateway is common; keep auth, rate limiting and routing at the gateway and let the BFF do aggregation only.
- Services behind the gateway must only accept traffic from it (network policy or mTLS); otherwise anyone can call them with forged identity headers, as the lab's direct call shows.

## Further reading

- Kubernetes Gateway API docs: https://gateway-api.sigs.k8s.io/
- Envoy docs, JWT authentication filter: https://www.envoyproxy.io/docs/envoy/latest/configuration/http/http_filters/jwt_authn_filter
- nginx docs, `ngx_http_auth_request_module`: https://nginx.org/en/docs/http/ngx_http_auth_request_module.html
- Sam Newman, "Backends For Frontends" pattern article and *Building Microservices* (2nd ed.)
- RFC 8725, JSON Web Token Best Current Practices: https://www.rfc-editor.org/rfc/rfc8725
