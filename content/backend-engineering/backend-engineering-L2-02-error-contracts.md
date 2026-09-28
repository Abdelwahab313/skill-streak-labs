---
lesson: backend-engineering-L2-02-error-contracts
title: Error contracts clients can act on
skill: backend-engineering
track: api-contracts
level: L2
status: verified
version-pin: "Node 22.22.3 (code items); concepts unpinned"
question-count: 12
updated: 2026-09-28
---

## backend-engineering-L2-02-error-contracts-q01

```yaml
id: backend-engineering-L2-02-error-contracts-q01
format: mcq
difficulty: 2
tags: [problem-details, error-body, machine-readable]
source: https://www.rfc-editor.org/rfc/rfc9457.html#section-3
last-verified: 2026-09-28
status: verified
```

### Stem

Three client teams (web, iOS, a partner SDK) each parse your API's errors
differently and each breaks when the wording changes; you are defining one
error body for every 4xx and 5xx. Which shape do you standardize on?

Constraints: clients must branch on the kind of error and show localized
text; the API has 80 endpoints; the format must carry extra fields such as
the failing field or an account balance.

### Options

- A) `{"message": "Card declined"}`, one human-readable string on every error response
- B) The status code alone, with the human message in a custom `X-Error` header
- C) `application/problem+json` with a `type` URI, `detail` and extension members
- D) A body designed per endpoint and documented beside that endpoint's reference page

### Answer

C

### Why

RFC 9457 defines one JSON object for all of them: `type` is "a URI
reference that identifies the problem type" and "consumers MUST use the
`type` URI ... as the problem type's primary identifier", `detail` is the
human text, and "problem type definitions MAY extend the problem details
object with additional members" such as a balance or a list of field errors.
One identifier to branch on, one text to display or replace with a
localized string, one parser for 80 endpoints and three clients.

### Tradeoffs

- A) breaks at the first copy change — clients that branch on the message text (q03) fail, and a string cannot carry the failing field or a balance.
- B) breaks at localization and at extra data — a header holds one line of ASCII, and status codes alone cannot tell "card declined" from "insufficient funds" (both are client errors).
- C) fits — accept: a registry of problem types to maintain and document, and a Content-Type clients must check for.
- D) wins when there is one endpoint and one client — here three teams would write 80 parsers each, and the failure mode is the three different parsers you have today.

## backend-engineering-L2-02-error-contracts-q02

```yaml
id: backend-engineering-L2-02-error-contracts-q02
format: cloze-config
difficulty: 2
tags: [problem-details, media-type, content-type]
source: https://www.rfc-editor.org/rfc/rfc9457.html#section-3
last-verified: 2026-09-28
status: verified
```

### Stem

Your error responses now carry a problem details body, but the partner SDK
still treats them as plain JSON because the response is labeled
`application/json`. Fill in the media type that identifies the format.

### Config

```
HTTP/1.1 422 Unprocessable Content
Content-Type: ____
Content-Language: en

{"type": "https://api.example.com/problems/validation", "title": "Request failed validation", ...}
```

### Answer

`application/problem+json`

### Why

RFC 9457: "When serialized in a JSON document, that format is identified
with the `application/problem+json` media type." The media type is how a
generic client knows the body follows the problem details model before
looking inside it, so an SDK can route every response with that type to one
handler regardless of endpoint; a body labeled `application/json` is just a
JSON object it has to guess at. The XML twin is `application/problem+xml`.

## backend-engineering-L2-02-error-contracts-q03

```yaml
id: backend-engineering-L2-02-error-contracts-q03
format: debug-snippet
difficulty: 2
tags: [error-codes, message-matching, stable-identifiers]
source: https://docs.stripe.com/api/errors
last-verified: 2026-09-28
status: verified
```

### Stem

After the payment provider reworded its decline message, your checkout shows
"something went wrong" instead of "try another card" for declined cards.
The handler and a replay of the two responses are below; what is the fix?

### Code

```js
// error body: { type: 'card_error', code: 'card_declined', message: '...' }
const byMessage = body.message.includes('Your card was declined')
  ? 'show "try another card"'
  : 'show generic failure'
```

```
402 "Your card was declined."
  branch on message -> show "try another card"
402 "The card was declined by the issuer."
  branch on message -> show generic failure
```

### Options

- A) Match both message variants, and add each new wording to the list as it appears
- B) Branch on `code` (`card_declined`), the field documented as the programmatic identifier
- C) Branch on the 402 status alone, since every card problem comes back as 402
- D) Branch on `type === 'card_error'`, which covers declines without depending on wording

