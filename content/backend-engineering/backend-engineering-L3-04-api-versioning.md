---
lesson: backend-engineering-L3-04-api-versioning
title: API versioning & deprecation
skill: backend-engineering
track: api-contracts
level: L3
status: verified
version-pin: "concepts unpinned; live probes against api.github.com on 2026-09-28"
question-count: 12
updated: 2026-09-28
---

## backend-engineering-L3-04-api-versioning-q01

```yaml
id: backend-engineering-L3-04-api-versioning-q01
format: mcq
difficulty: 3
tags: [versioning-scheme, date-versions, per-account-pin]
source: https://docs.github.com/en/rest/about-the-rest-api/api-versions
last-verified: 2026-09-28
status: verified
```

### Stem

Your public API has 30 partner integrations that upgrade on their own
schedule, and product plans one or two small breaking field changes a month
across different endpoints. Which versioning scheme do you adopt?

Constraints: 4 backend devs; a partner must be able to keep the behavior it
integrated against for at least a year; no breaking change may reach an
integration that did not ask for it.

### Options

- A) A major version number in the URL path (`/v1`, `/v2`); each breaking change opens a new major, and the previous major stays up for a year after the next one ships
- B) A dated version per breaking change, pinned per account at signup and overridable per request by header, with a compatibility layer per version
- C) No versions: only additive changes are allowed, and each breaking change is expressed as a new field or endpoint beside the old one
- D) A version in the `Accept` media type (`application/vnd.acme.v2+json`) negotiated per resource, so each endpoint evolves on its own

### Answer

B

### Why

This is the model GitHub and Stripe run: "Breaking changes will be released
in a new API version", the version name "is based on the date when the API
version was released", requests select it with a header, and "any additive
(non-breaking) changes will be available in all supported API versions"
(GitHub API versions). A pinned account keeps its date until it opts in, so
monthly breaks never reach an integration that did not ask, and additive
work still ships everywhere at once.

### Tradeoffs

- A) wins when breaking changes are rare and bundled into a yearly major — here one or two a month would mean either 24 live majors or partners forced through big-bang upgrades.
- B) fits — accept: a transform layer per dated version that grows every month, and a version-aware test matrix. A partner keeps its pinned date until it opts in, whatever ships meanwhile.
- C) wins when every change can be expressed additively — here renames and type changes are the plan, and "old field beside new" leaves both forever with no way to retire the old one.
- D) wins when resources need to evolve independently and clients already negotiate media types — here a partner pins its whole integration, and 30 partners negotiating per endpoint multiplies the support matrix.

## backend-engineering-L3-04-api-versioning-q02

```yaml
id: backend-engineering-L3-04-api-versioning-q02
format: what-breaks
difficulty: 4
tags: [default-version, header-less-clients, unauthenticated]
source: https://docs.github.com/en/rest/about-the-rest-api/api-versions
last-verified: 2026-09-28
status: verified
```

### Stem

You are adding dated versions to an API that never had them; the first draft
gives requests without a version header the newest version. Which default do
you ship?

Constraints: 2,000 existing integrations send no header; a quarter of traffic
is unauthenticated public reads; the first breaking version ships next month.

### Scenario

Next month's release renames a response field; every integration that sends
no header would receive the renamed field on the day it ships.

### Options

- A) Default to the version that was current when the account was created, stored on the account, as Stripe does
- B) Default to the newest version, and email every registered integration a month before each breaking release
- C) Default to one fixed version, the one before the first break, for every header-less request, as GitHub does, and keep it there
- D) Reject header-less requests with 400 and a link to the versioning guide, so that every client has to state the version it wants explicitly

### Answer

C

### Why

"Requests without the X-GitHub-Api-Version header will default to use the
2022-11-28 version" (GitHub): the default is the version the header-less
world was built against, and it does not move, so a client that never sends
a header is asking for what it integrated with. A per-account default is the
other correct answer when every caller has an account; a quarter of this
traffic has none.

### Tradeoffs

