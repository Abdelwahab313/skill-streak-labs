# Choosing and Tuning Load Balancers: Node.js angle

Shared notes: [NOTES.md](NOTES.md)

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

## How to test your understanding here

2. Hands-on: `node lab/lb.ts` (runs now; measured round robin 33% slow / p99 ~510 ms vs least_conn 0.7% slow / p99 6-22 ms), then docker compose nginx (or HAProxy) in front of 3 Node backends where one sleeps 500ms per request. Load with `hey`. Compare `round_robin` vs `least_conn`. Expected: p99 much lower with least_conn. Then make /health query a Postgres you stop: all backends go unhealthy at once.
