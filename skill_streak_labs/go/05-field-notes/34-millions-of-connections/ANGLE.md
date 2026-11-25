# Millions of Open Connections: Go angle

Shared notes: [NOTES.md](NOTES.md)

## Hands-on lab
Server (`server/main.go`, using `github.com/coder/websocket`):
- Put the server and client in a scratch module (`go mod init wslab`, `go get github.com/coder/websocket`); the labs module is stdlib only.
- On `/ws`, accept the connection, register in a `sync.Map`, and start a writer goroutine draining a `chan []byte` of capacity 64. If the channel is full, drop the client with close status 1013 (`websocket.StatusTryAgainLater`, "Try Again Later").
- Right after `Accept`, call `ctx = conn.CloseRead(ctx)`. This server only writes, and coder/websocket's `Ping` does not read the pong itself: it waits for a concurrent reader to see it. Without `CloseRead` (or your own read loop) every ping times out and every connection is closed after 25 s.
- Run a ping every 25 s with `conn.Ping(ctx)` and a 10 s timeout; close on failure.
- `/stats` returns:
  - connection count;
  - `runtime.MemStats.HeapInuse / count`;
  - `NumGoroutine`;
  - open fds via `ls /proc/self/fd | wc -l` on Linux (on macOS use `lsof -p <pid> | wc -l`).

Load client (`client/main.go`):
- Open N connections (start with 10,000; raise `ulimit -n 65535` first).
- Each connection reads in a loop.
- On close or error, reconnect with backoff mode `none` (immediate) or `jitter` (sleep `rand(0, min(30s, 1s·2^attempt))`).
- Log reconnect attempts per second.

Steps and expected results:
1. Connect 10k clients and read `/stats`. Record the actual KB/connection: heap plus goroutine stacks. Expect tens of KB per connection. Your number is the one to use in sizing answers.
2. Kill and restart the server.
   - Mode `none`: one tall spike of 10k connection attempts within ~1 s.
   - Mode `jitter`: attempts spread over tens of seconds.
   - Plot both from the client log.
3. Slow consumer: one client that sleeps 1 s per read while the server broadcasts 100 msgs/s. Expect that client to be disconnected with 1013 once its 64-slot queue fills, and heap per connection stays flat. Then remove the bound (unbuffered append to a slice) and watch that client's buffer grow.

Run the load client from a separate process or machine; on one laptop the client side's own limits (ports, fds) may cap you first.

## Notes on the shared text

- Kernel socket buffers, user-space read/write buffers, and in Go typically 1–2 goroutines (reader + writer) with stacks starting at a few KB.

## Further reading

- `github.com/coder/websocket` docs: https://pkg.go.dev/github.com/coder/websocket

## Core ideas to own

  - Memory for read/write buffers and goroutines (tens of KB).

## How to test your understanding here

2. Hands-on: build a Go WebSocket server (`github.com/coder/websocket` or gorilla) and a load client that opens 10k connections.
   - Log `runtime.MemStats.HeapInuse / conns` and the open fd count.
   - Restart the server and plot reconnect attempts per second: with immediate reconnects, expect one spike of ~10k attempts within about a second; with exponential backoff plus full jitter (sleep `rand(0, min(30 s, 1 s × 2^attempt))`), attempts spread over tens of seconds.
