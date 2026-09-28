---
lesson: backend-engineering-L1-02-timeouts-retries-basics
title: Timeouts & retries basics
skill: backend-engineering
track: failure-handling
level: L1
status: verified
version-pin: "PostgreSQL 17.11, Node 22.22.3 (code items); concepts unpinned"
question-count: 12
updated: 2026-09-28
---

## backend-engineering-L1-02-timeouts-retries-basics-q01

```yaml
id: backend-engineering-L1-02-timeouts-retries-basics-q01
format: what-breaks
difficulty: 2
tags: [missing-timeout, resource-exhaustion, deadlines]
source: https://sre.google/sre-book/addressing-cascading-failures/
last-verified: 2026-09-28
status: verified
```

### Stem

Checkout calls the tax service on every order with an HTTP client that has
no timeout set, and this morning the tax service began accepting connections
without ever answering. Which change do you ship first?

Constraints: checkout runs 8 instances with 50 request slots each; tax
answers in 200 ms at p99 when healthy; orders without tax cannot be placed;
tax depends on the live cart contents.

### Scenario

```
09:02  tax p99 200 ms, checkout error rate 0%
09:05  tax stops answering (TCP accepts, no response)
09:06  checkout slots in use: 8 x 50 = 400 of 400, all waiting on tax
09:06  checkout returns nothing to anyone, including health checks
```

### Options

- A) Add 4 more checkout instances so the extra slots absorb the requests that are waiting on tax
- B) Put a 1 s deadline on the tax call and fail the order with an error when it fires
- C) Retry the tax call up to 3 times so a stuck attempt is replaced by a fresh one
- D) Precompute tax nightly per postcode and product category and read it from a table

### Answer

B

### Why

The SRE book's rule on deadlines: "Setting either no deadline or an extremely
high deadline may cause short-term problems that have long since passed to
continue to consume server resources until the server restarts." Without a
deadline every slot that touches tax stays occupied until the stuck service
answers, which is never, so the whole service stops. A deadline a few times
the healthy p99 frees the slot in 1 s and turns an outage of checkout into an
error on the orders that actually need tax right now.

### Tradeoffs

- A) breaks at 09:07 — the new instances take the next orders, each order calls tax, each slot fills and waits; 600 stuck slots instead of 400.
- B) fits — accept: during a tax outage every order fails fast with an error instead of hanging, and the deadline value must be revisited if tax's p99 moves.
- C) breaks at the first retry — without a deadline the first attempt never returns, so the retry never starts; with one, each order now holds a slot for three deadlines instead of one.
- D) wins when tax depends only on static inputs — here it depends on the live cart, so the table cannot answer the request that is stuck.

## backend-engineering-L1-02-timeouts-retries-basics-q02

```yaml
id: backend-engineering-L1-02-timeouts-retries-basics-q02
format: mcq
difficulty: 2
tags: [retry-policy, idempotent-methods, 504]
source: https://www.rfc-editor.org/rfc/rfc9110.html#name-idempotent-methods
last-verified: 2026-09-28
status: verified
also: [system-design-L3-06-idempotency-retries]
```

### Stem

You are writing the retry policy for your bank's SDK, which calls
`GET /rates` and `POST /transfers`. Which policy do you ship?

Constraints: the transfers endpoint will not accept an idempotency key until
next quarter; the SDK is used by 40 partner integrations; a gateway sits
between the SDK and the transfer service.

### Options

- A) Retry `GET /rates` on timeouts, connection errors and 503; do not retry `POST /transfers` at all
- B) Retry both endpoints up to 3 times on any error, since the SDK cannot know which failures are transient
- C) Retry both endpoints on any 5xx, 504 included, since a server error means the request was not processed
- D) Retry nothing in the SDK and document that every partner integration must implement its own retry loop

### Answer

A

### Why

RFC 9110 lets a client repeat an idempotent request "automatically if a
communication failure occurs before the client is able to read the server's
response", and GET is idempotent, so a lost rates response costs nothing to
retry. POST is not: the SDK cannot tell a transfer that never arrived from
one whose response was lost, and without a key the retry can move the money
twice. Until the key ships, the safe policy retries only the method whose
repeat is defined to be harmless.

