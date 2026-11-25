# From DNS to WebSockets: Node.js angle

Shared notes: [NOTES.md](NOTES.md)

## Notes on the shared text

- Per-connection app memory in Node: the socket, `IncomingMessage`/`ServerResponse` objects and stream buffers; frameworks add more. The lab below measured ~28-46 KB per connection with both ends in one process.
- "Reuse one HTTP client per upstream": in Node, one shared keep-alive `http.Agent` or undici `Agent` per upstream instead of a new agent per request.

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

## How to test your understanding here

2. Hands-on: `node --expose-gc lab/sse.ts 10000` runs a Node server with `/poll` and `/sse` and opens 10k SSE connections against it (measured ~28-46 KB RSS per connection across runs, both ends in one process). Add `/ws` with the `ws` package and hit it with `websocat`; watch `ss -s` / RSS. Expected: memory grows linearly per connection, CPU stays near idle; killing the server makes all clients reconnect at once unless you add jitter.
