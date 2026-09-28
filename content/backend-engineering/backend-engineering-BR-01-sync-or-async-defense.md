---
lesson: backend-engineering-BR-01-sync-or-async-defense
title: "Sync or async: defend your choice"
skill: backend-engineering
track: failure-handling
level: BR
status: verified
version-pin: "PostgreSQL 17.11, Node 22.22.3 with pg 8.23.0 (code items); concepts unpinned"
question-count: 10
updated: 2026-09-28
---

## backend-engineering-BR-01-sync-or-async-defense-q01

```yaml
id: backend-engineering-BR-01-sync-or-async-defense-q01
format: mcq
difficulty: 4
tags: [sync-vs-async, payment-capture, defend-choice]
source: https://www.rfc-editor.org/rfc/rfc9110.html#name-202-accepted
last-verified: 2026-09-28
status: verified
```

### Stem

You kept `POST /checkout` synchronous: the app waits up to 8 s for the
card capture instead of receiving 202 and polling. A reviewer says every
payment call should be asynchronous. Which argument best defends your
choice?

Constraints: capture p99 3 s; 2.1% of captures are declined and the
customer must pick another card in the same flow; SQS is already in the
account; the receipt is shown on the checkout screen.

### Options

- A) The customer has to act on the outcome in the same interaction, and a 3 s p99 fits the 8 s budget, so an async round trip adds a poll and no benefit
- B) A queue would add a broker to the payment path that the team does not run today, so the synchronous call is the smaller operational surface
- C) A synchronous call gives exactly-once capture, because the client learns the result in the same request, whereas a queued capture can be delivered twice
- D) Polling adds at least one poll interval, about 1 s, to every checkout, and the product team measures conversion loss per added second

### Answer

A

### Why

Sync versus async is decided by who needs the outcome and when: the
declined customer must choose another card now, and the 3 s p99 sits well
inside the budget, so a 202 would only move the same wait into a polling
loop. RFC 9110 describes 202 as "intentionally noncommittal", for work
whose result the caller does not need to hold the connection for; a card
decline is the opposite case. The defense stays honest about its price: a
processor incident that pushes p99 past 8 s turns into user-facing
timeouts, which is why the handler needs a deadline shorter than the budget
and a fallback that answers 202 with a status URL once the deadline passes.

### Tradeoffs

- A) fits — accept: each request pins a connection for up to 8 s, and a processor incident becomes timeouts on the checkout screen unless a deadline and a 202 fallback exist.
- B) wins when there is no queue to lean on — here SQS is in the account, so the argument is wrong on its facts and a reviewer will say so.
- C) breaks at a lost response — a synchronous capture whose reply times out leaves the same unknown outcome as a queued one; only an idempotency key settles it.
- D) wins when every capture succeeds and only latency is at stake — here the decisive fact is the 2.1% of customers who must act on a decline in the same flow; a poll interval is a secondary cost.

### Probe

Capture p99 climbs to 25 s during a processor incident. What changes in
your design, and what does the customer see?

## backend-engineering-BR-01-sync-or-async-defense-q02

```yaml
id: backend-engineering-BR-01-sync-or-async-defense-q02
format: what-breaks
difficulty: 4
tags: [long-running-request, 202-accepted, status-resource]
source: https://www.rfc-editor.org/rfc/rfc9110.html#name-202-accepted
last-verified: 2026-09-28
status: verified
```

### Stem

`POST /reports` builds an export synchronously in 40 s median and 90 s at
p99; the load balancer closes idle connections at 60 s, so p99 users get an
error and click again, doubling the load. Pick the design.

Constraints: browser clients; the 60 s idle timeout is set by the platform
team and fixed; request handlers are capped at 30 s by the platform; a job
worker pool exists; the user must get the file in the same session.

### Scenario

A 90 s export: the load balancer drops the connection at 60 s, and the
worker finishes at 90 s with no one to answer.

### Options

- A) Raise the browser's request timeout to 120 s and disable the button until the response arrives
- B) Register a callback URL per user and have the worker call it with the download link when the report is ready
- C) Return 202 with a `Location` for a status resource; the browser polls it and downloads when it reports done
- D) Stream progress over a server-sent events connection and push the download link on it when the worker finishes

### Answer

C

### Why

RFC 9110's purpose for 202 is exactly this: to accept a request "without
requiring that the user agent's connection to the server persist until the
process is completed", with a representation that points to "a status
monitor". The handler enqueues the job and returns inside its 30 s cap, the
worker runs as long as it needs, and the browser polls a status resource
that outlives the tab: the job row is durable, so a user who returns an hour
later still resolves the same URL, and the result must be retained for at
least that window.