### Answer

B

### Why

Stripe documents `code` as "a short string indicating the error code
reported" for errors "that could be handled programmatically", and
`message` as "a human-readable message providing more details about the
error". The provider is free to reword the second; the first is the
contract. In the replay, branching on `code` produced "try another card" for
both responses. The same rule applies to your own API (q01): clients branch
on `type` or a code, and display `detail`.

### Why not

- A) The list is wrong again at the next rewording, and every provider locale adds another variant.
- C) 402 carries every card error, including an expired card and insufficient funds, which need different UI than a decline.
- D) `card_error` is the category of all card problems; it is the same coarse bucket as the status code with a different name.

### Verified-output

```
402 "Your card was declined."
  branch on message -> show "try another card"
  branch on code    -> show "try another card"
402 "The card was declined by the issuer."
  branch on message -> show generic failure
  branch on code    -> show "try another card"
```

Node v22.22.3 (darwin/arm64); two recorded error bodies with the same `code`
and different `message` text.

## backend-engineering-L2-02-error-contracts-q04

```yaml
id: backend-engineering-L2-02-error-contracts-q04
format: mcq
difficulty: 2
tags: [429, retry-after, rate-limit-response]
source: https://www.rfc-editor.org/rfc/rfc6585.html#section-4
last-verified: 2026-09-28
status: verified
also: [system-design-L2-05-rate-limiting]
```

### Stem

A partner's integration exceeds its 600 requests per minute quota every
morning, and your gateway answers those requests with a bare 403, which the
partner's SDK treats as permanent, so it stops calling for the day. What do
you answer instead?

Constraints: the server is healthy; the quota is per API key; partners'
SDKs honor `Retry-After` on 429 and 503.

### Options

- A) 503 Service Unavailable with `Retry-After`, so the SDK backs off until the minute resets
- B) 429 Too Many Requests with `Retry-After` and a problem body naming the quota and the key
- C) Keep 403 but add a problem body explaining that the quota was exceeded
- D) 200 with an empty result and an `X-RateLimit-Remaining: 0` header, so nothing counts as an error

### Answer

B

### Why

RFC 6585 defines 429 for exactly this: "the user has sent too many requests
in a given amount of time", and says the response "SHOULD include details
explaining the condition, and MAY include a Retry-After header". The partner
learns three things at once: this is about them, not the server; when to try
again; and which quota and key are involved. A 403, per RFC 9110, tells a
client that repeating the request will not help, which is why the SDK stops.

### Tradeoffs

- A) wins when the server as a whole is overloaded — RFC 9110's 503 is for "a temporary overload or scheduled maintenance"; here the server is fine and one key is over quota, and a 503 would page your on-call and mislead the other partners' dashboards.
- B) fits — accept: a per-key counter that computes the reset time, and a documented problem type for the quota.
- C) breaks at the SDK's 403 rule — the body may explain, but the status still says "do not retry", and the partner stays dark until tomorrow.
- D) breaks at every monitor and client that reads 200 as success — the partner's job records an empty page as a real result and moves on.

## backend-engineering-L2-02-error-contracts-q05

```yaml
id: backend-engineering-L2-02-error-contracts-q05
format: what-breaks
difficulty: 2
tags: [validation-errors, errors-extension, json-pointer]
source: https://www.rfc-editor.org/rfc/rfc9457.html#section-3
last-verified: 2026-09-28
status: verified
```

### Stem

The signup form has six fields, and `POST /signups` reports only the first
validation failure it finds; support says users give up after the third
"fix this, try again". Which change do you make?

Constraints: web and iOS clients render errors next to fields; the API is
public, so the shape must be documented once; validation runs server-side
only.

### Scenario

```
attempt 1 -> 422 {"detail": "email: not a valid address"}
attempt 2 -> 422 {"detail": "password: at least 12 characters"}
attempt 3 -> 422 {"detail": "date_of_birth: must be in the past"}
attempt 4 -> 201
```

### Options

- A) Return every failing field in one 422: an `errors` array with a `detail` and a JSON `pointer` per entry
- B) Keep the first-error response and duplicate the validation rules in each client so most errors are caught before the request
- C) Offer `POST /signups/validate?field=email`, one request per field, so clients can check as the user types
- D) Keep the first-error response and add `"remaining_errors": 2` so clients can warn the user how many fixes are left

### Answer

A

### Why

