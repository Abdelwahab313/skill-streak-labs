---
lesson: system-design-L2-06-api-design
title: API design
skill: system-design
track: fundamentals
level: L2
status: verified
version-pin: none
question-count: 12
updated: 2026-09-26
---

## system-design-L2-06-api-design-q01

```yaml
id: system-design-L2-06-api-design-q01
format: mcq
difficulty: 2
tags: [http-methods, idempotency]
source: https://www.rfc-editor.org/rfc/rfc9110.html#name-idempotent-methods
last-verified: 2026-09-26
status: verified
```

### Stem

Per the HTTP specification, which of these methods is defined as
idempotent?

### Options

- A) PATCH
- B) CONNECT
- C) DELETE
- D) POST

### Answer

C

### Why

RFC 9110 defines GET, HEAD, OPTIONS, TRACE, PUT and DELETE as
idempotent: repeating the request has the same intended effect on the
server as making it once. That property is what lets clients and proxies
retry a DELETE after a timeout without fear — the second delete of an
already-deleted resource changes nothing (even if it returns 404).

### Why not

- A) PATCH is not listed as idempotent in RFC 9110; a patch like
  "append item" applied twice yields a different result.
- B) CONNECT establishes a tunnel and is neither safe nor idempotent.
- D) POST is the canonical non-idempotent method — two POSTs can create
  two resources; that is why retrying POSTs needs idempotency keys.

## system-design-L2-06-api-design-q02

```yaml
id: system-design-L2-06-api-design-q02
format: mcq
difficulty: 2
tags: [put-vs-patch, semantics]
source: https://www.rfc-editor.org/rfc/rfc5789.html
last-verified: 2026-09-26
status: verified
```

### Stem

A client wants to change only a user's email address, leaving other
fields untouched. Which method matches that intent, and what would the
alternative do?

### Options

- A) POST is required, since PUT and PATCH cannot modify existing
  resources
- B) PATCH sends just the change; PUT would replace the entire resource
  with whatever representation is sent
- C) Either — PUT and PATCH are interchangeable by specification
- D) PUT sends just the change; PATCH replaces the whole resource

### Answer

B

### Why

RFC 5789 introduces PATCH precisely because PUT's semantics are
full-replacement: a PUT with only an email field asks the server to make
that the *complete* resource state, silently nulling everything else.
PATCH carries a set of changes to apply. APIs that accept partial bodies
on PUT are deviating from the spec — workable, but a trap for clients
following HTTP semantics.

### Why not

- A) PUT and PATCH both modify existing resources; POST is for
  operations the other methods don't cover.
- C) The RFCs give them distinct semantics; treating them as synonyms is
  the misconception RFC 5789 opens by correcting.
- D) Inverted — memorable via "PATCH = patch, a diff".

## system-design-L2-06-api-design-q03

```yaml
id: system-design-L2-06-api-design-q03
format: what-breaks
difficulty: 3
tags: [idempotency-keys, retries, payments]
source: https://docs.stripe.com/api/idempotent_requests
last-verified: 2026-09-26
status: verified
```

### Stem

A client POSTs a $500 charge; the connection times out after the server
already processed it. The client retries the POST. What breaks, and
what API feature prevents it?

### Scenario

The API is a payment endpoint. Timeouts are indistinguishable (to the
client) from failures before processing. The retry carries the same
payload but is a new HTTP request.

### Options

- A) The customer is charged twice — an unpreventable consequence of
  network uncertainty, so payment APIs must simply forbid automatic
  retries and surface every timeout to a human for manual reconciliation
- B) Nothing — HTTP guarantees POST bodies are deduplicated by payload
  hash
- C) The retry fails with 409 automatically on any duplicate POST
- D) The customer is charged twice — prevented by an idempotency key
  header the server uses to recognize the retry and return the saved
  result of the first attempt instead of re-executing

### Answer

D

### Why

A timeout leaves the client in genuine uncertainty: the request may or
may not have executed. Stripe's API formalizes the fix — the client
generates a unique `Idempotency-Key` per logical operation; the server
stores the first outcome under that key (Stripe keeps them for at least
24 hours) and replays the stored response for retries. This converts
"retry might double-charge" into "retry is always safe", which is what
makes aggressive client retry policies possible at all.

### Why not

- A) Forbidding retries just converts double-charges into
  lost-charges-and-confused-clients; uncertainty needs resolution, not
  prohibition.