### Tradeoffs

- A) breaks at the load balancer — it closes the idle connection at 60 s whatever the browser is willing to wait, and the handler cap ends the request at 30 s anyway.
- B) wins when the client is a server that can receive HTTP — a browser has no endpoint to call, so the link has nowhere to go.
- C) fits — accept: a job table, a status endpoint that gets polled, and a client that must handle both 202 and a later 303 or 200. No connection has to outlive the work.
- D) wins when a handler may hold a connection for the job's duration — here the 30 s cap ends the stream before a median export finishes.

### Probe

Users close the tab and come back an hour later. What has to be true of
the status resource and of the job behind it?

## backend-engineering-BR-01-sync-or-async-defense-q03

```yaml
id: backend-engineering-BR-01-sync-or-async-defense-q03
format: predict-output
difficulty: 5
trap: true
tags: [postgres-queue, for-update, skip-locked]
source: https://www.postgresql.org/docs/17/sql-select.html
last-verified: 2026-09-28
status: verified
also: [postgres-L3-07-locking-contention]
```

### Stem

You chose a Postgres table over SQS for a small job queue. Worker 1 runs
the first block and worker 3 the second, 0.5 s later. What does worker 3
print?

Constraints: PostgreSQL 17, READ COMMITTED; rows 1, 2 and 3 are unstarted;
worker 1 commits after 2 s without changing the row it selected.

### Code

```sql
-- worker 1
BEGIN;
SELECT id, payload FROM jobs WHERE started_at IS NULL ORDER BY id FOR UPDATE LIMIT 1;
SELECT pg_sleep(2);
COMMIT;

-- worker 3, started 0.5 s later
\timing on
BEGIN;
SELECT id, payload FROM jobs WHERE started_at IS NULL ORDER BY id FOR UPDATE LIMIT 1;
COMMIT;
```

### Options

- A) At once, `2 | email 2`: the locked row is passed over and the next free row is returned
- B) After about 1.5 s, `1 | email 1`: the row worker 1 held, since its commit left the row still unstarted
- C) After about 1.5 s, `2 | email 2`: the wait ends and the row is skipped because it was locked when the scan reached it
- D) At once, `ERROR: could not obtain lock on row in relation "jobs"`, because a plain `FOR UPDATE` does not wait for a locked row

### Answer

B

### Why

A plain `FOR UPDATE` waits for the holder's transaction to end and then
locks the row; only `SKIP LOCKED` skips rows that "cannot be immediately
locked", and only `NOWAIT` raises an error instead of waiting. When worker
1 commits without changing the row, the re-check of `started_at IS NULL`
still passes and worker 3 receives the same job. Had worker 1 written
`started_at = now()` before its commit, the re-check would fail and worker
3 would get row 2 after the same wait. A queue built this way therefore
needs both `SKIP LOCKED` and a state change inside the claiming
transaction.

### Why not

- A) That is `SKIP LOCKED`'s behavior; without it, the statement blocks on the first locked row.
- C) A row that becomes lockable during the wait is locked, not skipped; skipping needs `SKIP LOCKED`.
- D) That error is `NOWAIT`'s; the default is to wait.

### Verified-output

```
== worker 3 (plain FOR UPDATE)
 id | payload
----+---------
  1 | email 1
Time: 1530.802 ms (00:01.531)
```
docker postgres:17 (PostgreSQL 17.11); the same run with `FOR UPDATE SKIP LOCKED` on worker 3 returned `2 | email 2` in 0.415 ms

### Probe

At 500 jobs/s with 20 workers, what does this table-based queue cost that
SQS does not, and which constraint would send you to SQS?

## backend-engineering-BR-01-sync-or-async-defense-q04

```yaml
id: backend-engineering-BR-01-sync-or-async-defense-q04
format: cloze-config
difficulty: 4
tags: [prefer-header, respond-async, opt-in-async]
source: https://www.rfc-editor.org/rfc/rfc7240.html
last-verified: 2026-09-28
status: verified
```

### Stem

You are adding an opt-in asynchronous mode to `POST /reports` for SDK
clients while browsers keep the synchronous behavior. Fill in the
preference the SDK sends so the server may answer 202 with a status
`Location`.

Constraints: the mechanism is the standard `Prefer` header (RFC 7240); a
request without it is served synchronously as today.

### Config

```http
POST /reports HTTP/1.1
Host: api.example.com
Prefer: ____
Content-Type: application/json
```

### Answer

`respond-async`

### Why

