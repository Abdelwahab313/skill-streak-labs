---
lesson: backend-engineering-BR-03-breaking-change-what-breaks
title: "Breaking API changes: what breaks"
skill: backend-engineering
track: api-contracts
level: BR
status: verified
version-pin: "Node 22.22.3 (code items); concepts unpinned"
question-count: 10
updated: 2026-09-28
---

## backend-engineering-BR-03-breaking-change-what-breaks-q01

```yaml
id: backend-engineering-BR-03-breaking-change-what-breaks-q01
format: what-breaks
difficulty: 4
tags: [field-removal, api-versioning, deprecation-headers]
source: https://docs.github.com/en/rest/about-the-rest-api/api-versions
last-verified: 2026-09-28
status: verified
```

### Stem

You want to drop `legacy_status` from `GET /orders/{id}`; telemetry shows
3 of 200 integrations still read it. Pick the change.

Constraints: the API is versioned by date, pinned per account, with a
per-request header override; a version stays supported for 24 months
after its successor; the field is computed from a table being
decommissioned next year; the three integrations belong to paying
customers.

### Scenario

One of the three integrations is a warehouse system that its owner
redeploys once a year.

### Options

- A) Remove the field in place and email the three customers a month ahead with the date on which it disappears from every response
- B) Remove the field only in a new dated version, keep serving it on older pinned versions, and send `Deprecation` and `Sunset` on their responses
- C) Keep the field indefinitely as an alias computed from `status`, since three integrations out of 200 do not justify a new dated version
- D) Set the field to `null` in place on every version, so clients that read it keep parsing and only their own branching logic ever notices the change

### Answer

B

### Why

"Removing or renaming a response field" is on the published list of
breaking changes, and the versioning scheme exists so that such a change
reaches a client only when it opts in; GitHub's rule is that versions
stay supported for 24 months and carry `Deprecation` and `Sunset`
headers as they close down. The warehouse system keeps its field for as
long as its pinned version lives, which covers its yearly redeploy twice.
A customer who asks for three years is asking for the support policy to
change for one account, which costs the field's code path and its table
beyond the decommission date.

### Tradeoffs

- A) wins when every client can redeploy inside the notice — here the warehouse system cannot, and a month's email is a breaking change with a countdown.
- B) fits — accept: the field's code path lives for 24 months on old versions, per-version response shaping, and the backing table outliving its planned decommission.
- C) wins when the backing data stays available for free — here the table is going away, so the alias needs a replacement source or it breaks anyway.
- D) breaks at the clients' logic — `null` is a value change, not a removal; a client that branches on the field misbehaves silently instead of failing loudly.

### Probe

The warehouse customer asks to stay on the old version for three years.
What do you answer, and what does saying yes cost you?

## backend-engineering-BR-03-breaking-change-what-breaks-q02

```yaml
id: backend-engineering-BR-03-breaking-change-what-breaks-q02
format: predict-output
difficulty: 4
trap: true
tags: [json-numbers, 64-bit-ids, precision-loss]
source: https://www.rfc-editor.org/rfc/rfc8259.html#section-6
last-verified: 2026-09-28
status: verified
```

### Stem

Your ids are moving from 32-bit to 64-bit integers, and a partner's
JavaScript client will parse the response below. What does the script
print?

Constraints: Node 22; the id in the response body is 9007199254740993.

### Code

```js
const r = JSON.parse('{"id":9007199254740993,"total":1}')
console.log(r.id, r.id === 9007199254740992, JSON.stringify(r))
```

### Options

- A) `9007199254740993 false {"id":9007199254740993,"total":1}`, the id kept exactly as sent
- B) `SyntaxError: Unexpected number`, since the value is outside the range the parser accepts
- C) `9007199254740992 true {"id":9007199254740992,"total":1}`, the id rounded on parse and re-serialized rounded
- D) `9007199254740992 true {"id":9007199254740993,"total":1}`, rounded in memory but the original text kept for output

### Answer

C

### Why

RFC 8259 §6 states the limit: integers "in the range [-(2**53)+1,
(2**53)-1] are interoperable in the sense that implementations will agree
exactly on their numeric values", because widely used parsers store
numbers as IEEE 754 doubles. 9007199254740993 is 2^53 + 1, so the parser
rounds it to the nearest representable double and the client silently
operates on, and echoes back, the wrong id. For pinned clients that
cannot change the field's JSON type, the ship-safe shape is a string id in
the new version and a parallel `id_str` on the old ones.

### Why not

