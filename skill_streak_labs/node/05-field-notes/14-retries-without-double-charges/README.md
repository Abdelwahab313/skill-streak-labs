# Retries Without Double Charges

Full notes: [NOTES.md](NOTES.md)

_Field Note · Payments, Distributed Systems · ~35 min_

## What it covers
Responses get lost, clients retry, and without protection the retry charges the card twice. The idempotency protocol payments engineers must know cold.

## Core ideas to own
- Client generates an Idempotency-Key per logical operation and reuses it on every retry.
- Server stores `(scope, key) → request fingerprint, status, response`. Scope must include tenant/customer, not key alone.
- First request inserts the key row atomically (unique constraint) in state `in_progress`; concurrent duplicates get 409 or wait, never re-execute.
- On completion store the response; replays return it byte-for-byte (status + body).
- Same key with a different body → 422, not a replay.
- Failures: decide which are retryable (release the key) vs final (store the error response).
- External calls (PSP) need their own idempotency key derived from yours so a crash mid-call doesn't double charge downstream.
- Keys expire (e.g. 24h); retention must exceed the client retry window.

## Classic traps interviewers probe
- Check-then-insert race: two concurrent requests both see "no key".
- Key scoped globally → customer B gets customer A's response.
- Storing the key after the charge (crash leaves charge without key).
- Caching retryable failures (503, timeouts before any side effect) so a retry can never succeed; the opposite trap is releasing the key after a 500 whose side effect may already have happened.
- Not hashing the request body to detect key reuse.

## How to test your understanding here
1. Self-quiz:
   1. Why must the key insert be atomic, and how?
   2. What's returned for a duplicate while the first is still running?
   3. Why include the customer id in the key's scope?
   4. What happens if the server crashes after the PSP charged but before saving the response?
   5. Same key, different amount: what response?
   <details><summary>Answers</summary>

   1. Otherwise two concurrent requests both execute; unique constraint / `INSERT ... ON CONFLICT DO NOTHING RETURNING`.
   2. 409 Conflict (or block until done), never a second execution.
   3. Keys are client-generated and can collide across customers → cross-tenant leak.
   4. Retry finds key `in_progress`; recover by querying the PSP with the derived idempotency key, then finish.
   5. 422 (key reused with different parameters).
   </details>
2. Hands-on: `node lab/idempotency.ts` (in-memory, runs now), then a Node (`pg`) + Postgres charge endpoint with idempotency middleware. Tests: (a) 50 concurrent requests (`Promise.all`) send the same key → exactly 1 row in `charges` (`node --test`); (b) customer A and B use the same key → B never sees A's response; (c) same key, different body → 422; (d) replay returns identical status and body.

## Links to practice items
- Make the charge endpoint safe to retry (code review)
- Someone Else's Receipt (bug hunt)
- Charge Once, Answer Twice (build it)
