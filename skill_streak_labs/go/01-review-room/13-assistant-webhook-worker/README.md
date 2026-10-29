# Assistant-written webhook delivery worker

Practice brief: [PROBLEM.md](PROBLEM.md) · code: [pr/](pr/)

_Review Room · security · 15 min · 9 issues_

## Scenario
Inbound provider webhooks timed out under load because they were processed inline. A teammate had an AI assistant move processing onto a worker pool with signature verification and retries.

## Issues planted in `pr/`
1. **Signature verified over re-serialized JSON** — `verifySignature` HMACs `json.Marshal(payload)` of a `map[string]any`, not the raw bytes the provider signed. `json.Marshal` sorts map keys, drops whitespace, turns numbers into `float64` (`1.0` → `1`, integers above 2^53 lose precision) and HTML-escapes `<`, `>`, `&`. Any real webhook whose bytes aren't already in that canonical form fails with 401; the provider retries for 3 days, then disables the endpoint. The author's test passes only because it builds the body with `json.Marshal` of a map, which is already canonical. Conversely, every raw body that normalizes to the same JSON verifies. The body is also parsed before it is authenticated.
2. **Non-constant-time compare** — `expected == signature` on hex strings leaks timing. Use `hmac.Equal` on the decoded bytes.
3. **No replay protection** — `X-Provider-Timestamp` is only checked to parse as an integer, never against a tolerance window, and event ids are never deduped. A captured webhook replays forever.
4. **Ack before durable enqueue** — `Submit` puts the event on an in-memory channel and the handler returns 200. A crash, OOM kill or deploy loses everything queued, and the provider never resends a 2xx'd event.
5. **Unbounded memory** — `io.ReadAll(r.Body)` has no size limit, and when the 1,000-slot queue is full `Submit` starts a goroutine per event that blocks on `p.queue <- event`. A 2,000/s burst of 40 KB payloads piles up goroutines and bodies until the 512 MiB pod is OOM-killed. Shed with 503 so the provider retries.
6. **`Stop()` panics with a backlog** — `Stop` closes `p.queue` while overflow goroutines are still blocked sending to it, which is `panic: send on closed channel` in a goroutine with no recover. On every deploy during a backlog, the pod crashes and drops the whole queue. `Stop` also doesn't wait for workers to drain.
7. **Retries without idempotency** — `processWithRetry` reruns the ledger update, and the provider also redelivers; nothing dedupes by event id, so money moves twice.
8. **Retry policy** — `maxRetries: 5` means 6 attempts with a fixed 1 s `time.Sleep`, no backoff, no jitter. Fraud scoring's 4xx (permanent) is retried 6 times, each sleep holding a worker. After the last attempt the event is logged and dropped: no DLQ, and it was already acked. `context.Background()` means handlers ignore shutdown, and a panic in the handler kills the whole process because worker goroutines have no recover.
9. **Secrets and logging** — `defaultSecret` is a real-looking secret in git, used whenever `WEBHOOK_SECRET` is unset, so a missing env var in prod silently accepts webhooks anyone can sign. `log.Printf("received webhook: %s", body)` ships names, emails and card last-4 to the third-party log vendor, before the signature is even checked.

## How to test it here
Write `pr/review_test.go` in package `webhooks` with `httptest`, signing with `Sign` as the author's tests do. Run from `skill_streak_labs/go/`:

```
go test -race ./01-review-room/13-assistant-webhook-worker/...
```

- `TestVerifiesSignatureOverRawBody` — pretty-printed body with keys out of order, signed with `Sign` — want 200. Today: 401.
- `TestStaleTimestampRejected` — `Sign(secret, time.Now().Add(-10*time.Minute), body)` — want 401. Today: 200.
- `TestDuplicateEventProcessedOnce` — post the same event twice to a started pool — handler called once. Today: twice.
- `TestQueueFullReturns503` — one worker blocked forever, post 1,100 events — at least one 503. Today: all 200.
- `TestOversizedBodyReturns413` — 2 MiB body — want 413 before any parsing. Today: 401 after reading it all.
- `TestNonRetryableErrorNotRetried` — set `pool.retryDelay = time.Millisecond`, handler returns a 4xx-class error, call `processWithRetry` — called once. Today: 6 times.
- `TestMissingSecretFailsClosed` — `t.Setenv("WEBHOOK_SECRET", "")`, sign with `defaultSecret` — must not be 200. Today: accepted.
- `TestStopWithBacklogDoesNotPanic` — the panic happens on another goroutine, so run the scenario in a child process: re-exec `os.Args[0]` with `-test.run=^TestStopWithBacklogDoesNotPanic$` and an env flag; the child fills the queue past 1,000 with a blocked handler and calls `Stop()`. Assert the child exits 0. Today it dies with `panic: send on closed channel`.

## What a good fix looks like
- `http.MaxBytesReader(w, r.Body, 1<<20)`; HMAC over `timestamp + "." + rawBody`; `hmac.Equal`; reject timestamps outside ±5 min; verify before parsing.
- Insert into a durable table (unique constraint on event id; a duplicate is a 200 no-op) before returning 200. Workers read from the table, not an in-memory channel.
- Bounded queue; when full return 503 (the provider retries) instead of spawning goroutines.
- Exponential backoff with jitter, max attempts, DLQ; treat 4xx from fraud scoring as permanent. Idempotent processors keyed by event id.
- `Stop`: stop accepting, cancel a shared context, wait for workers with a `sync.WaitGroup`; never close a channel that other goroutines may still send on. `defer recover()` per job so one panic doesn't kill the pod.
- Secret from the secret manager; fail at startup if it's missing. Log event id and type only.

## Review comment drafts
- **blocker**: HMAC computed over re-marshalled JSON. Real provider bodies 401 and the endpoint gets disabled. Must be the raw bytes.
- **blocker**: 200 before the event is durable; a restart drops webhooks the provider will never resend.
- **blocker**: hard-coded fallback secret. A missing env var in prod means anyone can sign payouts.
- **major**: no replay window or event-id dedupe; ledger updates can double-apply.
- **major**: overflow events become blocked goroutines (unbounded memory), and `Stop()` then panics with `send on closed channel` on every deploy with a backlog.
- **major**: full payload logged to a third party before verification (PII).
- **minor**: fixed 1 s retries of permanent 4xx, then silent drop; add backoff and a DLQ.

Verdict: block. Every real (pretty-printed) webhook fails verification, and acknowledged events die with the pod.

## Interview follow-ups
- How do you review AI-generated code? Same bar; check security primitives and failure paths explicitly. Comments describe intent, not behaviour ("normalize the payload to ensure consistent signature computation" is the bug).
- Why 503 under load? The provider retries; we keep durability without unbounded memory.
- Who should close a channel in Go? Only the sole sender, once no other goroutine can send. Closing with blocked senders panics them.
- Where do you dedupe? Unique constraint on event id in the durable store.
- How to rotate the webhook secret? Accept two secrets during the overlap.
