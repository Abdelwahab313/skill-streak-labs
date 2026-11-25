# Tokens Nobody Signed: Node.js angle

Shared brief: [PROBLEM.md](PROBLEM.md)

## Code

- Code: [`app/jwt.ts`](app/jwt.ts). Existing tests: [`app/app.test.ts`](app/app.test.ts) (all green, including a tampered-payload test).

## Run

From `skill_streak_labs/node/`:

```
node --test "02-incident-drills/06-*/**/*.test.ts"
npm run typecheck
```

## Stack context

The shared brief says this in neutral terms; here is the wording for this stack.

- Tokens are HS256, minted by the login service with `sign()`.
- `Verifier.authenticate(req)` verifies the bearer token; `/admin/*` additionally requires `role === 'admin'`.
- The verifier was hand-rolled on `node:crypto` to avoid a dependency and already supports a second algorithm for a planned migration.
1. Decode the attacker's token (`node -e "console.log(Buffer.from('<segment>','base64url').toString())"`) and explain why it is accepted.
2. Write a failing test first. Build tokens by hand; do not rely on `sign()`.