RFC 7240 defines the preference: "the 'respond-async' preference indicates
that the client prefers the server to respond asynchronously", and names
202 as how a server honors it when generating the response "will exceed
some arbitrary threshold established by the server". It is a preference,
not a command: the server may still answer 200 synchronously, and it
signals which preferences it applied with `Preference-Applied`, so an SDK
must handle both outcomes on every call.

### Probe

Under low load the server answers such a request with 200 and the full
report. Is the SDK entitled to treat that as a bug?

## backend-engineering-BR-01-sync-or-async-defense-q05

```yaml
id: backend-engineering-BR-01-sync-or-async-defense-q05
format: what-breaks
difficulty: 4
tags: [fire-and-forget, in-process-queue, durable-intent]
source: https://www.postgresql.org/docs/17/tutorial-transactions.html
last-verified: 2026-09-28
status: verified
```

### Stem

Your signup handler commits the user row, schedules the welcome email on
an in-process queue and returns 201; a few dozen emails vanish on every
deploy. Pick the fix.

Constraints: the user row commits inside the request; every user must get
the email; pods are OOM-killed about weekly and deployed daily; SQS is
available; the email provider's p99 is 2 s.

### Scenario

A deploy sends SIGTERM to a pod holding 37 queued emails.

### Options

- A) Handle SIGTERM by refusing new requests and waiting up to 30 s for the in-process queue to drain before exiting
- B) After the commit, call SQS `SendMessage` with the user id and return 201 once the queue acknowledges
- C) Insert an `email_jobs` row in the signup transaction; a worker sends the email and deletes the row, keyed by user id
- D) Send the email synchronously before the commit, and roll the signup back if the provider call fails

### Answer

C

### Why

The email is a side effect of a committed write, and the transaction is
the only "all-or-nothing operation" in the path; anything scheduled outside
it, in memory or in a queue, sits in a window where the row exists and the
intent does not. A row written in the same transaction survives SIGTERM,
OOM kills and the crash between commit and enqueue alike, and the worker
retries from it until the provider accepts. A provider-side idempotency
key is still worth sending: it dedupes retries, which is a different
failure from losing the intent.

### Tradeoffs

- A) wins when deploys are the only way a pod stops — here weekly OOM kills skip the drain, and a 30 s drain is not enough for 37 emails at a 2 s p99.
- B) breaks at the crash between COMMIT and `SendMessage` — the user exists and no message does, the dual write in queue form.
- C) fits — accept: one row per signup in the hot transaction, a worker, and a cleanup for rows the provider keeps rejecting. No committed signup can lose its email.
- D) wins when the provider is fast and a stray email for a failed signup is acceptable — here 2 s sits in every request, and a rollback after the send cannot unsend.

### Probe

The provider now accepts an idempotency key per email. Does the worker
still need the outbox row, and what does each of the two protect against?

## backend-engineering-BR-01-sync-or-async-defense-q06

```yaml
id: backend-engineering-BR-01-sync-or-async-defense-q06
format: mcq
difficulty: 4
tags: [standard-vs-fifo, ordering, defend-choice]
source: https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/standard-queues.html
last-verified: 2026-09-28
status: verified
also: [system-design-L4-05-delivery-semantics]
```

### Stem

You chose an SQS standard queue over FIFO for order-status notifications.
A reviewer points at the docs' "messages may occasionally arrive out of
order". Which argument best defends your choice?

Constraints: 8,000 status events/s at peak, sent one at a time from
handlers; every event carries the order's version number; consumers record
processed event ids; four consumer instances.

### Options

- A) Standard queues take a nearly unlimited rate of sends, and the version number lets a consumer drop an older event, so reordering is harmless and duplicates are already handled
- B) FIFO takes at most 300 unbatched sends per second per partition, so 8,000 events/s sent one at a time would need batching or many partitions to fit through
- C) FIFO message groups keyed by order id would give per-order ordering, and per-order volume is tiny, so FIFO could carry this without any version field in the events
- D) Ordering does not matter for notifications at all, since a customer only glances at the latest status, so any queue type works and the standard queue is simply the cheaper one

### Answer

A

### Why

The docs' description of standard queues is the whole case: "a nearly
unlimited number of API calls per second", at-least-once delivery, and
messages that "may occasionally arrive out of order". The consumers
already pay for those two properties, with an id table for duplicates and
a version compare before applying, so ordering in the queue would buy
nothing. A consumer that applies an event without comparing versions is
the only way "shipped" can be overwritten by "packed".

### Tradeoffs

