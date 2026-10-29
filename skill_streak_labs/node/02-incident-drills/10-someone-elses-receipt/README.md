# Someone Else's Receipt

Practice brief: [PROBLEM.md](PROBLEM.md) · code: [app/](app/)

_Incident Drill · payments · 24 min_

## Symptom
Customer A submits a charge. Minutes later Customer B submits a charge and gets back A's payment confirmation. The idempotency layer leaks across tenants.

## Likely root causes
1. **Cache key is the raw `Idempotency-Key` header only.** Keys are client-chosen and not globally unique (`order-1001`, a timestamp, an SDK default), so B's key collides with A's. Smell: `store.get(req.headers['idempotency-key'])`.
2. **No request fingerprint.** The same key with a different body should be a 422, but the code replays the stored response.
3. **Scope missing method/route.** A refund with the same key replays a charge response.
4. **Shared mutable response state.** Capturing into a module-level buffer/array, or caching a reference that the next request mutates (in Node: a `chunks` array or object hoisted outside the middleware closure).
5. **Key derived from non-tenant data** (hash of amount + currency only).

Walking the logs: Acme's 10:14 request stored its response under `order-1001`; Globex's 10:31 request with the same key hit the cache (`handler_ms=0`, `Idempotent-Replayed: true`), so the handler never ran and no Globex charge exists.

## How to reproduce and test it here
`node:test` against `newServer()` on an ephemeral port with `fetch`.

- `the same key from different tenants is independent`: Acme then Globex with `order-1001`; assert Globex isn't a replay, gets its own `tenant_id` and amount, and one Globex charge exists. Buggy: replayed Acme's body.
- `the same key with a different body is rejected`: Acme twice with `order-1002`, different amounts → 422. Buggy: 201 replay.
- Also worth having: same key on a different route doesn't replay; concurrent identical requests (`Promise.all`) produce one charge (needs an atomic reserve, see Fix); replay keeps status and `Location`.

## Fix
- Scope the key: `${tenantId}:${method}:${route}:${idempotencyKey}`, tenant from `auth`, never from the body.
- Fingerprint the request (SHA-256 of the raw body, or of a canonical JSON) and store it; mismatch → 422.
- A request body is a stream that can be read once. To fingerprint it, buffer it in the middleware, hang it on the request (`req.rawBody`, added to the `Request` interface) and have `ChargeAPI.create` parse `req.rawBody` instead of iterating `req`, or the handler sees an empty body and returns 400.
- Reserve atomically before running the handler (`SET key in_progress NX PX ...` in Redis, or a unique insert in Postgres) so concurrent duplicates get 409 instead of a second charge.
- Store status, headers (set via `setHeader` so `getHeaders()` sees them) and body; don't store 5xx.
- Verified 2026-10-29: tenant/method/url-scoped key, SHA-256 fingerprint and `req.rawBody` read by the handler, in a scratch copy, pass both repro tests and the 4 existing tests.

## Debugging approach to narrate in the interview
1. Compare the two requests' `Idempotency-Key` values: equal means collision; different means shared state.
2. Inspect the store's key format (`redis-cli --scan --pattern '*order-1001*'`): no tenant prefix.
3. Did the handler run for B? `handler_ms=0` and no charge row: the replay path served it.
4. Incident: PII/payment-data leak. Find all keys written by more than one tenant, notify both sides, purge the cache, and make sure B's customers were actually charged (or retry).

## Interview follow-ups
- TTL? Longer than the client's max retry window; Stripe (API v1) may prune keys once they are at least 24h old (verified docs.stripe.com/api/idempotent_requests, 2026-10-27).
- Cache errors too? Deterministic 4xx yes; never 5xx/transient, so the retry can succeed.
- Redis or DB? A DB row in the same transaction as the charge gives atomicity; Redis is faster but can lose records on failover.
- Who generates keys? The client (UUIDv4 per logical operation); the server scopes it.
- Why monkey-patch `res.end` at all? Express-style middlewares capture responses that way; it's fragile (streams, `res.write`), so prefer having the handler return a value the middleware stores.

## Verification
- Planted bug: `idempotency()` keys the store by the raw `Idempotency-Key` header with no tenant, route or body fingerprint (hypotheses 1–3).
- `node --test` passes on `app/` (4 tests) and `tsc --noEmit` is clean (2026-10-27).
- `app/solution.test.ts.txt` copied to `app/zz_repro.test.ts`: both tests fail on the buggy code (Globex gets a replay of `ch_00001` for `tn_acme`; different body returns 201, not 422).
- repro verified failing: yes
