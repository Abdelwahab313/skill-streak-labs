# Assistant-written webhook delivery worker: Go angle

Shared brief: [PROBLEM.md](PROBLEM.md)

## Files changed

- `pr/webhook.go`: the HTTP receiver, signature verification and a `Sign` helper.
- `pr/worker.go`: the worker pool with retries.
- `pr/webhook_test.go`: the happy-path and bad-signature tests.

## Run

Then write `pr/review_test.go` and run, from `skill_streak_labs/go/`:

```
go test -race ./01-review-room/13-assistant-webhook-worker/...
```

## Stack context

The shared brief says this in neutral terms; here is the wording for this stack.

