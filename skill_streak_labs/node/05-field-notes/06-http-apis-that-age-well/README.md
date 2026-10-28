# HTTP APIs That Age Well

Full notes: [NOTES.md](NOTES.md)

_Field Note · Fundamentals, Microservices · ~10 min_

## What it covers
Resources, verbs and status codes, plus the senior part: which verbs are safe to retry, paginating a list that changes underneath you, and versioning without breaking clients.

## Core ideas to own
- Safe: GET, HEAD (no side effects). Idempotent: GET, PUT, DELETE. POST and PATCH are not idempotent by default; use an Idempotency-Key.
- 4xx = client must change the request, except 408, 429 and a 409 for an idempotency key still in progress, which are retryable after a wait; 5xx = may retry if the request is idempotent. 409 for conflicts, 422 for validation, 429 with Retry-After.
- Offset pagination duplicates/skips rows when data changes; cursor (keyset) pagination on a unique, stable sort key (e.g. `(created_at, id)`) does not.
- Sort key must be unique; otherwise ties reorder between pages.
- PATCH semantics: distinguish "absent" from "null"; allowlist writable fields (mass assignment).
- Versioning: additive changes are non-breaking; removing/renaming fields or changing meaning is breaking; version in path or header, run versions in parallel, and announce with `Deprecation` (RFC 9745) and `Sunset` (RFC 8594) headers.
- Authorization on every resource by ID (IDOR).

## Classic traps interviewers probe
- `ORDER BY created_at LIMIT/OFFSET` with non-unique timestamps.
- PATCH binding the whole request body into the model (role escalation).
- Returning 200 with `{"error": ...}`.
- Retrying a POST charge without idempotency.

## How to test your understanding here
1. Self-quiz:
   1. Why does offset pagination produce duplicates?
   2. Is DELETE idempotent if the second call returns 404?
   3. Which response status for rate limiting, and which header?
   4. How do you tell "set to null" from "not sent" in a PATCH in TypeScript?
   5. Name two breaking and two non-breaking changes.
   <details><summary>Answers</summary>

   1. New rows inserted at the head shift later rows onto the next page; deletes cause skips.
   2. Yes: server state after N calls equals state after one; status code may differ.
   3. 429 with Retry-After.
   4. Parse into `Record<string, unknown>` and check `Object.hasOwn(body, key)`: present with `null` means clear, absent means leave alone. A schema validator (zod/valibot) must keep `undefined` and `null` distinct (`.optional()` vs `.nullable()`) — and never spread the raw body into the model.
   5. Breaking: remove field, change type. Non-breaking: add optional field, add new endpoint.
   </details>
2. Hands-on: `node lab/pagination.ts` (in-memory, runs now; measured 5 repeated rows with offset, 0 with cursor), then Node (`pg`) + Postgres `/orders?offset=` and `/orders?cursor=` endpoints. Test: fetch page 1, insert 5 new rows, fetch page 2. Expected: offset version returns rows already seen on page 1; cursor version does not. Add a test that PATCH `{"role":"admin"}` is ignored.

## Links to practice items
- The Order That Shows Up Twice (bug hunt)
- Promote Yourself to Admin (bug hunt)
- Allow partial edits to user profiles, Ship version two of the orders listing (code review)
