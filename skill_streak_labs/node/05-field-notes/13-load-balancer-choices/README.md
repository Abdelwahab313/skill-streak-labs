# Choosing and Tuning Load Balancers

Full notes: [NOTES.md](NOTES.md)

_Field Note · Infrastructure, Fundamentals · ~12 min_

## What it covers
Beyond "add a load balancer": which layer it operates at, which algorithm picks a backend, and how it decides a backend is healthy, which together decide whether it absorbs or hides an outage.

## Core ideas to own
- L4 (TCP/UDP, connection-level, fast, protocol-blind) vs L7 (HTTP-aware: path routing, retries, header-based, TLS termination).
- Algorithms: round robin, weighted, least connections, least outstanding requests, power of two choices, consistent hashing (affinity).
- Power of two random choices nearly matches least-loaded with no global state.
- Health checks: liveness (process not wedged) vs readiness (this instance can serve: started, warmed, not draining or overloaded). Readiness should not check shared dependencies: a check that hits the shared DB fails the whole fleet at once when the DB blips. A check so shallow it only proves the port is open keeps traffic flowing to a wedged instance.
- Passive health (outlier detection on 5xx/latency) complements active checks.
- Connection draining on deploy; slow start for new instances.
- Long-lived connections (gRPC, WebSocket) rebalance poorly at L4; use L7 or client-side balancing.

## Classic traps interviewers probe
- Health check that depends on a shared dependency → whole fleet marked down together.
- Round robin with heterogeneous request cost.
- gRPC HTTP/2 connection pinned to one backend behind an L4 LB.
- LB retries on non-idempotent requests.

## How to test your understanding here
1. Self-quiz:
   1. When choose L4 over L7?
   2. Why is least-connections better than round robin for variable-cost requests?
   3. What's the risk of a /health that queries the DB?
   4. Why do gRPC clients often do client-side load balancing?
   5. What is connection draining?
   <details><summary>Answers</summary>

   1. Non-HTTP protocols, max throughput/low latency, TLS passthrough.
   2. It routes away from backends busy with slow requests.
   3. A DB blip marks every instance unhealthy simultaneously → total outage.
   4. HTTP/2 multiplexes on one long-lived connection, so L4 LBs can't spread requests.
   5. Stop new requests to an instance and let in-flight ones finish before shutdown.
   </details>
2. Hands-on: `node lab/lb.ts` (runs now; measured round robin 33% slow / p99 ~510 ms vs least_conn 0.7% slow / p99 6-22 ms), then docker compose nginx (or HAProxy) in front of 3 Node backends where one sleeps 500ms per request. Load with `hey`. Compare `round_robin` vs `least_conn`. Expected: p99 much lower with least_conn. Then make /health query a Postgres you stop: all backends go unhealthy at once.

## Links to practice items
- Expose a liveness route for payments, Report build info on the health route (code review)
- Growing a Service: Up, Then Out, How Services Find Each Other
