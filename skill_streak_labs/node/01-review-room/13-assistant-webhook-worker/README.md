# Assistant-written webhook delivery worker

Practice brief: [PROBLEM.md](PROBLEM.md) · code: [pr/](pr/)

_Review Room · security · 15 min · 9 issues_

## Scenario
Inbound provider webhooks timed out under load because they were processed inline. A teammate had an AI assistant move processing onto a worker pool with signature verification and retries.

## Issues planted in `pr/`
1. **Signature verified over re-serialized JSON** — HMAC is computed on `JSON.stringify(JSON.parse(body))`, not the raw bytes. The provider's pretty-printed body re-serializes without whitespace, so every real webhook fails with 401 (the provider retries for 3 days, then disables the endpoint). Escapes (`é`), number formats (`1.0`, `1e2`) and duplicate keys also change; conversely, different raw bodies that normalize to the same JSON all verify.
2. **Non-constant-time compare** — `expected === signature` on hex strings; timing leak. Use `crypto.timingSafeEqual` on equal-length buffers.
3. **No replay protection** — the timestamp is only checked to be digits, never against a tolerance window; event id is never deduped; a captured webhook can be replayed forever.
4. **Ack before durable enqueue** — `submit` pushes into an in-memory array and the handler returns 200; a crash, OOM or deploy loses every queued event, and the provider will never resend a 2xx'd event.
5. **Unbounded memory** — the request body is buffered with no size limit, and when the queue is full `submit` schedules `setTimeout(() => this.submit(event), 50)`, so every overflow event stays in memory in a timer closure; a 2,000/s burst of 40 KB payloads OOMs a 512 MiB pod. Should shed with 503 so the provider retries.
6. **Retries without idempotency** — the worker retries side effects (ledger update) and the provider also redelivers; nothing dedupes by event id, so money moves twice.
7. **Retry policy** — fixed 1 s delay, no jitter, no backoff; retries non-retryable 4xx from fraud scoring 6 times; no DLQ — after the last attempt the event just disappears.
8. **Shutdown and crash handling** — `stop()` doesn't drain or await in-flight work; worker loops are fire-and-forget (`void this.worker(i)`), and after the last retry `processWithRetry` *throws* `WebhookProcessingError`, which becomes an unhandled rejection — Node 22 crashes the process, dropping everything queued. No `AbortSignal` reaches the handler.
9. **Secrets and logging** — hard-coded fallback secret (`|| DEFAULT_SECRET`) means a missing env var in prod silently uses a secret that's in git; the full payload (names, emails, card last-4) is logged to the third-party vendor before the signature is even checked.

## How to test it here
Write `pr/review.test.ts` with a real `http.createServer(receiver.handle)` on port 0 + `fetch`, as in the author's tests. Run `node --test "01-review-room/13-*/**/*.test.ts"`.
- `test('verifies the signature over the raw body')` — body `JSON.stringify(event, null, 2)`, signed with `sign()` — expect 200 (fails: 401).
- `test('stale timestamp rejected')` — sign with `new Date(Date.now() - 10 * 60_000)` — expect 401.
- `test('duplicate event id processed once')` — post the same event twice — handler called once.
- `test('queue full returns 503')` — handler that never resolves, post 1,001+ events — expect a 503, not 200.
- `test('oversized body returns 413')` — 2 MB body — expect 413 and the handler never called.
- `test('permanently failing event goes to DLQ without crashing')` — `(pool as any).retryDelayMs = 1`, handler always throws, listen for `process.on('unhandledRejection')` — assert no rejection and DLQ fake has the event.
- `test('4xx from a dependency is not retried')` — handler throws an error marked non-retryable — called once.
- `test('missing WEBHOOK_SECRET fails closed')` — delete the env var — constructor throws.
- `test('signature compare is constant-time')` — code check: assert `timingSafeEqual` is used; plus bad-signature rejection.

## What a good fix looks like
- Read the raw body with a size cap (stream and abort past e.g. 1 MB); verify HMAC over `timestamp + "." + rawBody` with `timingSafeEqual`; reject timestamps outside ±5 min; dedupe event id.
- Persist to a durable queue/table (unique constraint on event id) before returning 200; bounded worker pool; 503 when full.
- Exponential backoff with jitter, max attempts, DLQ; classify non-retryable errors; idempotent processors.
- Graceful drain on SIGTERM (stop accepting, await in-flight); never let a worker loop reject; pass an `AbortSignal` down.
- Secret from config/secret manager and fail closed if missing; redact logs.

## Review comment drafts
- **blocker**: HMAC computed over re-stringified JSON — every pretty-printed provider webhook will 401. Must be raw bytes.
- **blocker**: 200 returned before the event is durable; restart drops webhooks the provider will never resend.
- **blocker**: `throw` after the last retry is an unhandled rejection — one bad event crashes the pod.
- **major**: No replay window or event-id dedupe; ledger updates can double-apply.
- **major**: Overflow events are parked in timers — unbounded memory. Bound and shed with 503.
- **major**: Hard-coded fallback secret and full-payload logging (PII to a third party).

Verdict: block. Every real (pretty-printed) webhook fails verification, acknowledged events die with the pod, and one permanently failing event crashes the process.

## Interview follow-ups
- How do you review AI-generated code? Same bar; check security primitives and failure paths explicitly — comments describe intent, not behaviour ("normalize to ensure consistent signature" is the bug).
- Why 503 under load? Provider retries; we keep durability without unbounded memory.
- What does Node do with an unhandled rejection? Since Node 15 the default mode is `throw`: it's raised as an uncaught exception and the process exits.
- Where do you dedupe? Unique constraint on event id in the durable store.
- How to rotate the webhook secret? Accept two secrets during overlap.
