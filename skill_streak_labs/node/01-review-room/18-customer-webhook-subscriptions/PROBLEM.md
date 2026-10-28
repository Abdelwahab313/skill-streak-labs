# Let customers subscribe to webhooks

_Review Room · security · 28 min · 6 issues_

## The PR

**v2 API: webhook subscriptions (#5244)**

> Customers keep asking for webhooks instead of polling `/v2/orders`. This adds `POST /v2/webhooks`, where the customer gives us a URL and a list of event types, plus `GET` and `DELETE`. Right after creation we fire a test ping to the URL and return the result in the response, so customers can debug their endpoint without opening a ticket. Each subscription gets a secret. URL validation rejects non-HTTP schemes and localhost. Tests cover the ping round-trip and URL validation. Actual event delivery comes in a follow-up PR and will reuse the same `fetch` call.

## System context

- **Service:** `public-api` (Node 22, built-in `fetch`), 20 pods on Kubernetes in AWS, behind a public ALB. Each pod has 512 MiB of memory and runs one Node process. The ALB idle timeout is 60 s.
- **Network:** pods can reach the VPC (10.0.0.0/8), including internal admin services that have no auth on the internal network. They can also reach the EC2 instance metadata endpoint `169.254.169.254` (IMDSv1 still enabled on this node group), the Kubernetes API, and Redis at `redis.internal:6379`.
- **Customers:** about 9,000 accounts. Anyone can sign up for a free tier with only email verification.
- **Planned delivery:** each event is POSTed to every matching subscription; customers verify authenticity with the subscription secret.
- **Security:** a SOC 2 Type II audit is underway, and the bug bounty programme is public.

## Files changed

- `pr/subscriptions.ts`: the create, list and delete handlers, URL validation and the ping.
- `pr/subscriptions.test.ts`: an in-memory store and the author's tests.

## Your task

Timebox: **28 minutes**. Leave review comments on the PR. For each one, give:

1. Severity (`blocker` / `major` / `minor` / `nit`).
2. The concrete attack or failure scenario: the exact request an attacker or careless customer sends, and what they get back or break.
3. A test (name + setup + assertion) that fails on this code and would pass after your fix.

Then write `pr/review.test.ts` and run from `skill_streak_labs/node/`:

```
node --test "01-review-room/18-*/**/*.test.ts"
```

Confirm your tests fail on the code as submitted.

## Rules of the round

- Treat every customer-supplied value as attacker-controlled; free-tier signup is open to anyone.
- For each validation, ask when it runs compared with when the network connection is made.
- Propose the egress design you would approve for this and for the delivery PR.
- Answers and notes are in [README.md](README.md). Open it only after you've written your review.
