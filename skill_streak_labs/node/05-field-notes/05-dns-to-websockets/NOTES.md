# From DNS to WebSockets

_Field Note · Fundamentals, Realtime · ~12 min_

## Mental model

A request is a stack of handshakes and hops, each adding latency and its own failure modes: DNS resolves a name, TCP (or QUIC) sets up a connection, TLS negotiates keys, HTTP carries the request, and a load balancer usually terminates some of those layers in the middle. Round trips dominate latency, so connection reuse and fewer hops matter more than bandwidth. For server-to-client push, four options trade simplicity for efficiency: polling, long polling, Server-Sent Events, and WebSockets. At a million clients the cost becomes "how many open connections can each box hold, and what happens when they all reconnect at once."

```
client                        LB (L7)                       service
  | DNS lookup (cached/TTL)    |                              |
  |--- TCP SYN/SYN-ACK/ACK --->|   1 RTT                      |
  |--- TLS 1.3 handshake ----->|   1 RTT (0-RTT on resume)    |
  |--- HTTP request ---------->|--- pooled keep-alive conn -->|
  |<-- response ---------------|<-----------------------------|
  cold (after DNS): 2 RTT before the request leaves, 3 RTT until the
  first response byte; warm keep-alive: 1 RTT

push options:  poll   [req]..[req]..[req]           cost: empty responses
               long   [req.......resp][req....      cost: held request per client
               SSE    [req]====events====>          one-way, HTTP, auto-reconnect
               WS     [upgrade]<===frames===>       two-way, own framing, stateful
```

## Mechanics

**DNS.** A resolver walks root → TLD → authoritative servers and caches each answer for its TTL. Short TTLs (30-60 s) enable fast failover but add lookups; clients and runtimes sometimes cache beyond the TTL (the JVM historically, connection pools that never re-resolve). DNS-based load balancing is coarse: it can't see instance health in real time.

**TCP.** The three-way handshake costs 1 RTT. Slow start means a new connection sends only an initial congestion window (10 segments, about 14 KB, the Linux default since 2.6.39, per RFC 6928) before waiting for ACKs, so short-lived connections never reach full speed. Head-of-line blocking: one lost packet stalls everything behind it on that connection. `TIME_WAIT` lingers on the side that closes first (the RFC says 2×MSL; Linux uses a fixed 60 s), so a client opening many short connections can exhaust ephemeral ports.

**TLS 1.3.** One round trip for a full handshake (TLS 1.2 needed two), and 0-RTT resumption (early data is replayable, so only for idempotent requests). Terminating TLS at the LB centralises certificates but means LB→service traffic is plaintext unless you re-encrypt (mTLS in a mesh).

**HTTP versions.** HTTP/1.1: one in-flight request per connection, so browsers open about 6 per host. HTTP/2: multiplexes many streams over one TCP connection and compresses headers, but still suffers TCP-level head-of-line blocking. HTTP/3 runs over QUIC (UDP) with per-stream loss recovery, 1-RTT setup combined with TLS, and connection migration across network changes.

**Load balancers.** L4 forwards TCP/UDP flows (fast, no visibility into requests). L7 parses HTTP: path routing, retries, header injection, TLS termination. With HTTP/2 or gRPC, an L4 balancer pins a long-lived connection to one backend, so load stays skewed; you need L7 or client-side balancing per request.

**Server push options.**
- *Short polling:* simple and stateless, but wasteful. Latency is up to the poll interval; most responses are empty.
- *Long polling:* the server holds the request until data or timeout (about 30 s). Near-real-time with plain HTTP, but each waiting client holds a request slot, and there's a reconnect after every message.
- *SSE (EventSource):* one long HTTP response streaming `data:` lines. One-way server→client, built-in reconnect with `Last-Event-ID`, works through most proxies. Over HTTP/1.1, browsers limit it to about 6 connections per domain; HTTP/2 lifts that.
- *WebSocket:* upgrade from HTTP, then full-duplex frames. Lowest overhead for chatty two-way traffic, but stateful: the LB must support upgrades and long timeouts, and deploys must drain connections.

**A million connections.** An idle connection costs kernel socket buffers plus per-connection app memory (in Node: the socket, `IncomingMessage`/`ServerResponse` objects and stream buffers; frameworks add more — the lab below measured ~28-46 KB per connection with both ends in one process). That's tens of KB per connection, so about 10-50 GB of RAM per million, spread across a fleet. Raise file-descriptor limits (`ulimit -n`, `fs.file-max`). The real risk is the *reconnect storm*: a deploy or LB failure drops everyone, and they all reconnect at once and hammer auth and DB. Use exponential backoff with jitter on clients, gradual connection draining on deploys, and admission control.

## Trade-offs

| Transport | Direction | Latency | Server cost per client | Infra friendliness | Good for |
|---|---|---|---|---|---|
| Short poll | Pull | Interval/2 average | Request per interval | Best (plain HTTP, cacheable) | Rare updates, simple clients |
| Long poll | Pull (pseudo-push) | Low | Held request | Good | Fallback, moderate scale |
| SSE | Server → client | Low | Open response | Good (HTTP, proxies OK) | Feeds, notifications, dashboards |
| WebSocket | Both | Lowest | Open socket + state | Needs upgrade-aware LB, long timeouts | Chat, games, collaboration |

## Failure modes in production