### Tradeoffs

- A) fits — accept: a timed-out transfer surfaces as an error the partner must reconcile by hand until keys arrive; no retry can double-move money.
- B) breaks at a lost response — the transfer committed, the SDK retries, and the customer is debited twice.
- C) breaks at a 504 from the gateway — RFC 9110 defines 504 as the gateway not receiving "a timely response from an upstream server", which says nothing about whether the transfer service committed the transfer before the gateway gave up.
- D) wins when there is one caller you can review — here 40 partners would each write the policy, and the ones that retry POST are the ones you would not see until the double debit.

## backend-engineering-L1-02-timeouts-retries-basics-q03

```yaml
id: backend-engineering-L1-02-timeouts-retries-basics-q03
format: mcq
difficulty: 2
tags: [post-retry, connection-errors, request-applied]
source: https://www.rfc-editor.org/rfc/rfc9110.html#name-idempotent-methods
last-verified: 2026-09-28
status: verified
```

### Stem

A partner asks whether their client may retry `POST /transfers` after any
of four failures they see in production. Which one may it retry without an
idempotency key?

Constraints: the transfer service commits before it writes its response;
the endpoint accepts no idempotency key this quarter.

### Options

- A) A 504 Gateway Timeout from the load balancer in front of the transfer service
- B) A read timeout after the whole request body was sent, with no response bytes received
- C) A connection refused or DNS failure before any byte of the request was sent
- D) A 500 Internal Server Error from the transfer service itself

### Answer

C

### Why

RFC 9110: "A client SHOULD NOT automatically retry a request with a
non-idempotent method unless it has some means to know that the request
semantics are actually idempotent ... or some means to detect that the
original request was never applied." A refused connection or a failed DNS
lookup is that means: nothing reached the server, so nothing was applied. The
other three failures all happen after the request may have been processed.

### Tradeoffs

- A) breaks at the gateway's own deadline — 504 means the upstream did not answer the gateway in time, which is exactly what a transfer that committed slowly looks like.
- B) wins when the request carries an idempotency key — with a key the retry replays the stored result; without one, a timeout after the body was sent may follow a committed transfer.
- C) fits — accept: only failures the client can prove happened before the request left are retried, so a network blip mid-flight still surfaces as an error.
- D) breaks at a handler that commits and then fails while writing its response — the 500 arrives, the transfer stands, and the retry makes a second one.

## backend-engineering-L1-02-timeouts-retries-basics-q04

```yaml
id: backend-engineering-L1-02-timeouts-retries-basics-q04
format: predict-output
difficulty: 2
tags: [fetch-timeout, abort-signal, node]
source: https://developer.mozilla.org/en-US/docs/Web/API/AbortSignal/timeout_static
last-verified: 2026-09-28
status: verified
```

### Stem

A teammate adds a 500 ms timeout to the rates call the way shown and wants
to know what the catch block will log when the rates service takes 2 s. What
does the script print?

### Code