- A) fits — accept: consumers keep the dedupe table and the version compare forever, and a stale event can arrive after a newer one at any time.
- B) wins when the account cannot use FIFO high throughput mode — the docs give each partition up to 300 unbatched sends/s and partitions scale with message groups, so the reviewer can answer the cap; the version field is what makes ordering unnecessary.
- C) wins when strict per-order order is required by consumers that cannot version — here the version compare exists, so FIFO's per-group serialization pays for nothing.
- D) breaks at the customer's screen — without the version compare, "packed" overwrites "shipped"; the argument drops the mechanism that makes standard safe.

### Probe

A consumer shows "shipped" and then "packed" for one order despite the
version numbers. Which step did it skip, and how do you make it
impossible to skip?

## backend-engineering-BR-01-sync-or-async-defense-q07

```yaml
id: backend-engineering-BR-01-sync-or-async-defense-q07
format: what-breaks
difficulty: 4
tags: [graceful-degradation, deadlines, sync-chain]
source: https://sre.google/sre-book/addressing-cascading-failures/
last-verified: 2026-09-28
status: verified
```

### Stem

Checkout calls inventory, pricing and tax synchronously inside a 900 ms
p99 budget; when the tax service's p99 rose from 80 ms to 20 s, every
checkout failed. Pick the design for the tax call.

Constraints: the tax amount must be shown before the customer pays; rates
change monthly, and finance accepts a rate table under a month old only
while the live service is unavailable; three downstream calls per
checkout; you own checkout, not tax.

### Scenario

The tax service degrades to a 20 s p99 for an hour.

### Options

- A) Make the tax call asynchronous: place the order with an estimated tax and reconcile it when the tax service answers later
- B) Keep the call synchronous behind a 300 ms deadline and a circuit breaker, falling back to the monthly rate table when it fails
- C) Move the whole checkout onto a queue and show a processing screen until inventory, pricing and tax have all answered
- D) Compute tax from the monthly rate table on every checkout and remove the live call to the tax service from the request path entirely

### Answer

B

### Why

The requirement is synchronous (tax before payment), so the question is
how a synchronous call fails: the SRE book's answer is to bound it with a
deadline and "serve degraded results" rather than let one dependency
consume the whole budget. A 300 ms deadline keeps the 900 ms budget intact,
the breaker stops paying the deadline on every call once tax is known to be
down, and the rate table answers within the tolerance finance stated, which
covers outages only; retries could not help either, since three attempts
against a 20 s p99 cannot fit in 900 ms.
Orders computed from the fallback need a marker so finance can reconcile
them against the live service later.

### Tradeoffs

- A) wins when tax may be finalized after purchase, as on an invoice — here the amount must be on screen before the customer pays.
- B) fits — accept: a rate that may be up to a month old during incidents, breaker and fallback code, and a reconciliation marker on affected orders.
- C) breaks at the customer — the total is still needed before payment, and the queue only moves the 20 s wait behind a "processing" screen.
- D) wins when finance accepts table rates for every order — here it accepts them only while the live service is down, so a table-only checkout misprices orders on healthy days.

### Probe

The fallback table is three weeks old and one jurisdiction changed its
rate yesterday. Who carries the difference, and how do you find the
affected orders?

## backend-engineering-BR-01-sync-or-async-defense-q08

```yaml
id: backend-engineering-BR-01-sync-or-async-defense-q08
format: debug-snippet
difficulty: 4
tags: [poison-message, redrive-policy, retry-loop]
source: https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/sqs-dead-letter-queues.html
last-verified: 2026-09-28
status: verified
also: [system-design-L3-04-event-driven]
```

### Stem

Since moving invoice generation behind a queue, one worker has logged the
line below every 30 s for 3 hours and the queue's oldest-message age keeps
climbing. Which reading of the setup explains it?

Constraints: one worker process; it throws on a malformed payload and
does not delete the message.

### Code

```hcl
resource "aws_sqs_queue" "invoices" {
  name                       = "invoices"
  visibility_timeout_seconds = 30
  message_retention_seconds  = 345600
}
```

```
ERROR invoice worker: cannot parse payload  messageId=7c1e... approximateReceiveCount=412
```

### Options

- A) The visibility timeout is shorter than the parse attempt, so the message reappears while the worker is still working on it
- B) The worker deletes messages only on success, and the fix is to delete each message in a finally block, on success and on any exception
- C) The retention of 4 days keeps the message alive; lowering it to an hour would drop the bad message sooner
- D) The queue has no redrive policy, so a message that fails is redelivered without bound instead of moving aside after N receives

### Answer

D

### Why

