# Allow partial edits to user profiles: Go angle

Shared brief: [PROBLEM.md](PROBLEM.md)

## Files changed

- `pr/patch.go`: `User` model, context helpers, and the PATCH handler.
- `pr/memory.go`: in-memory repo with a unique email check.
- `pr/patch_test.go`: author tests.

## Run

Run `go test ./01-review-room/07-partial-profile-edits/...` from `skill_streak_labs/go/`.

## Stack context

The shared brief says this in neutral terms; here is the wording for this stack.

> The mobile team needs to let users edit name, email and avatar without re-sending the whole profile object every time. This adds `PATCH /users/{id}`: load the user, apply the JSON body on top, save. Because we decode into the loaded struct, any field the client omits keeps its current value, so partial updates come for free with no field-by-field code. It sits behind the normal session auth middleware. Tests cover a name-only update, unauthenticated requests, and unknown users. Looking for a second pair of eyes before it ships.
- **accounts-api** (Go), behind session-cookie auth for the web and bearer tokens for mobile. Auth middleware puts the caller's user id on the context.
- **`users` table** columns: id, name, email (unique), email_verified, avatar_url, role (`member` | `moderator` | `admin`), created_at. The repo's `Save` writes every column.
- Assume the auth middleware is correct; the caller id on the context is trustworthy.
