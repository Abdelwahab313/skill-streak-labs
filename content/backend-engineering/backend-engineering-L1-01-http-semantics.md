---
lesson: backend-engineering-L1-01-http-semantics
title: HTTP semantics for APIs
skill: backend-engineering
track: api-contracts
level: L1
status: verified
version-pin: "Node 22.22.3 (code items); concepts unpinned"
question-count: 12
updated: 2026-09-28
---

## backend-engineering-L1-01-http-semantics-q01

```yaml
id: backend-engineering-L1-01-http-semantics-q01
format: mcq
difficulty: 2
tags: [safe-methods, email-links, state-change]
source: https://www.rfc-editor.org/rfc/rfc9110.html#name-safe-methods
last-verified: 2026-09-28
status: verified
also: [system-design-L2-06-api-design]
```

### Stem

Product wants an "Archive this document" button inside the weekly digest
email, and a teammate's PR implements it as a link the mail client can open
directly. Which design do you approve?

Constraints: several corporate mail clients and link scanners fetch every URL
in an email before the reader opens it; the archive must happen only when the
reader asks for it; 2 devs, ships this week.

### Options

- A) `GET /docs/42/archive` performs the archive; the link carries the reader's session cookie, so only the owner can trigger it
- B) The link opens `GET /docs/42/archive`, a page with a confirm button whose form sends `POST /docs/42/archive`
- C) `GET /docs/42/archive?token=one-time` performs the archive; the token is valid once, so a replay of the link changes nothing
- D) `PUT /docs/42` with `{"archived": true}` behind the link; a repeat of an idempotent request leaves the document as it was

### Answer

B

### Why

RFC 9110 defines GET as safe: the client "does not request, and does not
expect, any state change" from it, so link scanners, prefetchers and mail
clients fetch GETs freely. Any archive that runs on a GET runs when the
scanner fetches the link, before the reader has read the digest. Putting the
state change behind a POST that only a human click sends keeps the mail link
safe and the archive intentional.

### Tradeoffs

- A) breaks at the link scanner — it fetches the URL with whatever the mail client sends, and a same-site cookie rides along, so the document is archived before the reader opens the email.
- B) fits — accept: one extra click and one confirm page to build. The scanner's GET renders a page; only the form's POST archives.
- C) breaks at the same scanner fetch — the first fetch consumes the one-time token and archives the document; the reader's later click is the replay that "changes nothing".
- D) wins when the request is sent by code the user has already clicked through — a link cannot send PUT, and idempotence only means the repeat is harmless, not that the first execution was wanted.

## backend-engineering-L1-01-http-semantics-q02

```yaml
id: backend-engineering-L1-01-http-semantics-q02
format: mcq
difficulty: 2
tags: [put-vs-patch, partial-update, old-clients]
source: https://www.rfc-editor.org/rfc/rfc9110.html#name-put
last-verified: 2026-09-28
status: verified
also: [system-design-L2-06-api-design]
```

### Stem

Support reports that users who rename themselves in the mobile app lose the
timezone they set on the web; app v3 sends only the profile fields it knows,
and `timezone` arrived in v4. Which update contract do you ship server-side?

Constraints: v3 stays in use for a year and cannot be changed; the profile
has 14 editable fields; a client must also be able to clear a field.

### Options

- A) `PUT /users/42` with the full profile; every client fetches first and echoes back every field it does not edit
- B) One endpoint per field, `POST /users/42/name`, `POST /users/42/timezone`, and so on, each changing exactly one field
- C) `PATCH /users/42` with only the fields being changed, where a field absent from the body stays as it is
- D) `PUT /users/42` where the server keeps any field the body omits, so a partial body cannot erase anything

### Answer

C

### Why

RFC 9110 defines PUT as a request to replace "the state of the target
resource" with the enclosed representation, so a v3 body without `timezone`
is a valid request to store a profile without one. RFC 5789 introduces PATCH
for exactly the other intent: "a set of changes described in the request
entity be applied to the resource". With PATCH, v3's rename carries only
`name`, and fields it has never heard of survive.

### Tradeoffs

- A) breaks at v3 — it cannot echo a field it does not know exists, so every v3 edit keeps erasing `timezone` for another year.
- B) wins when there are a handful of fields that are each their own action (a status transition) — here 14 fields become 14 endpoints, and a form that edits three of them makes three round trips.
- C) fits — accept: a documented merge rule per field and a way to clear one (send `null`), since absence now means "leave alone".
- D) breaks at clearing a field — under replace semantics an omitted field means "gone", and a client that omits `timezone` to unset it gets it preserved instead; PUT no longer means what RFC 9110 says it means.

