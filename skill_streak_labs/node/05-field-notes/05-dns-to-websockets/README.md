# From DNS to WebSockets

Full notes: [NOTES.md](NOTES.md)

_Field Note · Fundamentals, Realtime · ~12 min_

## What it covers
DNS, TCP, HTTP and the load balancer between client and server; then the four server-push options (polling, long-polling, SSE, WebSocket) and their cost at a million connections.

## Core ideas to own
- Request path: DNS (TTL, caching) → TCP handshake (1 RTT) → TLS (1 RTT on 1.3) → HTTP request.
- Keep-alive and connection pooling remove handshake cost; HTTP/2 multiplexes streams on one connection; HTTP/3 (QUIC) removes TCP head-of-line blocking.
- L4 LB balances connections; L7 LB balances requests and can route by path/header.
- Short polling: simple, wasteful. Long polling: held request, reconnect after each message. SSE: one-way server→client over HTTP, auto-reconnect with Last-Event-ID. WebSocket: full duplex, stateful connection.
- A million idle connections cost memory per connection (kernel buffers + app state) and file descriptors, not CPU.
- Long-lived connections make deploys and LB rebalancing hard: reconnect storms.

## Classic traps interviewers probe
- Choosing WebSocket for one-way notifications where SSE suffices.
- Forgetting that L4 LBs balance long-lived connections unevenly after scale-out.
- DNS TTL caching delaying failover.
- Idle timeouts at LBs/proxies silently killing WebSockets (need heartbeats).

## How to test your understanding here
1. Self-quiz:
   1. On a cold TLS 1.3 connection, how many round trips before the request is sent, and before the first response byte arrives?
   2. When pick SSE over WebSocket?
   3. Why do WebSocket servers need heartbeats?
   4. What problem does HTTP/2 solve and which does it not?
   5. What happens to clients when you deploy a WebSocket server fleet?
   <details><summary>Answers</summary>

   1. After DNS (if uncached): 1 RTT TCP + 1 RTT TLS = 2 RTT before the request leaves; the first response byte arrives after a third RTT. A warm keep-alive connection needs only that one RTT.
   2. Server→client only, want HTTP semantics, auto-reconnect, proxies-friendly.
   3. Detect dead peers and keep idle-timeouts on intermediaries from closing the connection.
   4. Solves request multiplexing over one connection; not TCP-level head-of-line blocking on packet loss.
   5. All disconnect and reconnect at once unless drained gradually with jittered reconnect.
   </details>
2. Hands-on: `node --expose-gc lab/sse.ts 10000` runs a Node server with `/poll` and `/sse` and opens 10k SSE connections against it (measured ~28-46 KB RSS per connection across runs, both ends in one process). Add `/ws` with the `ws` package and hit it with `websocat`; watch `ss -s` / RSS. Expected: memory grows linearly per connection, CPU stays near idle; killing the server makes all clients reconnect at once unless you add jitter.

## Links to practice items
- Millions of Open Connections, Messaging Apps at Scale, Push Delivery Pipelines
- Choosing and Tuning Load Balancers
