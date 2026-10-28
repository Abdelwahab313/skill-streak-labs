# How Services Find Each Other
_Field Note · Microservices, Infrastructure · ~22 min_

## Mental model

Service discovery answers one question: "right now, which healthy addresses serve `payments`?" The answer changes constantly as instances autoscale, deploy, crash and move. Something must keep a live list (the registry). Something must keep it honest (health checks). And callers must consume it quickly enough that they don't send traffic to dead addresses. A service mesh is what you get when you also move the per-call logic that every client needs (load balancing, retries, timeouts, mTLS, telemetry) out of each application into a proxy next to it, and drive all those proxies from one control plane.

```
                    control plane (Istio / Linkerd / Consul)
                    - watches registry (k8s Endpoints, Consul catalog)
                    - pushes config + certs (xDS)
                      /                         \
   +---------- pod A ----------+       +---------- pod B ----------+
   | app --localhost--> proxy  | mTLS  |  proxy --localhost--> app |
   |   (plain HTTP)    (Envoy) |=======|  (Envoy)                  |
   +---------------------------+       +---------------------------+
          data plane: retries, timeouts, LB, breaker, metrics, traces

  registry: payments -> [10.0.1.4:8080 healthy, 10.0.2.9:8080 healthy, 10.0.3.1:8080 DRAINING]
```

## Mechanics

1. **Registration.**
   - Self-registration: the service calls the registry on start and stop (Consul agent API, Eureka). Simple, but a crashed process can't deregister itself.
   - Platform registration: the orchestrator knows. Kubernetes adds a pod to a Service's EndpointSlice once its readiness probe passes and removes it when it fails or the pod terminates.
2. **Health.**
   - TTL / heartbeat: the instance must check in every N seconds or be marked critical. Detects crashed processes with up to TTL delay.
   - Active checks: the registry or agent probes `/health`. Liveness ("restart me") must be different from readiness ("send me traffic").
   - Health endpoints should check the process itself, not every downstream dependency, or one DB blip makes every instance unready at once.
3. **Consumption, client-side.** The client library watches the registry and load-balances itself (gRPC with xDS or DNS resolver + `round_robin`, Finagle, Eureka/Ribbon). One hop, smart balancing (least-request, zone-aware), but every language needs the library.
4. **Consumption, server-side.** The client calls a stable name or VIP; a load balancer behind it holds the instance list (Kubernetes ClusterIP via kube-proxy/iptables or IPVS, cloud LB). Simple clients, extra hop or kernel NAT, coarser balancing (connection-level for L4).
5. **DNS discovery.** Universal, but TTL caches delay changes, it can't carry weights or health, and some runtimes cache forever. The JVM's `networkaddress.cache.ttl` caches successful lookups forever only when a security manager is installed, and for an implementation-specific time otherwise (30 s in OpenJDK). JDK 24 permanently disabled the security manager (JEP 486), so current JDKs default to 30 s; old JVMs, and apps that set the property to `-1`, still cache forever. Long-lived HTTP/2 or gRPC connections ignore DNS changes entirely until reconnect, which is why gRPC needs `MaxConnectionAge` on the server side to rebalance.
6. **Graceful shutdown sequence.** On SIGTERM: fail readiness / deregister → wait for the change to propagate (endpoints update, proxies and LBs reconfigure, typically a few seconds) → stop accepting → drain in-flight requests with a deadline → exit. In Kubernetes the endpoint removal and SIGTERM happen concurrently, so a `preStop` sleep of a few seconds is the common workaround. Kubernetes has a native sleep action for this (`lifecycle.preStop.sleep.seconds`, enabled by default since 1.30), so the image doesn't need a `sleep` binary; keep `terminationGracePeriodSeconds` larger than the sleep plus the drain deadline.
7. **Mesh data plane.** A sidecar (Envoy, linkerd2-proxy) intercepts traffic via iptables. Or "ambient" / node-level proxies (Istio ambient: per-node ztunnel for L4/mTLS, optional waypoint proxies for L7) avoid one proxy per pod.
8. **Mesh features.**
   - mTLS with workload identity (SPIFFE IDs) and automatic cert rotation.
   - L7 load balancing per request (fixes gRPC connection pinning).
   - Retries, timeouts, outlier detection (ejecting bad hosts), circuit breaking.
   - Traffic splitting for canaries.
   - Uniform golden-signal metrics and trace spans.
   Note: apps must still propagate trace headers themselves.
9. **Costs.**
   - Each call passes through two proxies (client and server sidecar), which adds latency that grows with telemetry filters, mTLS and load, plus memory per pod. Istio publishes P90/P99 charts per release and warns that results depend on hardware, so measure on your own cluster; ambient mode replaces per-pod sidecars with a per-node `ztunnel`.
   - The control plane is critical infrastructure.
   - A bad config push affects every service at once.
   - Debugging gets an extra layer.

## Trade-offs

| Approach | Hops | Smart LB | Language burden | Ops burden | Fits |
|---|---|---|---|---|---|
| DNS only | 0 extra | No | None | Low | Few, stable services |
| Server-side LB / k8s Service | +1 (or kernel NAT) | Connection-level | None | Low | Most k8s apps |
| Client-side library | 0 extra | Yes, per request | High (per language) | Medium | One-language shops, gRPC |
| Sidecar mesh | +2 proxies | Yes, per request | None | High | Many services, polyglot, mTLS mandate |
| Ambient / node proxy mesh | +1–2 | L7 optional | None | Medium-high | Want mTLS without per-pod sidecars |

## Failure modes in production

