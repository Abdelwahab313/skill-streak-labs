# Millions of Open Connections

Full notes: [NOTES.md](NOTES.md)

_Field Note · Realtime, Infrastructure · ~24 min_

## What it covers
This starts after you've already chosen WebSockets and have a million of them open. The problems: routing a message to the right socket, surviving a deploy, and stopping one restart from becoming an outage.

## Core ideas to own
- Connection gateways are a separate, stateful tier holding sockets. Business services stay stateless.
- A session registry maps user/device → gateway node. Store it in Redis with a TTL refreshed by heartbeat.
- Routing a message: look up the node in the registry, then publish to that node's channel (Redis pub/sub, NATS, or per-node queue). Rooms or channels need a subscription index.
- Per-connection cost:
  - Memory for read/write buffers and per-socket objects (tens of KB).
  - File descriptors (`ulimit -n`).
  - At the load balancer, ephemeral ports and conntrack entries.
- Idle timeouts: load balancers and NATs close quiet connections (AWS ALB defaults to 60 s). Send application ping/pong heartbeats below that.
- Deploys: drain a node by stopping new accepts, sending a "reconnect elsewhere" hint, and closing connections gradually with jitter. Otherwise a reconnect storm hits.
- Clients reconnect with exponential backoff and jitter, then resume from the last sequence number. The server or a durable store keeps a replay buffer.
- Slow consumers: bounded write buffer per connection. Drop low-value messages or disconnect. Never let one slow client grow memory without limit.
- A WebSocket is not durable. Durability comes from persist → push → client ack → resume.
- Auth on long-lived sockets: authenticate at connect, then re-check before the token expires and push revocations (logout, ban) to open sockets; close with a policy code so the client re-authenticates.

## Classic traps interviewers probe
- Restarting all gateway nodes at once.
- Keeping subscriptions only in node memory, with no rebuild path.
- Half-open TCP connections never detected (no heartbeats).
- Assuming messages sent during a reconnect gap arrive.
- Checking the token only at connect, so a revoked user keeps receiving messages for days.

## How to test your understanding here
1. Self-quiz
   1. How does a backend service send a message to user U?
   2. What happens on a gateway deploy, and how do you make it gentle?
   3. Why do you need application-level heartbeats?
   4. How does a client avoid missing messages across a reconnect?
   5. What limits connections per box?
   <details><summary>Answers</summary>

   1. Look up U's node(s) in the registry, publish to the node channel, and the node writes to the socket(s).
   2. Every socket on that node drops. Drain gradually with jittered close and reconnect hints, and keep enough spare capacity for the reconnecting clients.
   3. To detect dead peers and half-open connections, and to stay under LB/NAT idle timeouts.
   4. Per-stream sequence numbers. On reconnect the client sends its last seq, and the server replays the gap from a buffer or store.
   5. Memory per connection, file descriptors, CPU for TLS and pings, and kernel/LB port or conntrack limits.
   </details>
2. Hands-on: build a Node WebSocket server with `ws` and a load client that opens 10k connections.
   - Log `(heapUsed + external) / conns` from `process.memoryUsage()` and the open fd count.
   - Restart the server and plot reconnect attempts per second: with immediate reconnects, expect one spike of ~10k attempts within about a second; with exponential backoff plus full jitter (sleep `rand(0, min(30 s, 1 s × 2^attempt))`), attempts spread over tens of seconds.

## Links to practice items
- Blueprints: Multi-Channel Messaging Platform
- Field Notes: From DNS to WebSockets (05); Messaging Apps at Scale (42); Push Delivery Pipelines (43)
