# Millions of Open Connections
_Field Note · Realtime, Infrastructure · ~24 min_

## Mental model

Once you've picked WebSockets, the hard problems stop being about the protocol and become about **state and churn**.
- Each socket is a long-lived piece of state pinned to one machine. To deliver a message you must know which machine holds the recipient's socket.
- Any deploy, crash or load-balancer change drops many sockets at once, and they all try to come back immediately.

So the architecture separates a thin, stateful **connection tier** (gateways holding sockets) from a stateless **logic tier**, with a **registry** and a **pub/sub fabric** between them. Reliability comes from sequence numbers and replay, not from the socket. A WebSocket is a fast, lossy pipe; durability lives in storage.

```
 clients ──wss──▶ [L4/L7 LB] ──▶ gateway-1 (200k sockets)   gateway-2   gateway-3
                                     │  register: user 7 → gw-1 (TTL, heartbeat refresh)
                                     ▼
                        [session registry: Redis]   [pub/sub: NATS / Redis / per-node queues]
                                     ▲                         ▲
 chat svc: persist msg (seq 1043) ───┴── lookup user 7 → gw-1 ─┴─ publish to gw-1 channel
                                                                 gw-1 writes frame to socket
 client: ack seq 1043; on reconnect sends last_seq → server replays 1044.. from store
```

## Mechanics

1. **Connection tier.**
   - Gateways accept WebSocket upgrades, authenticate once at connect (token in the first message or a cookie; avoid long-lived tokens in query strings, which end up in logs), then keep a map `conn_id → socket`.
   - A socket can outlive the token that opened it by days. Record the token's expiry per connection and either require the client to send a fresh token over the socket before it expires, or close it with an application code from the private 4000–4999 range or 1008 "Policy Violation" so it reconnects and re-authenticates. Do the same when a user is logged out, banned or loses access: revocation must reach open sockets, not just new requests.
   - They do no business logic, so deploys of the logic tier don't drop connections.
   - Scale is limited by memory, file descriptors and CPU for TLS, pings and fan-out writes.
2. **Per-connection cost.**
   - Kernel socket buffers, user-space read/write buffers, and in Node a socket object plus its buffers on one event loop, with no per-connection stack (Go would use 1–2 goroutines with stacks starting at a few KB).
   - Budget tens of KB per idle connection and measure; a lab measurement beats any quoted number.
   - Raise `ulimit -n` and kernel limits (`fs.file-max`, `net.core.somaxconn`).
   - At the LB/NAT, each connection uses a conntrack entry and, for outbound connections, an ephemeral port per destination IP:port pair.
3. **Session registry.**
   - On connect: `SET session:user:7:device:abc gw-1 EX 60`, refreshed by heartbeat.
   - On disconnect: delete it.
   - Multi-device users have several entries (a set or hash per user).
   - TTL cleans up after gateway crashes. Expect stale entries for up to TTL, so delivery must tolerate "gateway says no such connection".
4. **Routing.**
   - **Per-node channel:** look up the user's gateway(s) and publish to `gw-1`. Only that node receives it. Efficient for 1:1 messages.
   - **Topic / room fan-out:** gateways subscribe to topics their clients joined (`room:42`). The publisher publishes once; every subscribed gateway delivers locally. Good for chat rooms and live scores. Gateways must re-subscribe after restart, so subscription state needs a rebuild path (clients re-join on reconnect).
   - **Very large fan-out** (a 1M-viewer live event): hierarchical fan-out, edge relays, or switch to SSE/HTTP streaming behind a CDN.
5. **Heartbeats and idle timeouts.**
   - Load balancers and NATs kill idle connections. AWS ALB's idle timeout defaults to 60 s, and its client keep-alive to 3600 s (verified: AWS ALB docs, `idle_timeout.timeout_seconds` and `client_keep_alive.seconds`, 2026-10-27). Mobile carriers' NATs can be more aggressive.
   - Send application or protocol ping/pong well below the smallest timeout (e.g. every 25–30 s).
   - Treat a missing pong within a deadline as a dead peer. This also detects half-open TCP connections, where the other side vanished without a FIN and writes would otherwise succeed into the void for minutes.
6. **Backpressure per connection.**
   - Each socket gets a bounded outbound queue.
   - A slow client (bad mobile network) fills it. Then drop low-priority messages (typing indicators, presence), coalesce (send only the latest score), or disconnect the client so it reconnects and resyncs.
   - An unbounded per-connection buffer lets a few slow clients exhaust gateway memory.
