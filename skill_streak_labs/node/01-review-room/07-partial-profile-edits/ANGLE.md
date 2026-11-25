# Allow partial edits to user profiles: Node.js angle

Shared brief: [PROBLEM.md](PROBLEM.md)

## Files changed

- `pr/patch.ts`: `User` model, caller helpers, and the PATCH handler.
- `pr/memory.ts`: in-memory repo with a unique email check.
- `pr/patch.test.ts`: author tests.

## Run

Run `node --test "01-review-room/07-*/**/*.test.ts"` from `skill_streak_labs/node/`.

## Stack context

The shared brief says this in neutral terms; here is the wording for this stack.

**users: PATCH /users/:id for partial profile updates**
> The mobile team needs to let users edit name, email and avatar without re-sending the whole profile object every time. This adds `PATCH /users/:id`: load the user, spread the JSON body on top, save. Because of the spread, any field the client omits keeps its current value, so partial updates come for free with no field-by-field code, and the body is typed as `Partial<User>`. It sits behind the normal session auth middleware. Tests cover a name-only update, unauthenticated requests, and unknown users. Looking for a second pair of eyes before it ships.
- **accounts-api** (Node.js 22, TypeScript, `node:http`), behind session-cookie auth for the web and bearer tokens for mobile. The auth middleware records the caller's user id on the request (`withCaller`).
- **User ids** are sequential `BIGINT`s and appear in public profile URLs (`/u/:id`).
- **`users` table** columns: id, name, email (unique), email_verified, avatar_url (nullable), role (`member` | `moderator` | `admin`), created_at. The repo's `save` writes every column.