- A) A double cannot hold 2^53 + 1; the parser has no integer path to fall back on.
- B) JSON parsers accept the text; the loss happens in the conversion to a number, not in parsing.
- D) Nothing keeps the original text; `JSON.stringify` serializes the double it has.

### Verified-output

```
9007199254740992 true {"id":9007199254740992,"total":1}
```
Node v22.22.3

### Probe

You cannot change the id's JSON type for accounts pinned to old
versions. What do you ship to them, and what do you ship in the new
version?

## backend-engineering-BR-03-breaking-change-what-breaks-q03

```yaml
id: backend-engineering-BR-03-breaking-change-what-breaks-q03
format: what-breaks
difficulty: 4
tags: [enum-addition, contract-wording, api-versioning]
source: https://docs.github.com/en/rest/about-the-rest-api/api-versions
last-verified: 2026-09-28
status: verified
```

### Stem

Fulfilment adds an `on_hold` state that would appear in the `status`
field of `GET /orders`. Pick the change.

Constraints: the docs have never said that unknown status values may
appear; integrations include a bank's system that redeploys quarterly;
versions are date-based and pinned per account; new integrations must be
able to see the state this month.

### Scenario

The bank's client switches on `status` and throws on any value it does
not know.

### Options

- A) Add `on_hold` only in a new dated version; on older versions map it to the closest existing value and expose the detail in a new field
- B) Add `on_hold` on every version and add a sentence to the docs saying clients must tolerate unknown status values
- C) Add a separate `status_detail` field on every version, keep `status` at its old values forever, and stop extending the enum
- D) Add `on_hold` on every version but delay it three months, so the bank's next quarterly deploy can add the case first

### Answer

A

### Why

Whether a new enum value breaks clients is a property of the contract,
not of the change: GitHub ships additive changes to every supported
version because its published list of breaking changes excludes adding
values, so its clients are on notice. This contract never said so, and the
bank's switch is a deployed fact, so the value can only reach clients
that opted into a version that documents it. One sentence in the original
docs, "clients must accept unknown values in this field", would have made
option B the right one.

### Tradeoffs

- A) fits — accept: an approximation on old versions (a held order reads as its closest known state) and a per-version mapping to maintain until those versions retire.
- B) wins when the contract already reserves unknown values, as GitHub's does — here a new doc sentence changes no deployed code, and the bank's switch throws on the first `on_hold`.
- C) wins when `status` must stay frozen for a reason outside your control (a value list written into a contract) — here it pushes every client to read two fields forever.
- D) breaks at the deadline — new integrations need the state this month, and the bank is one of many slow clients, not the only one.

### Probe

Which single sentence in the original documentation would have let you
ship `on_hold` to every version, and what does adding it now change?

## backend-engineering-BR-03-breaking-change-what-breaks-q04

```yaml
id: backend-engineering-BR-03-breaking-change-what-breaks-q04
format: debug-snippet
difficulty: 4
tags: [strict-validation, unknown-fields, tolerant-reader]
source: https://docs.github.com/en/rest/about-the-rest-api/api-versions
last-verified: 2026-09-28
status: verified
```

### Stem

After a release that hardened request validation, `POST /orders` began
failing for 14 integrations that have not changed in a year. The schema
change and a sample of the log are below; what broke them?

Constraints: the API accepted these requests yesterday; the rejected
field is unknown to the current schema.

### Code

```diff
 {
   "type": "object",
   "required": ["items", "customer_id"],
+  "additionalProperties": false,
   "properties": { "items": {}, "customer_id": {}, "note": {} }
 }
```

```
400 {"error":"unknown field: metadata_v1"}  client=sdk-java/3.2 (released 2024-11)
```

### Options

- A) The old SDK sends a malformed body that the previous validator happened to accept, so the SDK must be upgraded on the 14 integrations
- B) `metadata_v1` was renamed on the server side, so the fix is to map the old name onto the new one in the request handler
- C) The clients send no version header, so they receive the newest schema; pinning them to last month's version restores the field
- D) The server now rejects unknown request fields that it used to ignore, which the old clients relied on; return to ignoring them, or reject only under a new version

### Answer

D

### Why

"Adding a new validation rule to an existing parameter" is a breaking
change on GitHub's list for the same reason this is: ignoring unknown
fields was part of the contract as clients experienced it, whatever the
docs said, and a year-old SDK sends what it always sent. Strictness is
still worth having for new integrations that want typos caught; it can be
gated by version, or offered as an opt-in through RFC 7240's
`Prefer: handling=strict`, so that clients choose the failure mode they
can handle.

### Why not

