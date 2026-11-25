# The Order That Shows Up Twice: Node.js angle

Shared brief: [PROBLEM.md](PROBLEM.md)

## Code

- Code: [`app/orders.ts`](app/orders.ts). Existing tests: [`app/app.test.ts`](app/app.test.ts) (all green).

## Run

From `skill_streak_labs/node/`:

```
node --test "02-incident-drills/01-*/**/*.test.ts"
npm run typecheck
```

## Stack context

The shared brief says this in neutral terms; here is the wording for this stack.

- `Store.list` mirrors the production SQL: `ORDER BY created_at DESC, id DESC LIMIT $2 OFFSET $3`.