7. **Reliable delivery.**
   1. Persist the message with a per-conversation (or per-user inbox) sequence number.
   2. Push it.
   3. The client acks the highest contiguous seq.
   4. On reconnect the client sends `last_seq`, and the server replays the gap from storage, or from a bounded in-memory/Redis replay buffer, falling back to storage.
   - Messages sent while the user was offline get delivered by replay, or by push notification for mobile in the background.
   - Clients de-duplicate by message id.
8. **Deploys and drains.**
   - Never restart all gateways at once.
   - Rolling restart per node: stop accepting new connections (fail readiness), tell connected clients to reconnect (a custom "go away" message, or close code 1012 "Service Restart", registered in the IANA WebSocket close-code registry), and close connections gradually with jitter over minutes rather than all at once.
   - Keep spare capacity on the remaining nodes for the migrating clients.
   - Connection draining at the LB must be longer than your drain window.
9. **Reconnect storms.**
   - When a node or the whole fleet drops, clients must reconnect with exponential backoff plus full jitter (e.g. random 0–min(30 s, 1 s × 2^n)).
   - The server side protects itself with connection-rate limits per node and token-bucket admission. An auth service sized for steady state will melt when 1M clients log back in within seconds; cache session validation.
10. **Presence.** Derived from registry entries and heartbeats, so it's always slightly stale. Debounce online/offline flapping (a few seconds of grace) and fan out presence lazily (only to users currently viewing).
11. **WebSockets over HTTP/2 and HTTP/3.** Classic WebSockets need a dedicated HTTP/1.1 connection per socket (`Upgrade: websocket`). RFC 8441 (HTTP/2) and RFC 9220 (HTTP/3) carry a WebSocket as one stream of a shared connection via extended `CONNECT`, so many sockets from one client share a TCP or QUIC connection. Every hop (CDN, LB, gateway) must support it end to end, otherwise traffic silently falls back to HTTP/1.1 upgrades, which is still the common case at the origin.

## Trade-offs

| Transport | Direction | Through proxies/CDN | Per-connection cost | Reconnect / resume | Fits |
|---|---|---|---|---|---|
| Short polling | Client pull | Excellent | None idle | Trivial | Low-frequency updates |
| Long polling | Pull, held | Good | Held request | Natural | Fallback, simple infra |
| SSE (HTTP streaming) | Server → client | Good (HTTP), CDN-friendly | Low-medium | Built in (`Last-Event-ID`) | Feeds, live scores, notifications |
| WebSocket | Bidirectional | Needs upgrade support | Medium | Build it yourself (seq + replay) | Chat, collaboration, games |
| HTTP/2 or 3 streams / gRPC streaming | Bidirectional | Varies | Low (multiplexed) | Build it yourself | Service-to-service, native apps |

| Routing design | Delivery cost | State | Weakness |
|---|---|---|---|
| Registry + per-node channel | 1 lookup + 1 publish | Registry with TTL | Stale entries after crashes |
| Topic subscriptions on gateways | 1 publish, N gateways | Subscriptions per node | Rebuild after restart; every gateway subscribed to hot topics |
| Broadcast to all gateways | N publishes | None | Wastes bandwidth at scale |

## Failure modes in production

- **Gateway fleet deploy → 5-minute outage** → all nodes restarted together; 1M clients reconnect at once and overwhelm auth → rolling drain with jittered closes, client backoff with jitter, connection-rate limits, cached auth.
- **Users silently stop receiving messages** → half-open TCP; no heartbeat → ping/pong with deadline; reconnect on missed pong.
- **Connections drop every 60 s on idle chats** → LB idle timeout (ALB default 60 s) with no heartbeats → heartbeat interval below the idle timeout, or raise the timeout.
- **Gateway memory climbs until OOM** → slow consumers with unbounded write queues → bounded per-connection queue; drop/coalesce/disconnect.
- **Messages lost during reconnect** → delivery only by live push; no sequence numbers → persist with seq; client resumes from last ack.
- **Rooms empty after gateway restart** → topic subscriptions only in memory, clients not re-joining → client re-joins on reconnect; server rebuilds subscriptions from the client's state.
- **Out of ephemeral ports / conntrack table full on the LB tier** → too many connections per backend IP:port or a small conntrack table → more backend IPs/ports, tune `nf_conntrack_max`, L4 LB with direct server return.

## Worked interview answer

*"We have 2 million concurrent WebSocket connections for chat. Walk me through delivering a message from user A to user B."*

"There are two tiers. Gateways hold the sockets and do nothing else. Stateless chat services own the logic.

