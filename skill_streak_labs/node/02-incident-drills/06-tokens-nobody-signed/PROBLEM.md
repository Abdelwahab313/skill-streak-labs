# Tokens Nobody Signed

_Incident Drill · security · 18 min_

## Incident report

- **Ticket:** SEC-P1-0042, opened by the security team on 2026-10-27 at 09:40 UTC. Severity P1.
- **Reported by:** a bug-bounty researcher, followed by real abuse: 31 accounts banned through the admin API in 20 minutes by an account that was never an admin.
- **Impact:** anyone can call admin endpoints. The signing key has not leaked; it lives in the secrets manager and was last rotated two weeks ago.
- **Frequency:** every forged request succeeds.

## Evidence

Access log:

```
09:12:03Z  POST /admin/users/usr_1188/ban  200  sub=usr_9001 role=admin  ip=203.0.113.77
09:12:04Z  POST /admin/users/usr_2291/ban  200  sub=usr_9001 role=admin  ip=203.0.113.77
... 29 more
```

`usr_9001` in the users table: `role = user`, created 2026-10-26.

The bearer token from those requests, verbatim:

```
eyJhbGciOiJub25lIiwidHlwIjoiSldUIn0.eyJzdWIiOiJ1c3JfOTAwMSIsInJvbGUiOiJhZG1pbiIsImlzcyI6ImF1dGguc2tpbGxzdHJlYWsudGVzdCIsImV4cCI6MTc5MzEwMjQwMH0.
```

For comparison, the first segment of every token the login service issues:

```
eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9
```

The researcher's note: "tampering with the claims of a normal token is rejected; I had to build my own token."

## System context

- Tokens are HS256, minted by the login service with `sign()`.
- `Verifier.authenticate(req)` verifies the bearer token; `/admin/*` additionally requires `role === 'admin'`.
- The verifier was hand-rolled on `node:crypto` to avoid a dependency and already supports a second algorithm for a planned migration.
- Code: [`app/jwt.ts`](app/jwt.ts). Existing tests: [`app/app.test.ts`](app/app.test.ts) (all green, including a tampered-payload test).

## Your task (18 min)

1. Decode the attacker's token (`node -e "console.log(Buffer.from('<segment>','base64url').toString())"`) and explain why it is accepted.
2. Write a failing test first. Build tokens by hand; do not rely on `sign()`.
3. Fix the verifier so the server, not the token, decides which algorithms are acceptable.
4. List the incident-response steps beyond the code fix.

## How to run

From `skill_streak_labs/node/`:

```
node --test "02-incident-drills/06-*/**/*.test.ts"
npm run typecheck
```