The queue does what it was told: an undeleted message becomes visible
again after each 30 s timeout, forever, until retention ends four days
later. A redrive policy sets `maxReceiveCount`, "the number of times a
consumer can receive a message from a source queue before it is moved to a
dead-letter queue", which is the property that bounds a poison message's
retries while keeping it for inspection. Deleting on exception would stop
the loop by discarding the invoice.

### Why not

- A) A parse failure takes milliseconds; the receive count grows because each attempt fails and the message is never deleted, not because attempts overlap.
- B) Deleting on any exception turns every transient failure into a lost invoice; the loop is the symptom of a missing bound, not of a missing delete.
- C) Retention decides when the queue discards the message; it does not stop the redeliveries during those hours and loses the invoice at the end.

### Probe

`maxReceiveCount` is set to 5, and a downstream outage now makes every
invoice fail four times before succeeding. What does the dead-letter queue
look like the next morning, and what do you change?

## backend-engineering-BR-01-sync-or-async-defense-q09

```yaml
id: backend-engineering-BR-01-sync-or-async-defense-q09
format: order-steps
difficulty: 4
tags: [sync-to-async-migration, prefer-header, deprecation]
source: https://www.rfc-editor.org/rfc/rfc7240.html
last-verified: 2026-09-28
status: verified
```

### Stem

`POST /exports` is synchronous and used by 60 integrations; you are making
it asynchronous without breaking any of them. Order the rollout.

Constraints: integrations upgrade on their own schedule; no step may
change what an unchanged client receives until it is announced.

### Steps

- A) Add the job table, the worker and the status resource, while the endpoint still runs the export inline
- B) Honor `Prefer: respond-async` with 202 and a status `Location`; requests without it stay synchronous
- C) Update the SDKs to send the preference and poll, and track the share of calls still without it
- D) Announce the switch with `Deprecation` and `Sunset` on synchronous responses, then make 202 the default after the sunset date

### Answer

A, B, C, D

### Why

RFC 7240 makes the preference opt-in: a server "can honor" it with 202,
and a request that does not carry it is unaffected, so step B changes
nothing for the 60 unchanged clients. The status resource must exist
before anyone can be sent to it, and the default can only flip once the
share of synchronous callers is known and warned; a client that sent
`Prefer: respond-async` and received 200 was never entitled to 202, which
is what keeps step C safe to ship gradually.

### Probe

Which constraint would make you skip the `Prefer` phase and flip the
default under a new API version instead?

## backend-engineering-BR-01-sync-or-async-defense-q10

```yaml
id: backend-engineering-BR-01-sync-or-async-defense-q10
format: what-breaks
difficulty: 4
tags: [webhooks, polling, partner-delivery]
source: https://docs.stripe.com/webhooks
last-verified: 2026-09-28
status: verified
```

### Stem

Your async jobs finish minutes after submission and 400 partner
integrations need the result. Pick the delivery design.

Constraints: partners must learn the result within a minute of
completion; partner endpoints are down for hours about once a month; a
partner may receive the same result twice but must be able to tell.

### Scenario

A partner's endpoint is down for 6 hours during which 900 of its jobs
finish.

### Options

- A) Polling only: each partner calls `GET /jobs/{id}` on a schedule of its own choosing until the job's status reports done
- B) A single webhook call per result, with no retries; a partner that missed one polls the job's status endpoint when it notices a gap
- C) A persistent WebSocket per partner, over which each result is pushed as it completes and acknowledged by the partner
- D) Webhooks retried with backoff for up to three days, each carrying an event id, plus an events list endpoint for catch-up

### Answer

D

### Why

Push meets the one-minute requirement, and retries with backoff are how a
push survives a dead endpoint: Stripe's documented policy is to attempt
delivery "for up to three days with an exponential back off", which covers
a 6-hour outage many times over. The event id is what lets the partner
tell a retried delivery from a new one, and the list endpoint covers the
case retries cannot: an endpoint that answers 200 and then loses the
event, which no retry policy can see.

### Tradeoffs

- A) wins when partners cannot expose an HTTP endpoint — here 400 partners polling within a minute is 400 requests per job per minute, most of them answered "not yet".
- B) breaks at the 6-hour outage — 900 results are sent once into a dead endpoint, and the partner has no signal of which jobs to poll.
- C) wins when the consumer is one always-on service — here 400 partners means 400 long-lived connections to keep alive, reconnect and replay.
- D) fits — accept: a delivery log and retry scheduler per partner, duplicate deliveries the partner must dedupe, and results retained for the list endpoint. A dead endpoint delays delivery; it does not lose it.

### Probe

A partner's endpoint returns 200 within 50 ms but processes nothing. How
does your retry policy see that, and what does the partner have to do?