- A) The body is well-formed; it carries a field the schema does not list, which was legal until the release.
- B) Nothing was renamed; the field was never in the schema, and the handler ignored it.
- C) There is no schema difference between versions here; the rule was added to the one schema in force.

### Probe

You still want strict validation to catch typos in new integrations. How
do you get it without touching the 14 old ones?

## backend-engineering-BR-03-breaking-change-what-breaks-q05

```yaml
id: backend-engineering-BR-03-breaking-change-what-breaks-q05
format: cloze-config
difficulty: 4
tags: [deprecation-header, sunset-header, retirement-announcement]
source: https://www.rfc-editor.org/rfc/rfc9745.html
last-verified: 2026-09-28
status: verified
```

### Stem

You are announcing the retirement of `/v1/` six months before it stops
answering. Fill in the header that carries the deprecation date in the
`@` seconds form defined by RFC 9745.

Constraints: `/v1/` was deprecated on 2027-06-30T23:59:59Z (`1814399999`
seconds); it stops answering on 2027-12-31T23:59:59Z.

### Config

```nginx
location /v1/ {
    add_header ____ "@1814399999";
    add_header Sunset "Fri, 31 Dec 2027 23:59:59 GMT";
    add_header Link '<https://api.example.com/docs/v1-retirement>; rel="deprecation"';
    proxy_pass http://api-v1;
}
```

### Answer

`Deprecation`

### Why

RFC 9745 defines the `Deprecation` response header field whose value is a
Structured Field Date, written as `@` followed by seconds, as in its
example `Deprecation: @1688169599`; it is "a hint", and "the act of
deprecation does not change any behavior of the resource". `Sunset` (RFC
8594) is the companion for the date the resource stops answering, in
HTTP-date form, and "MUST NOT be earlier than the one given in the
Deprecation header field". A client that parses only the `@` form must
still treat other shapes as the hint they are; GitHub, for instance,
documents its `Deprecation` value as an HTTP date.

### Probe

GitHub sends its `Deprecation` header as an HTTP-date. What should a
client that expects only the `@` form do with it, and why does the RFC
call the header a hint?

## backend-engineering-BR-03-breaking-change-what-breaks-q06

```yaml
id: backend-engineering-BR-03-breaking-change-what-breaks-q06
format: what-breaks
difficulty: 4
tags: [url-change, redirects, method-preservation]
source: https://www.rfc-editor.org/rfc/rfc9110.html#name-301-moved-permanently
last-verified: 2026-09-28
status: verified
```

### Stem

`POST /v1/users/{id}/orders` is moving to `POST /v1/orders?user_id={id}`,
and the old path must be gone from the router in three months. Pick how
the old path answers in the meantime.

Constraints: 80 integrations; many post from server-side HTTP clients
that follow redirects; the old path is removed at the three-month mark
for a router rewrite.

### Scenario

An SDK that follows redirects posts an order to the old path the day
after the switch.

### Options

- A) Answer the old path with 308 and a `Location` of the new URL for three months, then with 410 Gone
- B) Answer the old path with 301 and a `Location` of the new URL for three months, then with 410 Gone
- C) Alias the old path onto the new handler and keep serving both paths for as long as anyone calls the old one
- D) Answer the old path with 410 Gone from the switch date, with a body linking to the migration guide

### Answer

A

### Why

RFC 9110 keeps a historical trap in 301: "a user agent MAY change the
request method from POST to GET for the subsequent request. If this
behavior is undesired, the 308 (Permanent Redirect) status code can be
used instead." Node's `fetch` does exactly that (reproduced below): the
301 arrives at the new URL as a GET with no body, the 308 as the POST it
was. A client that does not follow redirects on POST sees the 308 itself,
so the response body must say where to go, and the three-month `Sunset`
tells it when.

### Tradeoffs

- A) fits — accept: clients that do not follow POST redirects still break and must be told, and the body is replayed to a URL that must carry the user id itself.
- B) breaks at the POST — redirect-following clients turn it into a bodiless GET of `/v1/orders?user_id=7`, which lists orders instead of creating one.
- C) wins when the old path may live on — here the router rewrite removes it at three months, so the alias only postpones the same break.
- D) wins when telemetry already shows zero callers on the old path — as the final step, not the first; on day one it fails 80 integrations at once.

### Verified-output

```
301: server saw GET /v1/orders?user_id=7 body=(none)
308: server saw POST /v1/orders?user_id=7 body={"sku":"A1"}
```
Node v22.22.3 built-in `fetch` (undici) against an in-process `http` server that redirects the old path

### Probe