RFC 9457's own validation example returns 422 with an `errors` extension
"that contains a list of individual error occurrences found, with details
and a pointer to the location of each" (`"pointer": "#/age"`). One response
carries everything the form needs to mark three fields at once, and the
pointer is a JSON Pointer into the request body, so both clients map it to a
field without endpoint-specific code.

### Tradeoffs

- A) fits — accept: the validator must collect failures instead of stopping at the first, and clients must render a list.
- B) wins when validation rules are simple and stable — here two client codebases would each carry the six rules, and the server's rule is still the one that decides, so the fourth round trip can still fail.
- C) breaks at the request count — six requests per form instead of one, and the whole-form rules (password confirmation) still need a final submit.
- D) breaks at the third attempt anyway — knowing that two errors remain does not tell the user which fields they are.

## backend-engineering-L2-02-error-contracts-q06

```yaml
id: backend-engineering-L2-02-error-contracts-q06
format: order-steps
difficulty: 2
tags: [client-error-handling, problem-details, retry-after]
source: https://www.rfc-editor.org/rfc/rfc9457.html#section-3.1.1
last-verified: 2026-09-28
status: verified
```

### Stem

You are writing the error-handling section of the SDK guide for your
problem-details API. Order what a client does with a response, from the
first check to the action.

### Steps

- A) Check the status class; a 2xx needs no error handling
- B) If `Content-Type` is `application/problem+json`, parse `type`, `detail` and any extension members
- C) Branch on `type`, the problem's identifier, rather than on `title` or `detail` text
- D) Act: for a retryable problem wait for `Retry-After` and retry; otherwise show `detail` and log `instance`

### Answer

A, B, C, D

### Why

The status class is the cheapest and most general signal, and success
responses carry no problem body to parse. The media type tells the client
that the body follows RFC 9457, which is when parsing it is safe. The RFC
makes `type` the "primary identifier", so the decision keys on it, not on
strings meant for humans; only then does the client know whether the right
action is to wait, to fix the request, or to tell the user, and `instance`
gives support the occurrence to look up.

## backend-engineering-L2-02-error-contracts-q07

```yaml
id: backend-engineering-L2-02-error-contracts-q07
format: mcq
difficulty: 2
tags: [request-id, instance, supportability]
source: https://www.rfc-editor.org/rfc/rfc9457.html#section-3.1.5
last-verified: 2026-09-28
status: verified
```

### Stem

Support cannot match "the app said something went wrong at about 3pm" to
anything in the logs, which record 40 requests a second. Which change do
you make to the error contract?

Constraints: 12 API instances; logs are centralized and searchable by any
field; the app shows the error text to the user.

### Options

- A) Put the exception's stack trace in `detail`, so support can read where the request failed
- B) Log the user id and the full request body on every error, and search by user and time
- C) Mint a request id per request, return it as `instance` and in a header, and stamp it on every log line
- D) Ask users to include a screenshot with the time and their email when they contact support

### Answer

C

### Why

RFC 9457's `instance` member "identifies the specific occurrence of the
problem", and "when the instance URI is not dereferenceable, it serves as a
unique identifier for the problem occurrence that may be of significance to
the server but is opaque to the client". A request id minted at the edge,
shown in the error and stamped on every log line, turns "about 3pm" into one
search. Stripe's error bodies carry `request_log_url` for the same reason.

### Tradeoffs

- A) breaks at the RFC's security considerations — generators are told to avoid "making implementation details such as a stack dump available through the HTTP interface"; and a stack trace still does not say which request.
- B) breaks at the volume and at privacy — 40 requests a second means dozens of candidates per minute, and full bodies put passwords and card data into logs.
- C) fits — accept: a middleware that mints the id and a logger that threads it through every call; the id must reach the log lines of downstream calls too.
- D) wins when there are a handful of users you know by name — here it still leaves support searching a minute of logs by eye.

## backend-engineering-L2-02-error-contracts-q08

```yaml
id: backend-engineering-L2-02-error-contracts-q08
format: what-breaks
difficulty: 3
tags: [error-mapping, leaking-internals, unique-violation]
source: https://www.rfc-editor.org/rfc/rfc9457.html#section-4
last-verified: 2026-09-28
status: verified
```

### Stem

`POST /users` answers the body below when an email is taken, the mobile app
now matches the string `users_email_key` to show "email already registered",
and a schema rename next sprint will break it. Which change do you ship?

Constraints: the API is public; the failure must stay distinguishable from
other 409s (username taken); the database error text must stay available to
on-call.

### Scenario