- A) wins when every request is authenticated and an account exists to hold the pin — here a quarter of the traffic has no account to look up.
- B) breaks at the first breaking release — every header-less integration gets the renamed field that day, and the email reaches whoever still reads the address on file.
- C) fits — accept: the default version ages forever, and every new client must send the header to get anything newer. No existing client sees a change it did not ask for.
- D) wins when there are no header-less clients yet (a brand-new API) — here 2,000 integrations would start failing the day the rule ships.

## backend-engineering-L3-04-api-versioning-q03

```yaml
id: backend-engineering-L3-04-api-versioning-q03
format: debug-snippet
difficulty: 4
tags: [deprecation-header, sunset-header, structured-date]
source: https://www.rfc-editor.org/rfc/rfc9745.txt
last-verified: 2026-09-28
status: verified
```

### Stem

A PR adds retirement headers to the responses of the old `2024-01-15`
version; the reviewer says the values are "backwards". What is wrong?

Constraints: the version was declared deprecated on 2026-06-30 23:59:59 UTC
and stops responding on 2026-12-31 23:59:59 UTC; RFC 9745 and RFC 8594 are
the target.

### Code

```
HTTP/1.1 200 OK
Deprecation: Thu, 31 Dec 2026 23:59:59 GMT
Sunset: @1782863999
Link: <https://developer.example.com/orders-migration>; rel="deprecation"
```

### Options

- A) The dates and formats are swapped: `Deprecation` takes the deprecation date as `@seconds`, `Sunset` the shutdown as an HTTP-date, and Sunset may not precede Deprecation
- B) `Deprecation` must lie in the future to be valid; once the date has passed the header is dropped from responses and only `Sunset` is sent until the shutdown
- C) `Sunset` belongs on the new version's responses, so that migrated clients learn the old one is going away; the old version's responses need only `Deprecation`
- D) The `Link` relation should be `sunset`, since the linked page is about the retirement; `deprecation` is reserved for a link to the general deprecation policy

### Answer

A

### Why

RFC 9745: Deprecation "is an Item Structured Header Field; its value MUST be
a Date" (the `@1688169599` form), and the date "may be in the future ... or
in the past". The Sunset timestamp "MUST NOT be earlier than the one given
in the Deprecation header field", and "for historical reasons the Sunset
HTTP header field uses a different data format for date", the HTTP-date of
RFC 8594. Correct here: `Deprecation: @1782863999` (2026-06-30) and
`Sunset: Thu, 31 Dec 2026 23:59:59 GMT`.

### Why not

- B) A past date is defined: "the resource in context was deprecated at that date"; the header stays as long as the resource does.
- C) Sunset "indicates that a URI is likely to become unresponsive at a specified point in the future" and belongs on the URI that will go away.
- D) RFC 9745 uses `rel="deprecation"` for exactly this documentation link; a `sunset` link may be added beside it, it does not replace it.

## backend-engineering-L3-04-api-versioning-q04

```yaml
id: backend-engineering-L3-04-api-versioning-q04
format: order-steps
difficulty: 3
tags: [version-retirement, sunset, 410-gone]
source: https://www.rfc-editor.org/rfc/rfc8594.txt
last-verified: 2026-09-28
status: verified
also: [system-design-L2-06-api-design]
```

### Stem

Version `2024-01-15` of your API must be retired; 40 accounts are still
pinned to it. Order the retirement.

Constraints: dated versions pinned per account; your policy promises 12
months of support after a successor ships; the retirement must not surprise
any machine client.

### Steps

- A) Confirm a successor version that covers every operation of `2024-01-15` has been available for the promised 12 months
- B) Announce it in-band and out-of-band: `Deprecation` and `Sunset` headers on every `2024-01-15` response, a `Link rel="deprecation"` to the migration guide, and a message to the 40 pinned accounts
- C) Watch request counts per version until `2024-01-15` traffic is zero or comes only from accounts that acknowledged the date
- D) On the Sunset date, answer `2024-01-15` requests with `410 Gone` and a body listing the supported versions

### Answer

A, B, C, D

### Why

