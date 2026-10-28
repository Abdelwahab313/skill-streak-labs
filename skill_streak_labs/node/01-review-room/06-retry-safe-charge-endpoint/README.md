# Make the charge endpoint safe to retry

Practice brief: [PROBLEM.md](PROBLEM.md) · code: [pr/](pr/)

_Review Room · payments · 12 min · 6 issues_

## Scenario
Three customers were double-charged when the mobile app retried after a flaky network. PR adds an `Idempotency-Key` header and middleware so retries replay the original response instead of charging again.

## Issues planted in `pr/`
1. **Check-then-set across `await`** — `await store.get(key)` misses, `await next()` runs (PSP p99 5 s), and only then `store.set` records the key. A double-tap on "Pay", or a retry that arrives while the first request is still at the PSP, also misses, and both charge. Node being single-threaded doesn't help: every `await` yields. The fix needs an atomic reserve (`SET key NX` with a lease, or a unique insert) that records the key as `in_progress` *before* the handler runs; a second request then gets `409` with `Retry-After`, or waits for the result.
2. **Per-process store** — `MemoryStore` is a `Map` inside each of the 12 instances, behind round-robin with no sticky sessions. A retry lands on another instance 11 times out of 12 and charges again, which is the incident this PR is meant to fix. Every rolling deploy (3–5 a day) forgets all keys, and the `Map` has no expiry, so at 1,800 req/s it grows without bound until the process runs out of heap. The shared Redis (or the payments Postgres) has to hold the records.
3. **Keys aren't scoped to the merchant** — the key is used as-is across all merchants. Merchants choose their own keys (`order-1` is a realistic one), so merchant B's request with A's key gets A's charge response (A's charge id and amount), and B's charge never runs while B is told it succeeded. Scope the record by `(merchantId, key)`.
4. **No request fingerprint** — the same key with a different body (a changed amount or currency) replays the old response. The client believes the new charge happened. Store a hash of method, path and body with the key, and reject a mismatch with `422`.
5. **Only the body is replayed** — `StoredRecord` holds `body` only, so a replay goes out as `200` with no `Location` instead of `201 Created` + `Location`. A replayed `402` decline also comes back as `200`, which a client can read as success. `Content-Type` is hardcoded on replay.
6. **Every outcome is cached forever** — a `503` from a PSP outage is stored like a success. Every retry after the outage replays that 503 body (as a `200`, see #5), so the customer can never pay with that checkout attempt. Cache only definitive outcomes (`201`, `402`), give records a TTL longer than the client retry window, and let an `in_progress` lease expire so a crash doesn't wedge the key. Not caching a 503 is safe only if the charge handler passes its own idempotency key to the PSP, so re-running it can't charge twice.

## How to test it here
Write `pr/review.test.ts` (`node:test` against a real `node:http` server on port 0) and run `node --test "01-review-room/06-*/**/*.test.ts"` from `skill_streak_labs/node/`. The charge handler fake counts calls, sets `Location`, writes a configurable status, can `await setTimeout(...)` or a gate promise to stay in flight, and echoes the merchant id that a fake auth step puts on the request. Each test below fails on the PR as submitted.
- `concurrent same key charges once` — handler awaits 50 ms; `Promise.all` of 50 POSTs with one key — expect 1 charge (the PR makes 50).
- `two instances charge once` — the server alternates between two `idempotency(new MemoryStore())` instances; first request and retry hit different ones — expect 1 charge (the PR makes 2).
- `scoped by merchant` — merchants `m_alpha` and `m_beta` send the same key — beta's handler runs and beta's body never contains `m_alpha`.
- `same key different body rejected` — same key, amount changed — expect `422` (the PR replays with 200).
- `replay preserves status and headers` — first response `201` + `Location` — the replay has the same status and `Location` (the PR gives 200 and none).
- `503 not cached` — handler returns 503 on the first call, then 201 — the retry with the same key runs the handler and gets 201.
- `in-progress returns 409` — the first request waits on a gate promise inside the handler; a second request with the same key gets `409` with `Retry-After` within 200 ms, and only 1 charge runs.

## What a good fix looks like
- Record key `(merchantId, idempotencyKey)`, with a hash of method, path and body.
- Atomic reserve before running the handler: `SET idem:{merchant}:{key} in_progress NX PX <lease>` in the shared Redis, or `INSERT … ON CONFLICT DO NOTHING` into an `idempotency_keys` table. A concurrent duplicate gets `409` + `Retry-After`; a mismatched body gets `422`.
- On completion store status, the relevant headers and body, with a TTL of at least 24 h (longer than any client retry window). Cache definitive results only; release the reservation on retryable failures and when the handler throws.
- Best: write the idempotency record in the same Postgres transaction as the charge row, and pass the key through to the PSP, so the charge itself is idempotent even if the middleware's record is lost.
- Log and count replays, conflicts and mismatches.

## Review comment drafts
- **blocker**: get-then-set across an awaited 5 s PSP call — a double-tap or an overlapping retry still double-charges. Reserve the key atomically before calling the handler.
- **blocker**: the store is a per-process `Map` behind round-robin; a retry on another instance charges again, and deploys forget every key. Use the shared Redis or Postgres.
- **blocker**: keys aren't scoped per merchant; merchant B can receive merchant A's charge response, and B's charge silently doesn't happen.
- **major**: a body mismatch on the same key must be rejected with 422, not replayed.
- **major**: only the body is replayed: 201 + `Location` becomes 200, and a replayed 402 looks like a 200.
- **major**: 503s are cached forever, so a checkout attempt that hit a PSP outage can never succeed. Cache definitive outcomes only, with a TTL.

Verdict: block. Minimum before shipping: a shared store, an atomic reserve with a lease, merchant scoping, a body fingerprint, and full-response capture.

## Interview follow-ups
- Where should the idempotency record live? Ideally in the same DB transaction as the charge, so "charged" and "recorded" can't diverge.
- What does the client do on `409` in progress? Back off and retry with the same key.
- How long do you keep keys? Longer than any client retry horizon. Stripe's API v1, for example, may prune keys once they are at least 24 h old, saves the status and body of the first request once execution starts (500s included), and rejects a reused key with different parameters.
- Is the middleware enough? No; the PSP call needs its own idempotency key too, or a crash between "PSP charged" and "record stored" still double-charges on retry.
- Node-specific: "Node is single-threaded, so there's no race" — why is that wrong? Concurrency is interleaving at `await` points; two requests can both pass the `get` before either reaches `set`.
