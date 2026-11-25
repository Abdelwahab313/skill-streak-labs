# HTTP APIs That Age Well: Go angle

Shared notes: [NOTES.md](NOTES.md)

## Hands-on lab

```sql
-- docker run -d --name apipg -e POSTGRES_PASSWORD=x -p 5435:5432 postgres:18
CREATE TABLE orders(id bigserial primary key, customer_id int, created_at timestamptz default now(), total int);
CREATE INDEX ON orders(customer_id, created_at DESC, id DESC);
INSERT INTO orders(customer_id, created_at, total)
  SELECT 1, now() - (g || ' seconds')::interval, g FROM generate_series(1,100) g;
```

```go
// offset vs cursor — sketch of the two queries the handlers run
const offsetQ = `SELECT id FROM orders WHERE customer_id=$1 ORDER BY created_at DESC, id DESC LIMIT $2 OFFSET $3`
const cursorQ = `SELECT id, created_at FROM orders WHERE customer_id=$1 AND (created_at, id) < ($2, $3)
                 ORDER BY created_at DESC, id DESC LIMIT $4`
```

Run the handlers and tests in a scratch module, since the labs module is stdlib only: `mkdir /tmp/paging && cd /tmp/paging && go mod init scratch && go get github.com/jackc/pgx/v5`.

Test (`go test`): fetch page 1 (20 rows), then `INSERT` 5 new orders with `created_at = now()`, then fetch page 2.
- Offset: page 2 contains 5 ids already seen on page 1. Assert overlap == 5.
- Cursor: overlap == 0.

Add `TestPatchIgnoresRole`: PATCH `/users/me` with `{"name":"x","role":"admin"}` and assert the role is unchanged in the DB.

Run `EXPLAIN ANALYZE` on `OFFSET 90` vs the cursor query: both are tiny here; repeat with 1M rows and `OFFSET 900000` to see the offset query read about 900k index entries.

## How to test your understanding here

   4. How do you tell "set to null" from "not sent" in a PATCH in Go?

   4. A plain pointer field can't: absent and `null` both leave it nil. Decode into `map[string]json.RawMessage` and check key presence (raw `null` means clear), or use a small `Optional[T]` type whose `UnmarshalJSON` sets `Set = true`; `encoding/json` calls it for a JSON `null` too.

2. Hands-on: Go + Postgres `/orders?offset=` and `/orders?cursor=` endpoints. Test: fetch page 1, insert 5 new rows, fetch page 2. Expected: offset version returns rows already seen on page 1; cursor version does not. Add a test that PATCH `{"role":"admin"}` is ignored.
