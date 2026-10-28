# Let support issue partial refunds via API

_Review Room · payments · 9 min · 8 issues_

## The PR
**refunds: POST /charges/:id/refunds**

> Customer service has been processing partial refunds by hand in the PSP dashboard: slow, error-prone, and with no record on our side of who did what. This PR exposes `POST /charges/:id/refunds` so the support tool can call it directly. It validates that the amount fits in the remaining refundable balance, calls the PSP, and stores a refund record with its status. PSP failures are stored as failed refunds and surfaced to the agent with the PSP's message, so they know what to tell the customer. Tests cover the happy path and the over-refund guard. Reviewing for correctness before support starts using it Monday.

## System context
- **payments-api** (Node.js 22, TypeScript, `node:http`). The support tool is a React SPA used by 140 agents, including outsourced vendors. The same API serves merchant dashboards: merchants authenticate with the same middleware and get role `merchant_admin`.
- **Charges**: multi-merchant (marketplace); ids are opaque strings, but they are visible in merchant exports and support tickets.
- **Support tool UX**: the "Refund" button has no disable-on-click; the SPA's HTTP client retries on network errors and on 502/504.
- **PSP refund API**: p99 7 s; an ambiguous timeout is common during PSP incidents. It accepts an `Idempotency-Key` header, and supports looking up a refund by that key.
- **Compliance**: finance needs an audit trail for every refund (who, why, when). Refunds over €500 need a team-lead approval policy (not yet built).
- **Charge lifecycle**: `authorized` → `captured` → optionally `disputed` (chargeback opened) or fully `refunded`.
- Currencies: EUR, GBP, USD.

## Files changed
- `pr/handler.ts`: domain types, caller helpers, and the refund handler.
- `pr/memory.ts`: in-memory store.
- `pr/handler.test.ts`: author tests.

## Your task
Timebox: 9 minutes. Leave review comments. For each, give:
- severity;
- the failure scenario: who triggers it, what money moves, and what our records say afterwards;
- a test that proves it.

Rank your comments: which 3 block the merge?

## Rules of the round
- Assume `Store` is backed by Postgres with the same semantics as `MemStore`, and that the methods are not wrapped in a shared transaction.
- Assume the auth middleware records the `Caller` correctly via `withCaller`.
- Run `node --test "01-review-room/08-*/**/*.test.ts"` from `skill_streak_labs/node/`.
