# Let customers subscribe to webhooks: Node.js angle

Shared brief: [PROBLEM.md](PROBLEM.md)

## Files changed

- `pr/subscriptions.ts`: the create, list and delete handlers, URL validation and the ping.
- `pr/subscriptions.test.ts`: an in-memory store and the author's tests.

## Run

Then write `pr/review.test.ts` and run from `skill_streak_labs/node/`:

```
node --test "01-review-room/18-*/**/*.test.ts"
```

## Stack context

The shared brief says this in neutral terms; here is the wording for this stack.

> Customers keep asking for webhooks instead of polling `/v2/orders`. This adds `POST /v2/webhooks`, where the customer gives us a URL and a list of event types, plus `GET` and `DELETE`. Right after creation we fire a test ping to the URL and return the result in the response, so customers can debug their endpoint without opening a ticket. Each subscription gets a secret. URL validation rejects non-HTTP schemes and localhost. Tests cover the ping round-trip and URL validation. Actual event delivery comes in a follow-up PR and will reuse the same `fetch` call.
- **Service:** `public-api` (Node 22, built-in `fetch`), 20 pods on Kubernetes in AWS, behind a public ALB. Each pod has 512 MiB of memory and runs one Node process. The ALB idle timeout is 60 s.