- **5xx spike during every deploy** → pod gets SIGTERM and exits before LBs stop routing to it → readiness fails first, `preStop` sleep, drain in-flight, then exit.
- **One instance is hot, others idle (gRPC)** → long-lived HTTP/2 connections are pinned to the instances that existed at connect time → L7 balancing (mesh or client-side), server `MaxConnectionAge`.
- **Callers keep hitting a dead IP for minutes** → client caches DNS beyond TTL, or the TTL heartbeat window is long → respect TTLs, shorter health intervals, outlier ejection.
- **Retry storm melts a recovering service** → retries configured in the app and in the mesh (3 retries in each layer = 4 × 4 = up to 16 downstream calls per request) → retries in one layer only, with a budget.
- **Mesh-wide outage after a config change** → bad VirtualService or cert rotation failure pushed to every proxy → staged config rollout, validation in CI, alerts on control-plane push errors.
- **All instances marked unhealthy together** → health check calls the DB; DB blips → readiness checks the process only; handle dependency failure per request.

## Worked interview answer

*"We have 60 microservices on Kubernetes. Should we adopt a service mesh?"*

"Start from what problem we're solving. Kubernetes already gives basic discovery: Services, EndpointSlices and readiness probes. Callers hit a stable name and kube-proxy spreads connections.

A mesh earns its place when we need things that are painful to put in 60 codebases:
- mTLS everywhere with workload identity, for example because of a compliance requirement;
- per-request L7 balancing for gRPC, because connection pinning causes hot pods;
- consistent timeouts, retries and outlier detection;
- canary traffic splitting;
- uniform golden-signal metrics without touching every service.

At 60 services in several languages, at least two of those usually apply.

The costs are real. Sidecars add latency and memory to every pod. The control plane becomes critical. One bad config can break every route. Retries now exist in two places unless we're disciplined.

So my recommendation would be:
1. Fix graceful shutdown and readiness first, since that's most deploy-time errors regardless.
2. If mTLS or gRPC balancing is a real need, adopt the mesh incrementally, namespace by namespace, starting with mTLS in permissive mode.
3. Decide that retries live in the mesh only and remove them from app code.
4. Validate config in CI and roll it out staged.
5. If per-pod overhead is the worry, evaluate ambient mode.

If the main pain is just discovery, a mesh is overkill."

## Hands-on lab

`docker-compose.yml`:

```yaml
services:
  consul:
    image: hashicorp/consul:1.22
    command: agent -dev -client=0.0.0.0
    ports: ["8500:8500"]
  api1: { build: ./api, environment: [ID=api1, CONSUL=consul:8500], depends_on: [consul] }
  api2: { build: ./api, environment: [ID=api2, CONSUL=consul:8500], depends_on: [consul] }
```

`api/main.ts` (sketch; Node 22, zero deps: `node:http` plus global `fetch` to Consul's HTTP API):
- Register `{"Name":"api","ID":$ID,"Address":<container ip>,"Port":8080,"Check":{"TTL":"10s","DeregisterCriticalServiceAfter":"1m"}}` via `PUT /v1/agent/service/register`.
- Heartbeat `PUT /v1/agent/check/pass/service:$ID` every 3 s.
- On SIGTERM (`process.on('SIGTERM', ...)`): `PUT /v1/agent/service/deregister/$ID`, wait 5 s, then `server.close()` plus `server.closeIdleConnections()` (Node 18.2+) for keep-alive sockets, with a 10 s `process.exit` fallback.

Caller: loop every 50 ms; `GET /v1/health/service/api?passing` and pick a random instance; count errors per second.

Experiments:
1. `docker compose kill -s KILL api1`. Expect errors for up to ~10 s (the TTL) until Consul marks it critical.
2. `docker compose restart api1` (SIGTERM path) while running `hey -z 30s` through the caller. Expect zero errors.
3. Remove the deregister/sleep from the SIGTERM handler and repeat. Expect a burst of connection-refused errors.

## Node.js angle

- Node does not cache DNS: `http`, `https` and `fetch` resolve through `dns.lookup`, which calls `getaddrinfo` on the libuv threadpool (4 threads unless `UV_THREADPOOL_SIZE` is set) every time. Slow DNS can starve `fs` and `crypto` work that shares that pool.
- The stale-endpoint problem in Node is usually connection reuse: `http.Agent({ keepAlive: true })` and undici's pool behind `fetch` keep sockets to instances that have left discovery. Bound idle time and connection age.
- Graceful shutdown: on SIGTERM fail readiness, deregister, wait for the load balancer to notice, then `server.close()`. Start `node` directly in the container CMD (exec form, `CMD ["node", "server.js"]`). `npm start` puts npm and a shell between PID 1 and your process, and whether SIGTERM reaches `node` then depends on the npm version and shell; Node as PID 1 also needs its own SIGTERM handler, because the kernel applies no default action to PID 1.
- In a mesh, the sidecar owns retries and mTLS. Turn off duplicate retry logic in the Node HTTP client, or one call can turn into 4 × 4 = 16 attempts (3 retries in each layer).

## Further reading

- Kubernetes docs, "Service" and "Pod Lifecycle" (termination and probes): https://kubernetes.io/docs/concepts/services-networking/service/
- Envoy docs, architecture overview (xDS, outlier detection): https://www.envoyproxy.io/docs/envoy/latest/intro/arch_overview/arch_overview
- Istio docs, ambient mode overview: https://istio.io/latest/docs/ambient/overview/
- Consul docs, service discovery and health checks: https://developer.hashicorp.com/consul/docs
- Chris Richardson, microservices.io patterns: client-side and server-side discovery