```
HTTP/1.1 409 Conflict
{"message": "duplicate key value violates unique constraint \"users_email_key\""}
```

### Options

- A) Keep the database text but move it into a problem details body as its `detail` member
- B) Answer 500 with "Internal Server Error", since the constraint violation surfaces as an exception
- C) Answer 400 with the database text as `detail`, since the client sent a duplicate email
- D) Map the violation to 409 with `type: .../email-taken` and a human `detail`; keep the database text in the log

### Answer

D

### Why

RFC 9457: "Problem details are not a debugging tool for the underlying
implementation; rather, they are a way to expose greater detail about the
HTTP interface itself." A constraint name is an implementation detail: it
leaks schema, and the moment a client depends on it the schema is frozen.
Mapping the violation at the boundary to a problem type of its own gives the
app a stable identifier, keeps `username-taken` a different type, and the
log keeps the raw text for on-call.

### Tradeoffs

- A) breaks at the rename — the constraint name is still the only thing that distinguishes this 409, so the app keeps matching it, and the schema still leaks.
- B) breaks at the app's error screen and at on-call's alert — the user cannot act on a 500, and the 5xx rate rises with every duplicate signup.
- C) wins when the request was malformed — here it is well-formed and conflicts with existing state, which RFC 9110 assigns to 409, and the text still leaks.
- D) fits — accept: a mapping from constraint to problem type that must be extended for each new unique constraint the API exposes.

## backend-engineering-L2-02-error-contracts-q09

```yaml
id: backend-engineering-L2-02-error-contracts-q09
format: predict-output
difficulty: 2
tags: [fetch, http-errors, response-ok]
source: https://developer.mozilla.org/en-US/docs/Web/API/Window/fetch
last-verified: 2026-09-28
status: verified
```

### Stem

A teammate wrapped every API call in `try/catch` and reports that "errors
are handled", yet a 404 for a deleted order reaches the rendering code as
if it had succeeded. What does this script print?

### Code