```js
import http from 'node:http'
const server = http.createServer((req, res) => setTimeout(() => res.end('rates'), 2000)).listen(0)
const url = `http://127.0.0.1:${server.address().port}/rates`
const t0 = Date.now()
try {
  const res = await fetch(url, { signal: AbortSignal.timeout(500) })
  console.log('got', res.status)
} catch (err) {
  console.log(`${err.name} after ${Date.now() - t0} ms: ${err.message}`)
}
server.closeAllConnections(); server.close()
```

### Options

- A) `got 200` after about 2000 ms, because a signal only aborts fetch when `abort()` is called on it
- B) `AbortError after ~500 ms: This operation was aborted`, the generic abort reason
- C) `TypeError after ~500 ms: fetch failed`, the error fetch uses for every network-level failure
- D) `TimeoutError after ~500 ms: The operation was aborted due to timeout`

### Answer

D

### Why

`AbortSignal.timeout()` "returns an AbortSignal that will automatically abort
after a specified time" and "the signal aborts with a TimeoutError
DOMException on timeout" (MDN). fetch rejects with the signal's reason, so
the catch block sees `TimeoutError`, distinguishable from a manual
`controller.abort()` (`AbortError`) and from a connection failure
(`TypeError: fetch failed`). That name is what a retry policy should branch
on: a timeout is retry-safe only for the idempotent calls of q02.

### Why not

- A) A timeout signal aborts on its own; that is the point of `AbortSignal.timeout` over a bare `AbortController`.
- B) `AbortError` is the reason for a manual `abort()`; the timeout variant carries its own name so the two can be told apart.
- C) `fetch failed` is the wrapper for connection-level failures (refused, DNS); an aborted request rejects with the abort reason itself.

### Verified-output

```
TimeoutError after 504 ms: The operation was aborted due to timeout
```

Node v22.22.3 (darwin/arm64).

## backend-engineering-L1-02-timeouts-retries-basics-q05

```yaml
id: backend-engineering-L1-02-timeouts-retries-basics-q05
format: order-steps
difficulty: 2
tags: [deadline-propagation, timeout-budget, layering]
source: https://sre.google/sre-book/addressing-cascading-failures/
last-verified: 2026-09-28
status: verified
```

### Stem

Your report endpoint is called from the mobile app through an API gateway,
and the handler runs one query against PostgreSQL. Order the five timeouts
from shortest to longest so that each layer fails cleanly before the layer
above it gives up.

### Steps

- A) The API gateway's upstream timeout for the report endpoint
- B) PostgreSQL's `statement_timeout` for the report query
- C) The handler's overall deadline for the request
- D) The mobile app's timeout on the HTTP request
- E) The API's client-side timeout on the database call

### Answer

B, E, C, A, D

### Why

The SRE book's deadline propagation has the outermost deadline set "high in
the stack" and each layer below working within what remains. Reading it
bottom-up: the database should cancel its own statement before the API's
client gives up on it, or the query keeps running after the caller left
(q09); the handler's deadline must outlast its slowest call; the gateway must
outlast the handler so the app gets the handler's error rather than a blank
504; and the app must outlast the gateway so it receives a response at all.

## backend-engineering-L1-02-timeouts-retries-basics-q06

```yaml
id: backend-engineering-L1-02-timeouts-retries-basics-q06
format: mcq
difficulty: 2
tags: [retry-limit, exponential-backoff, latency-budget]
source: https://sre.google/sre-book/addressing-cascading-failures/
last-verified: 2026-09-28
status: verified
```

### Stem

Your pricing call fails about 2% of the time with connection resets that
succeed on the next attempt, and the page that shows the price must finish
within 3 s. Which retry policy do you ship for that call?

Constraints: the call is a GET with a 400 ms timeout; pricing has had two
brownouts this quarter; product rules that a single transient reset must
not show the user an error on this first checkout screen.

### Options

- A) Up to 10 retries with a fixed 100 ms delay, so a blip is ridden out inside the budget
- B) Retry until the call succeeds, so the page shows a real price rather than an error
- C) 3 attempts in total, waiting 200 ms then 400 ms with jitter, capped so the total stays under 3 s
- D) 1 attempt and no retry; the page shows "price unavailable" and a refresh button

### Answer

C

### Why

The SRE book's retry guidance is to use randomized exponential backoff, to
limit retries per request, and to keep in mind that a "retry ripple" can
"schedule at the same time" when clients back off in lockstep. Three attempts
with 200 and 400 ms waits between them cost at most 3 x 400 + 200 + 400 =
1,800 ms, inside the 3 s budget, and cover the reset-then-succeed pattern
with one retry. The cap keeps a brownout from turning every page load into a
long stall.

### Tradeoffs

- A) breaks at the next brownout — 11 attempts per page load in 5.4 s multiplies the load on a service that is already failing, which is how a brownout becomes an outage.
- B) breaks at the 3 s budget — during a brownout the page waits for as long as pricing is down, and the attempts never stop arriving.
- C) fits — accept: about 2% of page loads pay one extra 200 ms wait, and a real outage still shows an error after 1.8 s.
- D) wins when showing an error on a transient failure is acceptable, or the call is not retry-safe (a POST without a key) — here product rules out an error for a single reset, and the GET's reset-then-succeed pattern needs one retry.

## backend-engineering-L1-02-timeouts-retries-basics-q07

```yaml
id: backend-engineering-L1-02-timeouts-retries-basics-q07
format: debug-snippet
difficulty: 2
tags: [retry-after, 429, rate-limits]
source: https://www.rfc-editor.org/rfc/rfc6585.html#section-4
last-verified: 2026-09-28
status: verified
```

### Stem

Your SMS provider allows 60 messages a minute and answers 429 above that;
your sender's retry config and its log for one message are below. Why do
all three attempts fail within a quarter of a second, and what is the fix?

### Code

```js
const retryOn = [429, 503], delayMs = 100, attempts = 3
for (let i = 1; i <= attempts; i++) {
  res = await fetch(url, { method: 'POST', body })
  if (!retryOn.includes(res.status)) break
  if (i < attempts) await new Promise(r => setTimeout(r, delayMs))
}
```

```
  20 ms POST /v1/sms attempt 1 -> 429 Retry-After: 30
 124 ms POST /v1/sms attempt 2 -> 429 Retry-After: 30
 226 ms POST /v1/sms attempt 3 -> 429 Retry-After: 30
 227 ms giving up with 429
