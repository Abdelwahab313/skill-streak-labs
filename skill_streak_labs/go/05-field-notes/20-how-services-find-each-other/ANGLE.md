# How Services Find Each Other: Go angle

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

`api/main.go` (sketch):
- Register `{"Name":"api","ID":$ID,"Address":<container ip>,"Port":8080,"Check":{"TTL":"10s","DeregisterCriticalServiceAfter":"1m"}}` via `PUT /v1/agent/service/register`.
- Heartbeat `PUT /v1/agent/check/pass/service:$ID` every 3 s.
- On SIGTERM: `PUT /v1/agent/service/deregister/$ID`, sleep 5 s, then `srv.Shutdown(ctx)` with a 10 s deadline.

Caller: loop every 50 ms; `GET /v1/health/service/api?passing` and pick a random instance; count errors per second.

Experiments:
1. `docker compose kill -s KILL api1`. Expect errors for up to ~10 s (the TTL) until Consul marks it critical.
2. `docker compose restart api1` (SIGTERM path) while running `hey -z 30s` through the caller. Expect zero errors.
3. Remove the deregister/sleep from the SIGTERM handler and repeat. Expect a burst of connection-refused errors.

## Classic traps interviewers probe

- Clients caching DNS forever (old JVMs with a security manager or `networkaddress.cache.ttl=-1`, some Go setups with custom resolvers).

## How to test your understanding here

2. Hands-on: docker compose Consul + 2 Go services registering with TTL health checks. Kill one instance with `kill -9`: measure how long callers keep getting errors until TTL expiry. Then add SIGTERM handling that deregisters and drains for 5s: expect zero errors during a rolling restart under `hey` load.
