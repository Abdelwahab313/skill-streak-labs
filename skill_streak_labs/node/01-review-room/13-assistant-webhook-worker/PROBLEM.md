# Assistant-written webhook delivery worker

_Review Room · security · 15 min · 9 issues_

## The PR

**Process provider webhooks asynchronously (#1877)**

> Our payment provider's webhooks have been timing out under load, because we process them inline: ledger update, receipt email, then fraud scoring. The provider gives us 10 s before it marks the delivery failed. I asked the AI assistant to move processing onto a worker pool with signature verification and retries, and it produced this. I read through it, it looks clean and well commented, and the tests pass. Handlers return 200 immediately now, so we should never time out again. Would like to merge today; the provider is threatening to disable our endpoint after too many failures.

## System context

- **Endpoint:** `POST /webhooks/provider`, public internet, called by the payment provider only.
- **Provider contract:** signs `timestamp + "." + raw_body` with HMAC-SHA256, hex-encoded, in `X-Provider-Signature`, and sends the Unix timestamp in `X-Provider-Timestamp`. The provider's JSON is pretty-printed with two-space indentation. It retries non-2xx responses with backoff for 3 days, and may deliver the same event more than once. Event ids are unique.
- **Volume:** 30 events/s normal, bursts of 2,000/s at payout time; payloads are 1–40 KB.
- **Handlers:** the downstream handler updates the ledger (money moves), sends a receipt email, and calls fraud scoring, which returns 4xx for malformed events.
- **Runtime:** Node 22, one process per pod, default `--unhandled-rejections` behaviour.
- **Deploy:** 4 pods with 512 MiB memory limits, rolling deploys several times a day, 30 s SIGTERM grace.
- **Compliance:** webhook payloads contain customer names, emails and the last 4 card digits. Logs ship to a third-party log vendor.

## Files changed

- `pr/webhook.ts`: the HTTP receiver, signature verification and a `sign` helper.
- `pr/worker.ts`: the worker pool with retries.
- `pr/webhook.test.ts`: the happy-path and bad-signature tests.

## Your task

Timebox: **15 minutes**. Leave review comments on the PR. For each one, give:

1. Severity (`blocker` / `major` / `minor` / `nit`).
2. The concrete failure scenario: attacker action, provider behaviour, burst or deploy, and the impact on money, data or availability.
3. A test (name + setup + assertion) that fails on this code and would pass after your fix.

Then write `pr/review.test.ts` and run from `skill_streak_labs/node/`:

```
node --test "01-review-room/13-*/**/*.test.ts"
```

Confirm your tests fail on the code as submitted.

## Rules of the round

- AI-generated code is held to the same bar as human code. Read the security primitives and the failure paths line by line rather than trusting the comments.
- Check every claim in the PR description against the code.
- Rank by impact: money and security first, then data loss, then availability.
- Answers and notes are in [README.md](README.md). Open it only after you've written your review.
