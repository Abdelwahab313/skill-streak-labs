# How Services Find Each Other

Full notes: [NOTES.md](NOTES.md)

_Field Note · Microservices, Infrastructure · ~22 min_

## What it covers
Hardcoded IPs break once a backend is 40 autoscaled instances. Discovery is how a service finds another; a mesh is what you get when every service needs the same discovery, retry and security logic.

## Core ideas to own
- Registry holds healthy instances (Consul, etcd, Kubernetes Endpoints). Registration by self, sidecar, or the platform.
- Client-side discovery: client queries registry and load-balances (gRPC xDS, Eureka). Server-side: client hits a stable LB/VIP (Kubernetes Service, ALB).
- DNS-based discovery is simple but TTL caching delays failover and DNS can't express weights/health well.
- Health: TTL heartbeats or active checks; deregister on shutdown before stopping.
- Mesh = sidecar proxies (Envoy) + control plane (Istio, Linkerd): mTLS, retries, timeouts, circuit breaking, traffic splitting, telemetry, without app code.
- Cost: extra hop latency, memory per pod, operational complexity, config errors affect everything.
- Retries configured in both app and mesh multiply.

## Classic traps interviewers probe
- Clients caching DNS forever (old JVMs with a security manager or `networkaddress.cache.ttl=-1`; in Node, keep-alive agents that hold sockets to old IPs, or a userland DNS cache with no TTL).
- Shutdown order: process exits before deregistration → errors during deploys.
- Assuming a mesh fixes non-idempotent retries.
- Adopting a mesh for 5 services.

## How to test your understanding here
1. Self-quiz:
   1. Client-side vs server-side discovery trade-off?
   2. Why is DNS a weak discovery mechanism?
   3. What does a mesh give you beyond discovery?
   4. Correct graceful shutdown sequence?
   5. When is a mesh overkill?
   <details><summary>Answers</summary>

   1. Client-side: fewer hops, smarter balancing, but every client needs the library. Server-side: simple clients, extra hop/LB.
   2. TTL caching, no health/weights, clients that ignore TTL.
   3. mTLS identity, retries/timeouts, traffic shifting, uniform telemetry.
   4. Fail readiness / deregister → wait for propagation → drain in-flight → exit.
   5. Few services, one language with a shared library, small team.
   </details>
2. Hands-on: docker compose Consul + 2 Node services registering with TTL health checks. Kill one instance with `kill -9`: measure how long callers keep getting errors until TTL expiry. Then add SIGTERM handling that deregisters and drains for 5s: expect zero errors during a rolling restart under `hey` load.

## Links to practice items
- Choosing and Tuning Load Balancers, The Front Door: API Gateways
- Workers That Outlive the Pool (bug hunt)