```

### Options

- A) Raise `attempts` to 10; three tries are too few to outlast a one-minute window
- B) Add random jitter to `delayMs`; the attempts arrive in lockstep with other senders' retries
- C) Remove 429 from `retryOn`; a rate limit is a client error and must not be retried
- D) Read the `Retry-After` header and wait that long (30 s) or hand the message to a delayed job

### Answer

D

### Why

RFC 6585 says a 429 response "MAY include a Retry-After header indicating how
long to wait before making a new request", and the provider did: 30 s. A
fixed 100 ms delay ignores the one number that tells the client when the
window reopens, so all three attempts land inside the same closed window.
Sleeping for `Retry-After` (or re-enqueueing the message with that delay)
turns the same three attempts into a delivery.

### Why not

- A) Ten attempts 100 ms apart still finish within a second of a window that stays closed for 30 s.
- B) Jitter spreads attempts over milliseconds; the provider said to wait 30 s, and a 429 for a per-minute quota is not a lockstep problem.
- C) The provider says the quota resets in 30 s, so this message is deliverable; dropping it turns a delay into a lost SMS.

### Verified-output

```
  20 ms POST /v1/sms attempt 1 -> 429 Retry-After: 30
 124 ms POST /v1/sms attempt 2 -> 429 Retry-After: 30
 226 ms POST /v1/sms attempt 3 -> 429 Retry-After: 30
 227 ms giving up with 429
