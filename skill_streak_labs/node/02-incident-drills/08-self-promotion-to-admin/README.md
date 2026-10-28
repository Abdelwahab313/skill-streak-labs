# Promote Yourself to Admin

Practice brief: [PROBLEM.md](PROBLEM.md) · code: [app/](app/)

_Incident Drill · api · 20 min_

## Symptom
`PATCH /users/me` lets a regular user make themselves admin. This is mass assignment.

## Likely root causes
1. **Body spread straight onto the row.** `const next = { ...current, ...body }; repo.save(next)` — every key the client sends becomes a column write. Smell: the DB row type reused as the API input type; `Object.assign(user, req.body)`; Mongoose `findByIdAndUpdate(id, req.body)`; Sequelize `update(req.body)` without `fields`.
2. **Deny-list instead of allow-list.** `if ('role' in body) 403` blocks exactly `role`. `{ ...current, ...body }` then holds both `role: 'user'` (from the row) and `Role: 'admin'` (from the body). The upsert helper lower-cases every key into one column map, so both become `role` and the later key, the body's, wins. (Real SQL that listed both `role` and `Role` unquoted would fail with `column "role" specified more than once`; the bug is the helper collapsing them first.) `email_verified`, `created_at`, `id` were never on the list.
3. **Id taken from the merged object.** `repo.save(next)` upserts by `next.id`, and `next.id` comes from the body if present — an IDOR that overwrites another user's row (`usr_6602` → `usr_6610`).

Walking the `usr_6610` report: `usr_6602` sent 53 bytes, enough for `{"id":"usr_6610","name":"…","email":"…"}`. `next` is `usr_6602`'s own row with the body on top, so it carries `id: usr_6610`, the body's name and email, and every other column from `usr_6602`, including `email_verified: false` (the evidence shows `usr_6602` never verified its address; and if the body's email differs from `usr_6602`'s, line 93 resets it to `false` anyway). `save` upserts that whole row onto `usr_6610`: stranger's name and email, badge gone, and `role`/`created_at` copied from `usr_6602` too. `usr_6602`'s own row is untouched, which is why nothing looked wrong from their side.
4. **Authorization only on the route, not the field.** "May edit own profile" is checked, "which fields" is not.
5. **Prototype pollution sibling.** `Object.assign`/deep-merge helpers with `__proto__`/`constructor` keys from `JSON.parse`.

## How to reproduce and test it here
`node:test` against `routes(repo, sessions)` on an ephemeral port.

- Table, one test per body, authenticated as `usr_1`: `role`, `Role`, `ROLE`, `email_verified`, `Email_Verified`, `created_at`, `{"id":"usr_2","name":"pwned"}`. Assert `usr_1` keeps `role: 'user'`, `email_verified: true`, its `created_at`, and `usr_2` is untouched. Buggy: 6 of 7 fail (exact `role` gets the 403).
- Keep the existing partial-update tests green: name only, email change resets verification.
- Unknown keys → 400 with the offending key names (decide and document the contract); `role` in any casing keeps the existing 403.
- Admin endpoint (separate route, separate authz) can still change roles.

## Fix
- Explicit allow-list: copy only `name`, `email`, `avatar_url` from the body onto `current`; never spread the body.

  ```ts
  const EDITABLE = ['name', 'email', 'avatar_url'] as const;
  const keys = Object.keys(body);
  if (keys.some((k) => k.toLowerCase() === 'role')) return send(res, 403, { error: 'role cannot be changed here' });
  const unknown = keys.filter((k) => !(EDITABLE as readonly string[]).includes(k));
  if (unknown.length > 0) return send(res, 400, { error: `unknown fields: ${unknown.join(', ')}` });

  const next: UserRow = { ...current };
  for (const k of EDITABLE) if (k in body) next[k] = (body as Record<string, unknown>)[k] as string;
  // validate(next), reset email_verified on email change, as today
  repo.save({ ...next, id: uid });
  ```

  Keep the 403 for `role` in any casing: the existing test `refuses role changes` expects it, and it is a clearer signal than a generic 400. Everything else outside the allow-list gets 400. A schema with `additionalProperties: false` (Ajv) or zod `.strict()` does the same at the edge.
- Upsert by the session's user id, never the body's. In SQL, use a fixed column list (or quoted identifiers), never one derived from object keys.
- Roles change only through an admin endpoint with its own authz and audit log.
- Verified 2026-10-28: this allow-list in a scratch copy passes all 7 repro cases and the 5 existing tests (12/12), and `tsc --noEmit` is clean.

## Debugging approach to narrate in the interview
1. The 403-then-200 pair from the same user 19 s apart, same body size: they probed the deny-list and found a bypass.
2. Reproduce with curl as a normal user; confirm the role in the DB.
3. Trace the handler: what object is written, which keys does the SQL helper emit, how are identifiers quoted?
4. Audit: every `role` change with no admin actor, plus every row whose writer's session id ≠ row id. Revoke sessions, demote, review actions taken as admin.

## Interview follow-ups
- Deny-list vs allow-list? Allow-list: new sensitive columns are safe by default.
- PATCH semantics? JSON Merge Patch (RFC 7396) vs JSON Patch (RFC 6902); merge is simpler, `null` means delete.
- Email change? Re-verify before it takes effect; notify the old address.
- Where else does mass assignment hide? Bulk import, GraphQL input types, ORM `update(body)`.
- Prevention at scale? Separate API and persistence types, schema validation at the edge, a lint rule against `...req.body`.

## Verification
- Planted bug: `PATCH /users/me` deny-lists the exact key `role`, spreads the body onto the row, and `Repo.save` folds keys to lower case and upserts by the merged `id` (hypotheses 1–3).
- `node --test` passes on `app/` (5 tests) and `tsc --noEmit` is clean (2026-10-27).
- `app/solution.test.ts.txt` copied to `app/zz_repro.test.ts`: 6 of 7 cases fail on the buggy code (all but lowercase `role`).
- repro verified failing: yes
