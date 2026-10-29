# Messaging Apps at Scale

_Field Note · Realtime, Distributed Systems · ~45 min_

## Mental model

A chat system is a **durable, per-conversation ordered log** with a **best-effort real-time delivery layer** on top. The log is the truth: every message gets a sequence number within its conversation, and every device tracks "the last sequence I have". Real-time delivery (WebSockets) is just an optimization that pushes new entries early; when it fails — and with mobile networks it always does — the device reconnects and **syncs from its last sequence**. Get that split right and duplicates, ordering, multi-device and offline all become the same problem: catch-up from a cursor.

```
 sender ──WS──> gateway A ──> chat service ──> assign seq (conv 77: 1042) ──> message store
   (client_msg_id)                │                                           (conv_id, seq) PK
                                  └─> fan-out: presence/route lookup (user -> gateway)
                                         ├──> gateway B ──WS──> recipient phone  (ack seq 1042)
                                         └──> push service (if offline)
 reconnect: device -> "sync conv 77 after seq 1039" -> store returns 1040..1042
```

## Mechanics

1. **Connections.** Clients hold a WebSocket to a gateway tier. Gateways are stateful (they own sockets) but hold no message state. A routing registry (Redis/etcd) maps `user/device → gateway`. A gateway with ~100k+ idle connections is plausible with epoll-style servers. The limits are file descriptors (`ulimit -n`, `fs.nr_open`) and memory per connection (kernel socket buffers plus your runtime's per-socket state), so measure it on your stack: Field Note 05's lab measured about 39 KB per idle Node SSE connection, which puts 100k sockets near 4 GB.
2. **Send path.** Client generates a `client_msg_id` (UUID) and retries until acked. The chat service dedups on `(conv_id, client_msg_id)`, assigns the next per-conversation `seq` (single writer per conversation — partition by `conv_id`), persists, then acks the sender with the seq.
3. **Ordering.** Global order is unnecessary and unscalable; per-conversation order is what users see. Assign seq at one place per conversation: a DB row with `UPDATE conv SET last_seq = last_seq + 1 RETURNING last_seq` in the insert transaction, or a partition owner (Kafka partition by conv_id, or an actor per conversation).
4. **Fan-out.** 1:1 and small groups: look up each member's devices and push. Large groups/channels (10k+ members): don't push to everyone; write once, notify "conversation has new messages", members pull — the same fan-out-on-read trade-off as news feeds.
5. **Delivery state.** Each device stores `last_delivered_seq` and `last_read_seq` per conversation; "delivered/read" receipts are just these cursors propagated. Unread count = `last_seq - last_read_seq`.
6. **Offline.** If no live socket, send a push notification (APNs/FCM) as a wake-up hint; the app then syncs from its cursor. Never put the message content's correctness on push delivery.
7. **Presence** is approximate by design: heartbeats every N seconds with a TTL key; "online" = key exists. Fan out presence only to contacts currently viewing, and batch/debounce changes — presence traffic can exceed message traffic.
8. **Storage.** Messages keyed by `(conv_id, seq)` — a wide-column store (Cassandra/HBase) is a natural fit; recent messages cached. Media goes to object storage via presigned upload; the message carries the reference.
9. **Reconnect storms.** A gateway deploy or crash drops 100k sockets at once; clients reconnect with exponential backoff + jitter, and sync requests are rate-limited/coalesced. Drain gateways gradually on deploy.

## Trade-offs

| Decision | Option A | Option B |
|---|---|---|
| Seq assignment | DB counter per conversation (simple, DB-bound) | Partition owner / actor (fast, needs failover) |
| Fan-out for big groups | Push to every member (fast reads, write amplification) | Notify + pull (cheap writes, read on open) |
| Transport | WebSocket (bi-directional) | SSE + HTTP POST (simpler infra, proxies) |
| E2E encryption | Server can't read (privacy, no server search) | Server-side features (search, moderation) |
| Store | Postgres partitioned (simpler) | Cassandra (write scale, (conv, seq) partitions) |

## Failure modes in production

1. **Duplicate messages after flaky network** → client retries without idempotency id → `client_msg_id` dedup on server; client dedups on seq.
2. **Messages out of order on second device** → ordering by client timestamp / arrival time → server-assigned per-conversation seq; render by seq.
3. **Missing messages after reconnect** → relying on push of live events only → cursor-based sync on every reconnect.
4. **Gateway deploy causes outage** → all sockets reconnect at once → connection draining, jittered backoff, sync rate limits.
5. **Presence traffic dominates** → broadcasting every heartbeat to all contacts → only subscribers viewing, debounce, coarse states.
6. **Hot conversation (big group) overloads one partition** → single seq writer per conversation is a bottleneck → batch seq allocation, notify+pull fan-out, separate channel tier.

## Worked interview answer

"Design WhatsApp-style messaging with multi-device support."

"I separate the durable log from real-time delivery. Each conversation has a server-assigned, monotonically increasing sequence; messages are stored by (conversation, seq). Sends carry a client message id so retries are idempotent; the server assigns seq in one place per conversation — I'd partition conversations across chat-service owners so that's a local increment — persists, then acks the sender with the seq. Delivery: clients hold WebSockets to a gateway tier; a registry maps devices to gateways, and the chat service pushes the new message to each member device's gateway. Each device keeps a cursor per conversation; on any reconnect it asks for everything after its cursor. That one mechanism handles offline, multi-device, and lost pushes, and the client dedups by seq. If a device isn't connected, a push notification wakes it to sync. Read receipts are cursor updates. Presence is TTL heartbeats, best-effort, sent only to people looking. For large groups I switch to notify-and-pull. Biggest operational risk is reconnect storms on gateway restarts — drain slowly, jittered backoff."

**Likely follow-ups**

- *How do you do group chats with 100k members?* Write once to the channel log; notify online members that the channel advanced; members fetch on open. Treat it like a feed, not like 100k one-to-one sends.
- *How do you support search over messages?* Asynchronous indexing from the message log into a search cluster partitioned by user or conversation; with end-to-end encryption, search must be on the device.
- *How do you show 'typing…'?* Ephemeral events over the socket only, never persisted, rate-limited, with a short timeout on the receiver.
- *How do you guarantee a message was delivered?* The sender's ack means persisted with a seq; 'delivered' is the recipient device's cursor passing that seq; 'read' is the read cursor. All three are just cursors.

## Hands-on lab

Node, in-memory: `node lab/chat-seq.ts`. Node has no data races between threads, but it has the async version: `send()` reads the conversation's seq, `await`s the durable write, then bumps it — and other sends run during that `await`. The fix is the async equivalent of a mutex, a per-conversation promise queue:

```ts
private serial<T>(conv: string, fn: () => Promise<T>): Promise<T> {
  const prev = this.tail.get(conv) ?? Promise.resolve();
  const run = prev.then(fn, fn);
  this.tail.set(conv, run.catch(() => undefined));
  return run;
}
send(conv, clientId, body) {
  return this.serial(conv, async () => {
    if (this.seen.has(`${conv}/${clientId}`)) return this.seen.get(`${conv}/${clientId}`)!; // dedup
    const next = (this.seq.get(conv) ?? 0) + 1;
    await store.write(conv, next, body);           // the await that lets others interleave
    this.seq.set(conv, next); /* append to log, record seen */ return next;
  });
}
```

Simulation: 3 clients each send 1000 messages with random 0–5 ms delays; 10% of sends "lose the ack" and are retried with the same client message id. Each client keeps a cursor and polls `since(conv, cursor)`, randomly "disconnecting" (skipping polls). Output on Node v22.22.3, 2026-10-27. The delays and drops are random, so the "no dedup" and "no serialization" counts move a little between runs (another run gave 3257 and 1428); the first line is exact on every run:

```
dedup + per-conversation serialization: messages=3000 uniqueSeqs=3000 seqs1..N=true clientsMatchLog=true
no dedup:                               messages=3258 uniqueSeqs=3258 seqs1..N=true clientsMatchLog=true
dedup, but no serialization:            messages=3000 uniqueSeqs=1429 seqs1..N=false clientsMatchLog=false
```

- With both: every client's local list equals the log (same bodies, same order), 3000 messages, seqs 1..3000 with no gaps.
- Without dedup: about 260 retried messages (here 258) are stored twice.
- Without serialization: 3000 messages share only about 1,430 distinct seqs (here 1429) — concurrent sends read the same counter across the `await`. Single-threaded does not mean race-free.

## Node.js angle

- Node is a common gateway choice for WebSockets (`ws`, Socket.IO, or uWebSockets.js, which installs from GitHub rather than the npm registry: `npm install uNetworking/uWebSockets.js#v20.71.0`, latest release 2026-09-16): one process holds tens of thousands of idle sockets cheaply, but each socket's buffers live on the heap — cap per-connection send queues and drop/disconnect slow consumers (check `ws.bufferedAmount`) instead of buffering forever.
- Sequence assignment must not depend on in-process state when there are N gateway pods; assign seq in the store (DB sequence per conversation, Redis `INCR`, or a single owner per conversation) — the lab's promise queue only serializes within one process.
- Socket.IO rooms across pods need an adapter for fan-out. Socket.IO delivery is at-most-once by default (order is guaranteed, arrival is not), and the Redis pub/sub adapter cannot support connection state recovery; the Redis Streams adapter can, but only for disconnects shorter than the configured `maxDisconnectionDuration` (the docs' example uses 2 minutes) (socket.io docs, delivery guarantees and connection state recovery, 2026-10-28). Clients still need cursor-based catch-up from the message store (`sync conv 77 after seq 1039`).
- Heartbeats: use ping/pong with a timeout to detect dead TCP connections; a blocked event loop (big `JSON.stringify`, sync crypto) delays every socket's heartbeat on that process and causes reconnect storms.
- On deploy, drain: stop accepting, send a "reconnect elsewhere" message with jittered delay, then close — otherwise every client reconnects at once.

## Further reading

- RFC 6455 "The WebSocket Protocol": https://www.rfc-editor.org/rfc/rfc6455
- Slack Engineering, "Real-time Messaging" (2023) — channel servers and gateway architecture.
- Discord Engineering, "How Discord Stores Trillions of Messages" (2023) — Cassandra → ScyllaDB, (channel, bucket) partitions.
- Signal / WhatsApp multi-device whitepapers for cursor-based sync and E2E implications.
