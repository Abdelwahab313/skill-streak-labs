---
lesson: system-design-L1-01-client-server-http
title: Client-server & HTTP
skill: system-design
track: fundamentals
level: L1
status: verified
version-pin: none
question-count: 12
updated: 2026-09-26
---

## system-design-L1-01-client-server-http-q01

```yaml
id: system-design-L1-01-client-server-http-q01
skill: system-design
level: L1
lesson: system-design-L1-01-client-server-http
format: mcq
difficulty: 1
tags: [dns, name-resolution]
source: https://www.cloudflare.com/learning/dns/what-is-dns/
last-verified: 2026-09-26
status: verified
```

### Stem

A browser needs to connect to `api.example.com`. What does the DNS system
ultimately provide so the connection can be opened?

### Options

- A) The port number the service listens on
- B) The geographic location of the server
- C) The IP address the hostname resolves to
- D) The TLS certificate for the domain

### Answer

C

### Why

DNS translates human-readable hostnames into IP addresses (an A record for
IPv4, AAAA for IPv6); the browser then opens a TCP connection to that
address. DNS is "the phonebook of the Internet" — names in, addresses out.

### Why not

- A) Ports come from the URL scheme or an explicit `:port`; A/AAAA records
  carry no port (SRV or HTTPS records can advertise one, but a port alone
  opens no connection without an address).
- B) Geo-routing CDNs may *use* location to pick which IP to return, but
  location is never what DNS hands back to the client.
- D) TLS certificates are presented by the server during the TLS handshake,
  after the connection is opened — a confusion between DNS and TLS layers.

## system-design-L1-01-client-server-http-q02

```yaml
id: system-design-L1-01-client-server-http-q02
skill: system-design
level: L1
lesson: system-design-L1-01-client-server-http
format: order-steps
difficulty: 2
tags: [request-lifecycle, tls, tcp]
source: https://www.cloudflare.com/learning/ssl/what-happens-in-a-tls-handshake/
last-verified: 2026-09-26
status: verified
```

### Stem

Order the steps a browser performs the first time it loads
`https://example.com` (no cached state anywhere).

### Steps

- A) TCP three-way handshake with the server
- B) DNS resolution of `example.com` to an IP address
- C) Server sends the HTTP response
- D) TLS handshake (negotiate keys, verify certificate)
- E) Browser sends the HTTP request

### Answer

B, A, D, E, C

### Why

You cannot open a TCP connection without an IP (DNS first), TLS runs on top
of an established TCP connection (handshake after TCP), and only inside the
encrypted channel does the HTTP request/response exchange happen. Each layer
is a prerequisite for the next — this is also why first-visit latency is
several round trips before any content arrives.

## system-design-L1-01-client-server-http-q03

```yaml
id: system-design-L1-01-client-server-http-q03
skill: system-design
level: L1
lesson: system-design-L1-01-client-server-http
format: what-breaks
difficulty: 2
tags: [idempotency, retries, http-methods]
source: https://www.rfc-editor.org/rfc/rfc9110#section-9.2.2
last-verified: 2026-09-26
status: verified
```

### Stem

A payment client times out waiting for a response and automatically retries
the same call. What breaks?

### Scenario

A mobile app calls `POST /payments` to charge a card. The request reaches the
server and succeeds, but the response is lost in transit. The app's HTTP
library is configured to retry any request once on timeout.

### Options

- A) The retry fails with 409 because HTTP forbids repeating a POST
- B) The customer may be charged twice, because POST is not idempotent
- C) The second request only re-sends headers, so no second charge occurs
- D) Nothing — the server detects the duplicate TCP connection and drops it

### Answer

B

### Why

RFC 9110 defines idempotent methods (PUT, DELETE, GET…) as safe to repeat;
POST is explicitly not idempotent, so blind retries of a POST can re-execute
the side effect. The client cannot distinguish "request lost" from "response
lost" — the fix is an application-level idempotency key, not hoping.

### Why not