- B) HTTP has no payload-dedup mechanism; identical POSTs are distinct
  requests.
- C) 409-on-duplicate requires exactly the key mechanism in D — servers
  can't detect "duplicate intent" from payload alone (two genuine $500
  charges can be identical).

## system-design-L2-06-api-design-q04

```yaml
id: system-design-L2-06-api-design-q04
format: mcq
difficulty: 3
tags: [pagination, cursor, offset]
source: https://docs.stripe.com/api/pagination
last-verified: 2026-09-26
status: verified
```

### Stem

Why do high-volume APIs (Stripe, Slack) paginate lists with cursors
("give me items after object X") rather than offsets ("give me items
1000–1100")?

### Options

- A) Cursors allow jumping directly to an arbitrary page number without
  walking the intervening pages — random access the offset model cannot
  express — so deep pages cost the same as the first one
- B) Cursors compress better in URLs, keeping request lines under proxy
  length limits
- C) Offsets cannot express page size, so every offset-paginated response
  has a server-chosen length
- D) Cursors stay correct and fast as data changes — offset pages shift
  when rows are inserted or deleted mid-pagination, and OFFSET N forces
  the database to scan and discard N rows

### Answer

D

### Why

Offsets have two structural problems: correctness (an insert at the top
of the list while a client pages through shifts every subsequent offset,
duplicating or skipping items) and performance (the database must walk
past all skipped rows, so page 10,000 costs 10,000× page 1). A cursor
anchors to a stable key ("after id X"), which is immune to shifts and
resolves via an index seek. The trade: no random access to page N.

### Why not

- A) Jumping to page N is precisely what cursors give up — it's the
  offset model's one advantage.
- B) URL size is a non-factor; opaque cursors are often *longer*.
- C) `limit` works fine with offsets; page size is orthogonal.

## system-design-L2-06-api-design-q05

```yaml
id: system-design-L2-06-api-design-q05
format: mcq
difficulty: 3
tags: [versioning, compatibility]
source: https://stripe.com/blog/api-versioning
last-verified: 2026-09-26
status: verified
```

### Stem

Which change to an existing JSON API endpoint is backward compatible —
deployable without a new API version?

### Options

- A) Adding a new optional field to the response object
- B) Making a previously optional request parameter required
- C) Renaming the `created` field to `created_at`
- D) Changing the `amount` field from an integer to a decimal string

### Answer

A

### Why

Additive response changes are safe when clients follow the standard
tolerant-reader posture (ignore unknown fields) — which is why "you may
add fields at any time" is the compatibility contract most major APIs
document. Renames, type changes, and new requirements each break
existing correct clients, and are exactly the category Stripe's
versioning system gates behind dated versions.

### Why not

- B) Every existing call that omits the parameter — all of them — starts
  failing.
- C) A rename is a removal plus an addition; clients reading `created`
  break.
- D) Type changes break parsers and typed SDKs immediately.

## system-design-L2-06-api-design-q06

```yaml
id: system-design-L2-06-api-design-q06
format: what-breaks
difficulty: 3
tags: [breaking-changes, tolerant-reader]
source: https://stripe.com/blog/api-versioning
last-verified: 2026-09-26
status: verified
```

### Stem

A team "cleans up" their public API: nulls are omitted instead of
serialized, a misspelled field is renamed, and an enum gains a new
value. They ship it unversioned over a weekend. What breaks Monday?

### Scenario

Thousands of external integrations consume the API, built over years
against the old responses, in many languages and HTTP clients, none of
which the team controls or can see.

### Options

- A) The API gateway rejects the deploy because the schema changed
- B) Only clients written in dynamically typed languages break, because
  their parsers resolve field names at runtime; statically compiled SDKs
  keep working from their generated bindings until they are rebuilt
- C) Nothing — JSON consumers ignore all shape changes by default
- D) An unknowable subset of integrations breaks in unknowable ways —
  strict deserializers, code reading the old field name, and exhaustive
  enum switches all fail, and the team cannot fix the clients

### Answer

D

### Why

A public API's real contract is every behavior clients have come to
depend on, and the caller population is invisible: you cannot enumerate
who reads the misspelled field or switches exhaustively on the enum.
This asymmetry — the provider ships once, breakage lands on code they
can't patch — is why Stripe pins each consumer to a dated version and
translates responses, and why cleanups that would be trivial refactors
in a monolith are breaking changes on a public surface. (Even the enum
addition, safe by the *documented* contract, breaks clients that treated
the value set as closed.)