Nothing can be retired before its replacement has been available for the
promised window (A first). The Sunset header exists so that a service's plan to take a resource away can
be learned in advance, in-band (RFC 8594), which reaches the SDKs whose
owners do not read email, and the human message reaches the rest (B).
Measuring is what turns "we announced it" into "we know who has not moved"
(C). 410 is the status for a resource that is gone and "likely to be
permanent" (RFC 9110), and it comes last, on the date the headers promised
(D).

## backend-engineering-L3-04-api-versioning-q05

```yaml
id: backend-engineering-L3-04-api-versioning-q05
format: cloze-config
difficulty: 3
tags: [deprecation-header, structured-date, machine-readable]
source: https://www.rfc-editor.org/rfc/rfc9745.txt
last-verified: 2026-09-28
status: verified
```

### Stem

Fill the header that tells machine clients this version was deprecated on
2026-12-31 23:59:59 UTC, in the format RFC 9745 requires.

Constraints: the value shown is the Structured Field date for that instant;
the shutdown date is announced separately.

### Config

```
HTTP/1.1 200 OK
Content-Type: application/json
____: @1798761599
Link: <https://developer.example.com/versions>; rel="deprecation"; type="text/html"
```

### Answer

`Deprecation`

### Why

RFC 9745 defines the Deprecation response header field, whose value "MUST be
a Date" in Structured Field form, `@` followed by seconds since the epoch
(1798761599 is 2026-12-31 23:59:59 UTC). Sunset, the other retirement header,
uses an HTTP-date, so an `@` value cannot be Sunset. The `rel="deprecation"`
link is the companion the RFC shows beside the header.

## backend-engineering-L3-04-api-versioning-q06

```yaml
id: backend-engineering-L3-04-api-versioning-q06
format: mcq
difficulty: 3
tags: [410-gone, retired-version, status-codes]
source: https://www.rfc-editor.org/rfc/rfc9110.txt
last-verified: 2026-09-28
status: verified
```

### Stem

After the retirement date, requests still arrive for version `2024-01-15`
from 3 integrations; the gateway currently drops the header and serves the
newest version. What should those requests get?

Constraints: the retirement was announced with Deprecation and Sunset headers
a year ahead; the newest version renamed two fields those integrations read.

### Options

- A) `410 Gone` with a problem-details body naming the supported versions and linking the migration guide
- B) `404 Not Found`, since the requested version no longer exists on the server and there is nothing at that address
- C) `400 Bad Request` with the same body, since the client's version header now carries a value that is not valid
- D) The oldest supported version, silently, since it is the closest thing to what the client asked for

### Answer

A

### Why

RFC 9110: 410 "indicates that access to the target resource is no longer
available at the origin server and that this condition is likely to be
permanent", while 404 "ought to be used" when the server "does not know, or
has no facility to determine, whether or not the condition is permanent".
GitHub documents 410 for a version "that is no longer supported". Serving
another version silently hands the integrations renamed fields with a 200.

### Tradeoffs

- A) fits — accept: those 3 integrations fail hard on the retirement date and support handles them. The status says "permanent" and the body says where to go.
- B) wins when the version never existed or the server cannot tell retired from unknown — here the retirement is known and permanent, the case 410 was defined for.
- C) wins when the value is malformed or unknown rather than retired (GitHub answers an unknown version string with 400 and the supported list) — here the value is a real version that was retired.
- D) breaks at the renamed fields — the integrations get a 200 with a shape they never coded against, so the failure moves from a clear error to a silent one downstream.

## backend-engineering-L3-04-api-versioning-q07

```yaml
id: backend-engineering-L3-04-api-versioning-q07
format: what-breaks
difficulty: 4
tags: [webhook-versioning, account-default, endpoint-pin]
source: https://docs.stripe.com/api/versioning
last-verified: 2026-09-28
status: verified
```

### Stem

On your Stripe-style platform (account default version, per-request header
override, webhooks sent to the account's endpoints), a customer upgraded
their account default to test a new version and their production webhook
consumer broke. Which platform change do you make?

Constraints: customers test new versions on one service while others keep
running; webhook payload shapes differ between versions.

### Scenario

The account's default moved from `2025-03-01` to `2026-08-26`; every webhook
payload the platform sent to that account changed shape the same minute,
including to the consumer that was not part of the test.

### Options

- A) Make the per-request header the only way to select a version and remove account defaults, so nothing changes shape without a code change
- B) Block account default upgrades while any webhook endpoint on the account received events in the last 30 days
- C) Send webhook payloads in every version the account has ever used, so each consumer picks the shape it understands
- D) Let each webhook endpoint pin its own API version at creation, and have endpoints without a pin follow the account default

