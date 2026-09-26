---
lesson: go-L3-05-http-servers
title: net/http servers
skill: go
track: stdlib
level: L3
status: verified
version-pin: "Go 1.23+"
question-count: 12
updated: 2026-09-26
---

## go-L3-05-http-servers-q01
```yaml
id: go-L3-05-http-servers-q01
format: mcq
difficulty: 3
tags: [servemux, method-patterns, routing]
source: https://go.dev/blog/routing-enhancements
last-verified: 2026-09-26
status: verified
```

### Stem

A route is registered as `mux.HandleFunc("GET /posts/{id}", h)` (Go 1.22+
ServeMux). Which incoming requests does it match?

### Options

- A) Any method on `/posts/123`, with non-GET rejected inside `h`
- B) `GET /posts/123` only
- C) `GET /posts/123` and `POST /posts/123`, since POST is a "safe upgrade"
- D) `GET /posts/123` and `HEAD /posts/123`
### Answer

D

### Why

Method-prefixed patterns match that method exactly — with one special case:
"GET also matches HEAD". That keeps HEAD working for free (the server
discards the body), matching HTTP semantics where HEAD is GET without a
body. All other methods must match exactly; unmatched methods get an
automatic 405.

### Why not

- A) That was the pre-1.22 world, where the mux ignored methods and handlers
  did the `if r.Method != ...` dance.
- B) Misses the documented HEAD special case — the one exception worth
  memorizing.
- C) No such concept; POST is never implied by a GET pattern.
## go-L3-05-http-servers-q02
```yaml
id: go-L3-05-http-servers-q02
format: fill-blank
difficulty: 3
tags: [path-value, wildcards, servemux]
source: https://go.dev/blog/routing-enhancements
last-verified: 2026-09-26
status: verified
```

### Stem

The route is `"GET /orders/{orderID}"`. Complete the handler line that reads
the matched segment:

### Code

```go
func getOrder(w http.ResponseWriter, r *http.Request) {
	id := r.____("orderID")
	// ...
}
```

### Answer

`PathValue`

Accepted variants: `PathValue` (full call: `r.PathValue("orderID")`).

### Why

Go 1.22 added `Request.PathValue` to return the segment captured by the named
wildcard — replacing the third-party-router habit of stuffing params into the
context or re-splitting `r.URL.Path` by hand. It returns `""` when the name
wasn't in the matched pattern.

## go-L3-05-http-servers-q03
```yaml
id: go-L3-05-http-servers-q03
format: mcq
difficulty: 4
tags: [servemux, precedence, routing]
source: https://go.dev/blog/routing-enhancements
last-verified: 2026-09-26
status: verified
```

### Stem

Both `"/posts/{id}"` and `"/posts/latest"` are registered on one ServeMux.
Which handler serves `GET /posts/latest`?

### Options

- A) Neither: registering both panics as ambiguous at startup, since
  the two patterns overlap on `/posts/latest` and the mux rejects
  overlapping registrations outright
- B) The `/posts/latest` handler — the most specific pattern wins, regardless
  of registration order
- C) Whichever was registered first
- D) Whichever was registered last
### Answer

B

### Why

ServeMux precedence is by specificity, not registration order: one pattern is
more specific if it matches a strict subset of the other's requests.
Everything `/posts/latest` matches is also matched by `/posts/{id}`, so the
literal pattern is more specific and takes the request. Order-independence is
deliberate — routing must not change when registration code moves.

### Why not

- A) A panic happens only when patterns overlap and *neither* is a strict
  subset of the other; here specificity resolves it cleanly.
- C) / D) First/last-wins is how several third-party routers behave — the
  stdlib explicitly rejected order sensitivity.
## go-L3-05-http-servers-q04
```yaml
id: go-L3-05-http-servers-q04
format: what-breaks
difficulty: 4
tags: [servemux, pattern-conflict, panic]
source: https://go.dev/blog/routing-enhancements
last-verified: 2026-09-26
status: verified
```

### Stem

Two teams add routes to the same mux in different files.

### Scenario

```go
mux.HandleFunc("/posts/{id}", postHandler)      // team A
mux.HandleFunc("/{resource}/latest", latestHandler) // team B
```

`GET /posts/latest` matches both, and neither pattern matches a strict subset
of the other. What happens?

### Options