- A) HTTP never forbids repeating a POST; 409 is something *your* server
  would have to implement deliberately.
- C) A retry re-sends the full request including the body — there is no
  headers-only retry mode.
- D) TCP has no notion of "duplicate request" across connections; each retry
  is a fresh, valid request. This imports transport-layer dedup that doesn't
  exist.

## system-design-L1-01-client-server-http-q04

```yaml
id: system-design-L1-01-client-server-http-q04
skill: system-design
level: L1
lesson: system-design-L1-01-client-server-http
format: mcq
difficulty: 1
tags: [status-codes, http]
source: https://www.rfc-editor.org/rfc/rfc9110#section-15
last-verified: 2026-09-26
status: verified
```

### Stem

An API returns `503` to some requests and `404` to others. Which side of the
conversation does each status class blame?

### Options

- A) Both blame the client; they differ only in severity
- B) 4xx blames the client's request; 5xx blames the server
- C) 4xx blames the server; 5xx blames the network
- D) 4xx is retryable, 5xx is permanent — blame is not encoded

### Answer

B

### Why

RFC 9110 defines 4xx as "the client seems to have erred" (bad path, bad auth,
bad payload) and 5xx as "the server is aware that it has erred or is
incapable of performing the requested method". This split drives real decisions:
alerting on 5xx rates, and retrying 5xx but not most 4xx.

### Why not

- A) 5xx explicitly signals a server-side fault, not a worse client error.
- C) Inverts the classes; there is no status class that blames the network —
  network failures usually surface as timeouts, not statuses.
- D) Retryability correlates with the classes but is not their definition;
  and 5xx (e.g. 503) is often the *transient*, retryable one.

## system-design-L1-01-client-server-http-q05

```yaml
id: system-design-L1-01-client-server-http-q05
skill: system-design
level: L1
lesson: system-design-L1-01-client-server-http
format: what-breaks
difficulty: 2
tags: [statelessness, sessions, horizontal-scaling]
source: https://12factor.net/processes
last-verified: 2026-09-26
status: verified
```

### Stem

A second identical web server is added behind a load balancer. What breaks?

### Scenario

A web app keeps logged-in users' session objects in the server process's own
memory. Traffic grows, so ops adds a second server behind a round-robin load
balancer. No other changes are made.

### Options

- A) Nothing — the browser sends the session cookie with every request, so
  whichever server answers still recognizes the logged-in user
- B) The two servers automatically replicate their in-process memory to each
  other over the LAN, so both hold every session
- C) The load balancer refuses to enroll the second server because active
  sessions exist on the first one
- D) Users get randomly logged out as requests land on the server that
  doesn't hold their session

### Answer

D

### Why

The cookie only carries a session *ID*; the session *data* lives in one
process's memory. With round-robin, roughly half the requests hit the server
without the data and look unauthenticated. The twelve-factor rule: session
state belongs in a backing store with expiration (e.g. Redis or Memcached),
so any process can serve any request.

### Why not

- A) Confuses the session identifier (in the cookie) with the session state
  (server-side) — the classic misconception this failure teaches.
- B) Processes share nothing by default; memory replication is not a thing
  you get for free.
- C) Load balancers have no visibility into application session storage.

## system-design-L1-01-client-server-http-q06

```yaml
id: system-design-L1-01-client-server-http-q06
skill: system-design
level: L1
lesson: system-design-L1-01-client-server-http
format: mcq
difficulty: 1
tags: [tcp, udp, transport]
source: https://www.cloudflare.com/learning/ddos/glossary/user-datagram-protocol-udp/
last-verified: 2026-09-26
status: verified
```

### Stem

Compared with UDP, what does TCP guarantee to the application?

### Options

- A) Delivery within a bounded time
- B) Lower latency for every packet
- C) Encryption of the payload
- D) Reliable, ordered delivery of the byte stream

### Answer

D

### Why

