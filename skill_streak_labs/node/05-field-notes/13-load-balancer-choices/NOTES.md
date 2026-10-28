# Choosing and Tuning Load Balancers

_Field Note · Infrastructure, Fundamentals · ~12 min_

## Mental model

A load balancer makes three decisions: **at which layer** it sees traffic (L4 connections or L7 requests), **which backend** gets the next unit of work (the algorithm), and **which backends are eligible** at all (health checking). Each decision has failure consequences. The wrong layer pins long-lived connections to one server. The wrong algorithm keeps sending work to a slow server. The wrong health check either keeps a dead server in rotation or removes every server at once. A good LB spreads load *and* contains failure; a bad one hides an outage until it's total.

```
               L4 (TCP/UDP flows)                     L7 (HTTP requests)
client ─TCP─> [LB: 5-tuple hash / conn count] ─> B1   client ─TLS─> [LB: terminate, parse, route] ─> B1
                 sees: IPs, ports                           sees: path, headers, cookies      ─> B2
                 balances: connections                      balances: requests, retries        ─> B3

algorithm on a slow B2 (500 ms) vs fast B1, B3 (10 ms):
  round robin    : B1 B2 B3 B1 B2 B3 ...  → 1/3 of requests slow, B2 queue grows
  least outstanding: B2 holds its in-flight work → new work avoids B2
  power-of-two choices: pick 2 random, send to the one with fewer in-flight
```

## Mechanics

**Layers.**
- *L4* (AWS NLB, IPVS, Maglev): forwards packets/flows by 5-tuple. Very high throughput, low latency, preserves client IP (or uses PROXY protocol), protocol-agnostic. Can't see requests, so one HTTP/2 or gRPC connection carrying thousands of requests goes to one backend.
- *L7* (Envoy, NGINX, HAProxy, AWS ALB): terminates the connection, parses HTTP, routes by host/path/header, can retry idempotent requests, rewrite headers, rate-limit, and balance *per request*, including per HTTP/2 stream. Costs CPU and a proxy hop, and it's where TLS certificates live.
- *Global/DNS* (GeoDNS, anycast): picks a region or POP; coarse, and cached by clients for the TTL.
- *Client-side* (gRPC with xDS, service mesh sidecar): the client holds the backend list and balances itself. No extra hop, needs service discovery.

**Algorithms.**
- *Round robin / weighted round robin:* simple, fair when backends are identical and requests are uniform. Ignores current load.
- *Least connections / least outstanding requests:* sends to the backend with the fewest in-flight requests. Adapts to slow backends and heterogeneous requests. Needs accurate in-flight counts, which only one LB instance sees locally.
- *Power of two random choices (P2C):* pick two backends at random, choose the less loaded. Nearly as good as global least-loaded, without coordination and without herding (many LBs piling on the one least-loaded backend). Envoy's `LEAST_REQUEST` policy does exactly this when host weights are equal: it samples `choice_count` hosts (default 2) and picks the one with the fewest active requests.
- *Consistent hashing / ring hash / Maglev:* the same key (user id, cache key) goes to the same backend; minimal remapping when the backend set changes. Used for cache locality and sticky sessions. Risk: hot keys overload one backend; bounded-load variants cap any backend at e.g. 1.25× the average.
- *Latency-aware (EWMA):* weight by observed response time (Finagle, Linkerd). Good with heterogeneous hardware; can oscillate.

