# How Services Find Each Other: Node.js angle

Shared notes: [NOTES.md](NOTES.md)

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

## Classic traps interviewers probe

- Clients caching DNS forever (old JVMs with a security manager or `networkaddress.cache.ttl=-1`; in Node, keep-alive agents that hold sockets to old IPs, or a userland DNS cache with no TTL).

## How to test your understanding here

2. Hands-on: docker compose Consul + 2 Node services registering with TTL health checks. Kill one instance with `kill -9`: measure how long callers keep getting errors until TTL expiry. Then add SIGTERM handling that deregisters and drains for 5s: expect zero errors during a rolling restart under `hey` load.
