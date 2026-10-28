# Allow partial edits to user profiles

_Review Room · api · 7 min · 6 issues_

## The PR
**users: PATCH /users/{id} for partial profile updates**

> The mobile team needs to let users edit name, email and avatar without re-sending the whole profile object every time. This adds `PATCH /users/{id}`: load the user, apply the JSON body on top, save. Because we decode into the loaded struct, any field the client omits keeps its current value, so partial updates come for free with no field-by-field code. It sits behind the normal session auth middleware. Tests cover a name-only update, unauthenticated requests, and unknown users. Looking for a second pair of eyes before it ships.

## System context
- **accounts-api** (Go), behind session-cookie auth for the web and bearer tokens for mobile. Auth middleware puts the caller's user id on the context.
- **User ids** are sequential `BIGINT`s and appear in public profile URLs (`/u/{id}`).
- **`users` table** columns: id, name, email (unique), email_verified, avatar_url, role (`member` | `moderator` | `admin`), created_at. The repo's `Save` writes every column.
- **Email** is the login identifier and the password-reset destination.
- **Avatars**: the image service fetches `avatar_url` server-side to generate thumbnails.
- **Mobile**: the profile screen has separate edit sheets for name, email and avatar, and sheets can be saved concurrently from two devices.
- 3 M users; abuse team reports regular credential-stuffing waves.

## Files changed
- `pr/patch.go`: `User` model, context helpers, and the PATCH handler.
- `pr/memory.go`: in-memory repo with a unique email check.
- `pr/patch_test.go`: author tests.

## Your task
Timebox: 7 minutes. Leave review comments. For each, give:
- severity;
- an attacker or user story showing the failure (request, response, resulting DB state);
- a test that proves it.

Verdict at the end.

## Rules of the round
- Assume the auth middleware is correct; the caller id on the context is trustworthy.
- You may ask what "remove my avatar" should look like from the client; the answer is "send `null`".
- Run `go test ./01-review-room/07-partial-profile-edits/...` from `skill_streak_labs/go/`.
