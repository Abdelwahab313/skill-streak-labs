# Allow partial edits to user profiles

Practice brief: [PROBLEM.md](PROBLEM.md) · code: [pr/](pr/)

_Review Room · api · 7 min · 6 issues_

## Scenario
Mobile needs to edit name / email / avatar without resending the whole profile. PR adds `PATCH /users/:id` for partial updates.

## Issues planted in `pr/`
1. **IDOR: no ownership check** — the handler checks that *a* caller exists, then loads and saves whatever `:id` the path names. Ids are sequential and public (`/u/{id}`), so any logged-in user can edit any profile. `PATCH /users/8 {"email":"attacker@evil.test"}` as user 7 returns 200, and because email is the password-reset destination, the attacker resets user 8's password: account takeover.
2. **Mass assignment** — `{ ...user, ...changes }` spreads the whole body onto the model, so every field is writable:
   - `{"role":"admin"}` promotes yourself; `{"emailVerified":true}` verifies any address.
   - `{"id":8,"name":"x","email":"attacker@evil.test"}` sent to `/users/7` sets `id` to 8, and `save` writes user 7's remaining fields into row 8, including `emailVerified: true`. User 8's account now has the attacker's email, already verified. (Without a new email, `save` hits the unique check against row 7 and returns 500, so the email is what makes it work.) Ownership checks on the path alone don't stop this.
   - `createdAt` is writable too.
3. **TypeScript types are not runtime validation** — `JSON.parse(...) as Partial<User>` is a compile-time cast. `{"name":42}`, `{"email":["a@b.c"]}`, `{"name":null}` and `{"role":"superuser"}` all reach `save` unchecked: NOT NULL violations become 500s, and a non-string email breaks the login lookup. `{"avatarUrl":null}` does clear the avatar, but only because the spread copies whatever arrives, not because anything checks it. Each field needs a schema check (hand-written guard or a schema library) with an allowlist.
4. **Email change without verification** — a new email is applied immediately and `emailVerified` stays `true`. A typo locks the user out (resets go to the wrong address), and together with #1 it's the takeover path. A duplicate email maps to 500 instead of 409. A pending-verification flow fixes both: store the new address as pending and send a confirmation link, which also avoids confirming to credential stuffers which emails are registered.
5. **Lost update** — the handler reads the whole row, awaits the body, and `save` writes every column. Two devices saving the name sheet and the avatar sheet at the same time each load the old row, change one field and write all of them back, so the second write silently reverts the first. Update only the changed columns, or use a version column with `If-Match` → 412.
6. **No validation or limits** — no length or format checks on `name`/`email`; `avatarUrl` accepts any URL, and the image service fetches it server-side, so `http://169.254.169.254/latest/meta-data/` is an SSRF; `readBody` buffers an unbounded body (memory DoS); unknown fields are silently accepted and spread onto the row.

## How to test it here
Write `pr/review.test.ts` (`node:test` against a real `node:http` server on port 0; the caller is injected with `withCaller`; `MemRepo` seeded with users 7, 8 (verified) and 9 (unverified)) and run `node --test "01-review-room/07-*/**/*.test.ts"` from `skill_streak_labs/node/`. Each test below fails on the PR as submitted unless marked.
- `other user forbidden` — caller 7, `PATCH /users/8 {"email":"attacker@evil.test"}` — expect 403 or 404 and user 8 unchanged.
- `privileged fields not writable` — caller 9, `{"role":"admin","emailVerified":true}` — role stays `member`, `emailVerified` stays false (or 400).
- `id in body cannot move the write` — caller 7, `PATCH /users/7 {"id":8,"name":"x","email":"attacker@evil.test"}` — user 8's row is unchanged.
- `wrong types rejected` — `{"name":42}` and `{"name":null}` — expect 400, row unchanged.
- `email change requires verification` — `{"email":"sam.new@example.com"}` — the login email stays the old one until a verify token is redeemed (or, at minimum, `emailVerified` becomes false).
- `duplicate email returns 409` — another user's email — expect 409 (the PR returns 500).
- `avatar url must be on the CDN` — `http://169.254.169.254/latest/meta-data/` — expect 400.
- `oversized body returns 413` — a 2 MiB `name` — expect 413 (or 400).
- `concurrent patches keep both changes` — a repo wrapper whose `get` awaits `setImmediate()` twice after reading, so both requests read before either saves; `Promise.all` of a name patch and an avatar patch — both changes persist.
- `explicit null clears only avatar` — **regression guard**, passes today: `{"avatarUrl":null}` clears the avatar and nothing else. Keep it when the schema check goes in.

## What a good fix looks like
- `PATCH /users/me` for self-service, or `id === caller` (admins via a separate, audited endpoint).
- A request schema that accepts only `name` (non-empty string), `email` (string) and `avatarUrl` (string or `null`), rejects unknown fields and wrong types, and builds a fresh object from the allowlist; a body size limit in `readBody`.
- Validation: name length, email format, avatar URL on the CDN host allowlist (HTTPS only).
- `UPDATE users SET <present columns> … WHERE id = $1 AND version = $2`; on 0 rows return 412.
- Email change → pending address + verification link; the current email stays the login until confirmed.

## Review comment drafts
- **blocker**: no ownership check on `:id`; with sequential public ids, anyone can change anyone's email and take over the account through password reset.
- **blocker**: spreading the body makes `role`, `emailVerified` and even `id` writable. `{"id":8,"email":…}` overwrites user 8's row with a verified attacker email. Allowlist the fields.
- **major**: `as Partial<User>` validates nothing at runtime; parse and check each field.
- **major**: email changes apply immediately and stay verified; a duplicate returns 500. Use a pending-verification flow.
- **major**: whole-row save loses concurrent edits from two devices; update only changed columns or use a version.
- **minor**: unbounded body, no field validation, and `avatarUrl` is an SSRF into the image service.

Verdict: block.

## Interview follow-ups
- JSON Merge Patch (RFC 7396) vs JSON Patch (RFC 6902)? Merge Patch sends a partial document where `null` means delete; JSON Patch sends a list of operations. Merge Patch fits a flat profile.
- How do you signal concurrency conflicts? `ETag` + `If-Match`, 412 on mismatch; or `version` in the body.
- Why `/users/me`? It removes the IDOR class entirely for self-service.
- Node-specific: what about `__proto__` in the body? `JSON.parse` creates it as an own property; object spread copies it as a plain key, but `Object.assign` and deep-merge helpers invoke the setter, which is a classic prototype-pollution vector. Build a fresh object from an allowlist instead.
