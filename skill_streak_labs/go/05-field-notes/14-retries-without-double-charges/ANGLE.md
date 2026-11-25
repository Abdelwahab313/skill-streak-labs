# Retries Without Double Charges: Go angle

Shared notes: [NOTES.md](NOTES.md)

## Notes on the shared text

- The 50-way concurrency test is 50 goroutines under `go test -race`.

## Hands-on lab

```sql
-- docker run -d --name idem -e POSTGRES_PASSWORD=x -p 5439:5432 postgres:18
CREATE TABLE idempotency_keys(
  tenant_id text, key text, request_hash text NOT NULL,
  state text NOT NULL, locked_until timestamptz,
  status int, body jsonb, PRIMARY KEY (tenant_id, key));
CREATE TABLE charges(id bigserial PRIMARY KEY, tenant_id text, amount int);
```

```go
// reserve returns (won bool, existing row) — the heart of the middleware
const reserve = `INSERT INTO idempotency_keys(tenant_id,key,request_hash,state,locked_until)
                 VALUES ($1,$2,$3,'in_progress', now() + interval '30 seconds')
                 ON CONFLICT DO NOTHING RETURNING key`
```

Run it in a scratch module (`pgx`, `net/http/httptest`), since the labs module is stdlib only. Tests (`go test -count=1 ./...`), with a `pgxpool` of at least 50 connections (`MaxConns = 50`) so the requests really race in Postgres:
1. `TestConcurrentSameKey`: 50 goroutines, tenant `t1`, key `k`, same body. Expected: `SELECT count(*) FROM charges` = 1; every response is 201 (replay) or 409.
2. `TestTenantScope`: `t1/k` with amount 10, then `t2/k` with amount 20. Expected: 2 charges; the `t2` response body shows 20.
3. `TestFingerprintMismatch`: `t1/k` amount 10, then `t1/k` amount 99. Expected: 422 and still 1 charge.
4. `TestReplayIdentical`: the second call returns the byte-identical body and status 201.
5. Break it on purpose: replace the insert with `SELECT` then `INSERT` and rerun test 1. Expected: more than one charge. The race is between transactions in Postgres, so `-race` (which only sees memory races inside the Go process) reports nothing; the charge count is the signal.

## How to test your understanding here

2. Hands-on: Go + Postgres charge endpoint with idempotency middleware. Tests: (a) 50 goroutines send the same key concurrently → exactly 1 row in `charges` (pool of at least 50 connections; `-race` can't see this race, the row count is the check); (b) customer A and B use the same key → B never sees A's response; (c) same key, different body → 422; (d) replay returns identical status and body.
