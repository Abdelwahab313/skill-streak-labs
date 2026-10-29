# Let support issue partial refunds via API

Practice brief: [PROBLEM.md](PROBLEM.md) · code: [pr/](pr/)

_Review Room · payments · 9 min · 8 issues_

## Scenario
Support processes partial refunds manually in the PSP dashboard with no audit trail. PR exposes `POST /charges/:id/refunds` for the support tool.

## Issues planted in `pr/`
1. **Over-refund across `await`** — the handler reads the charge, checks `amount <= captured - refunded`, awaits the PSP (p99 7 s), and only then calls `addRefunded`. Concurrent requests (a double-click, two agents on one ticket) all pass the check while the first is still at the PSP. Needs a row lock or a conditional reserve (`UPDATE … SET refunded = refunded + $1 WHERE refunded + $1 <= captured`) before the PSP call.
2. **No idempotency** — the "Refund" button has no disable-on-click, and nothing accepts an `Idempotency-Key` or passes one to the PSP, even though the PSP supports it. Every double-click is a second refund.
3. **Ambiguous PSP outcomes become automatic double refunds** — any PSP rejection, including a timeout (common during PSP incidents, when the refund may well have gone through), is stored as `failed` and returned as **502**. The SPA's HTTP client retries 502 and 504 by itself, so a timeout re-sends the request with no agent involved, and with no idempotency (#2) that's a second refund. Our records then say "failed" for money that moved. The raw PSP error message also goes to the client, which includes outsourced vendors. Ambiguous outcomes should be stored as `pending`, answered with a status the SPA doesn't auto-retry (for example 202 with the refund id), and resolved by looking the refund up at the PSP by idempotency key.
4. **Amount and currency not validated** — `JSON.parse(...) as RefundRequest` is a cast, not a check. `0` and negative amounts pass the guard: `-1` is sent to the PSP and lowers `refunded`, opening room for a later over-refund. `currency` is never compared with the charge, so a "10 GBP" request refunds 10 EUR. A string amount slips through too: `{"amount":"25"}` passes the guard by coercion, and `refunded += amount` turns `0` into the string `"025"`; `{"amount":"abc"}` passes because `NaN` comparisons are false. Amounts are floats. A body that is valid JSON but not an object (`null`, `42`) parses fine, and once the charge loads, `body.amount` throws a `TypeError` inside the async handler; nothing catches the rejected promise, so Node 22 exits the process: one request restarts the pod.
5. **No authorization beyond "logged in"** — the handler only checks that a caller exists. Merchant dashboards use the same middleware with role `merchant_admin`, and charge ids appear in merchant exports, so one merchant can refund another merchant's charge (`merchantId` is never compared). Support roles aren't checked, there are no per-agent limits, and the over-€500 approval policy isn't enforced (at minimum, block amounts over €500 until it exists).
6. **No audit trail** — the PR's stated motivation. `reason` is parsed and dropped, the agent id is never stored, and the `Refund` record has no actor. The failed-path `saveRefund` error is swallowed with `.catch(() => {})`.
7. **PSP call and DB writes aren't atomic** — PSP success, then `addRefunded` rejects (or the process restarts): 500, no refund record, money moved. `addRefunded` succeeds, then `saveRefund` rejects: the total is bumped with no record behind it. Nothing is in one transaction, there's no `pending` state, and nothing reconciles.
8. **Charge state ignored** — `status` is never checked. An `authorized` (uncaptured) charge can be "refunded"; a `disputed` charge can be refunded while the chargeback also pays the customer, so the money goes out twice; a fully refunded charge never moves to `refunded`.

Merge blockers, in order: #1 and #2/#3 (each lets one ticket refund the customer twice) and #5 (any merchant can move another merchant's money). #4's string coercion is close behind: it corrupts `refunded`.

