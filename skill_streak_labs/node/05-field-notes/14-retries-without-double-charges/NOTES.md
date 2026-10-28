# Retries Without Double Charges

_Field Note · Payments, Distributed Systems · ~35 min_

## Mental model

Exactly-once *delivery* doesn't exist over an unreliable network: a sender who gets no response cannot tell "lost request" from "lost response", so it must retry and the receiver may see duplicates. What you *can* build is exactly-once **effect**: at-least-once delivery plus a receiver that recognises repeats and returns the original outcome instead of acting again. In payments the recognition handle is an **idempotency key**: one per logical operation, chosen by the client, scoped to the caller, bound to a fingerprint of the request, and recorded *atomically* with the effect.

```
client                         API (idempotency layer)                    DB / PSP
 key=K, body=B ─────────────>  reserve (tenant,K) atomically
                                 └ new  → state=in_progress, hash(B)
                                          run handler ─────────────────>  charge (pass K to PSP)
                                          store status+headers+body, state=completed
 <──────────── 201 ──────────X (lost)
 retry key=K, body=B ───────>  reserve (tenant,K)
                                 └ exists, completed, hash matches → replay 201 (no new charge)
                                 └ exists, in_progress           → 409 + Retry-After
                                 └ exists, hash differs          → 422 (key reused for a different request)
```

## Mechanics

**Key design.**
- The client generates the key (UUIDv4) once per *user intent* (the "Pay" tap), persists it locally, and reuses it on every retry, including after an app restart. A new key per attempt defeats the whole mechanism.
- The server scopes keys by caller: the primary key is `(tenant_id, key)`. A global key namespace lets customer B replay customer A's response (cross-tenant data leak).
- Store a fingerprint (hash of method + path + canonical body). The same key with a different fingerprint → `422`. Silently replaying would hide client bugs and could confirm the wrong amount.

**Atomic reservation.** Check-then-act (`SELECT`; if missing, process; then `INSERT`) races: two concurrent retries both see "missing" and both charge. Reserve atomically:
- Postgres: `INSERT INTO idempotency_keys(tenant_id, key, request_hash, state, locked_until) VALUES (...) ON CONFLICT DO NOTHING RETURNING ...`. If no row is returned, read the existing row and branch on its state.
- Redis: `SET idem:{tenant}:{key} in_progress NX PX 30000`, then store the final response. Redis isn't in the same transaction as your DB write, so a crash between them needs recovery logic.