### Answer

D

### Why

Stripe's own rule: "Webhook events also use your account's default API
version unless you set an API version during endpoint creation". A request
can carry its version because the caller sends it; a webhook has no caller,
so its shape must be pinned on the receiving endpoint or it follows whatever
the account default becomes, which is what broke the consumer.

### Tradeoffs

- A) breaks at webhooks — no request carries the header when the platform sends events, so some default must decide their shape.
- B) wins when accounts run a single service and never test in production — here testing on one service while others keep running is the stated way of working.
- C) wins when consumers can be trusted to ignore versions they do not know — here one payload per version ever used multiplies delivery, signing and storage for every event.
- D) fits — accept: a version field on endpoints, and consumers that must move endpoint pins one by one. The account default no longer reaches a pinned consumer.

## backend-engineering-L3-04-api-versioning-q08

```yaml
id: backend-engineering-L3-04-api-versioning-q08
format: mcq
difficulty: 4
tags: [open-enum, mobile-clients, enum-values]
source: https://docs.stripe.com/api/versioning
last-verified: 2026-09-28
status: verified
also: [data-intensive-L3-08-dataflow-api-evolution]
```

### Stem

Your mobile app crashes when `order.status` carries a value it does not
know, app builds stay in use for 18 months, and product wants to add
`status: "held"` next sprint. How do you ship it?

Constraints: you own both the API and the app; the API is date-versioned per
client; old app builds cannot be changed.

### Options

- A) Add `held` now; the crashes are limited to old builds, and the store's forced-update prompt retires those within a few weeks of the next release
- B) Do not add enum values at all; add a boolean `on_hold` field beside `status`, so no existing switch statement in any build ever meets a new value
- C) Add `held` now and map it to `pending` for any request whose `User-Agent` reports an app build older than next sprint's, until those builds age out
- D) Gate `held` behind a new API version that only next sprint's build requests, and write that build to treat `status` as open, with a fallback branch

### Answer

D

### Why

Stripe documents an open enum as backward-compatible only for code with "a
safe fallback, such as a default branch in a switch statement, to
gracefully handle values your integration doesn't yet recognize". The
existing builds have no fallback, so for them a new value is a breaking
change, which is what a new version is for. The new build opts in and is
written open, so the value after `held` needs no version at all.

### Tradeoffs

- A) breaks at every held order viewed on an old build — 18 months of builds without a fallback branch are in the field, and a store prompt cannot force them off the phone.
- B) wins when the enum is closed by contract and the clients are third parties you cannot version — here you own the client, and a parallel boolean leaves `status` saying `pending` for held orders forever.
- C) wins when no versioning exists and the user agent is trustworthy — here a dated version is the mechanism already built for this, and User-Agent is set by whoever sends the request.
- D) fits — accept: one more dated version to maintain, and the old version must map `held` to an existing value, so old builds show a held order as pending.

## backend-engineering-L3-04-api-versioning-q09

```yaml
id: backend-engineering-L3-04-api-versioning-q09
format: debug-snippet
difficulty: 3
tags: [unknown-version, 400-vs-410, status-semantics]
source: https://docs.github.com/en/rest/about-the-rest-api/api-versions
last-verified: 2026-09-28
status: verified
```

### Stem

Your gateway answers every `Api-Version` value it does not serve with
`410 Gone`, and a teammate puts GitHub's documented rule and its live output
side by side with it below. What is wrong with your gateway's rule?

Constraints: your API has retired dated versions, and header typos arrive
daily; your SDKs treat 410 as "migrate to a newer version" and 400 as "fix
the request"; GitHub's dated versions start at 2022-11-28, so `2020-01-01`
never was one.

### Code

