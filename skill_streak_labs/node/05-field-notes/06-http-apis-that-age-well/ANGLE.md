# HTTP APIs That Age Well: Node.js angle

Shared notes: [NOTES.md](NOTES.md)

## Hands-on lab

**Part A — runnable now, zero dependencies:** [`lab/pagination.ts`](lab/pagination.ts) pages through 100 orders, inserts 5 newer ones between page 1 and page 2, and compares offset with keyset pagination; it also applies an allowlisted PATCH.

```bash
node lab/pagination.ts
```

Measured output (Node v22.22.3, 2026-10-27):

```
offset: page 2 repeats 5 rows from page 1
cursor: page 2 repeats 0 rows from page 1
cursor token is opaque: eyJjcmVhdGVkQXQiOjE2OTk5OTk5ODAwMDAsImlkIjo4MX0
patch: name=x bio=null role=user
```

The cursor is base64url JSON of `(createdAt, id)`: opaque to clients, not secret (sign it with `node:crypto` HMAC if clients must not forge one). The PATCH copies only allowlisted keys and uses `Object.hasOwn(body, k)` to tell "sent as null" (clear it) from "not sent" (leave it), which is the TypeScript answer to the null-vs-absent problem.

**Part B — against Postgres (needs Docker; not run here).**

```sql
-- docker run -d --name apipg -e POSTGRES_PASSWORD=x -p 5435:5432 postgres:18
CREATE TABLE orders(id bigserial primary key, customer_id int, created_at timestamptz default now(), total int);
CREATE INDEX ON orders(customer_id, created_at DESC, id DESC);
INSERT INTO orders(customer_id, created_at, total)
  SELECT 1, now() - (g || ' seconds')::interval, g FROM generate_series(1,100) g;
```

```ts
// offset vs cursor — the two queries the handlers run (pg placeholders)
const offsetQ = `SELECT id FROM orders WHERE customer_id=$1 ORDER BY created_at DESC, id DESC LIMIT $2 OFFSET $3`;
const cursorQ = `SELECT id, created_at FROM orders WHERE customer_id=$1 AND (created_at, id) < ($2, $3)
                 ORDER BY created_at DESC, id DESC LIMIT $4`;
```

Test (`node --test`): fetch page 1 (20 rows), then `INSERT` 5 new orders with `created_at = now()`, then fetch page 2.
- Offset: page 2 contains 5 ids already seen on page 1. Assert overlap === 5.
- Cursor: overlap === 0.

Gotcha for Node: `pg` parses `timestamptz` into a JS `Date` (verified, node-postgres type docs, 2026-10-27), which has millisecond precision, while Postgres stores microseconds. Put the raw text (`created_at::text`) or epoch microseconds in the cursor, not `Date#toISOString()`, or rows inside the same millisecond get skipped or repeated.

Add `patch ignores role`: PATCH `/users/me` with `{"name":"x","role":"admin"}` and assert the role is unchanged in the DB.

Run `EXPLAIN ANALYZE` on `OFFSET 90` vs the cursor query: both are tiny here; repeat with 1M rows and `OFFSET 900000` to see the offset query read about 900k index entries.

## Node.js angle

- Validate at the boundary with a schema (zod, valibot, TypeBox) and copy allowlisted fields; never `Object.assign(model, req.body)` or spread it into an ORM `update` (mass assignment).
- `JSON.parse` turns int64 ids above 2^53 into wrong numbers silently; send ids and money amounts as strings in JSON.
- Absent vs `null` in PATCH: check `Object.hasOwn(body, key)`; schemas must keep `.optional()` and `.nullable()` distinct.
- Keyset cursors over `timestamptz`: `pg` gives you a millisecond `Date` (verified, node-postgres type docs, 2026-10-27) while Postgres stores microseconds; encode the raw value, not `toISOString()`.

## How to test your understanding here

   4. How do you tell "set to null" from "not sent" in a PATCH in TypeScript?

   4. Parse into `Record<string, unknown>` and check `Object.hasOwn(body, key)`: present with `null` means clear, absent means leave alone. A schema validator (zod/valibot) must keep `undefined` and `null` distinct (`.optional()` vs `.nullable()`) — and never spread the raw body into the model.

2. Hands-on: `node lab/pagination.ts` (in-memory, runs now; measured 5 repeated rows with offset, 0 with cursor), then Node (`pg`) + Postgres `/orders?offset=` and `/orders?cursor=` endpoints. Test: fetch page 1, insert 5 new rows, fetch page 2. Expected: offset version returns rows already seen on page 1; cursor version does not. Add a test that PATCH `{"role":"admin"}` is ignored.
