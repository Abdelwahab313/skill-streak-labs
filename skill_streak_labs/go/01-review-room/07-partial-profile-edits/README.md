# Allow partial edits to user profiles

Practice brief: [PROBLEM.md](PROBLEM.md) · code: [pr/](pr/)

_Review Room · api · 7 min · 6 issues_

## Scenario
Mobile needs to edit name / email / avatar without resending the whole profile. PR adds `PATCH /users/{id}` for partial updates.

## Issues planted in `pr/`
1. **IDOR: no ownership check** — the handler checks that *a* caller exists, then loads and saves whatever `{id}` the path names. Ids are sequential and public (`/u/{id}`), so any logged-in user can edit any profile. `PATCH /users/8 {"email":"attacker@evil.test"}` as user 7 returns 200, and because email is the password-reset destination, the attacker resets user 8's password: account takeover.
2. **Mass assignment** — the body is decoded straight into the `User` model, so every JSON-tagged field is writable:
   - `{"role":"admin"}` promotes yourself; `{"email_verified":true}` verifies any address.
   - `{"id":8,"name":"x","email":"attacker@evil.test"}` sent to `/users/7` changes `u.ID` to 8, and `Save` writes user 7's remaining fields into row 8, including `email_verified: true`. User 8's account now has the attacker's email, already verified. (Without a new email, `Save` hits the unique check against row 7 and returns 500, so the email is what makes it work.) Ownership checks on the path alone don't stop this.
   - `created_at` is writable too.
3. **Absent vs `null`** — decoding into the loaded struct does keep omitted fields (the author's test is right about that). But JSON `null` into a Go `string` is a silent no-op, so `{"avatar_url":null}`, the contract for "remove my avatar", returns 200 and the avatar stays. `""` is the only way to clear a field, and it is indistinguishable from a client bug. A request DTO with pointer fields (or `json.RawMessage` / an explicit field mask) is needed to tell "absent", "null" and "value" apart.
4. **Email change without verification** — a new email is applied immediately and `email_verified` stays `true`. A typo locks the user out (resets go to the wrong address), and together with #1 it's the takeover path. A duplicate email maps to 500 instead of 409. A pending-verification flow fixes both: store the new address as pending and send a confirmation link, which also avoids confirming to credential stuffers which emails are registered.
5. **Lost update** — the handler reads the whole row and `Save` writes every column. Two devices saving the name sheet and the avatar sheet at the same time each load the old row, change one field and write all of them back, so the second write silently reverts the first. Update only the changed columns, or use a version column with `If-Match` → 412.
6. **No validation or limits** — no length or format checks on `name`/`email`; `avatar_url` accepts any URL, and the image service fetches it server-side, so `http://169.254.169.254/latest/meta-data/` is an SSRF; no `http.MaxBytesReader`, so a multi-MB body is decoded happily; unknown fields are silently ignored.

## How to test it here
Write `pr/review_test.go` in package `users`, reusing the author's `patch` helper and `MemRepo` seeded with users 7, 8 (verified) and 9 (unverified), and run `go test -race ./01-review-room/07-partial-profile-edits/...` from `skill_streak_labs/go/`. Each test below fails on the PR as submitted.
- `TestPatchUser_OtherUser_Forbidden` — caller 7, `PATCH /users/8 {"email":"attacker@evil.test"}` — expect 403 or 404 and user 8 unchanged.
- `TestPatchUser_PrivilegedFieldsNotWritable` — caller 9, `{"role":"admin","email_verified":true}` — role stays `member`, `email_verified` stays false (or 400).
- `TestPatchUser_BodyIDCannotRetargetWrite` — caller 7, `PATCH /users/7 {"id":8,"name":"x","email":"attacker@evil.test"}` — user 8's row is unchanged.
- `TestPatchUser_ExplicitNullClearsAvatar` — `{"avatar_url":null}` — avatar empty, everything else intact.
- `TestPatchUser_EmailChangeRequiresVerification` — `{"email":"sam.new@example.com"}` — the login email stays the old one until a verify token is redeemed (or, at minimum, `email_verified` becomes false).
- `TestPatchUser_DuplicateEmail_409` — another user's email — expect 409 (the PR returns 500).
- `TestPatchUser_AvatarURLMustBeOnCDN` — `http://169.254.169.254/latest/meta-data/` — expect 400.
- `TestPatchUser_BodyTooLarge_413` — a 2 MiB `name` — expect 413 (or 400).
- `TestPatchUser_ConcurrentPatches_NoLostUpdate` — wrap `MemRepo` so `Get` waits until both requests have read (a barrier: an `atomic.Int32` count and a channel closed on the second read); patch `name` and `avatar_url` from two goroutines — both changes persist.
- `TestPatch_UpdatesOnlyName` (the author's) stays as the regression guard for omitted fields.

## What a good fix looks like
- `PATCH /users/me` for self-service, or `id == caller` (admins via a separate, audited endpoint).
- A request DTO with only `name`, `email` and `avatar_url` as pointer (or nullable) fields; `dec.DisallowUnknownFields()`; `http.MaxBytesReader` around the body; reject a body `id`.
- Validation: name length, email format, avatar URL on the CDN host allowlist (HTTPS only).
- `UPDATE users SET <present columns> … WHERE id = $1 AND version = $2`; on 0 rows return 412.
- Email change → pending address + verification link; the current email stays the login until confirmed.

## Review comment drafts
- **blocker**: no ownership check on `{id}`; with sequential public ids, anyone can change anyone's email and take over the account through password reset.
- **blocker**: decoding into `User` makes `role`, `email_verified` and even `id` writable. `{"id":8,"email":…}` overwrites user 8's row with a verified attacker email. Use a DTO.
- **major**: `null` into a `string` is a no-op, so "remove my avatar" does nothing; use pointer fields to tell absent, null and value apart.
- **major**: email changes apply immediately and stay verified; a duplicate returns 500. Use a pending-verification flow.
- **major**: whole-row save loses concurrent edits from two devices; update only changed columns or use a version.
- **minor**: no body limit, no field validation, and `avatar_url` is an SSRF into the image service.

Verdict: block.

## Interview follow-ups
- JSON Merge Patch (RFC 7396) vs JSON Patch (RFC 6902)? Merge Patch sends a partial document where `null` means delete; JSON Patch sends a list of operations. Merge Patch fits a flat profile.
- How do you signal concurrency conflicts? `ETag` + `If-Match`, 412 on mismatch; or `version` in the body.
- Why `/users/me`? It removes the IDOR class entirely for self-service.
- Why a DTO even with an ownership check? Authorization says *who* may write; the DTO says *which fields* they may write. Both are needed.
