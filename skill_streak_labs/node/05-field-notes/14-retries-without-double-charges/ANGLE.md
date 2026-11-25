# Retries Without Double Charges: Node.js angle

Shared notes: [NOTES.md](NOTES.md)

## Notes on the shared text

- The 50-way concurrency test is 50 requests fired with `Promise.all`; in Node the race lives between `await`s.

## Hands-on lab

**Part A — runnable now, zero dependencies:** [`lab/idempotency.ts`](lab/idempotency.ts) models the idempotency table in memory, with a random 0–3 ms `await` per "DB call".

```bash
node lab/idempotency.ts
```

Measured output (Node v22.22.3, 2026-10-27; the 201/409 split varies run to run):

```
naive check-then-set, 50 concurrent same key: charges=50
atomic reserve, 50 concurrent same key: charges=1 statuses={"201":1,"409":49}
tenant scope: charges=2 t2 body={"id":2,"tenant":"t2","amount":20}
fingerprint mismatch: status=422 charges=1
replay identical: true
```

The point for Node: one thread does **not** make check-then-set safe. Every `await` between "is the key there?" and "store the key" lets the other 49 requests run their check too. Atomicity comes from doing check and set in one step (here a synchronous `has`+`set` with no `await` between; in production a single `INSERT ... ON CONFLICT DO NOTHING RETURNING`), and across instances only the database can give it.

**Part B — against Postgres (needs Docker; not run here).**

```sql
-- docker run -d --name idem -e POSTGRES_PASSWORD=x -p 5439:5432 postgres:18
CREATE TABLE idempotency_keys(
  tenant_id text, key text, request_hash text NOT NULL,
  state text NOT NULL, locked_until timestamptz,
  status int, body jsonb, PRIMARY KEY (tenant_id, key));
CREATE TABLE charges(id bigserial PRIMARY KEY, tenant_id text, amount int);
```

```ts
// reserve: the heart of the middleware — `npm i pg` (not installed in this repo)
const reserve = `INSERT INTO idempotency_keys(tenant_id,key,request_hash,state,locked_until)
                 VALUES ($1,$2,$3,'in_progress', now() + interval '30 seconds')
                 ON CONFLICT DO NOTHING RETURNING key`;
const won = (await pool.query(reserve, [tenant, key, hash])).rowCount === 1;
```

Tests (`node --test`), with a `pg.Pool` of at least 50 connections so the requests really race in Postgres:
1. `concurrent same key`: 50 calls via `Promise.all`, tenant `t1`, key `k`, same body. Expected: `SELECT count(*) FROM charges` = 1; every response is 201 (replay) or 409.
2. `tenant scope`: `t1/k` with amount 10, then `t2/k` with amount 20. Expected: 2 charges; the `t2` response body shows 20.
3. `fingerprint mismatch`: `t1/k` amount 10, then `t1/k` amount 99. Expected: 422 and still 1 charge.
4. `replay identical`: the second call returns the byte-identical body and status 201.
5. Break it on purpose: replace the insert with `SELECT` then `INSERT` and rerun test 1. Expected: more than one charge (Part A shows the same effect in memory).

## Node.js angle

- Single-threaded does not mean atomic: any `await` between "key exists?" and "store key" lets other requests through (the lab charges 50 times). Reserve atomically in the DB (`INSERT ... ON CONFLICT DO NOTHING RETURNING`).
- Do the reservation, the effect and the stored response on one checked-out `pg` client in one transaction when the effect is local; when it is a PSP call, pass a derived idempotency key to the PSP too.
- Capturing the response in Express-style middleware means wrapping `res.json`/`res.end`; streamed responses can't be replayed byte-for-byte, so make idempotent endpoints return small JSON bodies.
- Webhook consumers: dedupe on the provider's event id in a `processed_events` table written in the same transaction as the side effect.

## How to test your understanding here

2. Hands-on: `node lab/idempotency.ts` (in-memory, runs now), then a Node (`pg`) + Postgres charge endpoint with idempotency middleware. Tests: (a) 50 concurrent requests (`Promise.all`) send the same key → exactly 1 row in `charges` (`node --test`); (b) customer A and B use the same key → B never sees A's response; (c) same key, different body → 422; (d) replay returns identical status and body.