## How to test it here
Write `pr/review.test.ts` (`node:test` against a real `node:http` server on port 0; the caller injected with `withCaller`; a PSP fake that counts calls, totals refunds, awaits `setTimeout(20)` and can reject) and run `node --test "01-review-room/08-*/**/*.test.ts"` from `skill_streak_labs/node/`. Each test below fails on the PR as submitted unless marked.
- `concurrent refunds never exceed captured` — `Promise.all` of 20 refunds of 30 on a 100 charge — the PSP refunds ≤ 100 in ≤ 3 calls.
- `same key twice gives one refund` — two requests with `idempotency-key: click-1` — the PSP refunds 25 once.
- `PSP timeout: pending and not auto-retried` — PSP rejects with a `TimeoutError` — the response is neither 502 nor 504, and the stored refund is `pending`.
- `invalid amounts return 400` — table: `0`, `-1`, `"25"`, `"abc"`, `10 GBP` on a EUR charge — each 400. Add `101` as a **regression row**: the guard already rejects it.
- `non-object JSON body returns 400` — store returns a captured charge; POST bodies `null`, `42` and `"x"`, each with `AbortSignal.timeout(1000)` — each 400. On the PR `node:test` reports `TypeError: Cannot read properties of null (reading 'amount')`; outside the test runner the process exits.
- `other merchant's charge gets 404` — caller `merchant_admin` of `m_2` on a charge of `m_1` — 404 or 403.
- `no support role gets 403` — caller with no roles — 403.
- `records who and why` — the stored refund (or audit row) contains the agent id and the reason.
- `disputed or uncaptured charge returns 409` — `disputed` and `authorized` charges — 409.
- `PSP succeeded, DB failed: refund still recorded` — a store whose `addRefunded` rejects — a refund record still exists (as `pending` for the reconciler).

## What a good fix looks like
- Require `Idempotency-Key` from the support tool; scope it by caller.
- Runtime validation at the boundary: `amount` is a positive safe integer in minor units, `currency` equals the charge's, `reason` is a non-empty string from a known set.
- One transaction: check role, merchant and charge state; lock the charge (`SELECT … FOR UPDATE`) or do the conditional reserve; insert the refund as `pending` with agent id, reason and amount; commit.
- Call the PSP outside the transaction with `Idempotency-Key` = refund id and an `AbortSignal.timeout(...)`.
- Second transaction: `succeeded` (store the PSP ref, post the ledger reversal) or, on a definite decline, `failed` and release the reserve. Ambiguous errors stay `pending`; a reconciler looks them up at the PSP by key.
- Map PSP errors to safe messages for agents; never answer an ambiguous outcome with 502/504.
- Policy layer: support roles only, per-agent limits, and the over-€500 approval step.

## Review comment drafts
- **blocker**: check-then-write around a 7 s awaited PSP call; concurrent requests all pass the check. Reserve the amount in the DB before calling the PSP.
- **blocker**: no idempotency, and PSP timeouts return 502, which the SPA retries automatically. One PSP hiccup turns into a second refund with nobody clicking. Use an idempotency key end to end and keep ambiguous refunds `pending`.
- **blocker**: no role or merchant check; a `merchant_admin` can refund another merchant's charges.
- **major**: `as RefundRequest` is a cast, not validation: negative amounts pass, a string amount turns `refunded` into `"025"`, and a `null` body crashes the process.
- **major**: charge state isn't checked; refunding a disputed charge pays the customer twice.
- **major**: no audit record of who and why — the reason this PR exists.
- **major**: PSP success followed by a DB failure leaves money moved with no record.

Verdict: block.

## Interview follow-ups
- How do you handle a PSP timeout? Treat it as unknown: keep the refund `pending`, don't let the client retry blindly, and look it up at the PSP by idempotency key.
- Why not return 502 for a PSP failure? 502/504 tell clients and proxies "safe to retry", which is wrong for a request that may have moved money.
- Where do limits live? A policy layer per role; large refunds need a second approval.
- What's in the audit log? Actor, reason, amount, before/after, request id; append-only.
- Node-specific: why is checking types at the boundary non-negotiable in TS services? Types are erased at runtime; JSON can carry any shape, and JS operators coerce silently.