## backend-engineering-L1-01-http-semantics-q03

```yaml
id: backend-engineering-L1-01-http-semantics-q03
format: mcq
difficulty: 2
tags: [status-codes, validation, 422]
source: https://www.rfc-editor.org/rfc/rfc9110.html#name-422-unprocessable-content
last-verified: 2026-09-28
status: verified
```

### Stem

`POST /bookings` receives well-formed JSON whose `end_date` is before its
`start_date`, and the handler currently answers 500. Which status do you
return instead?

Constraints: the API docs reserve 400 for bodies the server cannot parse and
promise SDKs a status that maps to field-level errors; nothing about the
request conflicts with an existing booking.

### Options

- A) 400 Bad Request, since the request is wrong
- B) 409 Conflict, since the two dates conflict
- C) 500 as today, but with the field named in the body
- D) 422 Unprocessable Content, with the field named

### Answer

D

### Why

RFC 9110 defines 422 for a request whose content type is understood and
whose "syntax of the request content is correct, but it was unable to process
the contained instructions", and gives well-formed but semantically wrong
content as the example. That is this request: the JSON parses, the dates do
not make sense. The docs' promise makes the split matter: SDKs map 400 to "fix
the encoding" and 422 to "show the field error".

### Tradeoffs

- A) wins when the body cannot be parsed at all (truncated JSON, wrong content type) — here it parsed, and the docs reserve 400 for that case.
- B) wins when the request conflicts with the current state of the resource, such as overlapping an existing booking — here the conflict is inside the request itself.
- C) breaks at the SDK's retry policy and the 5xx alert — a server-error class tells clients to try again and tells on-call the server is failing, for a request that will fail identically every time.
- D) fits — accept: a second client-error status to document beside 400, and validation code that names the failing field.

## backend-engineering-L1-01-http-semantics-q04

```yaml
id: backend-engineering-L1-01-http-semantics-q04
format: what-breaks
difficulty: 2
tags: [status-classes, retries, alerting]
source: https://www.rfc-editor.org/rfc/rfc9110.html#name-server-error-5xx
last-verified: 2026-09-28
status: verified
```

### Stem

Your `POST /signups` wraps every exception, validation failures included,
into a 500, and the pattern below repeats a few hundred times a day. Which
change do you ship?

Constraints: the mobile SDK retries 5xx responses 3 times with backoff and
cannot be changed this month; on-call pages when the 5xx rate passes 1%; the
app must show which field is wrong.

### Scenario

```
POST /signups 500 0.9ms  err="email: not a valid address"
POST /signups 500 0.8ms  err="email: not a valid address"   (SDK retry 1)
POST /signups 500 0.9ms  err="email: not a valid address"   (SDK retry 2)
POST /signups 500 0.8ms  err="email: not a valid address"   (SDK retry 3)
PAGE  signups 5xx rate 1.4% over 5m
```

### Options

- A) Map validation failures to 422 with the failing field in the body; keep 500 for unexpected faults
- B) Keep answering 500, and exclude `POST /signups` from the 5xx alert so the page stops firing
- C) Answer 503 with `Retry-After: 60` for validation failures so the SDK backs off instead of hammering
- D) Answer 400 with the fixed text "invalid request" for every validation failure, no field named

### Answer

A

### Why

RFC 9110's 5xx class means "the server is aware that it has erred or is
incapable of performing the requested method"; 4xx means "the client seems to
have erred". Retry policies and alerts are built on that split: the SDK
retries 5xx because the next attempt might succeed, and the alert pages
because the server is failing. An invalid email is a client error that will
fail identically on every attempt, so a 4xx stops both the retries and the
false pages, and 422 with the field lets the app show where.

### Tradeoffs

- A) fits — accept: an exception mapping layer and a documented error body; each invalid signup now costs one request instead of four and never pages.
- B) breaks at the next real fault in signups — a database outage on this endpoint no longer pages, and the SDK still sends four requests per typo.
- C) breaks at the SDK's next attempt — 503 says the server is temporarily unable, so the client waits 60 s and sends the same invalid email again, forever.
- D) wins when clients only need to know "do not retry" and never display field errors — here the app has to show which field is wrong.

## backend-engineering-L1-01-http-semantics-q05

```yaml
id: backend-engineering-L1-01-http-semantics-q05
format: mcq
difficulty: 2
tags: [202-accepted, long-running, polling]
source: https://www.rfc-editor.org/rfc/rfc9110.html#name-202-accepted
last-verified: 2026-09-28
status: verified
```

### Stem

`POST /reports` renders a PDF in about 30 s, and every request now dies with
a 504 from the API gateway. How do you shape the endpoint?