**State machine.** `in_progress` → `completed(status, headers, body)`; or → released on *retryable* failure (5xx before any side effect, timeouts that you've reconciled). An `in_progress` record needs a lease (`locked_until`), so a crashed worker doesn't wedge the key forever; after expiry, a retry may take over, but only after checking whether the side effect already happened.

**Make the record and the effect atomic.** Best case: the idempotency row, the payment row, and the ledger entries are in *one* DB transaction. If the effect is external (the PSP), use a recovery-point design: persist the intent ("about to call PSP with key K") → call the PSP with *your* idempotency key → persist the result. On a crash, resume from the last recovery point and re-call the PSP with the same key; the PSP dedupes. (Brandur Leach's "atomic phases" pattern.)

**What to cache.** Final outcomes, including definitive business errors (402 card declined), so retries get the same answer. Don't cache transient failures (503, timeouts before the effect), because the client should be able to retry them. Stripe (API v1) draws the line differently: once endpoint execution has begun, it saves the status and body, 500 errors included, and replays them for that key (docs.stripe.com/api/idempotent_requests, checked 2026-10-28). Requests that failed validation or collided with a concurrent request using the same key are not saved. Caching a 500 is the conservative choice when you can't tell whether the side effect happened; releasing the key is only safe when you know it didn't. Store the full response: status, relevant headers (`Location`), and body.

**Retention.** Keep keys longer than the longest client retry horizon (including offline mobile queues). Stripe (API v1) may prune keys once they are at least 24 hours old (verified in docs.stripe.com/api/idempotent_requests, 2026-10-27). After pruning, a reused key is treated as new, so clients must not retry after that window.

**Downstream and async.** Webhooks and queue consumers get duplicates too: dedupe by event id in a `processed_events` table written in the same transaction as the effect. Outgoing calls carry derived keys (`K:capture`, `K:refund:1`) so each step is idempotent at the provider.

**Natural idempotency where possible.** `PUT /payments/{client_generated_id}` with create-if-absent semantics, unique constraints on business identifiers (`order_id` for a capture), and state transitions guarded by `WHERE state = 'authorized'`.

## Trade-offs

| Store for keys | Atomic with business write | Latency | Failure mode | Fit |
|---|---|---|---|---|
| Same Postgres as payments | Yes (one txn) | +1 insert | Shares DB load | Default for payments |
| Redis `SET NX` | No | Lowest | Crash between Redis and DB; eviction loses keys | High-volume, lower stakes |
| Per-instance memory | No | Lowest | Useless behind an LB; lost on deploy | Never for money |

| Duplicate request policy | Client experience | Safety |
|---|---|---|
| Replay stored response | Same as first call | Safe |
| 409 while in progress | Retry later | Safe; client must back off |
| 422 on fingerprint mismatch | Explicit error | Prevents misuse |
| Re-run handler | Unpredictable | Double effects |

## Failure modes in production

- **Symptom:** double charges spike during a mobile network incident. **Cause:** the client generated a new key per attempt, or the server's check-then-set raced. **Fix:** key per intent persisted on the client; atomic `INSERT ... ON CONFLICT` reservation; a 50-request `Promise.all` concurrency test (in Node the race lives between `await`s).
- **Symptom:** customer B received customer A's receipt. **Cause:** keys not scoped by tenant. **Fix:** `(tenant_id, key)` primary key; a cross-tenant test.
- **Symptom:** a payment stuck "processing" forever; retries get 409 indefinitely. **Cause:** the worker crashed after reserving; no lease. **Fix:** `locked_until` lease plus a recovery job that reconciles with the PSP.
- **Symptom:** after a PSP outage, retries keep failing even though the PSP recovered. **Cause:** the 503 response was cached as final. **Fix:** cache only definitive outcomes.
- **Symptom:** duplicate charges only on retries that hit a different pod. **Cause:** in-memory key store per instance. **Fix:** a shared durable store.
- **Symptom:** a ledger shows the refund twice. **Cause:** the webhook consumer isn't idempotent; the PSP redelivered the event. **Fix:** a `processed_events(event_id)` unique insert in the same transaction as the ledger write.

## Worked interview answer

*Prompt: "Mobile clients retry the charge call on timeout and we've had double charges. Fix it."*

"The timeout means the outcome is unknown, so the client must retry, which means the server has to make retries harmless. I'd introduce an Idempotency-Key.

Client side: generate a UUID once when the user taps Pay, persist it, and reuse it on every retry, even after an app restart.

Server side: a table `idempotency_keys` with primary key `(tenant_id, key)`, a hash of the request, a state, a lease timestamp, and the stored response. On each request I do an atomic `INSERT ... ON CONFLICT DO NOTHING`. If I won the insert, I process. If not, I read the row: completed with a matching hash means I replay the stored status and body; in progress means I return 409 with Retry-After; a different hash means 422.

The charge, the payment row, the ledger entries and marking the key completed happen in one transaction where possible. The PSP call is external, so I pass our key to the PSP as its idempotency key; if we crash mid-call, the retry repeats the PSP call with the same key and the PSP dedupes.

I'd cache final results including declines, but not transient 5xx. Keys live longer than the client's retry window; Stripe's own window is at least 24 hours. Webhooks and consumers dedupe by event id the same way.

And I'd prove it with tests: 50 concurrent requests with one key produce exactly one charge, two tenants sharing a key never see each other's responses, and a mismatched body gets 422."

## Hands-on lab

**Part A — runnable now, zero dependencies:** [`lab/idempotency.ts`](lab/idempotency.ts) models the idempotency table in memory, with a random 0–3 ms `await` per "DB call".

```bash
node lab/idempotency.ts
```

Measured output (Node v22.22.3, 2026-10-27; the 201/409 split varies run to run):

```
naive check-then-set, 50 concurrent same key: charges=50
atomic reserve, 50 concurrent same key: charges=1 statuses={"201":1,"409":49}
tenant scope: charges=2 t2 body={"id":2,"tenant":"t2","amount":20}
fingerprint mismatch: status=422 charges=1
replay identical: true
```

The point for Node: one thread does **not** make check-then-set safe. Every `await` between "is the key there?" and "store the key" lets the other 49 requests run their check too. Atomicity comes from doing check and set in one step (here a synchronous `has`+`set` with no `await` between; in production a single `INSERT ... ON CONFLICT DO NOTHING RETURNING`), and across instances only the database can give it.

**Part B — against Postgres (needs Docker; not run here).**

```sql
-- docker run -d --name idem -e POSTGRES_PASSWORD=x -p 5439:5432 postgres:18
CREATE TABLE idempotency_keys(
  tenant_id text, key text, request_hash text NOT NULL,
  state text NOT NULL, locked_until timestamptz,
  status int, body jsonb, PRIMARY KEY (tenant_id, key));
CREATE TABLE charges(id bigserial PRIMARY KEY, tenant_id text, amount int);
```

```ts
// reserve: the heart of the middleware — `npm i pg` (not installed in this repo)
const reserve = `INSERT INTO idempotency_keys(tenant_id,key,request_hash,state,locked_until)
                 VALUES ($1,$2,$3,'in_progress', now() + interval '30 seconds')
                 ON CONFLICT DO NOTHING RETURNING key`;
const won = (await pool.query(reserve, [tenant, key, hash])).rowCount === 1;
```

Tests (`node --test`), with a `pg.Pool` of at least 50 connections so the requests really race in Postgres:
1. `concurrent same key`: 50 calls via `Promise.all`, tenant `t1`, key `k`, same body. Expected: `SELECT count(*) FROM charges` = 1; every response is 201 (replay) or 409.
2. `tenant scope`: `t1/k` with amount 10, then `t2/k` with amount 20. Expected: 2 charges; the `t2` response body shows 20.
3. `fingerprint mismatch`: `t1/k` amount 10, then `t1/k` amount 99. Expected: 422 and still 1 charge.
4. `replay identical`: the second call returns the byte-identical body and status 201.
5. Break it on purpose: replace the insert with `SELECT` then `INSERT` and rerun test 1. Expected: more than one charge (Part A shows the same effect in memory).

## Node.js angle

- Single-threaded does not mean atomic: any `await` between "key exists?" and "store key" lets other requests through (the lab charges 50 times). Reserve atomically in the DB (`INSERT ... ON CONFLICT DO NOTHING RETURNING`).
- Do the reservation, the effect and the stored response on one checked-out `pg` client in one transaction when the effect is local; when it is a PSP call, pass a derived idempotency key to the PSP too.
- Capturing the response in Express-style middleware means wrapping `res.json`/`res.end`; streamed responses can't be replayed byte-for-byte, so make idempotent endpoints return small JSON bodies.
- Webhook consumers: dedupe on the provider's event id in a `processed_events` table written in the same transaction as the side effect.

## Further reading

- Stripe API docs, "Idempotent requests": https://docs.stripe.com/api/idempotent_requests
- Brandur Leach, "Implementing Stripe-like Idempotency Keys in Postgres" (2017).
- IETF draft, "The Idempotency-Key HTTP Header Field" (httpapi WG).
- Kleppmann, *DDIA* (1st ed.), chapter 12, "Aiming for Correctness": "Exactly-once execution of an operation" and "The end-to-end argument for databases".
- Saltzer, Reed, Clark, "End-to-End Arguments in System Design" (1984).
