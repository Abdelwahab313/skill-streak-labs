# The Front Door: API Gateways

Full notes: [NOTES.md](NOTES.md)

_Field Note · Microservices, Infrastructure · ~26 min_

## What it covers
Once you have more than a couple of services, each one needs auth, rate limiting and routing. A gateway is the choice to build those once, at the edge, instead of five times inconsistently.

## Core ideas to own
- Edge concerns:
  - TLS termination, routing, authentication (token validation), coarse authorization.
  - Rate limits, request size limits, CORS.
  - Request IDs and the root trace span.
  - Canary and weighted routing.
- Keep business logic out. The gateway is shared and on the hot path, so its blast radius and latency affect everything behind it.
- BFF (backend-for-frontend): one gateway or aggregation layer per client type. Aggregation must handle partial failures (return partial data with an explicit marker).
- Identity propagation:
  - Validate the JWT at the edge, with JWKS cached and rotation handled.
  - Forward identity as a signed internal token or a trusted header.
  - Strip any client-supplied copy of internal identity headers.
- Timeout and retry config must fit inside each route's latency budget. Never auto-retry non-idempotent requests.
- Gateway (north-south) vs service mesh (east-west): they complement each other.
- Operate it as critical infra: horizontal, HA, config as code, staged config rollouts.

## Classic traps interviewers probe
- Trusting `X-User-Id` sent by the client.
- The gateway slowly becoming a monolith full of business rules.
- Buffering large uploads in gateway memory.
- Gateway retries combined with service retries amplifying load.
- One bad config push takes down every route.

## How to test your understanding here
1. Self-quiz
   1. What belongs in the gateway, and what doesn't?
   2. How do downstream services trust the identity the gateway forwards?
   3. When would you add a BFF?
   4. Gateway vs service mesh?
   5. How do you roll out a gateway config change safely?
   <details><summary>Answers</summary>

   1. In: cross-cutting edge concerns (auth, limits, routing, TLS, observability). Out: domain logic and data transforms tied to one service.
   2. The gateway strips inbound identity headers and injects a signed internal token or header. The network allows only the gateway to reach services, or services verify the signature.
   3. When clients (mobile vs web vs partner) need different shapes, aggregation or caching, and one generic API forces chattiness.
   4. Gateway: client-to-system traffic at the edge. Mesh: service-to-service traffic (mTLS, retries, discovery) via sidecars or ambient proxies.
   5. Validate in CI, canary to a few gateway instances, watch error rates, auto-rollback.
   </details>
2. Hands-on: put nginx in front of two Node services (`lab/auth.ts`, `lab/orders.ts`) with Docker Compose.
   - Use `auth_request` to an auth service that validates a JWT.
   - Add `proxy_set_header X-User-Id $auth_user` and clear any client-sent value.
   - `curl -H 'X-User-Id: 1'` with no token: expect `401`.
   - With a valid token: the service should see the gateway-set ID, not the forged one.
   - Measure added p50/p99 with `hey`.

## Links to practice items
- Review Room: Authenticate mobile clients with bearer tokens; Delegate login lookups to the identity service; Ship version two of the orders listing
- Incident Drills: Tokens Nobody Signed
- Blueprints: Gateway Throttling Service
- Field Notes: How Services Find Each Other (20)