Constraints: the gateway closes upstream connections after 10 s and is shared
with other teams; the mobile app must show the PDF once it exists; renders
cannot be made faster this quarter.

### Options

- A) Raise the gateway's upstream timeout to 60 s and keep answering 201 with the PDF when the render finishes
- B) Answer 200 at once with `{"status":"pending"}` and have the app repeat the same POST until the body says done
- C) Answer 202 Accepted with `Location: /reports/8871/status`, and have the app GET that URL until it redirects to the PDF
- D) Answer 204 No Content at once and email the finished PDF to the user's address when the render completes

### Answer

C

### Why

RFC 9110's 202 means "the request has been accepted for processing, but the
processing has not been completed", and exists so a server can accept work
"without requiring that the user agent's connection to the server persist
until the process is completed". The response "ought to describe the request's
current status and point to ... a status monitor", which is what the Location
header does: the app polls a cheap GET that finishes in milliseconds, and the
30 s render never touches the gateway's 10 s limit.

### Tradeoffs

- A) wins when renders finish well inside every hop's timeout (p99 under a second or two) — here a 30 s render sits behind a shared 10 s gateway and mobile radios that drop long idle connections.
- B) breaks at the second POST — each repeat starts another render, and 200 tells generic clients the request succeeded when nothing has been produced yet.
- C) fits — accept: a status resource to build and store, and an app that polls; the reply to the POST is a promise, not the PDF.
- D) wins when nothing in-app needs the result — here the app must show the PDF, and email delivery lands minutes later with no status to poll.

## backend-engineering-L1-01-http-semantics-q06

```yaml
id: backend-engineering-L1-01-http-semantics-q06
format: mcq
difficulty: 2
tags: [idempotent-methods, put, retry-safety]
source: https://www.rfc-editor.org/rfc/rfc9110.html#name-idempotent-methods
last-verified: 2026-09-28
status: verified
also: [system-design-L3-06-idempotency-retries]
```

### Stem

Profile photo uploads from the field app time out often, the HTTP library
retries automatically, and a few users now have three copies of the same
avatar. Which endpoint shape do you give the upload?

Constraints: a user has exactly one avatar and a new upload replaces it; the
retry must need no new server-side state; the library retries only methods
HTTP defines as idempotent.

### Options

- A) `PUT /users/42/avatar` with the image bytes as the request body
- B) `POST /users/42/avatars`, creating a new avatar object each time; the newest one is shown
- C) `POST /users/42/avatar` with an Idempotency-Key header the server stores and checks
- D) `PATCH /users/42` with the image base64-encoded inside a JSON field

### Answer

A

### Why

RFC 9110 defines an idempotent method as one where "the intended effect on
the server of multiple identical requests ... is the same as the effect for
a single such request", lists PUT among them, and says such requests "can be
repeated automatically if a communication failure occurs before the client is
able to read the server's response". Replacing one user's single avatar is
exactly a PUT, so a retry after a lost response stores the same image again
and nothing new appears.

### Tradeoffs

- A) fits — accept: the URL names the one avatar, so the API cannot keep a history of avatars behind it without a second resource.
- B) breaks at a retry after a timeout whose upload had succeeded — POST creates another avatar object each time, which is the three-copies bug as designed.
- C) wins when the operation is not a replacement of one resource (a charge, an append) — here it means a key table and a lookup on every upload, which the constraint rules out.
- D) breaks at the library's retry rule — PATCH is not defined idempotent (RFC 5789 says so), so the library will not retry it, and base64 inflates each upload by a third.

## backend-engineering-L1-01-http-semantics-q07

```yaml
id: backend-engineering-L1-01-http-semantics-q07
format: predict-output
difficulty: 2
tags: [redirects, 301-vs-308, method-change]
source: https://www.rfc-editor.org/rfc/rfc9110.html#name-301-moved-permanently
last-verified: 2026-09-28
status: verified
```

### Stem

A teammate moved order creation to `/v2/orders` and made `/v1/orders`
answer 301 so SDKs "follow it for free"; since then v2 logs show no orders
from old SDKs. This script replays one old SDK call: what does it print?

### Code