An SDK does not follow redirects on POST. What does it receive, what do
you put in the 308 response body, and which header tells it the
deadline?

## backend-engineering-BR-03-breaking-change-what-breaks-q07

```yaml
id: backend-engineering-BR-03-breaking-change-what-breaks-q07
format: mcq
difficulty: 4
tags: [date-versioning, header-versioning, defend-choice]
source: https://docs.stripe.com/api/versioning
last-verified: 2026-09-28
status: verified
```

### Stem

You chose date-based versions pinned per account, with a per-request
header override, over `/v2/` in the URL. A reviewer says URL versions are
simpler and cache-friendly. Which argument best defends your choice?

Constraints: four to six breaking changes a year, each touching one or two
fields; 200 integrations; responses are cached by a CDN keyed on URL; a
version is supported for 24 months.

### Options

- A) URL versions force every client to migrate the moment `/v2/` ships and `/v1/` retires, whereas a pinned date lets each account move on its own schedule
- B) Header versions are invisible to the CDN, so all versions share one cache entry per URL and the cache configuration stays exactly as simple as it is today
- C) Pinned versions mean old response shapes never have to be removed from the codebase, so the team is spared all of the retirement work that URL versions impose on it each time
- D) Each small breaking change becomes its own dated version a client can test with one header and adopt one at a time; a URL version bundles a year of them into one migration

### Answer

D

### Why

Stripe's scheme is built for exactly this cadence: an account's requests
use "your Stripe account's default API version ... unless you override it
by setting the Stripe-Version header", so a client tries the next dated
version on one request, fixes the one or two fields it touches, and moves
its default. With `/v2/` the same five changes either accumulate into a
rare large migration or spawn a path per change. The scheme's own cost is
where the reviewer is half right: the CDN must `Vary` on the version
header, or one version's shape is served to another's callers.

### Tradeoffs

- A) wins when breaking changes arrive as one wholesale redesign every few years — a `/v2/` is then the honest shape; small frequent changes are not that.
- B) wins when responses are not cached at all — here the CDN must `Vary` on the header, or a response shaped for one version is served to callers of another.
- C) breaks at the 24-month policy — versions retire and answer 410 afterwards, so retirement work exists under either scheme; only its granularity differs.
- D) fits — accept: per-account version state, a `Vary` on the header at every cache, and response shaping for every supported version at once.

### Probe

A customer's account is pinned to a three-year-old version nobody chose
on purpose. Who moves it forward, and how do they find out what breaks
before they do?

## backend-engineering-BR-03-breaking-change-what-breaks-q08

```yaml
id: backend-engineering-BR-03-breaking-change-what-breaks-q08
format: predict-output
difficulty: 4
tags: [redirects, fetch-behavior, post-to-get]
source: https://www.rfc-editor.org/rfc/rfc9110.html#name-301-moved-permanently
last-verified: 2026-09-28
status: verified
```

### Stem

Before moving an endpoint you test how a redirect-following client
replays a POST. The script sends the same POST to a server that answers
301 once and 308 once, each with a `Location` for the new path, and logs
what reaches the new path. What does it print?

Constraints: Node 22 built-in `fetch`; the body is `{"sku":"A1"}`.

### Code

```js
for (const code of ['301', '308']) {
  await fetch(`${base}/v1/users/7/orders`, { method: 'POST',
    headers: { 'x-redirect': code, 'content-type': 'application/json' }, body: '{"sku":"A1"}' })
  console.log(`${code}: server saw ${seen.pop()}`)   // seen: "<METHOD> <url> body=<body or (none)>"
}
```

### Options

- A) Both lines show `POST /v1/orders?user_id=7 body={"sku":"A1"}`, since a redirect replays the request as sent
- B) Both lines show `GET /v1/orders?user_id=7 body=(none)`, since redirects are followed as GET by every client
- C) `301: server saw GET /v1/orders?user_id=7 body=(none)` and `308: server saw POST /v1/orders?user_id=7 body={"sku":"A1"}`
- D) `301: server saw POST /v1/orders?user_id=7 body={"sku":"A1"}` and `308: server saw GET /v1/orders?user_id=7 body=(none)`

### Answer

C

### Why

RFC 9110 allows the 301 behavior "for historical reasons": the user agent
"MAY change the request method from POST to GET", and 308 exists so that
the method is kept. `fetch` takes the permission for 301 and drops the
body with the method. In the same test, a 308 to another host reached the
new server without the `Authorization` header the client had sent, while
a same-origin 308 kept it; a moved endpoint on a new host therefore breaks
authenticated clients even when the method survives.