### Why not

- A) Gateways don't enforce response-schema compatibility unless someone
  built exactly that (a schema-diff CI gate — which is the lesson).
- B) Statically typed clients with strict parsers often break *harder*;
  language is no shield either way.
- C) Tolerant reading is a recommendation, not a property of JSON;
  strict schema validation is common and legitimate.

## system-design-L2-06-api-design-q07

```yaml
id: system-design-L2-06-api-design-q07
format: mcq
difficulty: 2
tags: [status-codes, semantics]
source: https://www.rfc-editor.org/rfc/rfc9110.html#name-status-codes
last-verified: 2026-09-26
status: verified
```

### Stem

A client submits a syntactically valid request to create an order for a
product that does not exist. The endpoint returns `200 OK` with body
`{"success": false, "error": "product not found"}`. What is wrong with
this design?

### Options

- A) Nothing — status codes are decorative transport detail and the body is
  authoritative, so any client that cares about outcomes should parse the
  `success` flag rather than relying on numeric codes that vary by server
- B) It should return 301 to redirect the client to a valid product
- C) The transport-level signal contradicts the outcome — monitoring,
  caches, retry logic and generic clients all read 200 as success, so
  errors become invisible to everything except custom body parsing
- D) It should return 500, since the order creation failed

### Answer

C

### Why

HTTP status codes are machine-readable semantics shared by every
intermediary and tool in the chain: dashboards alert on 4xx/5xx rates,
clients branch on code classes, and a 200 error is indistinguishable
from success to all of them. A 4xx (404 or 422 here) puts the failure
where the ecosystem can see it, with the body elaborating. Errors-in-200
is one of the most common API design smells because each individual
consumer can work around it — while the aggregate observability loss
stays invisible.

### Why not

- A) The entire HTTP tooling ecosystem disagrees; the body is
  authoritative only to bespoke clients.
- B) Redirects are for resource relocation, not validation feedback.
- D) 5xx blames the server; a request referencing a nonexistent product
  is a client-side error (4xx class).

## system-design-L2-06-api-design-q08

```yaml
id: system-design-L2-06-api-design-q08
format: what-breaks
difficulty: 3
tags: [n-plus-one, chatty-apis, batching]
source: https://graphql.org/learn/best-practices/
last-verified: 2026-09-26
status: verified
```

### Stem

A mobile app's home screen calls `GET /feed` (returns 50 post ids), then
`GET /posts/{id}` for each, then `GET /users/{authorId}` for each post.
What breaks on a 200 ms RTT mobile connection?

### Scenario

The API is a clean, normalized REST design; each endpoint is fast
(< 20 ms server-side). The app renders after all calls complete, with
at most 6 concurrent connections.

### Options

- A) The screen takes several seconds to load — 100+ requests × high RTT
  dominates, an N+1 pattern where per-request latency, not server time,
  is the bottleneck
- B) The responses arrive out of order and corrupt the feed
- C) The server overloads, since 100 requests exceed typical capacity
- D) Nothing — HTTP pipelining makes the calls free

### Answer

A

### Why

Chattiness is a client-latency problem: with ~200 ms per round trip and
6-way concurrency, 101 dependent requests take 1 + 9 + 9 = 19 round-trip
waves, about 3.8 s of wall-clock time, while the server is nearly idle. The standard fixes are
composite endpoints shaped for the screen (`/feed?expand=posts,authors`),
batch endpoints, or a query layer like GraphQL that fetches the whole
requirement in one round trip — all trading endpoint purity for
round-trip count.

### Why not

- B) Responses correlate to requests regardless of completion order;
  ordering is a rendering concern the client already handles.
- C) 100 cheap requests are trivial server load; the cost lands on the
  user's radio link.
- D) Pipelining is effectively dead in HTTP/1.1 practice, and even
  multiplexing (HTTP/2) can't erase dependent request *waves* — post ids
  must arrive before post fetches start.

## system-design-L2-06-api-design-q09

```yaml
id: system-design-L2-06-api-design-q09
format: what-breaks
difficulty: 2
tags: [get-side-effects, safe-methods, crawlers]
source: https://www.rfc-editor.org/rfc/rfc9110.html#name-safe-methods
last-verified: 2026-09-26
status: verified
```

### Stem