- **Symptom:** after a deploy, auth service CPU pegs and many clients fail to reconnect. **Cause:** all WebSockets dropped at once and reconnected without jitter (thundering herd). **Fix:** drain gradually (stop accepting, close connections over minutes), client backoff with full jitter, rate-limit the handshake path.
- **Symptom:** SSE streams close every 60 s. **Cause:** proxy or LB idle timeout. **Fix:** send heartbeat comments (`: ping`) every 15-30 s; raise the idle timeout on the LB.
- **Symptom:** one gRPC backend runs at 90% CPU, the others idle. **Cause:** an L4 balancer with long-lived HTTP/2 connections pins all streams. **Fix:** L7/gRPC-aware balancing, or client-side balancing with periodic reconnect (max connection age).
- **Symptom:** "cannot assign requested address" errors from a busy client. **Cause:** ephemeral port exhaustion from many short connections in TIME_WAIT. **Fix:** keep-alive and connection pooling; reuse HTTP clients (in Node, one shared keep-alive `http.Agent` or undici `Agent` per upstream instead of a new agent per request).
- **Symptom:** traffic keeps going to a dead region for minutes after failover. **Cause:** DNS TTL plus client-side DNS caching. **Fix:** lower TTLs before planned changes; prefer anycast or LB-level failover; make clients honour TTLs.

## Worked interview answer

*Prompt: "We need to push live order-status updates to a web dashboard. Polling, SSE, or WebSockets?"*

"It depends on direction and frequency. Order status is server-to-client only, updates are occasional, and it's a browser dashboard, so SSE is my default. It's a plain HTTP response that stays open, the browser's EventSource reconnects automatically and sends Last-Event-ID so I can resume from where it left off, and it works through standard proxies and HTTP/2.

WebSockets would work but add cost I don't need: two-way framing, upgrade support in every proxy, sticky state, and connection draining on every deploy. I'd pick WebSockets if the client also sends frequent messages, like chat or collaborative editing.

Polling is the fallback if updates are rare, say once a minute, or if the clients can't hold connections. It's cacheable and stateless.

For scale: each open SSE connection is cheap but not free, so I'd budget memory per connection and file-descriptor limits per node. I'd fan out events through a pub/sub layer like Redis or Kafka so any node can serve any client. I'd send heartbeats every 20 seconds so proxies don't kill idle streams. And I'd plan for reconnect storms: clients back off with jitter, and deploys drain connections gradually instead of dropping them all at once."

## Hands-on lab

**Part A — runnable now, zero dependencies:** [`lab/sse.ts`](lab/sse.ts) starts an HTTP server with `/poll` and `/sse` (a tick every second), opens N SSE connections against it from the same process, and reports memory per connection.

```bash
node --expose-gc lab/sse.ts 2000
node --expose-gc lab/sse.ts 10000     # needs ulimit -n above ~20000
```

Measured output (Node v22.22.3, macOS, `ulimit -n` 65536, 2026-10-28):

```
open SSE connections: 2000, events received: 6000
rss 75.5 -> 152.8 MB, heapUsed 9.3 -> 29.4 MB
≈ 39.6 KB RSS per connection (server + client side, same process)
/poll -> 1793168751146

open SSE connections: 10000, events received: 37833
rss 76.2 -> 349.8 MB, heapUsed 9.3 -> 105.0 MB
≈ 28.0 KB RSS per connection (server + client side, same process)
```

RSS per connection moves between runs (28-46 KB here); the order of magnitude is the point.

Both ends of every connection live in this one process, so a server-only figure is lower; still, the order of magnitude (tens of KB per idle connection, mostly socket objects, buffers and JS objects; CPU near idle) is what feeds the "a million connections ≈ tens of GB across a fleet" estimate. One event loop pushes the ticks to all 10k sockets; the cost that grows is memory and the fan-out loop per tick, not threads.

**Part B — WebSocket and the reconnect storm (manual).** Node 22 ships a WebSocket *client* (`globalThis.WebSocket`) but no server, so the usual server is the `ws` package (`npm i ws`, not installed in this repo):

```ts
import { WebSocketServer } from 'ws';
const wss = new WebSocketServer({ port: 8081 });
wss.on('connection', (sock) => sock.on('message', (m) => sock.send(m))); // echo
```

```bash
node lab/sse.ts serve &                    # keeps /poll and /sse up on :8080
curl http://localhost:8080/poll
curl -N http://localhost:8080/sse          # a tick every second
websocat ws://localhost:8081               # type text, see it echoed
```

Then kill and restart the server with 10k clients that reconnect on `close`: without jitter all of them reconnect within the same second (count accepts per second in the server); add `await sleep(Math.random() * 5000)` before reconnecting and the spike flattens.

## Node.js angle

- Node's `server.keepAliveTimeout` (5 s by default) must be longer than the load balancer's idle timeout (often 60 s), or Node closes idle sockets the LB still reuses and users see sporadic 502s. `headersTimeout` (60 s by default) only bounds a request that has started arriving; on current Node idle keep-alive time doesn't count against it (an idle socket with `headersTimeout` 1 s and `keepAliveTimeout` 5 s stayed open on Node 22.22.3), so it doesn't need to exceed `keepAliveTimeout`.
- Reuse connections: `fetch` (undici) pools per origin; creating a new `http.Agent` or undici `Agent` per request disables keep-alive and burns ephemeral ports.
- `dns.lookup` (used by `http`/`fetch` by default) runs `getaddrinfo` on the libuv threadpool; slow DNS stalls file and crypto work too. Cache lookups or use a resolver with caching.
- Node 22 has a global `WebSocket` client but no server; servers use `ws` or a framework. For SSE, compression middleware that buffers the response breaks streaming; disable it on that route.

## Further reading

- Ilya Grigorik, *High Performance Browser Networking* (free online), chapters on TCP, TLS, HTTP/2, SSE, WebSocket.
- RFC 9000 (QUIC) and RFC 9114 (HTTP/3).
- RFC 6455 (The WebSocket Protocol).
- WHATWG HTML Living Standard, "Server-sent events" section.
- AWS Builders' Library, "Timeouts, retries, and backoff with jitter".