TCP establishes a connection, acknowledges segments, retransmits losses, and
reorders out-of-order arrivals, presenting the application with a reliable
ordered byte stream. UDP skips all of that — which is exactly why
loss-tolerant, latency-sensitive traffic (live video, game state, DNS
queries) often prefers it.

### Why not

- A) TCP retries until it succeeds or the connection dies; it promises
  eventual delivery, never a deadline.
- B) Backwards — TCP's handshake, ACKs and retransmissions *add* latency;
  UDP is the lower-latency option.
- C) Encryption is TLS's job (or QUIC's), layered on top of the transport.

## system-design-L1-01-client-server-http-q07

```yaml
id: system-design-L1-01-client-server-http-q07
skill: system-design
level: L1
lesson: system-design-L1-01-client-server-http
format: command-recall
difficulty: 2
tags: [curl, debugging, http-headers]
source: https://curl.se/docs/manpage.html
last-verified: 2026-09-26
status: verified
```

### Stem

Using `curl`, fetch only the HTTP response headers (no body) for
`https://example.com`.

### Answer

`curl -I https://example.com`

Accepted variants: `curl --head https://example.com`

### Why

`-I` / `--head` issues an HTTP HEAD request, which returns the same headers
as GET without the body — the quickest way to inspect status, `Cache-Control`,
`Content-Type`, and redirect targets when debugging. (`curl -sD - -o /dev/null <url>`
achieves similar output via GET, but `-I` is the canonical answer.)

## system-design-L1-01-client-server-http-q08

```yaml
id: system-design-L1-01-client-server-http-q08
skill: system-design
level: L1
lesson: system-design-L1-01-client-server-http
format: mcq
difficulty: 2
tags: [http-methods, idempotency]
source: https://www.rfc-editor.org/rfc/rfc9110#section-9.2.2
last-verified: 2026-09-26
status: verified
```

### Stem

Per the HTTP specification, which method is defined as idempotent — repeating
it has the same intended effect as sending it once?

### Options

- A) DELETE
- B) POST
- C) CONNECT
- D) PATCH

### Answer

A

### Why

RFC 9110 lists GET, HEAD, OPTIONS, TRACE, PUT and DELETE as idempotent:
deleting the same resource twice leaves the system in the same state as
deleting it once (the second call may return 404, but the *effect* is the
same). Idempotency is what makes automatic retries and at-least-once
delivery safe.

### Why not

- B) POST is the canonical non-idempotent method — each call may create a
  new resource or re-run a side effect.
- C) CONNECT establishes a tunnel and is neither safe nor idempotent.
- D) PATCH is not defined as idempotent; a relative patch ("append item",
  "increment by 2") applied twice changes the result.

## system-design-L1-01-client-server-http-q09

```yaml
id: system-design-L1-01-client-server-http-q09
skill: system-design
level: L1
lesson: system-design-L1-01-client-server-http
format: command-recall
difficulty: 2
tags: [dns, dig, debugging]
source: https://bind9.readthedocs.io/en/latest/manpages.html#dig-dns-lookup-utility
last-verified: 2026-09-26
status: verified
```

### Stem

Query DNS from the command line for the IPv4 address record of
`example.com`.

### Answer

`dig example.com A`

Accepted variants: `dig A example.com`, `dig example.com` (A is the default
type), `dig +short example.com A`

### Why

`dig` (from BIND) is the standard DNS lookup utility; the query type `A`
asks for IPv4 address records. `+short` prints just the answer — handy when
verifying what a load balancer's hostname currently resolves to during an
incident.

## system-design-L1-01-client-server-http-q10

```yaml
id: system-design-L1-01-client-server-http-q10
skill: system-design
level: L1
lesson: system-design-L1-01-client-server-http
format: mcq
difficulty: 2
tags: [reverse-proxy, architecture]
source: https://www.cloudflare.com/learning/cdn/glossary/reverse-proxy/
last-verified: 2026-09-26
status: verified
```

### Stem

What distinguishes a reverse proxy from a forward proxy?

### Options