When A sends a message:
1. A's gateway forwards it to the chat service.
2. The chat service authorizes it, assigns the next sequence number for that conversation, persists it, and returns an ack with the seq to A.
3. The chat service looks up B in the session registry, a Redis hash of user to gateway and device entries with a TTL refreshed by heartbeats. Say B is on gateway 7 on two devices.
4. It publishes to gateway 7's channel.
5. Gateway 7 writes the frame to both sockets through each connection's bounded outbound queue.

If B is offline there's no registry entry, so we send a push notification. When B reconnects, the client sends its last acknowledged seq per conversation and we replay the gap from storage. The socket is never the durability mechanism.

Operationally:
- ping/pong every 25 seconds, under the LB's 60-second idle timeout, which also catches half-open connections;
- slow clients get dropped or have low-value events coalesced;
- deploys drain one gateway at a time, sending a reconnect hint and closing sockets with jitter over a few minutes;
- clients reconnect with exponential backoff and jitter, and gateways rate-limit new connections, so a restart never becomes a thundering herd on auth.

Sizing: if a gateway holds about 200k connections at our measured memory per connection, 2M needs about 10 nodes plus 30–50% headroom for drains and failures."

## Hands-on lab

Server (`server.ts`, Node with the `ws` package; API checked via ctx7 docs, 2026-10-27):
- `new WebSocketServer({ port: 8080 })`; on `'connection'`, add the socket to a `Set`. Before each broadcast `send`, check `ws.bufferedAmount`; above a cap (for example 64 messages' worth), close the client with status 1013 ("Try Again Later", registered in the IANA close-code registry).
- Heartbeat as in the `ws` README: mark `isAlive = true` on `'pong'`; every 25 s `terminate()` any socket still marked dead, otherwise mark it dead and `ping()`.
- `/stats` (a plain `node:http` server on another port) returns:
  - connection count;
  - `process.memoryUsage()` `heapUsed + external` divided by the count;
  - event-loop delay p99 from `perf_hooks.monitorEventLoopDelay()`;
  - open fds via `ls /proc/self/fd | wc -l` on Linux (on macOS use `lsof -p <pid> | wc -l`).

Load client (`client.ts`, Node 22's global `WebSocket` client, available without a flag since Node 22, or `ws`):
- Open N connections (start with 10,000; raise `ulimit -n 65535` first).
- Each connection reads in a loop.
- On close or error, reconnect with backoff mode `none` (immediate) or `jitter` (sleep `rand(0, min(30s, 1s·2^attempt))`).
- Log reconnect attempts per second.

Steps and expected results:
1. Connect 10k clients and read `/stats`. Record the actual KB/connection: heap plus external buffers. Expect tens of KB per connection. Your number is the one to use in sizing answers.
2. Kill and restart the server.
   - Mode `none`: one tall spike of 10k connection attempts within ~1 s.
   - Mode `jitter`: attempts spread over tens of seconds.
   - Plot both from the client log.
3. Slow consumer: one client that sleeps 1 s per read while the server broadcasts 100 msgs/s. Expect that client to be disconnected with 1013 once its `bufferedAmount` passes the cap, and heap per connection stays flat. Then remove the `bufferedAmount` check and watch that client's buffered bytes and the process's `external` memory grow.

Run the load client from a separate process or machine; on one laptop the client side's own limits (ports, fds) may cap you first.

## Node.js angle

- One Node process holds many idle sockets cheaply because there is no thread or stack per connection; the limit is memory per socket, file descriptors and how much event-loop time broadcasts take.
- `ws.send` never blocks: a slow client grows `bufferedAmount` in your process. Check it before sending and drop or disconnect slow consumers, or one bad network eats the heap.
- Broadcast to 100k sockets is a synchronous loop; serialise the message once (`JSON.stringify` outside the loop) and chunk large fan-outs across ticks with `setImmediate` so heartbeats still run.
- Scale out with several processes or pods plus a pub/sub bus (Redis, NATS) for cross-node fan-out. A plain WebSocket needs no sticky sessions after the upgrade; libraries with an HTTP long-polling fallback do: Socket.IO requires sticky sessions whenever long-polling is enabled, unless clients are forced to `transports: ['websocket']`.

## Further reading

- RFC 6455, The WebSocket Protocol: https://www.rfc-editor.org/rfc/rfc6455
- `ws` (Node WebSocket server) README: https://github.com/websockets/ws
- AWS docs, Application Load Balancer attributes (idle timeout): https://docs.aws.amazon.com/elasticloadbalancing/latest/application/application-load-balancers.html
- Slack engineering blog, "Real-time Messaging" architecture posts
- Discord engineering blog posts on scaling Elixir gateways and WebSocket fan-out