**Health checking.**
- *Active:* the LB probes `/health` every N seconds; a backend is removed after K failures and restored after M successes.
- *Passive / outlier detection:* the LB watches real traffic and ejects a backend after consecutive 5xx or high latency, for an ejection period, with a cap on the ejected percentage (Envoy's `max_ejection_percent`) so it never ejects everyone.
- *Liveness vs readiness:* liveness means "restart me if this fails" (process wedged). Readiness means "don't send me traffic" (warming up, draining, overloaded). Readiness should reflect this instance's ability to serve, not the health of shared dependencies. A readiness check that queries the shared DB removes *all* instances when the DB blips, turning a partial degradation into a full outage.
- *Panic threshold:* if too many backends look unhealthy, the LB ignores health and spreads across all of them (Envoy's `healthy_panic_threshold`, default 50%), assuming the health check is lying.

**Connection draining and slow start.** On deploy, mark the instance not-ready, let in-flight requests finish (drain timeout), then stop it. New instances get a slow-start ramp so a cold JIT or cache isn't flooded.

**Stickiness.** Session affinity via cookie or hash. It makes stateful servers work, but load becomes uneven and failure loses those sessions. Prefer stateless backends.

## Trade-offs

| Algorithm | Adapts to slow backend | Coordination needed | Cache locality | Complexity |
|---|---|---|---|---|
| Round robin | No | None | No | Lowest |
| Weighted RR | Static only | Config | No | Low |
| Least outstanding | Yes | Local counts | No | Low |
| P2C least request | Yes | None (randomised) | No | Low |
| Consistent / ring hash | No (unless bounded load) | Shared ring | Yes | Medium |
| EWMA latency | Yes | Local stats | No | Medium |

| Layer | Per-request balancing | TLS termination | Throughput | Notes |
|---|---|---|---|---|
| L4 | No | No (passthrough) | Highest | Pins HTTP/2 and gRPC connections |
| L7 | Yes | Yes | High | Retries, routing, observability |
| Client-side | Yes | n/a | No extra hop | Needs discovery and a smart client |

## Failure modes in production

- **Symptom:** one gRPC server at 95% CPU, the rest idle. **Cause:** an L4 balancer with long-lived HTTP/2 connections. **Fix:** L7 or client-side per-request balancing; set a max connection age so clients reconnect and rebalance.
- **Symptom:** p99 at 500 ms though only one of 10 backends is degraded. **Cause:** round robin keeps sending 10% of traffic to the slow one. **Fix:** least-outstanding or P2C, plus outlier detection.
- **Symptom:** a 30-second DB failover becomes a 10-minute total outage. **Cause:** readiness checks query the DB, so every backend is removed; recovery waits for health intervals × thresholds. **Fix:** readiness checks local state only; degrade gracefully; panic threshold.
- **Symptom:** errors during every deploy. **Cause:** instances killed with in-flight requests; no draining; the LB still routes to terminating pods. **Fix:** preStop delay, drain timeout, readiness flips first.
- **Symptom:** a cache tier's hit rate collapses after scaling from 10 to 11 nodes. **Cause:** modulo hashing remapped almost every key. **Fix:** consistent hashing (ring/Maglev).
- **Symptom:** a retried POST creates two orders. **Cause:** the L7 LB retries on upstream reset for non-idempotent methods. **Fix:** restrict retries to idempotent methods or requests with an idempotency key.

## Worked interview answer

*Prompt: "You put a load balancer in front of the service. Which algorithm and what health checks?"*

"Starting with the layer: for HTTP APIs I'd use an L7 balancer like Envoy or an ALB, because it balances per request, which matters with HTTP/2 or gRPC where an L4 balancer would pin a whole connection to one backend. It also gives routing, TLS termination and metrics.

For the algorithm I'd use least outstanding requests, implemented as power-of-two-choices: pick two backends at random and send to the one with fewer in-flight requests. It adapts automatically when one backend gets slow, since its in-flight count rises and it gets less traffic. Unlike strict least-connections it doesn't make several LB instances herd onto the same backend. Round robin is fine only if backends and requests are uniform. If the backends hold a cache, I'd use consistent hashing with bounded load for locality.

For health I'd combine an active readiness probe that checks only this instance (is it started, is it draining, is its local queue saturated) with passive outlier detection that ejects a backend after consecutive 5xx, capped so we never eject more than about a third. I would deliberately *not* check the shared database in readiness, because a DB blip would remove every backend at once. And I'd keep a panic mode so that if most backends look unhealthy, the LB spreads across all of them.

Finally, operations: connection draining on deploys, slow start for new instances, and retries at the LB only for idempotent requests."

## Hands-on lab

**Part A — runnable now, zero dependencies:** [`lab/lb.ts`](lab/lb.ts) starts three real `node:http` backends (0 ms, 0 ms, 500 ms per request) and sends 1,500 requests at concurrency 30 through a client-side balancer, first round robin, then least connections.

```bash
node lab/lb.ts
```

Measured output (Node v22.22.3, 2026-10-28; least_conn p99 moved between 6 and 22 ms across runs):

```
round_robin sent=[500,500,500] slow=33.3% p50=1ms p90=502ms p99=510ms 175 req/s
least_conn  sent=[745,745,10] slow=0.7% p50=1ms p90=1ms p99=15ms 2962 req/s
```

Round robin keeps feeding the slow backend its third, so a third of users wait 500 ms and those requests hog the concurrency slots (throughput collapses to 175 req/s). Least connections sees the slow backend's in-flight count stay high and sends it almost nothing. Two caveats the lab exposes: (1) the tie-break (`indexOf(min)` picks the first) skews load toward backend 0, which real balancers avoid with random tie-breaks or power-of-two-choices; (2) with real network latency the fast backends also hold connections, so the slow one gets more than 10 requests — p99 can still show 500 ms in production.

**Part B — real NGINX in front (needs Docker; not run here).** `docker-compose.yml`: three copies of a tiny Node backend (`SLOW_MS` env: 0, 0, 500) plus NGINX.

```nginx
# nginx.conf
events {}
http {
  upstream app {
    # round robin first; then uncomment least_conn and reload
    # least_conn;
    server b1:8080; server b2:8080; server b3:8080;
  }
  server { listen 80; location / { proxy_pass http://app; } }
}
```

```ts
// backend.ts — sleeps SLOW_MS then replies with its hostname (image: node:22, CMD node backend.ts)
import http from 'node:http';
import { hostname } from 'node:os';
import { setTimeout as sleep } from 'node:timers/promises';

const ms = Number(process.env.SLOW_MS ?? 0);
http
  .createServer(async (_req, res) => {
    if (ms) await sleep(ms);
    res.end(`${hostname()}\n`);
  })
  .listen(8080);
```

```bash
docker compose up -d
hey -z 30s -c 30 http://localhost:8081/      # round robin: p99 ≈ 500ms+, roughly 1/3 of requests slow
# enable least_conn; docker compose exec nginx nginx -s reload
hey -z 30s -c 30 http://localhost:8081/      # least_conn: fraction of slow requests drops sharply; p90 falls
```

Then add a `/health` that queries a Postgres container, configure active checks (HAProxy `option httpchk`), and stop Postgres: every backend goes down together.

Node-specific: a "slow backend" in Node is often one blocked event loop (a sync JSON.parse of a 50 MB body, a `bcrypt` sync call). It still accepts TCP connections (the kernel completes the handshake), so TCP health checks pass while every request on it stalls; an HTTP health check served by the same event loop catches it.

## Node.js angle

- Set `server.keepAliveTimeout` (5 s by default) above the load balancer's idle timeout, or the LB reuses sockets Node already closed: intermittent 502s that look random.
- A blocked event loop still completes TCP handshakes (the kernel does it), so TCP health checks pass while every request hangs; health-check over HTTP on the same event loop, with a short timeout.
- `node:cluster` on every platform except Windows has the primary accept connections and hand them out round-robin (`cluster.schedulingPolicy = SCHED_RR`, the default); long-lived WebSockets don't rebalance after scale-out, so new instances sit idle until clients reconnect.
- Least-connections helps exactly when one instance is slow (GC, a sync hot path); the lab shows the slow share dropping from 33% to under 1%.

## Further reading

- Envoy docs, "Load balancing" architecture overview (supported LB types, outlier detection, panic threshold): https://www.envoyproxy.io/docs/envoy/latest/intro/arch_overview/upstream/load_balancing/load_balancing
- Mitzenmacher, "The Power of Two Choices in Randomized Load Balancing" (2001).
- Eisenbud et al., "Maglev: A Fast and Reliable Software Network Load Balancer" (NSDI 2016).
- Mirrokni, Thorup, Zadimoghaddam, "Consistent Hashing with Bounded Loads" (2016).
- AWS Builders' Library, "Implementing health checks".