```js
import http from 'node:http'
const seen = []
const server = http.createServer((req, res) => {
  if (req.url === '/v1/orders') {
    res.writeHead(301, { Location: '/v2/orders' }); return res.end()
  }
  seen.push(`${req.method} ${req.url}`); res.writeHead(200); res.end('ok')
}).listen(0)
const port = server.address().port
const res = await fetch(`http://127.0.0.1:${port}/v1/orders`, { method: 'POST', body: '{"sku":"A1"}' })
console.log(`v2 received: ${seen.join(', ')} (status ${res.status})`)
server.close()
```

### Options

- A) `v2 received: POST /v2/orders (status 200)`, the method survives the redirect
- B) `v2 received: GET /v2/orders (status 200)`, the method changes on the redirect
- C) `v2 received:  (status 301)`, since fetch stops at a redirect of a POST
- D) `TypeError: fetch failed`, since a request body cannot be resent to a new URL

### Answer

B

### Why

RFC 9110 notes that for 301 "a user agent MAY change the request method from
POST to GET for the subsequent request", and adds: "If this behavior is
undesired, the 308 (Permanent Redirect) status code can be used instead."
Node's fetch does exactly that, so v2 receives a bodiless GET, which the order
handler ignores or rejects. Rerun with 308 and the same script printed
`v2 received: POST /v2/orders (status 200)`: 308 requires the user agent to
keep the method.

### Why not

- A) That is the 308 behavior; the historical POST-to-GET rewrite is what makes 301 unsafe for a moved POST endpoint.
- C) fetch follows redirects by default for any method; the status the script sees is the final 200 from v2.
- D) A string body is resent without trouble; only a streamed body that cannot be replayed would fail on a 307 or 308.

### Verified-output

```
v2 received: GET /v2/orders (status 200)
```

Node v22.22.3 (darwin/arm64); with `301` replaced by `308` the same script
printed `v2 received: POST /v2/orders (status 200)`.

## backend-engineering-L1-01-http-semantics-q08

```yaml
id: backend-engineering-L1-01-http-semantics-q08
format: debug-snippet
difficulty: 1
tags: [201-created, status-classes, client-checks]
source: https://www.rfc-editor.org/rfc/rfc9110.html#name-201-created
last-verified: 2026-09-28
status: verified
```

### Stem

The new checkout client reports "order failed" for every order, yet the
orders appear in the database and the server log shows `POST /orders 201`.
What is the fix?

### Code

```js
const res = await fetch(`${API}/orders`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ sku: 'A1', qty: 2 }),
})
if (res.status === 200) {
  console.log('order placed', (await res.json()).id)
} else {
  console.log(`order failed: status ${res.status}, ok=${res.ok}`)
}
```

```
order failed: status 201, ok=true
```

### Options

- A) Change the server to answer 200 for `POST /orders`, so the client's check passes
- B) Parse the body before checking the status; the status check consumed the response stream
- C) Move the log line into a catch block; fetch rejects on every status other than 200
- D) Test the success class with `res.ok` (or 201 explicitly); a POST that creates a resource answers 201 Created

### Answer

D

### Why

RFC 9110 says that when a POST creates a resource "the origin server SHOULD
send a 201 (Created) response", so a client that equates success with 200
rejects the very response the spec asks for. Success is a class, 2xx, not one
number, which is what `res.ok` tests; the log line already shows `ok=true`.

### Why not

- A) Bending the server to a broken check discards the create signal every other client, test and SDK generator keys on.
- B) Reading `status` touches no stream; the branch was taken because 201 is not 200.
- C) fetch resolves for any HTTP status and rejects only on network failure, so there is nothing to catch here.

### Verified-output

```
order failed: status 201, ok=true
```

Node v22.22.3 (darwin/arm64), against an in-process `http` server answering
`201` with `Location: /orders/8871`.

## backend-engineering-L1-01-http-semantics-q09

```yaml
id: backend-engineering-L1-01-http-semantics-q09
format: what-breaks
difficulty: 2
tags: [get-vs-post, cache-key, search]
source: https://www.rfc-editor.org/rfc/rfc9111.html#name-calculating-cache-keys-with
last-verified: 2026-09-28
status: verified
```

### Stem

A PR moves product search from `GET /search?q=...` to `POST /search` with
the filter object in the body, because the filters "got too big for a query
string". Which design do you merge?

Constraints: a shared HTTP cache in front of the API answers 90% of searches,
because the same 200 queries repeat all day; the filter object serializes to
under 1 KB; the cache keys on method and URL.

### Scenario

After the PR, every search reaches the API and the database's load triples;
the cache's hit rate for `/search` reads 0%.

### Options

- A) Keep GET and serialize the filter object into the query string, accepting URLs of up to 1 KB
- B) Keep `POST /search` and add `Cache-Control: public, max-age=60` to its responses so the cache stores them
- C) `POST /search/queries` saves the query and answers 201 with a Location; `GET /search/queries/{id}/results` serves it
- D) Keep GET but move the filter JSON into a request header, `X-Search-Filter`, so the URL stays short

### Answer

A

### Why

A cache reuses a stored response only when "the presented target URI ... and
that of the stored response match" and the method allows it (RFC 9111,
section 4); the request body is not part of the key. Every `POST /search` has
the same URI, so a cache either refuses to store it, which is what happened,
or would hand one query's results to every query. The filters fit in 1 KB, so
the query string keeps each search a distinct, cacheable GET.

### Tradeoffs

- A) fits — accept: URL-encoding a nested filter object and a 1 KB request line; each distinct search keeps its own cache entry.
- B) breaks at the cache key — all searches share the URI `/search`, so a cache made to store the response would serve the first query's results for every later query.
- C) wins when filters exceed what a URL can carry (tens of KB) — here it adds a write and a second round trip to every search that fits in 1 KB.
- D) breaks at the same cache key — a header is not part of the key unless the response names it in Vary, so every search collides on `/search` and the first result is served for all.

## backend-engineering-L1-01-http-semantics-q10

```yaml
id: backend-engineering-L1-01-http-semantics-q10
format: cloze-config
difficulty: 2
tags: [conditional-requests, lost-update, etag]
source: https://www.rfc-editor.org/rfc/rfc9110.html#name-if-match
last-verified: 2026-09-28
status: verified
```

### Stem

Two support agents edited ticket 42 within the same minute and the second
PUT silently overwrote the first agent's change; each agent's page already
holds the `ETag` from its GET. Fill in the header that makes a PUT fail with
412 when the ticket changed since it was loaded.

### Config

```
PUT /tickets/42 HTTP/1.1
Content-Type: application/json
____: "7d3f"
```

### Answer

`If-Match`

### Why

RFC 9110 says If-Match "is most often used with state-changing methods (e.g.,
POST, PUT, DELETE) to prevent accidental overwrites when multiple user agents
might be acting in parallel on the same resource (i.e., to prevent the 'lost
update' problem)". The server compares the tag with the ticket's current
ETag using the strong comparison and answers 412 Precondition Failed on a
mismatch, so the second agent reloads and merges instead of overwriting.
`If-None-Match` is the read-side twin (it turns a GET into a 304 when nothing
changed) and would not guard a write.

## backend-engineering-L1-01-http-semantics-q11

```yaml
id: backend-engineering-L1-01-http-semantics-q11
format: cloze-config
difficulty: 1
tags: [405, allow-header, method-support]
source: https://www.rfc-editor.org/rfc/rfc9110.html#name-405-method-not-allowed
last-verified: 2026-09-28
status: verified
```

### Stem

A partner's client sends PATCH to `/orders/42`, which your API serves with
GET, HEAD, PUT and DELETE only; you answer 405 and the partner asks how their
code is supposed to know what it may send. Fill in the header the 405 must
carry.

### Config

```
HTTP/1.1 405 Method Not Allowed
____: GET, HEAD, PUT, DELETE
Content-Length: 0
```

### Answer

`Allow`

### Why

RFC 9110 requires it: "The origin server MUST generate an Allow header field
in a 405 response containing a list of the target resource's currently
supported methods." The partner's client can read that list and switch to
PUT without a docs lookup. A 404 would have told them the order does not
exist, and a 400 that the request was malformed; 405 with Allow says the
resource is there and names the verbs it accepts.

## backend-engineering-L1-01-http-semantics-q12

```yaml
id: backend-engineering-L1-01-http-semantics-q12
format: order-steps
difficulty: 2
tags: [202-accepted, 303-see-other, status-resource]
source: https://www.rfc-editor.org/rfc/rfc9110.html#name-303-see-other
last-verified: 2026-09-28
status: verified
```

### Stem

Your team is documenting the asynchronous `POST /reports` flow for SDK
authors. Order the exchanges, from the client's first request to the
downloaded PDF.

### Steps

- A) The client sends `POST /reports` and receives 202 Accepted with `Location: /reports/8871/status`
- B) The client sends `GET /reports/8871/status` and receives 200 with `{"state":"running"}`
- C) The client sends `GET /reports/8871/status` and receives 303 See Other with `Location: /reports/8871.pdf`
- D) The client sends `GET /reports/8871.pdf` and receives 200 with the file
- E) The server finishes rendering and stores the PDF

### Answer

A, B, E, C, D

### Why

202 hands the client a status monitor instead of holding the connection, so
the first poll can only report progress. Once the PDF exists, the status
resource answers with 303, which RFC 9110 describes as redirecting the user
agent "to a different resource ... intended to provide an indirect response
to the original request"; the client performs a GET on that Location and
gets the file. The render (E) must sit between the "running" poll and the
303: before it there is nothing to redirect to.