### Why not

- A) True for 307 and 308 only; 301 and 302 carry the historical permission to switch to GET.
- B) 308 was defined so that the method is preserved; no client following the RFC downgrades it.
- D) Reverses the two codes; the downgrade belongs to 301.

### Verified-output

```
301: server saw GET /v1/orders?user_id=7 body=(none)
308: server saw POST /v1/orders?user_id=7 body={"sku":"A1"}
```
Node v22.22.3 built-in `fetch` (undici); a second run redirecting with 308 from `localhost` to `127.0.0.1` printed `authorization=(absent)` at the target, and a same-origin 308 printed `authorization=Bearer t0k`

### Probe

The new path lives on another host. What does `fetch` do with the
`Authorization` header on that redirect, and what does it mean for the
moved endpoint?

## backend-engineering-BR-03-breaking-change-what-breaks-q09

```yaml
id: backend-engineering-BR-03-breaking-change-what-breaks-q09
format: order-steps
difficulty: 4
tags: [version-retirement, deprecation, sunset]
source: https://www.rfc-editor.org/rfc/rfc9745.html
last-verified: 2026-09-28
status: verified
```

### Stem

Order the retirement of an API version, from the day its successor ships
to the day it stops answering.

Constraints: date-based versions pinned per account; a version is
supported for 24 months after its successor; requests without a version
header get the account's default.

### Steps

- A) Publish the new dated version and its changelog, with the old version still the default for accounts that have not opted in
- B) Add `Deprecation` and a `Link` with `rel="deprecation"` to the old version's responses once its closing date is decided
- C) Add `Sunset` with the date the old version stops answering, no earlier than the deprecation date
- D) After the sunset date, answer requests pinned to the old version with 410 Gone, and serve unpinned requests the next oldest supported version

### Answer

A, B, C, D

### Why

Deprecation precedes sunset by definition: RFC 9745 requires that "the
timestamp given in the Sunset HTTP header field MUST NOT be earlier than
the one given in the Deprecation header field", and the deprecation is a
hint that changes no behavior, so it can go out as soon as the date is
known. GitHub's closing-down rules supply the last step: after the
window, requests for the retired version "receive a 410 Gone response",
and "requests that do not specify an API version default to the next
oldest supported version", which is how an unpinned client experiences
the retirement as a silent behavior change.

### Probe

A client sends no version header at all. Which version serves it after
the sunset, and why is that a breaking change for that client even
though nothing they sent changed?

## backend-engineering-BR-03-breaking-change-what-breaks-q10

```yaml
id: backend-engineering-BR-03-breaking-change-what-breaks-q10
format: what-breaks
difficulty: 5
tags: [type-change, expand-contract, unversioned-api]
source: https://docs.github.com/en/rest/about-the-rest-api/api-versions
last-verified: 2026-09-28
status: verified
```

### Stem

`address` is a formatted string in `GET /customers/{id}`, and support
needs structured lines and a postcode within four weeks. Pick the change.

Constraints: the API has no versioning scheme today and one is planned
for next quarter; 50 integrations; most of them print `address` on
shipping labels.

### Scenario

A label-printing integration receives the response the day after the
change.

### Options

- A) Change `address` in place to an object with `line1`, `line2`, `city` and `postcode`, and announce it two weeks ahead
- B) Add `address_parts` next to `address`, keep the string as it is, and mark `address` as deprecated in the docs
- C) Introduce the versioning scheme now and ship the object form of `address` under its first new version
- D) Serve the object form only to requests that send `Accept: application/vnd.example.customer+json; version=2`

### Answer

B

### Why

"Changing the type of a parameter or response field" is a breaking change
on any published list, and without a versioning scheme there is no
channel through which a client can opt into it: every integration gets
whatever the one response shape is. Adding a field is the only change the
50 integrations already tolerate, so the structured form ships next to
the string, and the string's retirement becomes the first job of the
versioning scheme when it lands.

### Tradeoffs

- A) breaks at the label printer — it prints the object's string form, `[object Object]` in JavaScript, on every label the day after the change.
- B) fits — accept: two representations of one fact kept consistent on every write, until the versioning scheme retires the string.
- C) wins when the four weeks can wait a quarter — the scheme is not built, and a versioning design rushed for one field is the one you keep.
- D) wins when clients already negotiate media types — here 50 integrations send a bare `Accept`, and the scheme planned for next quarter would be a second one.

### Probe

The versioning scheme lands next quarter. What happens to `address` and
`address_parts` then, and which of the two ships in the first dated
version?