An admin panel implements deletion as `GET /items/delete?id=123` —
"it's simpler to link to". What breaks?

### Scenario

The panel's pages are ordinary HTML with these links. The company runs
a link-prefetching browser extension fleet-wide, and the panel is
crawled by an internal search indexer with an authenticated session.

### Options

- A) Browsers refuse to send GET requests with query parameters
- B) Anything that follows links — the crawler, prefetchers, monitoring
  probes — silently deletes data, because GET is presumed safe by every
  piece of web infrastructure
- C) Nothing, as long as the endpoint checks authentication — only a
  logged-in admin session can reach the links, and automated tools never
  carry those session credentials
- D) The deletes are slower than POST deletes

### Answer

B

### Why

RFC 9110 defines GET as *safe* — no state change intended — and the
entire web stack builds on that presumption: crawlers follow links,
browsers prefetch them, proxies retry and cache them. State-changing
GETs weaponize all of it against your data; the classic incident is a
crawler with a valid session walking every delete link. Mutations belong
on POST/DELETE, which no infrastructure follows speculatively.

### Why not

- A) GETs with query strings are the most ordinary requests on the web.
- C) The indexer *is* authenticated — authorization doesn't distinguish
  a human click from a crawler traversal.
- D) Method choice has no meaningful performance difference; safety
  semantics are the issue.

## system-design-L2-06-api-design-q10

```yaml
id: system-design-L2-06-api-design-q10
format: fill-blank
difficulty: 2
tags: [status-codes, resource-creation]
source: https://www.rfc-editor.org/rfc/rfc9110.html#name-201-created
last-verified: 2026-09-26
status: verified
```

### Stem

Complete the canonical HTTP response for a successful
resource-creating POST.

### Code

```
HTTP/1.1 ____ Created
Location: /orders/8871
```

### Answer

`201` (accepted: `201 Created`)

### Why

RFC 9110's 201 status means a new resource was created, and the
`Location` header carries its URI — together they let a generic client
create-then-follow without parsing the body. Returning plain 200 for
creation works but discards the semantic distinction that tooling,
tests, and client generators key on.

## system-design-L2-06-api-design-q11

```yaml
id: system-design-L2-06-api-design-q11
format: order-steps
difficulty: 3
tags: [deprecation, sunset, lifecycle]
source: https://www.rfc-editor.org/rfc/rfc8594.html
last-verified: 2026-09-26
status: verified
```

### Stem

A public API endpoint must be retired. Order the deprecation lifecycle
that minimizes broken integrations.

### Steps

- A) Ship and document the replacement endpoint
- B) Announce the deprecation with a concrete sunset date and migration
  guide
- C) Signal deprecation in-band (e.g. `Deprecation`/`Sunset` response
  headers) so machine consumers see it too
- D) Monitor remaining traffic on the old endpoint and contact the
  holdout consumers
- E) Turn off the endpoint at (or after) the announced date

### Answer

A, B, C, D, E

### Why

The replacement must exist before anyone is told to move; the
announcement sets the clock; in-band signals (RFC 8594 defines the
`Sunset` header) reach the integrations whose owners never read
changelogs; traffic monitoring turns "we announced it" into "we know who
hasn't moved"; and only then is shutdown defensible. Skipping D is the
step teams regret — the endpoint's remaining callers are, by
definition, the ones who missed steps B and C.

## system-design-L2-06-api-design-q12

```yaml
id: system-design-L2-06-api-design-q12
format: order-steps
difficulty: 2
tags: [request-lifecycle, validation, auth]
source: https://www.rfc-editor.org/rfc/rfc9110.html#name-status-codes
last-verified: 2026-09-26
status: verified
```

### Stem

Order the checks a well-designed API server performs on a mutating
request, matching each rejection to its status code.

### Steps

- A) Authenticate the caller (else 401)
- B) Check the caller is authorized for this resource (else 403 or 404)
- C) Apply business rules against current state, e.g. no double-refund
  (else 409)
- D) Execute the change and return 200/201

### Answer

A, B, C, D

### Why

Identity precedes everything: authorization is meaningless until you know
who is asking, and a 401 reveals nothing about the resource. Authorization
precedes state-dependent rules (with 404 sometimes standing in for 403 to
avoid confirming a resource exists), because a 409 already leaks the
resource's current state to the caller. Business-rule conflicts are checked
against live state last, closest to execution, so the check and the change
see the same state.