```js
import http from 'node:http'
const server = http.createServer((req, res) => {
  res.writeHead(404, { 'Content-Type': 'application/problem+json' })
  res.end('{"type":"https://api.example.com/problems/order-not-found"}')
}).listen(0)
try {
  const res = await fetch(`http://127.0.0.1:${server.address().port}/orders/1`)
  console.log(`resolved: status=${res.status} ok=${res.ok}`)
} catch (err) {
  console.log(`rejected: ${err.name}`)
}
try {
  await fetch('http://127.0.0.1:1/orders/1')      // nothing listens on port 1
} catch (err) {
  console.log(`rejected: ${err.name}: ${err.message}`)
}
server.close()
```

### Options

- A) `rejected: TypeError` then `rejected: TypeError: fetch failed`, since fetch rejects on any failure
- B) `resolved: status=404 ok=false` then `rejected: TypeError: fetch failed`
- C) `resolved: status=404 ok=true` then `rejected: TypeError: fetch failed`, since the body parsed
- D) `rejected: HTTPError` then `rejected: TypeError: fetch failed`, one error class per failure kind

### Answer

B

### Why

MDN: "A fetch() promise only rejects when the request fails, for example,
because of a badly-formed request URL or a network error. A fetch() promise
does not reject if the server responds with HTTP status codes that indicate
errors (404, 504, etc.). Instead, a then() handler must check the
Response.ok and/or Response.status properties." A 4xx or 5xx is a response,
delivered to the success path; only the connection to port 1 is a failure,
so `try/catch` alone handles the wrong half of the error contract.

### Why not

- A) The 404 is a completed HTTP exchange; fetch resolved with it, and only the refused connection rejected.
- C) `ok` is true only for statuses 200-299; 404 sets it to false whatever the body contains.
- D) There is no `HTTPError` in fetch; status errors are not exceptions at all, which is the bug in the teammate's wrapper.

### Verified-output

```
resolved: status=404 ok=false
rejected: TypeError: fetch failed
```

Node v22.22.3 (darwin/arm64).

## backend-engineering-L2-02-error-contracts-q10

```yaml
id: backend-engineering-L2-02-error-contracts-q10
format: mcq
difficulty: 3
tags: [batch-endpoints, atomic-imports, partial-failure]
source: https://www.rfc-editor.org/rfc/rfc9457.html#section-3
last-verified: 2026-09-28
status: verified
```

### Stem

`POST /contacts/import` takes up to 500 contacts, and a partner's file has
3 rows with malformed phone numbers. How does the endpoint answer?

Constraints: the contract says an import is all-or-nothing; the partner
fixes files by hand from the response; rows are identified by their
position in the request.

### Options

- A) 422 with an `errors` array listing all three rows by JSON pointer, and nothing imported
- B) 200 with a per-row result list, importing the 497 valid contacts and marking three as failed
- C) 400 naming the first malformed row, so the partner fixes it and resubmits the whole file
- D) 202 Accepted, importing asynchronously and reporting the three failures by webhook when the job ends

### Answer

A

### Why

All-or-nothing means the request as a whole failed, so the status must say
so and the body must say why in full: one 422 whose `errors` extension
carries "a list of individual error occurrences found, with details and a
pointer to the location of each" (RFC 9457) lets the partner fix all three
rows before the next attempt. The pointer into the request body is what
turns "row 17" into an exact location without a bespoke row-numbering
scheme.

### Tradeoffs

- A) fits — accept: a validation pass over all 500 rows before any write, and a response that can list many errors.
- B) wins when rows are independent and the contract allows partial success — here it violates the all-or-nothing promise, and the partner's next upload would duplicate the 497.
- C) breaks at the second round trip — the partner fixes row 17, resubmits, and learns about row 203, three times over.
- D) wins when imports are large enough to outlive a request — here 500 rows validate in milliseconds, and the partner fixing files by hand needs the answer in the response.

## backend-engineering-L2-02-error-contracts-q11

```yaml
id: backend-engineering-L2-02-error-contracts-q11
format: mcq
difficulty: 3
tags: [problem-type, stable-identifiers, docs-migration]
source: https://www.rfc-editor.org/rfc/rfc9457.html#section-3.1.1
last-verified: 2026-09-28
status: verified
```

### Stem

The docs site is moving from `docs.example.com` to `developer.example.com`,
every problem `type` URI points at the old domain, and three client teams
already branch on `type`. What do you do with the URIs?

Constraints: no client release can be coordinated with the move; the old
domain stays under your control for a year.

### Options

- A) Change every `type` to the new domain in the same deploy and 301 the old URLs to the new pages
- B) Switch `type` to relative URIs such as `/problems/insufficient-funds`, so no domain appears in them
- C) Drop `type` and have clients branch on a new `code` member added for the move
- D) Keep every `type` string exactly as it is and redirect the old docs URLs to the new site

### Answer

D

### Why

RFC 9457 makes the `type` URI the "primary identifier" that consumers
compare, and says they "SHOULD NOT automatically dereference the type URI".
It is a name that happens to look like a link: the docs can move behind a
redirect for the humans who click it, while the string clients compare
stays byte-for-byte the same. Changing it is a breaking change to the error
contract, and the constraint rules out coordinating one.

### Tradeoffs

- A) breaks at the first error after the deploy — clients compare the string, so every branch misses, whatever the old URL now redirects to.
- B) breaks at resolution — a relative `type` "is resolved relative to the document's base URI", so the same problem gets a different identifier on every endpoint, which the RFC warns about and recommends absolute URIs to avoid.
- C) wins when no client branches on `type` yet — here three do, and dropping it is the same breaking change as renaming it.
- D) fits — accept: identifiers that carry a domain the docs no longer live on, and a redirect to maintain for as long as anyone follows them.

## backend-engineering-L2-02-error-contracts-q12

```yaml
id: backend-engineering-L2-02-error-contracts-q12
format: cloze-config
difficulty: 2
tags: [problem-details, type-member, identifier]
source: https://www.rfc-editor.org/rfc/rfc9457.html#section-3.1.1
last-verified: 2026-09-28
status: verified
```

### Stem

The iOS team asks which member of your problem details body they should
switch on to decide between "top up your balance" and a generic failure.
Fill in the member that identifies the problem type.

### Config

```json
{
  "____": "https://api.example.com/problems/insufficient-funds",
  "title": "Insufficient funds",
  "status": 403,
  "detail": "Your balance is 30, but this costs 50.",
  "instance": "/accounts/12345/charges/abc",
  "balance": 30
}
```

### Answer

`type`

### Why

RFC 9457: "The `type` member is a JSON string containing a URI reference
that identifies the problem type. Consumers MUST use the `type` URI ... as
the problem type's primary identifier." `title` is a short human summary
that may be localized, `detail` is occurrence-specific text, `instance`
names this one occurrence, and `balance` is an extension member the
insufficient-funds type defines; only `type` is defined to be stable across
occurrences, wording changes and languages.