```
# docs.github.com, API versions: "If you specify an API version that is no
# longer supported, you will receive a 410 Gone response."

$ curl -s -H "X-GitHub-Api-Version: 2020-01-01" https://api.github.com/octocat
{
  "message": "Bad Request",
  "errors": "The version you specified in the \"X-GitHub-API-Version\" request header, \"2020-01-01\", is not a supported version. The following versions are currently supported: \"2026-03-10\" (most recent) and \"2022-11-28\".",
  "documentation_url": "https://docs.github.com/rest",
  "status": "400"
}
```

### Options

- A) A never-issued value is answered like a retired one; answer unknown values with 400 and the supported list, keep 410 for retired
- B) 410 is wrong in every case: GitHub's live output shows 400 is the status for any version the server does not serve, retired or not
- C) Unknown values should fall back to the default version with a 200, the way GitHub treats a request that carries no version header
- D) Both cases should get 404 Not Found, since no representation of the resource exists under a version the server does not serve

### Answer

A

### Why

410 "indicates that access to the target resource is no longer available at
the origin server and that this condition is likely to be permanent" (RFC
9110), which presupposes the version once existed; a typo is a bad request.
GitHub splits the two exactly so: 410 for a version "no longer supported",
400 with the supported list for a value that never was a version
(reproduced). Your SDKs branch on the status, so a typo answered with 410
sends its caller off to migrate instead of fixing one header.

### Why not

- B) GitHub's documented rule keeps 410 for versions it has retired; the 400 in the output is for a value that was never a version.
- C) The default applies to a missing header; a typo served silently as the default returns a 200 with a shape the client did not ask for.
- D) 404 says nothing about permanence or what to send instead; the resource exists, and the header is what the server rejects.

### Verified-output

```
{
  "message": "Bad Request",
  "errors": "The version you specified in the \"X-GitHub-API-Version\" request header, \"2020-01-01\", is not a supported version. The following versions are currently supported: \"2026-03-10\" (most recent) and \"2022-11-28\".",
  "documentation_url": "https://docs.github.com/rest",
  "status": "400"
}
```
curl against https://api.github.com/octocat on 2026-09-28; `2022-11-28` and `2026-03-10` returned 200; `bogus`, `2019-01-01`, `2020-06-01`, `2022-11-27` and `2023-01-01` returned the same 400; one `2021-01-01` call returned 200 with `x-github-api-version-selected: 2022-11-28` and a repeat returned 400; the docs page listed 2026-03-10 and 2022-11-28 as the supported versions

## backend-engineering-L3-04-api-versioning-q10

```yaml
id: backend-engineering-L3-04-api-versioning-q10
format: debug-snippet
difficulty: 4
tags: [vary-header, shared-cache, header-versioning]
source: https://www.rfc-editor.org/rfc/rfc9111.txt
last-verified: 2026-09-28
status: verified
```

### Stem

Clients pinned to different versions of `GET /orders/{id}` intermittently
receive the other version's field names, only through the CDN, never when
hitting origin directly. What is the fix?

Constraints: the version is selected by the `Api-Version` request header;
responses carry `Cache-Control: public, max-age=60`; origin is correct.

### Code

```
GET /orders/42 HTTP/1.1
Api-Version: 2026-08-26

HTTP/1.1 200 OK
Cache-Control: public, max-age=60
Content-Type: application/json
ETag: "9f2c"

{"id": 42, "created_at": "2026-09-28T10:00:00Z"}
```

### Options

- A) Add `Vary: Api-Version` to every versioned response, so a cache stores one entry per version of the same URL and matches on the header
- B) Set `Cache-Control: private, no-store` on versioned responses, since a shared cache has no way to key its entries on request headers
- C) Move the version into the path (`/2026-08-26/orders/42`); caches key on the URL and nothing else, so the header is a lost cause
- D) Send a different `ETag` per version, so the cache revalidates each hit and origin returns the right shape on a 304

### Answer

A

### Why

RFC 9111: when a stored response has a Vary field, the cache "MUST NOT use
that stored response without revalidation unless all the presented request
header fields nominated by that Vary field value match those fields in the
original request". Without Vary the cache keys on method and URI, so the
first version stored is served to every pinned client for 60 s; with
`Vary: Api-Version` each version gets its own entry.

