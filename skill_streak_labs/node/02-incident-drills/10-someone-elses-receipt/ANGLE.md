# Someone Else's Receipt: Node.js angle

Shared brief: [PROBLEM.md](PROBLEM.md)

## Code

- Code: [`app/idempotency.ts`](app/idempotency.ts), [`app/charges.ts`](app/charges.ts). Existing tests: [`app/app.test.ts`](app/app.test.ts) (all green).

## Run

From `skill_streak_labs/node/`:

```
node --test "02-incident-drills/10-*/**/*.test.ts"
npm run typecheck
```

## Stack context

The shared brief says this in neutral terms; here is the wording for this stack.

- `POST /charges` is composed as `auth -> idempotency -> handler`. `auth` resolves `X-Api-Key` to a tenant and sets `req.tenantId` before anything else runs.
- Responses below 500 are stored for 24 hours (Redis in production, `Store` here) and replayed for retries with the same key.
