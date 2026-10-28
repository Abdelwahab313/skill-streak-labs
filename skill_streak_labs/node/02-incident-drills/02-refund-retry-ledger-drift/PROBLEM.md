# Refund Retries and the Drifting Ledger

_Incident Drill · payments · 18 min_

## Incident report

- **Ticket:** FIN-118, opened by the finance ops lead after the nightly reconciliation job paged.
- **Impact:** 14 wallet accounts where the sum of ledger entries is higher than the wallet balance. Finance cannot close the month until the ledger is explained.
- **Frequency:** rare. 14 accounts out of ~9,000 refunds in October. All 14 drift events line up with PSP incident windows on the PSP's status page.

## Evidence

Reconciliation job output:

```
recon 2026-10-21T01:00Z  account=acct_5521  ledger_sum=18000  wallet=14000  drift=+4000
recon 2026-10-21T01:00Z  account=acct_0937  ledger_sum=7250   wallet=5000   drift=+2250
... 12 more
```

Ledger rows for `acct_5521`:

```
id         refund_id  type     amount  created_at
le_201876  -          deposit  10000   2026-10-02 08:11:04
le_311402  rf_77a1    refund    4000   2026-10-20 14:03:17.120
le_311409  rf_77a1    refund    4000   2026-10-20 14:03:17.982
```

Refund worker logs (pino) for the same refund:

```
{"level":30,"time":"14:03:17.120","msg":"refund.start","refundId":"rf_77a1","accountId":"acct_5521","amount":4000,"attempt":1}
{"level":40,"time":"14:03:17.975","msg":"refund.failed","refundId":"rf_77a1","attempt":1,"err":"psp confirm failed","cause":"PSPUnavailableError: psp unavailable","retryable":true}
{"level":30,"time":"14:03:17.982","msg":"refund.start","refundId":"rf_77a1","accountId":"acct_5521","amount":4000,"attempt":2}
{"level":30,"time":"14:03:18.211","msg":"refund.done","refundId":"rf_77a1","attempt":2}
```

The customer saw one refund of 40.00 in their wallet, which is correct.

## System context

- The refund worker takes refunds off a queue and calls `refundWithRetry(req, 3)`.
- A refund writes a ledger entry, credits the wallet and confirms with the PSP.
- The wallet store was hardened last quarter after a double-credit incident.
- Code: [`app/refunds.ts`](app/refunds.ts). Existing tests: [`app/app.test.ts`](app/app.test.ts) (all green).

## Your task (18 min)

1. Explain how one refund produced two ledger rows and one wallet credit.
2. Write a failing test first that reproduces the incident.
3. Fix it so ledger and wallet can never disagree, whatever step fails.
4. Say how you would repair the 14 drifted accounts already in production.

## How to run

From `skill_streak_labs/node/`:

```
node --test "02-incident-drills/02-*/**/*.test.ts"
npm run typecheck
```
