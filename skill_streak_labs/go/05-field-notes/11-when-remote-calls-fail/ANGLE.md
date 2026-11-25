# When Remote Calls Fail: Go angle

Shared notes: [NOTES.md](NOTES.md)

## Notes on the shared text

- The cancellation handle is `context.Context`: use `context.WithTimeout` and pass `ctx` everywhere.
- Go's zero-value `http.Client{}` has no timeout; set `Timeout` or per-request contexts.
- "Servers check the cancellation signal": `ctx.Done()`.

## Hands-on lab

```bash
docker run -d --name toxiproxy -p 8474:8474 -p 9000:9000 ghcr.io/shopify/toxiproxy
docker run -d --name tpg -e POSTGRES_PASSWORD=x -p 5438:5432 postgres:18
psql postgres://postgres:x@localhost:5438/postgres -c "CREATE TABLE charges(id serial, idem_key text UNIQUE, amount int);"
# proxy :9000 -> host charge server on :8081
curl -s -XPOST localhost:8474/proxies -d '{"name":"charge","listen":"0.0.0.0:9000","upstream":"host.docker.internal:8081"}'
# make responses vanish: the server still commits, the client never hears back
curl -s -XPOST localhost:8474/proxies/charge/toxics \
  -d '{"type":"timeout","stream":"downstream","attributes":{"timeout":0}}'
```

Charge server (`:8081`): `INSERT INTO charges(idem_key, amount) VALUES ($1,$2) ON CONFLICT (idem_key) DO NOTHING`, then respond 201. In naive mode it ignores the key and inserts with `idem_key = NULL`.

Client and server use only the standard library plus a Postgres driver; run them in a scratch module (`mkdir /tmp/retries && cd /tmp/retries && go mod init scratch && go get github.com/jackc/pgx/v5`).

Client: `http.Client{Timeout: 500*time.Millisecond}`, 3 attempts, 50 logical charges.
- Naive mode: expected `SELECT count(*) FROM charges` ≈ 150 for 50 logical charges.
- Keyed mode (same key across attempts): expected exactly 50 rows.
- Log the send times of 100 concurrent clients with `backoff = base<<attempt` vs `rand.N(base<<attempt)` (base 100 ms); bucket per 10 ms. Each attempt first waits out the 500 ms client timeout, so without jitter all 100 clients send attempt 2 together at ≈600 ms (500 + 100) and attempt 3 together at ≈1,300 ms (600 + 500 + 200): two spikes of 100. With full jitter, attempt 2 spreads over 500-600 ms and attempt 3 over roughly 1,000-1,300 ms.

## Core ideas to own

- Every remote call needs a timeout; Go `http.Client{}` has none by default. Propagate a deadline via `context`.

## How to test your understanding here

2. Hands-on: put toxiproxy (docker `ghcr.io/shopify/toxiproxy`) between a Go client and a Go "charge" server. Add a `timeout` toxic so responses are dropped after the server commits. Expected with naive retry: the charges table gets 2+ rows per logical charge. Add Idempotency-Key + unique constraint: exactly 1 row. Also log retry timestamps with and without jitter.