### Why not

- B) Throws away caching for every client to fix a keying problem; Vary is the mechanism shared caches have for header-selected representations.
- C) Works, but it is a breaking URL change for every pinned client; Vary is one response header.
- D) An ETag is compared on conditional requests; within `max-age` the cache serves its stored entry without asking origin.

## backend-engineering-L3-04-api-versioning-q11

```yaml
id: backend-engineering-L3-04-api-versioning-q11
format: mcq
difficulty: 3
tags: [internal-apis, expand-contract, additive-changes]
source: https://docs.github.com/en/rest/about-the-rest-api/api-versions
last-verified: 2026-09-28
status: verified
```

### Stem

Three services your team owns call each other over HTTP and deploy several
times a day, in any order. A field rename is coming; which versioning do you
use between them?

Constraints: every service can be rolled back independently; deploys are not
coordinated; no external consumers.

### Options

- A) Dated versions with per-caller pinning and a transform layer per version, the same machinery the public API already has
- B) No versions: expand (add the new field, write both), switch the readers, contract (remove the old) across successive deploys
- C) A path major per breaking change (`/v2`), with both majors served until every caller has moved over to the new one
- D) A shared client library whose version bump carries the rename, released to all three services in one deploy train

### Answer

B

### Why

Versioning machinery buys the ability to keep old behavior for clients you
cannot move; these callers are your own. Between builds you deploy yourself,
the contract only has to hold across two adjacent builds of each service,
which additive changes give for free: "adding a response field" is in
GitHub's list of additive changes that "should not break an integration",
and the removal waits until no build reads the old name.

### Tradeoffs

- A) wins when callers are outside your deploy control — here they are your own three services, and the transform layer is maintained for nobody.
- B) fits — accept: three deploys instead of one, and a period in which both fields are written. Any service can be rolled back at any step and still be understood.
- C) wins when two majors must coexist for a long time (a mobile app in the field) — here each major would be retired within days, leaving the path churn as the only lasting effect.
- D) breaks at a rollback of one service — the rolled-back caller sends the old field to a service that already dropped it, because the train assumed every service moved together.

## backend-engineering-L3-04-api-versioning-q12

```yaml
id: backend-engineering-L3-04-api-versioning-q12
format: mcq
difficulty: 3
tags: [bugfix-vs-breaking, response-field-type, pinned-versions]
source: https://docs.github.com/en/rest/about-the-rest-api/api-versions
last-verified: 2026-09-28
status: verified
```

### Stem

`GET /orders` returns `created_at` in the server's local zone with no
offset, partners have coded around it, and a PR now fixes it to UTC with a
`Z` suffix "because it is a bug". How does it ship?

Constraints: dated versions per account; 300 partner integrations; no way to
know which of them compensate for the offset.

### Options

- A) Ship the fix in place with a changelog entry; correcting a bug is not a breaking change under the versioning policy
- B) Ship the fix as a new dated version; accounts pinned before it keep the old output until they upgrade on their own
- C) Add `created_at_utc` beside the old field in every version, and mark `created_at` as deprecated in the documentation
- D) Ship the fix in place after a 30-day notice email to all 300 partners naming the exact date it changes

### Answer

B

### Why

"Breaking changes are changes that can potentially break an integration"
(GitHub), and the list includes "changing the type of a parameter or
response field"; a timestamp whose meaning shifts is a type change to any
client that parses it. The integrations that subtract the offset would be
hours wrong the day the fix lands, with a 200. Behavior clients depend on
is contract, bug or not, and the version pin is what lets you fix it for
everyone else.

### Tradeoffs

- A) breaks at every integration that subtracts the offset — their timestamps shift by the zone's offset the day the fix lands, with a 200 and no error.
- B) fits — accept: the wrong output lives on for pinned accounts, plus a transform that re-localizes timestamps for them. Nobody's parsing changes without opting in.
- C) wins when the API has no versioning at all — here it does, and the parallel field leaves two timestamps in every response for good.
- D) wins when every partner is reachable and can deploy within 30 days — here 300 integrations with unknown maintainers, and one missed email is a broken integration.
