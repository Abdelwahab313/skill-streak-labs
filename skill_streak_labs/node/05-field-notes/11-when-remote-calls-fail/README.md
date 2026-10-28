# When Remote Calls Fail

Full notes: [NOTES.md](NOTES.md)

_Field Note · Fundamentals, Distributed Systems · ~12 min_

## What it covers
Remote calls fail, and the ambiguous case (sent, no reply) causes most incidents. Timeouts, backoff, jitter, and retries that silently double a charge.

## Core ideas to own
- Three outcomes of a remote call: success, failure, unknown. Timeout = unknown, not failure.
- Every remote call needs a timeout; Node's `http.request` has no overall timeout by default and `fetch` waits up to undici's 300 s header/body timeouts (verified, undici docs, 2026-10-27). Pass `AbortSignal.timeout(ms)` and propagate the caller's deadline as an `AbortSignal`.
- Timeout budgets shrink down the call chain; the inner timeout must be shorter than the outer.
- Retry only idempotent operations, or make them idempotent with a key.
- Exponential backoff + full jitter avoids synchronized retry waves.
- Retry amplification: 3 attempts at each of 3 layers = 3^3 = 27x load on the bottom service; "3 retries" means 4 attempts, so 4^3 = 64x. Retry at one layer, use retry budgets.
- Distinguish retryable (timeouts, connection errors, 502, 503, 504, 429) from non-retryable (400, 422, and 409 for a state or version conflict). One 409 is retryable: "idempotency key still in progress", after its `Retry-After`.

## Classic traps interviewers probe
- Retrying a non-idempotent POST after a timeout → double charge.
- No jitter → thundering herd after an outage.
- Retries at every layer.
- Treating a timeout as "it didn't happen" and compensating wrongly.

## How to test your understanding here
1. Self-quiz:
   1. Why is a timeout ambiguous?
   2. What does jitter fix?
   3. How many calls reach the DB with 3 layers each retrying 3 times (4 attempts)?
   4. Which status codes are retryable?
   5. How do you safely retry a payment call?
   <details><summary>Answers</summary>

   1. Request may have been processed and only the response lost.
   2. Clients retrying in lockstep after a shared failure.
   3. 4^3 = 64 in the worst case.
   4. 408, 429, 502, 503, 504 and connection errors (with care on non-idempotent ops), plus a 409 that means "idempotency key still in progress". A 409 for a state or version conflict is not retryable as is.
   5. Same Idempotency-Key on every attempt; server dedupes and replays the stored response.
   </details>
2. Hands-on: `node lab/retries.ts` (runs now; measured 150 rows naive vs 50 keyed, and a 100-request spike per backoff step without jitter). Then put toxiproxy (docker `ghcr.io/shopify/toxiproxy`) between a Node `fetch` client and a Node "charge" server. Add a `timeout` toxic so responses are dropped after the server commits. Expected with naive retry: the charges table gets 2+ rows per logical charge. Add Idempotency-Key + unique constraint: exactly 1 row. Also log retry timestamps with and without jitter.

## Links to practice items
- Make the charge endpoint safe to retry (code review)
- Charge Once, Answer Twice (build it)
- Retries Without Double Charges, Resilience Patterns
