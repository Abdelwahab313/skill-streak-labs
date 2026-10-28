# Allow partial edits to user profiles

_Review Room · api · 7 min · 6 issues_

## The PR
**users: PATCH /users/:id for partial profile updates**

> The mobile team needs to let users edit name, email and avatar without re-sending the whole profile object every time. This adds `PATCH /users/:id`: load the user, spread the JSON body on top, save. Because of the spread, any field the client omits keeps its current value, so partial updates come for free with no field-by-field code, and the body is typed as `Partial<User>`. It sits behind the normal session auth middleware. Tests cover a name-only update, unauthenticated requests, and unknown users. Looking for a second pair of eyes before it ships.

## System context
- **accounts-api** (Node.js 22, TypeScript, `node:http`), behind session-cookie auth for the web and bearer tokens for mobile. The auth middleware records the caller's user id on the request (`withCaller`).
- **User ids** are sequential `BIGINT`s and appear in public profile URLs (`/u/:id`).
- **`users` table** columns: id, name, email (unique), email_verified, avatar_url (nullable), role (`member` | `moderator` | `admin`), created_at. The repo's `save` writes every column.
- **Email** is the login identifier and the password-reset destination.
- **Avatars**: the image service fetches `avatar_url` server-side to generate thumbnails.
- **Mobile**: the profile screen has separate edit sheets for name, email and avatar, and sheets can be saved concurrently from two devices.
- 3 M users; abuse team reports regular credential-stuffing waves.

## Files changed
- `pr/patch.ts`: `User` model, caller helpers, and the PATCH handler.
- `pr/memory.ts`: in-memory repo with a unique email check.
- `pr/patch.test.ts`: author tests.

## Your task
Timebox: 7 minutes. Leave review comments. For each, give:
- severity;
- an attacker or user story showing the failure (request, response, resulting DB state);
- a test that proves it.

Verdict at the end.

## Rules of the round
- Assume the auth middleware is correct; the caller id recorded on the request is trustworthy.
- You may ask what "remove my avatar" should look like from the client; the answer is "send `null`".
- Run `node --test "01-review-room/07-*/**/*.test.ts"` from `skill_streak_labs/node/`.
