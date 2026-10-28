# Someone Else's Receipt

_Incident Drill · payments · 24 min_

## Incident report

- **Ticket:** SEC-P1-0060, opened by the partner support team. Severity P1 (cross-tenant data exposure).
- **Reported by:** Globex, an API customer.
- **Impact:** Globex received another merchant's charge confirmation: a different charge id, amount, currency and tenant id. Their own charge was never created, so their customer did not pay.
- **Frequency:** rare, but more than once. Both merchants involved use the same open-source e-commerce plugin.

## Evidence

Globex's request and the response they got:

```
POST /charges
X-Api-Key: sk_live_globex_…
Idempotency-Key: order-1001
{"amount_cents":1200,"currency":"EUR"}

HTTP/1.1 201 Created
Idempotent-Replayed: true
Location: /charges/ch_00001
{"id":"ch_00001","tenant_id":"tn_acme","amount_cents":5000,"currency":"USD","status":"succeeded"}
```

Gateway log around it:

```
10:14:02.118  POST /charges  201  tenant=tn_acme    idem_key=order-1001  handler_ms=212
10:31:47.540  POST /charges  201  tenant=tn_globex  idem_key=order-1001  handler_ms=0
```

Charges table: no row for `tn_globex` at 10:31.

From the plugin's source: `idempotencyKey = "order-" + order.number`.

## System context

- `POST /charges` is composed as `auth -> idempotency -> handler`. `auth` resolves `X-Api-Key` to a tenant and sets `req.tenantId` before anything else runs.
- Responses below 500 are stored for 24 hours (Redis in production, `Store` here) and replayed for retries with the same key.
- Keys are chosen by the client. The API docs say "a unique value per logical operation".
- Code: [`app/idempotency.ts`](app/idempotency.ts), [`app/charges.ts`](app/charges.ts). Existing tests: [`app/app.test.ts`](app/app.test.ts) (all green).

## Your task (24 min)

1. Explain how Globex got Acme's response, using the log lines.
2. Write a failing test that reproduces it before touching the code.
3. Fix the middleware, then ask what other misuse of the same mechanism your fix should also reject.
4. Treat it as an incident: what do you tell Acme and Globex, and what do you purge?

## How to run

From `skill_streak_labs/node/`:

```
node --test "02-incident-drills/10-*/**/*.test.ts"
npm run typecheck
```
