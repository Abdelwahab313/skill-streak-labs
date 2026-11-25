# Make the charge endpoint safe to retry: Node.js angle

Shared brief: [PROBLEM.md](PROBLEM.md)

## Files changed

- `pr/middleware.ts`: the middleware (it wraps `res.write`/`res.end` to capture the response) and an in-memory `MemoryStore`.
- `pr/middleware.test.ts`: replay and pass-through tests.

## Run

Run `node --test "01-review-room/06-*/**/*.test.ts"` from `skill_streak_labs/node/`.

## Stack context

The shared brief says this in neutral terms; here is the wording for this stack.

- **payments-api** (Node.js 22, TypeScript, `node:http`): 12 instances (one process each) behind a round-robin load balancer, no sticky sessions. Rolling deploys happen 3–5 times a day.
- **Charge handler**: awaits the PSP (p99 5 s) and writes the charge row. On success it returns `201 Created` with a `Location` header; card declines return `402`; PSP outages return `503`.
