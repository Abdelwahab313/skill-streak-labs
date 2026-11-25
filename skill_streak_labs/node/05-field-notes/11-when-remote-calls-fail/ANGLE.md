# When Remote Calls Fail: Node.js angle

Shared notes: [NOTES.md](NOTES.md)

## Notes on the shared text

- The cancellation handle is an `AbortSignal`: `AbortSignal.timeout(ms)`, combined with the caller's signal via `AbortSignal.any([...])`, passed to `fetch`, `pg` query cancellation and your own awaits.
- Node's `http.request` has no overall request timeout by default (its `timeout` option is a socket *idle* timeout and only emits an event), and `fetch` waits as long as undici's `headersTimeout`/`bodyTimeout` allow (300 s each by default — verified, undici docs via Context7, 2026-10-27); always pass `signal: AbortSignal.timeout(ms)`.
- "Servers check the cancellation signal": `signal.aborted` / the `abort` event on the request's `AbortSignal`.

## Hands-on lab

**Part A — runnable now, zero dependencies:** [`lab/retries.ts`](lab/retries.ts) runs a real HTTP charge server that commits and then never answers (what toxiproxy's `timeout` toxic does), and a `fetch` client with `AbortSignal.timeout(100)` and 3 attempts. Then it buckets the retry times of 100 clients with plain exponential backoff vs full jitter.

```bash
node lab/retries.ts
```

Measured output (Node v22.22.3, 2026-10-27; jitter buckets vary run to run):

```
naive retries: 50 logical charges -> 150 rows
keyed retries: 50 logical charges -> 50 rows

jitter=false: 3 non-empty 50 ms buckets, busiest bucket 100 requests
   100 ms ######################### 100
   300 ms ######################### 100
   700 ms ######################### 100

jitter=true: 13 non-empty 50 ms buckets, busiest bucket 64 requests
     0 ms ################ 64
    50 ms ################ 62
   100 ms ######### 35
   ...
```

Every timeout here is the ambiguous failure: the row exists, the client can't know. Retrying without a key triples the charges; the same idempotency key on every attempt plus a unique constraint keeps exactly one. Without jitter, all 100 clients hit the server in the same instant at 100, 300 and 700 ms (cumulative 100+200+400); full jitter (`Math.random() * cap`) spreads them across the window.

**Part B — the same with toxiproxy and Postgres (needs Docker; not run here).**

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

Charge server (`:8081`, Node + `pg`): `INSERT INTO charges(idem_key, amount) VALUES ($1,$2) ON CONFLICT (idem_key) DO NOTHING`, then respond 201. In naive mode it ignores the key and inserts with `idem_key = NULL`.

Client: `fetch(url, { signal: AbortSignal.timeout(500) })`, 3 attempts, 50 logical charges.
- Naive mode: expected `SELECT count(*) FROM charges` ≈ 150 for 50 logical charges.
- Keyed mode (same key across attempts): expected exactly 50 rows.
- Log the send times of 100 concurrent clients with `base * 2 ** attempt` vs `Math.random() * base * 2 ** attempt` (base 100 ms), bucket per 10 ms. Each attempt first waits out the 500 ms timeout, so without jitter all 100 clients send attempt 2 together at ≈600 ms (500 + 100) and attempt 3 together at ≈1,300 ms (600 + 500 + 200): two spikes of 100. With full jitter, attempt 2 spreads over 500-600 ms and attempt 3 over roughly 1,000-1,300 ms.

## Node.js angle

- Use `AbortSignal.timeout(ms)` on every `fetch`, and combine it with the caller's deadline via `AbortSignal.any([callerSignal, AbortSignal.timeout(ms)])`; pass the signal down to everything that accepts one.
- Defaults are long or infinite: undici `headersTimeout`/`bodyTimeout` 300 s (verified, undici docs via Context7, 2026-10-27); `pg.Pool` `connectionTimeoutMillis` 0 = wait forever for a slot (verified, node-postgres docs, 2026-10-27).
- Since Node 15 an unhandled promise rejection crashes the process by default: a fire-and-forget call without `.catch` turns one downstream failure into a full restart of every in-flight request.
- Libraries: `p-retry` for backoff and `opossum` for circuit breaking. `p-retry`'s `randomize` option only multiplies each delay by a factor between 1 and 2, which is not full jitter; compute the delay yourself if you want full jitter, and add a retry budget so retries can't triple load during an outage.

## Core ideas to own

- Every remote call needs a timeout; Node's `http.request` has no overall timeout by default and `fetch` waits up to undici's 300 s header/body timeouts (verified, undici docs, 2026-10-27). Pass `AbortSignal.timeout(ms)` and propagate the caller's deadline as an `AbortSignal`.

## How to test your understanding here

2. Hands-on: `node lab/retries.ts` (runs now; measured 150 rows naive vs 50 keyed, and a 100-request spike per backoff step without jitter). Then put toxiproxy (docker `ghcr.io/shopify/toxiproxy`) between a Node `fetch` client and a Node "charge" server. Add a `timeout` toxic so responses are dropped after the server commits. Expected with naive retry: the charges table gets 2+ rows per logical charge. Add Idempotency-Key + unique constraint: exactly 1 row. Also log retry timestamps with and without jitter.