- A) The mux silently prefers the longer literal prefix (`/posts/`)
- B) Both handlers run in registration order (middleware-style chaining)
- C) The second registration panics — conflicting patterns are rejected at
  registration time, in either order
- D) Requests to `/posts/latest` get a 500 at serve time
### Answer

C

### Why

When neither overlapping pattern is more specific, ServeMux refuses the
ambiguity up front: "Registering both of them (in either order!) will panic."
Failing at startup, deterministically, beats resolving requests differently
depending on file-init order — the conflict surfaces in the first deploy or
test run rather than as a routing heisenbug.

### Why not

- A) Longer-prefix tiebreaking was the old (pre-1.22) rule for subtree
  patterns; it does not arbitrate wildcard conflicts.
- B) A mux maps each request to exactly one handler; chaining is something
  you build around it, never implicit.
- D) Detection is at `Handle` time, not request time — by design, so it
  cannot lurk until traffic hits the overlap.
## go-L3-05-http-servers-q05
```yaml
id: go-L3-05-http-servers-q05
format: mcq
difficulty: 4
tags: [server-timeouts, slowloris, production-hardening]
source: https://pkg.go.dev/net/http#Server
last-verified: 2026-09-26
status: verified
```

### Stem

A service runs `http.ListenAndServe(":8080", mux)` in production. What is the
security/resource problem with this one-liner?

### Options

- A) It caps concurrency at GOMAXPROCS requests
- B) The default Server has no timeouts, so slow or idle clients (e.g.
  slowloris sending headers byte-by-byte) can hold connections and goroutines
  open indefinitely
- C) It serves plaintext HTTP, and Go servers must terminate TLS
  themselves: without `ListenAndServeTLS` the listener accepts but
  mis-parses HTTPS handshakes, so any client that tries to upgrade
  gets connection resets and traffic stays unencrypted
- D) It registers pprof endpoints automatically
### Answer

B

### Why

`ListenAndServe` at package level constructs a `Server` with zero values for
`ReadTimeout`, `ReadHeaderTimeout`, `WriteTimeout`, and `IdleTimeout` — and
zero means *no* timeout. Each connection pins a goroutine, so an attacker
trickling a request forever accumulates them. Production servers construct an
explicit `http.Server` with at least `ReadHeaderTimeout` set.

### Why not

- A) There is no concurrency cap at all — that absence is the problem, not a
  low limit.
- C) Plaintext behind a TLS-terminating proxy is a normal deployment; not
  inherently a defect of the call.
- D) pprof registers on `DefaultServeMux` only when `net/http/pprof` is
  imported — a real risk, but caused by the import plus using the default
  mux, not by `ListenAndServe` itself.
## go-L3-05-http-servers-q06
```yaml
id: go-L3-05-http-servers-q06
format: order-steps
difficulty: 3
tags: [graceful-shutdown, signals, server-lifecycle]
source: https://pkg.go.dev/net/http#Server.Shutdown
last-verified: 2026-09-26
status: verified
```

### Stem

Order the steps for graceful shutdown of an HTTP server on SIGTERM.

### Steps

- A) Call `srv.Shutdown(shutdownCtx)` and handle its error
- B) Start the server in a goroutine, treating `http.ErrServerClosed` as a
  clean exit
- C) Create a signal-aware context with
  `signal.NotifyContext(context.Background(), syscall.SIGTERM)`
- D) Block on `<-ctx.Done()` waiting for the signal
- E) Derive `shutdownCtx` with a drain deadline, e.g.
  `context.WithTimeout(context.Background(), 10*time.Second)`

### Answer

C, B, D, E, A

### Why

The signal context must exist before serving so no early SIGTERM is missed;
the server runs concurrently while the main goroutine blocks on the signal;
the drain deadline is created only when shutdown starts (otherwise the 10 s
budget burns during normal operation); `Shutdown` then stops new connections
and waits for in-flight requests up to that deadline. `ErrServerClosed` is
the sentinel `ListenAndServe` returns once `Shutdown` begins — expected, not
an error.

## go-L3-05-http-servers-q07
```yaml
id: go-L3-05-http-servers-q07
format: predict-output
difficulty: 3
tags: [write-header, response-recorder, status-codes]
source: https://pkg.go.dev/net/http#ResponseWriter
last-verified: 2026-09-26
status: verified
```

### Stem

What does this program print?

### Code