```

Node v22.22.3 (darwin/arm64), against an in-process `http` server that
answers every request with `429` and `Retry-After: 30`.

## backend-engineering-L1-02-timeouts-retries-basics-q08

```yaml
id: backend-engineering-L1-02-timeouts-retries-basics-q08
format: what-breaks
difficulty: 2
tags: [circuit-breaker, fail-fast, dependency-outage]
source: https://docs.aws.amazon.com/prescriptive-guidance/latest/cloud-design-patterns/circuit-breaker.html
last-verified: 2026-09-28
status: verified
```

### Stem

The card authorizer has been fully down for 20 minutes, and every checkout
now takes 6 s to fail because the authorize call is retried 3 times with a 2 s
timeout. Which change do you make?

Constraints: a stale or cached authorization is not acceptable; the
authorizer's healthy p99 is 500 ms; checkout must show a clear error within
2 s when the authorizer is down.

### Scenario

```
13:40  authorizer: 100% connection timeouts
13:41  checkout p50 6.0 s (3 attempts x 2 s), error rate 100%
13:41  checkout request slots 380 of 400 busy waiting on authorizer
```

### Options

- A) Add a circuit breaker: after a run of failures, stop calling the authorizer for 30 s and fail checkouts at once, then probe
- B) Lower the authorize timeout from 2 s to 200 ms so three attempts finish within the 2 s budget
- C) Raise the retries from 3 to 6 so a checkout is more likely to catch the authorizer coming back
- D) Serve the customer's last successful authorization from a cache for up to 10 minutes while the authorizer is down

### Answer

A

### Why

The circuit breaker pattern "can prevent a caller service from retrying a
call to another service (callee) when the call has previously caused repeated
timeouts or failures", and "is also used to detect when the callee service is
functional again" (AWS cloud design patterns). With the breaker open, a
checkout fails in milliseconds instead of 6 s, the 380 busy slots are freed
for work that can succeed, and a periodic probe closes the breaker when the
authorizer answers again.

### Tradeoffs

- A) fits — accept: a few checkouts fail fast during the 30 s after the authorizer recovers, until the probe closes the breaker; and a breaker to tune per dependency.
- B) breaks at the authorizer's healthy p99 — 500 ms is above 200 ms, so once the authorizer is back a large share of good authorizations time out.
- C) breaks at the 2 s error budget — six attempts at 2 s hold a slot for 12 s per checkout, and the slots run out sooner.
- D) wins when a stale answer is acceptable (a product price, a feature flag) — here an authorization from ten minutes ago is not one, and the constraint says so.

## backend-engineering-L1-02-timeouts-retries-basics-q09

```yaml
id: backend-engineering-L1-02-timeouts-retries-basics-q09
format: predict-output
difficulty: 2
tags: [abandoned-queries, client-timeout, statement-timeout]
source: https://www.postgresql.org/docs/17/runtime-config-client.html#GUC-STATEMENT-TIMEOUT
last-verified: 2026-09-28
status: verified
also: [postgres-L2-07-config-essentials]
```

### Stem

Your API gives the report query 1 s and then drops the connection; during a
slow spell the database's CPU stayed pinned for minutes after the API had
stopped waiting. This replay kills the client 1 s into a 10 s query and looks
at the server 2 s later: what does the last query print?

### Code

```
$ psql -c "SELECT 'report-q' AS tag, pg_sleep(10);" &   # the API's report query
$ sleep 1; kill -9 $!                                   # client gives up at 1 s
$ sleep 2
$ psql -c "SELECT state, date_trunc('second', now() - query_start) AS running_for,
           left(query, 40) AS query
      FROM pg_stat_activity WHERE query LIKE '%report-q%' AND pid <> pg_backend_pid();"
```

### Options

- A) `(0 rows)`, because the server cancels a statement as soon as the client's socket closes
- B) `active | 00:00:03 | SELECT 'report-q' AS tag, pg_sleep(10);`, because the statement runs to completion
- C) `idle in transaction | 00:00:03 | ...`, because the server stopped the statement but keeps the transaction open
- D) `active | 00:00:01 | ...`, because the server notices the closed socket at its next 1 s connection check

### Answer

B

### Why

A client that closes its socket has told the server nothing: the backend is
busy executing and will only discover the dead connection when it next tries
to read or write it, after the statement ends. The server-side control is
`statement_timeout`, which will "abort any statement that takes more than the
specified amount of time" whatever the client does; in the rerun below with
`statement_timeout = '2s'` the same probe found no row. The default is 0,
disabled, so an API timeout alone leaves the query running.

### Why not

- A) Nothing on the server watches the socket during execution; cancellation needs `statement_timeout` or an explicit cancel request.
- C) The statement was not stopped; `idle in transaction` describes a session waiting for its next command, not one executing `pg_sleep`.
- D) `client_connection_check_interval` defaults to 0, disabled; with it enabled the server would poll the socket and cancel, but that is not the default.

### Verified-output

```
 state  | running_for |                  query                  
--------+-------------+-----------------------------------------
 active | 00:00:03    | SELECT 'report-q' AS tag, pg_sleep(10);
