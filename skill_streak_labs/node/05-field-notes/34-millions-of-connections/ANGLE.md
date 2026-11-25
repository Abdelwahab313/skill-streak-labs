# Millions of Open Connections: Node.js angle

Shared notes: [NOTES.md](NOTES.md)

## Node.js angle
- One Node process holds many idle sockets cheaply because there is no thread or stack per connection; the limit is memory per socket, file descriptors and how much event-loop time broadcasts take.
- `ws.send` never blocks: a slow client grows `bufferedAmount` in your process. Check it before sending and drop or disconnect slow consumers, or one bad network eats the heap.
- Broadcast to 100k sockets is a synchronous loop; serialise the message once (`JSON.stringify` outside the loop) and chunk large fan-outs across ticks with `setImmediate` so heartbeats still run.
- Scale out with several processes or pods plus a pub/sub bus (Redis, NATS) for cross-node fan-out. A plain WebSocket needs no sticky sessions after the upgrade; libraries with an HTTP long-polling fallback do: Socket.IO requires sticky sessions whenever long-polling is enabled, unless clients are forced to `transports: ['websocket']`.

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

## Notes on the shared text

- Kernel socket buffers, user-space read/write buffers, and in Node a socket object plus its buffers on one event loop, with no per-connection stack (Go would use 1–2 goroutines with stacks starting at a few KB).

## Further reading

- `ws` (Node WebSocket server) README: https://github.com/websockets/ws

## Core ideas to own

  - Memory for read/write buffers and per-socket objects (tens of KB).

## How to test your understanding here

2. Hands-on: build a Node WebSocket server with `ws` and a load client that opens 10k connections.
   - Log `(heapUsed + external) / conns` from `process.memoryUsage()` and the open fd count.
   - Restart the server and plot reconnect attempts per second: with immediate reconnects, expect one spike of ~10k attempts within about a second; with exponential backoff plus full jitter (sleep `rand(0, min(30 s, 1 s × 2^attempt))`), attempts spread over tens of seconds.
