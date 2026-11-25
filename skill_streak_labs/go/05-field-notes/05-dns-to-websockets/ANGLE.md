# From DNS to WebSockets: Go angle

Shared notes: [NOTES.md](NOTES.md)

## Notes on the shared text

- Per-connection app memory in Go: a goroutine stack starts at a few KB; frameworks add buffers.
- "Reuse one HTTP client per upstream": in Go, one shared `http.Client`.

## Hands-on lab

```go
// main.go — go run . in a scratch module (the labs module is stdlib only):
// mkdir /tmp/push && cd /tmp/push && go mod init scratch && go get github.com/coder/websocket
package main

import (
	"fmt"
	"net/http"
	"time"

	"github.com/coder/websocket"
)

func main() {
	http.HandleFunc("/poll", func(w http.ResponseWriter, r *http.Request) {
		fmt.Fprintf(w, "%d\n", time.Now().Unix())
	})
	http.HandleFunc("/sse", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "text/event-stream")
		f := w.(http.Flusher)
		for i := 0; ; i++ {
			select {
			case <-r.Context().Done():
				return
			case <-time.After(time.Second):
				fmt.Fprintf(w, "id: %d\ndata: tick %d\n\n", i, i)
				f.Flush()
			}
		}
	})
	http.HandleFunc("/ws", func(w http.ResponseWriter, r *http.Request) {
		c, err := websocket.Accept(w, r, nil)
		if err != nil {
			return
		}
		defer c.CloseNow()
		for {
			typ, msg, err := c.Read(r.Context())
			if err != nil {
				return
			}
			c.Write(r.Context(), typ, msg)
		}
	})
	http.ListenAndServe(":8080", nil)
}
```

```bash
curl http://localhost:8080/poll
curl -N http://localhost:8080/sse          # a tick every second
websocat ws://localhost:8080/ws            # type text, see it echoed
```

Then write a client that opens 10,000 SSE connections (raise `ulimit -n 20000` first). Watch `ss -s` (established count) and the server's RSS in `top`. Expected: memory grows roughly linearly per connection while CPU stays low. Kill and restart the server: without jitter, all 10k reconnect within the same second (graph the accept rate); add `time.Sleep(rand.N(5*time.Second))` before reconnecting and the spike flattens.

## How to test your understanding here

2. Hands-on: run the Go server in NOTES.md (`/poll`, `/sse`, `/ws` with `github.com/coder/websocket`, the maintained successor of nhooyr.io/websocket). Hit each with `curl -N` / `websocat`. Then open 10k SSE connections with a small Go client and watch `ss -s` / RSS. Expected: memory grows linearly per connection, CPU stays near idle; killing the server makes all clients reconnect at once unless you add jitter.