(1 row)
```

docker postgres:17 (PostgreSQL 17.11), `client_connection_check_interval = 0`;
with `SET statement_timeout = '2s'` before the query, the same probe printed
`(0 rows)`.

## backend-engineering-L1-02-timeouts-retries-basics-q10

```yaml
id: backend-engineering-L1-02-timeouts-retries-basics-q10
format: cloze-config
difficulty: 2
tags: [statement-timeout, server-side-cancel, role-settings]
source: https://www.postgresql.org/docs/17/runtime-config-client.html#GUC-STATEMENT-TIMEOUT
last-verified: 2026-09-28
status: verified
```

### Stem

After q09 you want every query the reporting API runs to be cancelled by the
database itself after 5 s, without touching application code or the
server-wide config. Fill in the parameter.

### Config

```sql
ALTER ROLE report_api SET ____ = '5s';
```

### Answer

`statement_timeout`

### Why

`statement_timeout` aborts "any statement that takes more than the specified
amount of time", measured "from the time a command arrives at the server
until it is completed by the server", so it fires whether or not the client
is still listening. Setting it per role scopes the cancel to the reporting
API's connections; the docs advise against setting it in `postgresql.conf`
because it would also cancel maintenance and migration statements.
`idle_in_transaction_session_timeout` is the sibling for sessions that hold
a transaction open while doing nothing, not for a running statement.

## backend-engineering-L1-02-timeouts-retries-basics-q11

```yaml
id: backend-engineering-L1-02-timeouts-retries-basics-q11
format: mcq
difficulty: 2
tags: [deadline-propagation, remaining-budget, downstream-calls]
source: https://sre.google/sre-book/addressing-cascading-failures/
last-verified: 2026-09-28
status: verified
```

### Stem

Your order handler has a 5 s deadline; it has spent 2 s on the inventory
call and is about to call pricing. What timeout does it give the pricing
call?

Constraints: pricing's own default client timeout is 10 s; the gateway
returns 504 to the app at 6 s; pricing's healthy p99 is 300 ms.

### Options

- A) Pricing's default of 10 s, which the pricing team tuned for their own service
- B) 5 s, the same deadline the handler itself received from the gateway
- C) The 3 s that remain of the handler's own 5 s deadline
- D) A fixed 2 s, matching what the inventory call just took

### Answer

C

### Why

The SRE book's deadline propagation: "if server A selects a 30-second
deadline, and processes the request for 7 seconds before sending an RPC to
server B, the RPC from A to B will have a 23-second deadline". The handler has
3 s left; a longer pricing timeout lets pricing keep working on a request
whose caller has already returned an error, which the book names as a common
theme in cascading outages: "servers spend resources handling requests that
will exceed their deadlines on the client".

### Tradeoffs

- A) breaks at second 5 — the handler's deadline ends, the app gets an error, and pricing spends up to 5 more seconds on a response nobody will read.
- B) breaks at the same point 2 s later than A — the handler's deadline is absolute, so restarting the full 5 s at each hop lets the call chain outlive it.
- C) fits — accept: the pricing call gets less than its usual budget on a slow inventory day, and the handler must track elapsed time.
- D) wins when a call's budget is set by the callee's service level rather than what remains (a fixed 2 s is above pricing's p99) — here that ignores the 3 s left and would be wrong on a day inventory took 4 s.

## backend-engineering-L1-02-timeouts-retries-basics-q12

```yaml
id: backend-engineering-L1-02-timeouts-retries-basics-q12
format: predict-output
difficulty: 1
tags: [exponential-backoff, backoff-cap, retry-delays]
source: https://sre.google/sre-book/addressing-cascading-failures/
last-verified: 2026-09-28
status: verified
```

### Stem

A teammate wrote the delay schedule for the SDK's retries and wants the
sequence checked before adding jitter. What does the script print?

### Code

```js
const base = 100, cap = 2000
const delays = [0, 1, 2, 3, 4, 5].map((n) => Math.min(cap, base * 2 ** n))
console.log(delays.join(' '))
```

### Answer

`100 200 400 800 1600 2000`

### Why

Each attempt doubles the delay, `base * 2 ** n`, until the cap: the sixth
value would be 3,200 ms, and `Math.min` holds it at 2,000. The SRE book
recommends exponential backoff so a struggling dependency sees fewer attempts
the longer it struggles, and a cap so a client that has retried many times
does not wait minutes between attempts; jitter, added next, spreads clients
that would otherwise retry in the same instant.

### Verified-output

```
100 200 400 800 1600 2000
```

Node v22.22.3 (darwin/arm64).