- A) A reverse proxy sits in front of servers and accepts requests on their
  behalf; a forward proxy sits in front of clients and makes requests on
  their behalf
- B) A reverse proxy operates at layer 4 of the network stack, balancing raw
  TCP connections; a forward proxy operates at layer 7, on full HTTP messages
- C) A reverse proxy always terminates TLS at the edge and re-encrypts to the
  origin; a forward proxy is unable to carry TLS traffic at all
- D) A reverse proxy only handles the response half of each exchange, while a
  forward proxy only handles the request half — the two are deployed as a
  pair to cover a full round trip

### Answer

A

### Why

The distinction is *whom the proxy represents*. A reverse proxy (nginx in
front of app servers, a CDN edge) is the server-side's front door — clients
never talk to the origin directly. A forward proxy (corporate egress proxy)
represents clients to the outside world. Load balancing, TLS termination and
caching are all typically reverse-proxy jobs.

### Why not

- B) Either kind can operate at L4 or L7; the OSI layer is orthogonal.
- C) TLS is optional on both; reverse proxies commonly *terminate* TLS but
  don't require it.
- D) Both kinds relay full request/response pairs; "direction of traffic" is
  a folk-etymology reading of the names.

## system-design-L1-01-client-server-http-q11

```yaml
id: system-design-L1-01-client-server-http-q11
skill: system-design
level: L1
lesson: system-design-L1-01-client-server-http
format: order-steps
difficulty: 2
tags: [dns, recursive-resolution]
source: https://www.cloudflare.com/learning/dns/what-is-dns/
last-verified: 2026-09-26
status: verified
```

### Stem

A recursive resolver receives a query for `www.example.com` and has nothing
cached. Order the steps of the resolution.

### Steps

- A) Query a root nameserver, which refers the resolver to the `.com` TLD
  nameservers
- B) Return the final answer to the client and cache it
- C) Query the `.com` TLD nameserver, which refers the resolver to
  `example.com`'s authoritative nameserver
- D) Query the authoritative nameserver, which returns the A record for
  `www.example.com`

### Answer

A, C, D, B

### Why

Resolution walks the DNS hierarchy top-down: root servers know where the
TLDs are, TLD servers know each domain's authoritative servers, and only the
authoritative server holds the actual record. Caching at the resolver (per
record TTL) is what makes this multi-hop walk rare in practice.

## system-design-L1-01-client-server-http-q12

```yaml
id: system-design-L1-01-client-server-http-q12
skill: system-design
level: L1
lesson: system-design-L1-01-client-server-http
format: what-breaks
difficulty: 2
tags: [connection-reuse, latency, keep-alive]
source: https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/Connection_management_in_HTTP_1.x
last-verified: 2026-09-26
status: verified
```

### Stem

A service disables HTTP connection reuse between two backends that exchange
many small requests. What breaks?

### Scenario

Service A calls service B ~50 times per user request over HTTPS. A config
change sets `Connection: close`, so every call opens a fresh connection
instead of reusing a pooled one.

### Options

- A) Nothing changes — handshakes are free inside a datacenter
- B) Responses arrive out of order, because ordering required the shared
  connection
- C) Per-call latency jumps, because each request now pays TCP and TLS
  handshake round trips before any data moves
- D) Requests start failing authentication, because the service-to-service
  credentials were negotiated on and remain bound to the old pooled
  connection

### Answer

C

### Why

Persistent (keep-alive) connections exist precisely to amortize connection
setup: a new connection costs a TCP handshake plus a TLS handshake — multiple
round trips — before the first byte of the request. At 50 calls per user
request, that setup tax multiplies, and connection churn also burns ports and
CPU on both sides.

### Why not

- A) Handshake round trips are small in-DC but never free — and TLS adds
  CPU cost per handshake; at high call fan-out the cost is very visible.
- B) Each request/response pair is self-contained; ordering across separate
  requests was never guaranteed by connection reuse.
- D) HTTP auth is per-request (headers/tokens), not per-connection, in
  typical service-to-service setups.
