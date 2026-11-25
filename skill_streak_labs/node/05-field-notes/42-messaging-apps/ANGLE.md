# Messaging Apps at Scale: Node.js angle

Shared notes: [NOTES.md](NOTES.md)

## Node.js angle
- Node is a common gateway choice for WebSockets (`ws`, Socket.IO, or uWebSockets.js, which installs from GitHub rather than the npm registry: `npm install uNetworking/uWebSockets.js#v20.71.0`, latest release 2026-09-16): one process holds tens of thousands of idle sockets cheaply, but each socket's buffers live on the heap — cap per-connection send queues and drop/disconnect slow consumers (check `ws.bufferedAmount`) instead of buffering forever.
- Sequence assignment must not depend on in-process state when there are N gateway pods; assign seq in the store (DB sequence per conversation, Redis `INCR`, or a single owner per conversation) — the lab's promise queue only serializes within one process.
- Socket.IO rooms across pods need an adapter for fan-out. Socket.IO delivery is at-most-once by default (order is guaranteed, arrival is not), and the Redis pub/sub adapter cannot support connection state recovery; the Redis Streams adapter can, but only for disconnects shorter than the configured `maxDisconnectionDuration` (the docs' example uses 2 minutes) (socket.io docs, delivery guarantees and connection state recovery, 2026-10-28). Clients still need cursor-based catch-up from the message store (`sync conv 77 after seq 1039`).
- Heartbeats: use ping/pong with a timeout to detect dead TCP connections; a blocked event loop (big `JSON.stringify`, sync crypto) delays every socket's heartbeat on that process and causes reconnect storms.
- On deploy, drain: stop accepting, send a "reconnect elsewhere" message with jittered delay, then close — otherwise every client reconnects at once.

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

## How to test your understanding here

2. Hands-on: `node lab/chat-seq.ts`, an in-memory server that assigns per-conversation sequence numbers behind a per-conversation promise queue (the async mutex).
   - 3 simulated clients send 1000 messages with random delays, drops and retries, each carrying a client message ID.
   - Assert all clients end with an identical ordered list and no duplicates.
   - Remove the dedup: duplicates appear. Remove the queue: seqs collide across the `await` even though Node is single-threaded.
