# Promote Yourself to Admin

Practice brief: [PROBLEM.md](PROBLEM.md) · code: [app/](app/)

_Incident Drill · api · 20 min_

## Symptom
`PATCH /users/me` with `{"Role": "admin"}` (any casing) lets a regular user make themselves admin, and a body `id` overwrites another user's profile. This is mass assignment.

## Likely root causes
1. **Request body decoded straight into the domain or DB model.** `json.NewDecoder(r.Body).Decode(&user)`, where `User` has `Role`, `IsVerified`, and `Balance` fields, then `repo.Save(user)`. Smell: the persistence struct reused as the API input type.
2. **Generic merge of a map into the row.** `for k, v := range body { set column k = v }`, or an ORM `Updates(map)` with no allow-list.
3. **Deny-list instead of allow-list, or a case-sensitive filter.** Code that strips `role` from a map still lets `Role` through, and `encoding/json` matches struct field names case-insensitively, so `Role`/`ROLE` decode into the `Role` field. Any deny-list also misses the next sensitive column (`is_admin`, `tenant_id`, `email_verified`).
4. **Authorization only on the route, not on the field.** "User may edit their own profile" is checked, but not "which fields".
5. **ID taken from the body** (`{"id": other}`) instead of the auth context, which is an IDOR on the same endpoint.

Walking the evidence through `patchMe`: it loads the caller's `User` and decodes the body **into that struct**. `{"name":"Sam","Role":"admin"}` sets `Name` and, case-insensitively, `Role`; `Save` writes the whole struct, so `usr_5512` is now admin. For `usr_6610`: `usr_6602` sent 41 bytes, enough for `{"id":"usr_6610","name":"…","email":"…"}`. The struct is `usr_6602`'s row with `ID`, `Name` and `Email` replaced; `Save` keys by `u.ID`, so it overwrites `usr_6610` with the stranger's name and email and with `usr_6602`'s `EmailVerified` (false, per the evidence; and a changed email resets it to false anyway), `Role` and `CreatedAt`. `usr_6602`'s own row is never written, so nothing looks wrong from their side.

## How to reproduce and test it here
Go `testing` with `httptest` against `NewAPI(repo).Routes(sessions)` and the in-memory repo.

- `TestPatchMe_CannotWritePrivilegedFields` (the shipped `app/solution_test.go.txt`): table over `role`, `Role`, `ROLE`, `email_verified`, `created_at` and `{"id":"usr_2","name":"pwned"}`, authenticated as `usr_1`. Assert `usr_1` keeps `role=user`, `email_verified=true` and its `created_at`, and `usr_2` is untouched. Buggy: all 6 cases fail.
- Keep the existing partial-update tests green: name only, email change resets verification, invalid email → 422.
- `TestPatchMe_UnknownFieldRejected`: an extra key such as `{"is_admin":true}` → 400 (decide the contract and document it).
- If there is an admin route, a test that it can still change roles, so the fix does not remove the feature.

## Fix
Decode into a dedicated input type, never into the model:

```go
type profilePatch struct {
	Name      *string `json:"name"`
	Email     *string `json:"email"`
	AvatarURL *string `json:"avatar_url"`
}

func (a *API) patchMe(w http.ResponseWriter, r *http.Request) {
	uid := r.Context().Value(userIDKey{}).(string)
	u, ok := a.repo.Get(uid)
	if !ok {
		http.Error(w, "not found", http.StatusNotFound)
		return
	}
	var in profilePatch
	dec := json.NewDecoder(http.MaxBytesReader(w, r.Body, 8<<10))
	dec.DisallowUnknownFields()
	if err := dec.Decode(&in); err != nil {
		http.Error(w, "invalid body: "+err.Error(), http.StatusBadRequest)
		return
	}
	prevEmail := u.Email
	if in.Name != nil {
		u.Name = *in.Name
	}
	if in.Email != nil {
		u.Email = *in.Email
	}
	if in.AvatarURL != nil {
		u.AvatarURL = *in.AvatarURL
	}
	if msg := validate(u); msg != "" {
		http.Error(w, msg, http.StatusUnprocessableEntity)
		return
	}
	if u.Email != prevEmail {
		u.EmailVerified = false
	}
	u.ID = uid // never from the body
	a.repo.Save(u)
	writeJSON(w, http.StatusOK, u)
}
```

- Pointer fields tell "absent" from "empty", which keeps partial-update semantics. `DisallowUnknownFields` turns `Role`, `id`, `email_verified` into a 400; casing variants of the allowed fields (`NAME`) still match, which is harmless.
- In SQL, write an `UPDATE` with a fixed list of the allow-listed columns, keyed by the session's user id.
- Roles change only through the admin tool, with its own authz and an audit log.
- Verified 2026-10-28 in a scratch copy: the repro fails on all 6 cases before, and with this fix it and the 4 existing tests pass under `-race`.

## Clean-up (task 4)
- Find every escalation: `role` changes whose actor is not an admin (the three in the evidence, then widen the window to the commit that introduced `patchMe`). Demote them, revoke their sessions, and review every action they took as admin.
- Find every cross-user write: profile changes where the writing session's user ≠ the row's id. Restore those rows from the previous version (backup or audit trail), notify the affected users, and ask them to re-verify their email.
- Treat `usr_6602` and the escalated accounts as hostile until reviewed.

## Debugging approach to narrate in the interview
1. Reproduce with curl as a normal user and confirm the role changed in the DB.
2. Trace the handler: what type does the body decode into, and what does Save write?
3. List every column on `users` and mark which ones the API should allow.
4. Audit logs: who else has escalated (`role` changed with no admin actor)? Revoke and rotate their sessions.

## Interview follow-ups
- Deny-list vs allow-list? Allow-list, because new sensitive columns are safe by default.
- PATCH semantics: JSON Merge Patch (RFC 7396) vs JSON Patch (RFC 6902)? Merge is simpler; null means delete.
- Email change? Require re-verification before it takes effect, and notify the old address.
- Where else does mass assignment hide? Bulk import, GraphQL input types, ORM `Updates(struct)`.
- How to prevent it across the codebase? Separate API and persistence types, plus a lint or review rule.

## Verification
- Planted bug: `PATCH /users/me` decodes the body straight into the loaded `User`, so `role`/`Role`, `email_verified`, `created_at` and `id` are all writable; `id` overwrites another user's row (hypotheses 1, 3 and 5).
- `go vet` and `go test` pass on `app/` (2026-10-27).
- `app/solution_test.go.txt` copied to a `_test.go` file fails on the buggy code.
- repro verified failing: yes