```go
package main

import (
	"fmt"
	"net/http"
	"net/http/httptest"
)

func main() {
	h := func(w http.ResponseWriter, r *http.Request) {
		w.Write([]byte("hi"))
		w.WriteHeader(http.StatusTeapot)
	}
	rec := httptest.NewRecorder()
	h(rec, httptest.NewRequest("GET", "/", nil))
	fmt.Println(rec.Code, rec.Body.String())
}
```

### Options

- A) `418` with an empty body
- B) `200 hi`
- C) `418 hi`
- D) It panics: WriteHeader after Write is illegal
### Answer

B

### Why

A first `Write` with no explicit status triggers an implicit
`WriteHeader(http.StatusOK)` — the status line is on the wire (or recorded)
before the body byte. The later `WriteHeader(418)` is superfluous and ignored
(a real server logs "superfluous response.WriteHeader"). Status must be set
before any body write.

### Why not

- A) The body was written successfully; nothing discards it.
- C) Would require the recorder to retroactively rewrite the status; HTTP has
  no take-backs after the status line.
- D) It is a logged no-op, not a panic — which is why the bug survives in
  production quietly.
## go-L3-05-http-servers-q08
```yaml
id: go-L3-05-http-servers-q08
format: debug-snippet
difficulty: 3
tags: [handler-concurrency, data-race, goroutine-per-request]
source: https://pkg.go.dev/net/http#Handler
last-verified: 2026-09-26
status: verified
```

### Stem

Under load, this counter endpoint returns duplicate and skipped values, and
`-race` flags it. What is the underlying cause?

### Code

```go
var hits int

func handler(w http.ResponseWriter, r *http.Request) {
	hits++
	fmt.Fprintf(w, "hit #%d", hits)
}
```

### Options

- A) The server serves each request in its own goroutine, so `hits++`
  (read-modify-write) races with itself across concurrent requests
- B) The handler needs a pointer receiver to share state
- C) `fmt.Fprintf` is not safe for concurrent use on distinct writers
- D) Package-level variables are copied per goroutine, so increments
  are lost: each request goroutine starts from its own snapshot of
  `hits`, writes to that private copy, and the copies merge back
  nondeterministically as the goroutines exit
### Answer

A

### Why

`net/http`'s server model is goroutine-per-connection/request; the Handler
docs warn handlers may be called concurrently. `hits++` compiles to
load-add-store with no synchronization — two goroutines can load the same
value. Fix with `atomic.Int64` (`hits.Add(1)`) or a mutex.

### Why not

- B) Plain functions have no receivers; sharing is not the problem,
  unsynchronized sharing is.
- C) Each request has its own ResponseWriter; concurrent Fprintf to
  *different* writers is fine.
- D) Go has no per-goroutine copies of globals; the variable is genuinely
  shared — that is precisely why it races.
## go-L3-05-http-servers-q09
```yaml
id: go-L3-05-http-servers-q09
format: predict-output
difficulty: 3
tags: [httptest, servemux, path-value]
source: https://pkg.go.dev/net/http/httptest
last-verified: 2026-09-26
status: verified
```

### Stem

What does this program print?

### Code

```go
package main

import (
	"fmt"
	"net/http"
	"net/http/httptest"
)

func main() {
	mux := http.NewServeMux()
	mux.HandleFunc("GET /items/{id}", func(w http.ResponseWriter, r *http.Request) {
		fmt.Fprintf(w, "item %s", r.PathValue("id"))
	})
	req := httptest.NewRequest("GET", "/items/42", nil)
	rec := httptest.NewRecorder()
	mux.ServeHTTP(rec, req)
	fmt.Println(rec.Code, rec.Body.String())
}
```

### Options

- A) `404 ` (pattern requires a trailing slash)
- B) `200 item {id}`
- C) `405 Method Not Allowed`
- D) `200 item 42`
### Answer

D

### Why

The pattern matches one segment after `/items/`, binds it to `id`, and the mux
(not the handler) performs the match before invoking it — `PathValue("id")`
returns `"42"`. Driving the mux directly with `httptest`'s recorder and
request is the standard way to test routing without a listener.

### Why not

- A) `{id}` consumes exactly the `42` segment; no trailing slash is involved
  (that would be `{$}` or a subtree pattern).
- B) `PathValue` returns the *matched* value; the placeholder name never
  leaks into responses.
