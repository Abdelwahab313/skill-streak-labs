# Refund Retries and the Drifting Ledger: Node.js angle

Shared brief: [PROBLEM.md](PROBLEM.md)

## Code

- Code: [`app/refunds.ts`](app/refunds.ts). Existing tests: [`app/app.test.ts`](app/app.test.ts) (all green).

## Run

From `skill_streak_labs/node/`:

```
node --test "02-incident-drills/02-*/**/*.test.ts"
npm run typecheck
```

## Stack context

The shared brief says this in neutral terms; here is the wording for this stack.

Refund worker logs (pino) for the same refund:
{"level":30,"time":"14:03:17.120","msg":"refund.start","refundId":"rf_77a1","accountId":"acct_5521","amount":4000,"attempt":1}
{"level":40,"time":"14:03:17.975","msg":"refund.failed","refundId":"rf_77a1","attempt":1,"err":"psp confirm failed","cause":"PSPUnavailableError: psp unavailable","retryable":true}
{"level":30,"time":"14:03:17.982","msg":"refund.start","refundId":"rf_77a1","accountId":"acct_5521","amount":4000,"attempt":2}
{"level":30,"time":"14:03:18.211","msg":"refund.done","refundId":"rf_77a1","attempt":2}
- The refund worker takes refunds off a queue and calls `refundWithRetry(req, 3)`.
