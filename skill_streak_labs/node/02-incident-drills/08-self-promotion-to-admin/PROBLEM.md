# Promote Yourself to Admin

_Incident Drill · api · 20 min_

## Incident report

- **Ticket:** SEC-P1-0051, opened by security after an alert on role changes.
- **Impact:** regular users became admins without any admin taking action. A second, separate report: a user's profile now shows someone else's name and email.
- **Frequency:** 3 escalations in two days; 1 corrupted profile.

## Evidence

Role-change audit query:

```
user_id   old_role  new_role  changed_at            actor
usr_5512  user      admin     2026-10-25 21:04:11   usr_5512
usr_7034  user      admin     2026-10-26 08:17:40   usr_7034
usr_7035  user      admin     2026-10-26 08:19:02   usr_7035
```

Access log for `usr_5512`:

```
2026-10-25 21:03:52  PATCH /users/me  403  user=usr_5512  bytes_in=29
2026-10-25 21:04:11  PATCH /users/me  200  user=usr_5512  bytes_in=29
```

WAF sample of the second request:

```
PATCH /users/me HTTP/1.1
Authorization: Bearer <session of usr_5512>
Content-Type: application/json

{"name":"Sam","Role":"admin"}
```

Support ticket from `usr_6610`:

> "My profile now has a stranger's name and email, and my 'verified' badge is gone. I didn't change anything."

The access log has one request touching that row, and it was made by `usr_6602`:

```
2026-10-26 13:40:07  PATCH /users/me  200  user=usr_6602  bytes_in=53
```

`usr_6602` in the users table: signed up 2026-10-26, `email_verified = false`, and its own profile is unchanged.

## System context

- `PATCH /users/me` is a partial update: fields not in the body keep their value. The mobile app sends only `name`, `email` and `avatar_url`.
- The user id comes from the session token.
- Changing the email resets `email_verified`.
- Role changes are supposed to happen only from the internal admin tool; the endpoint refuses `role` with 403.
- Writes go through a shared upsert helper that builds the column list from the object's keys.
- Code: [`app/profile.ts`](app/profile.ts). Existing tests: [`app/app.test.ts`](app/app.test.ts) (all green).

## Your task (20 min)

1. Explain both reports from the code: the escalation and the corrupted profile of `usr_6610`.
2. Write a failing, table-driven test over every field a user must not be able to set, including casing variants.
3. Fix the endpoint without losing partial-update behaviour.
4. Describe the clean-up: which accounts to check and what to revoke.

## How to run

From `skill_streak_labs/node/`:

```
node --test "02-incident-drills/08-*/**/*.test.ts"
npm run typecheck
```