- C) The request method is GET and the pattern says GET; 405 arises on a
  method mismatch with an otherwise-matching path.
## go-L3-05-http-servers-q10
```yaml
id: go-L3-05-http-servers-q10
format: mcq
difficulty: 4
tags: [shutdown, err-server-closed, connection-draining]
source: https://pkg.go.dev/net/http#Server.Shutdown
last-verified: 2026-09-26
status: verified
```

### Stem

While requests are in flight, another goroutine calls `srv.Shutdown(ctx)`.
What does the blocked `srv.ListenAndServe()` call do?

### Options

- A) Returns `http.ErrServerClosed` immediately, while `Shutdown` separately
  blocks until in-flight requests finish or `ctx` expires
- B) Panics unless `SetKeepAlivesEnabled(false)` was called first
- C) Returns `context.DeadlineExceeded` when `ctx` expires
- D) Blocks until the last in-flight request completes, then returns
  nil — `ListenAndServe` owns the connections it accepted, so it
  performs the drain itself and returns a clean nil once the final
  response has been flushed
### Answer

A

### Why

The division of labor is exact: `Shutdown` closes the listeners (which makes
`ListenAndServe` return `ErrServerClosed` right away) and then waits for
active connections to become idle, bounded by its context. Programs must
therefore keep the process alive after `ListenAndServe` returns — exiting
`main` at that point would cut off the drain that `Shutdown` is still doing.

### Why not

- B) Keep-alive handling is automatic during shutdown; no panic path exists
  here.
- C) `Shutdown` (not ListenAndServe) returns the ctx error if the drain
  deadline passes.
- D) That would leave nobody able to bound the drain; the waiting is
  `Shutdown`'s return, not `ListenAndServe`'s.
## go-L3-05-http-servers-q11
```yaml
id: go-L3-05-http-servers-q11
format: fill-blank
difficulty: 4
tags: [max-bytes-reader, request-body, dos-protection]
source: https://pkg.go.dev/net/http#MaxBytesReader
last-verified: 2026-09-26
status: verified
```

### Stem

Cap an upload endpoint's request body at 1 MiB so oversized bodies fail fast
with 413 semantics. Complete the line:

### Code

```go
func upload(w http.ResponseWriter, r *http.Request) {
	r.Body = http.____(w, r.Body, 1<<20)
	if err := json.NewDecoder(r.Body).Decode(&payload); err != nil {
		// *http.MaxBytesError here means the body was too large
	}
}
```

### Answer

`MaxBytesReader`

Accepted variants: `MaxBytesReader` (full call:
`http.MaxBytesReader(w, r.Body, 1<<20)`).

### Why

`MaxBytesReader` wraps the body, returns a `*MaxBytesError` once the limit is
exceeded, and — unlike a bare `io.LimitReader` — also closes the connection
and signals the ResponseWriter so the server stops reading a hostile body.
Without a cap, a client can stream gigabytes into any decoding handler.

## go-L3-05-http-servers-q12
```yaml
id: go-L3-05-http-servers-q12
format: mcq
difficulty: 4
tags: [response-headers, write-header-ordering]
source: https://pkg.go.dev/net/http#ResponseWriter
last-verified: 2026-09-26
status: verified
```

### Stem

A middleware sets `w.Header().Set("X-Trace-ID", id)` *after* the wrapped
handler has already called `WriteHeader(200)`. What does the client receive?

### Options

- A) The header on the next response over the same keep-alive connection
- B) The header, because headers flush only when the handler returns
- C) No `X-Trace-ID` header — changing the header map after WriteHeader has
  no effect on the sent headers
- D) A protocol error: mutating headers post-WriteHeader resets the connection
### Answer

C

### Why

`WriteHeader` serializes the status line and the current header map onto the
wire; the map object stays mutable in memory, but the docs are explicit that
later changes have no effect (except HTTP trailers declared in advance).
Middleware that must stamp headers therefore sets them *before* calling
`next.ServeHTTP`, or wraps the ResponseWriter to intercept WriteHeader.

### Why not

- A) Header maps are per-response; nothing carries over between requests on a
  connection.
- B) Buffer-until-return would break streaming responses and `Flusher`;
  headers commit at WriteHeader/first Write.
- D) It is a silent no-op — which is why the missing-header bug is found in
  production logs, not in stack traces.
