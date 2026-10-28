# Let support issue partial refunds via API

Practice brief: [PROBLEM.md](PROBLEM.md) · code: [pr/](pr/)

_Review Room · payments · 9 min · 8 issues_

## Scenario
Support processes partial refunds manually in the PSP dashboard with no audit trail. PR exposes `POST /charges/{id}/refunds` for the support tool.

## Issues planted in `pr/`
1. **Over-refund race** — the handler reads the charge, checks `amount <= captured - refunded`, waits on the PSP (p99 7 s), and only then calls `AddRefunded`. Two requests for 60 on a 100 charge (a double-click, two agents on one ticket) both pass the check, and the PSP refunds 120. Needs a row lock or a conditional reserve (`UPDATE … SET refunded = refunded + $1 WHERE refunded + $1 <= captured`) before the PSP call.
2. **No idempotency** — the "Refund" button has no disable-on-click, and nothing accepts an `Idempotency-Key` or passes one to the PSP, even though the PSP supports it. Every double-click is a second refund.
3. **Ambiguous PSP outcomes become automatic double refunds** — any PSP error, including a timeout (common during PSP incidents, when the refund may well have gone through), is stored as `failed` and returned as **502**. The SPA's HTTP client retries 502 and 504 by itself, so a timeout re-sends the request with no agent involved, and with no idempotency (#2) that's a second refund. Our records then say "failed" for money that moved. The raw `err.Error()` also goes to the client, which includes outsourced vendors. Ambiguous outcomes should be stored as `pending`, answered with a status the SPA doesn't auto-retry (for example 202 with the refund id), and resolved by looking the refund up at the PSP by idempotency key.
4. **Amount and currency not validated** — the guard rejects only amounts above the remaining balance. `0` and negative amounts pass: `-50` is sent to the PSP, and `AddRefunded(-50)` lowers the refunded total, opening room for a later over-refund. `currency` is decoded and never compared with the charge, so a "10 GBP" request refunds 10 EUR. Amounts are `float64`.
5. **No authorization beyond "logged in"** — the handler only checks that a `Caller` exists. Merchant dashboards use the same middleware with role `merchant_admin`, and charge ids appear in merchant exports, so one merchant can refund another merchant's charge. Support roles aren't checked, there are no per-agent limits, and the over-€500 approval policy isn't enforced (at minimum, block amounts over €500 until it exists).
6. **No audit trail** — the PR's stated motivation. `reason` is decoded and dropped, the agent id is never stored, and the `Refund` record has no actor. A failed-path `SaveRefund` error is ignored.
7. **PSP call and DB writes aren't atomic** — PSP success, then `AddRefunded` fails: 500, no refund record, money moved. `AddRefunded` succeeds, then `SaveRefund` fails: the total is bumped with no record behind it. The Store methods aren't in one transaction, there's no `pending` state, and nothing reconciles.
8. **Charge state ignored** — `Status` is never checked. An `authorized` (uncaptured) charge can be "refunded"; a `disputed` charge can be refunded while the chargeback also pays the customer, so the money goes out twice; a fully refunded charge never moves to `refunded`.

Merge blockers, in order: #1 and #2/#3 (each lets one ticket refund the customer twice) and #5 (any merchant can move another merchant's money).

## How to test it here
Write `pr/review_test.go` in package `refunds`, reusing `MemStore`, and run `go test -race ./01-review-room/08-support-partial-refunds/...` from `skill_streak_labs/go/`. Use a PSP fake with an `atomic` arrival counter that blocks until N calls have arrived (with a 200 ms fallback), records the refunded total under a mutex, and can return an error. Each test below fails on the PR as submitted unless marked.
- `TestPartialRefund_Concurrent_TotalNeverExceedsCaptured` — barrier of 2; two goroutines refund 60 on a 100 charge — the PSP refunds ≤ 100 (the PR refunds 120).
- `TestPartialRefund_SameKeyTwice_OneRefund` — two requests with `Idempotency-Key: click-1` — the PSP refunds 25 once (the PR refunds 50).
- `TestPartialRefund_PSPTimeout_PendingAndNotAutoRetried` — PSP returns `context.DeadlineExceeded` — the response is neither 502 nor 504, and the stored refund is `pending` (the PR returns 502 and stores `failed`).
- `TestPartialRefund_InvalidAmounts_400` — table: `0`, `-50`, `10 GBP` on a EUR charge — each 400. Add `101` as a **regression row**: the guard already rejects it.
- `TestPartialRefund_MerchantCannotRefundOtherMerchantsCharge` — caller `merchant_admin` of `m_2` on a charge of `m_1` — 404 or 403.
- `TestPartialRefund_NoSupportRole_403` — caller with no roles — 403.
- `TestPartialRefund_RecordsWhoAndWhy` — the stored refund (or audit row) contains the agent id and the reason.
- `TestPartialRefund_DisputedOrUncapturedCharge_409` — `disputed` and `authorized` charges — 409.
- `TestPartialRefund_PSPSucceededDBFailed_RefundStillRecorded` — a store whose `AddRefunded` fails — a refund record still exists (as `pending` for the reconciler).

## What a good fix looks like
- Require `Idempotency-Key` from the support tool; scope it by caller.
- One transaction: check role, merchant and charge state; lock the charge (`SELECT … FOR UPDATE`) or do the conditional reserve; insert the refund as `pending` with agent id, reason and amount in minor units; commit.
- Call the PSP outside the transaction with `Idempotency-Key` = refund id.
- Second transaction: `succeeded` (store the PSP ref, post the ledger reversal) or, on a definite decline, `failed` and release the reserve. Ambiguous errors stay `pending`; a reconciler looks them up at the PSP by key.
- Map PSP errors to safe messages for agents; never answer an ambiguous outcome with 502/504.
- Policy layer: support roles only, per-agent limits, and the over-€500 approval step.

## Review comment drafts
- **blocker**: check-then-write around a 7 s PSP call; two requests for 60 on a 100 charge both refund. Reserve the amount in the DB before calling the PSP.
- **blocker**: no idempotency, and PSP timeouts return 502, which the SPA retries automatically. One PSP hiccup turns into a second refund with nobody clicking. Use an idempotency key end to end and keep ambiguous refunds `pending`.
- **blocker**: no role or merchant check; a `merchant_admin` can refund another merchant's charges.
- **major**: negative and zero amounts pass the guard; currency isn't checked against the charge.
- **major**: charge state isn't checked; refunding a disputed charge pays the customer twice.
- **major**: no audit record of who and why — the reason this PR exists.
- **major**: PSP success followed by a DB failure leaves money moved with no record.

Verdict: block.

## Interview follow-ups
- How do you handle a PSP timeout? Treat it as unknown: keep the refund `pending`, don't let the client retry blindly, and look it up at the PSP by idempotency key.
- Why not return 502 for a PSP failure? 502/504 tell clients and proxies "safe to retry", which is wrong for a request that may have moved money.
- Where do limits live? A policy layer per role; large refunds need a second approval.
- What's in the audit log? Actor, reason, amount, before/after, request id; append-only.
- How does this tie to the ledger? A reversing double entry when the refund succeeds.
