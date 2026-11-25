# Assistant-written webhook delivery worker: Node.js angle

Shared brief: [PROBLEM.md](PROBLEM.md)

## Files changed

- `pr/webhook.ts`: the HTTP receiver, signature verification and a `sign` helper.
- `pr/worker.ts`: the worker pool with retries.
- `pr/webhook.test.ts`: the happy-path and bad-signature tests.

## Run

Then write `pr/review.test.ts` and run from `skill_streak_labs/node/`:

```
node --test "01-review-room/13-*/**/*.test.ts"
```

## Stack context

The shared brief says this in neutral terms; here is the wording for this stack.

- **Provider contract:** signs `timestamp + "." + raw_body` with HMAC-SHA256, hex-encoded, in `X-Provider-Signature`, and sends the Unix timestamp in `X-Provider-Timestamp`. The provider's JSON is pretty-printed with two-space indentation. It retries non-2xx responses with backoff for 3 days, and may deliver the same event more than once. Event ids are unique.
- **Runtime:** Node 22, one process per pod, default `--unhandled-rejections` behaviour.
