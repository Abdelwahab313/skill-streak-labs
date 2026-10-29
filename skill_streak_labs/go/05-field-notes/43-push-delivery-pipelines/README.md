# Push Delivery Pipelines

Full notes: [NOTES.md](NOTES.md)

_Field Note · Infrastructure · ~30 min_

## What it covers
A large-scale notification pipeline:
- fan-out architecture and queueing;
- delivery to providers;
- device token lifecycle;
- cancellation;
- the failure modes interviewers like to probe.

## Core ideas to own
- Pipeline: producer API (validation, idempotency key) → queue → audience expansion (segment → users → devices) → per-channel delivery workers (APNs, FCM, email, SMS) → status store and callbacks.
- Priority lanes: transactional messages (OTP, security) get their own queues and workers, so a 50M-user marketing blast never delays them.
- Check preferences, opt-outs, quiet hours (in the user's timezone), frequency caps and dedup at send time, not only at enqueue time.
- Provider limits:
  - Reuse connections (APNs is HTTP/2).
  - Honour `429` / `Retry-After`.
  - Use per-provider rate limiters.
- Token lifecycle: APNs `410` (`Unregistered`/`ExpiredToken`) or FCM `UNREGISTERED` (404) means delete the token. FCM `INVALID_ARGUMENT` (400) means a bad token only if the payload is valid. FCM expires Android tokens after 270 days idle; prune iOS tokens yourself by `last_seen`. Handle token refresh, and multiple devices per user.
- Retries: exponential backoff with jitter, only for transient errors (5xx, timeouts, 429). Then a DLQ.
- Expiry: a notification has a TTL (APNs `apns-expiration`, up to 30 days; FCM `ttl`, up to 4 weeks). An offline iPhone gets only the latest stored notification per app, FCM keeps at most 4 collapse keys per device: the push is a hint, the app syncs real state.
- Collapse keys merge what is *displayed*; they don't deduplicate deliveries. Dedup is your send key.
- Payload ≤ 4 KB on both (FCM topics 2 KB). APNs provider JWTs (ES256, `.p8`) are refreshed every 20–60 minutes, not per request.
- Cancellation: workers check a campaign's cancelled flag (cached) before each send, because jobs may already be queued.
- Bounded concurrency per worker. Chunk large audiences into batches.
- Idempotency key per (notification, device) so a retried batch doesn't double-send.

## Classic traps interviewers probe
- One queue for every notification type.
- Unbounded goroutines per audience member.
- Retrying 4xx errors forever.
- Never pruning dead tokens, which wastes quota and can get the sender throttled.
- Quiet hours computed in the server's timezone.

## How to test your understanding here
1. Self-quiz
   1. How do you keep OTPs fast during a huge marketing campaign?
   2. What do you do with a 410 from APNs?
   3. A campaign is cancelled after 10M of 50M sends. How do you stop the rest?
   4. Which errors are retried?
   5. How do you avoid double-sending after a worker crash?
   <details><summary>Answers</summary>

   1. A separate high-priority queue with dedicated workers and quota. The bulk lane is rate-limited.
   2. Delete or deactivate the token (reason `Unregistered` or `ExpiredToken`). Don't retry. If it was `400 BadDeviceToken`, first check you didn't send a sandbox token to production.
   3. Mark it cancelled in the DB and cache. Workers check the flag before each send, and unprocessed batches are dropped.
   4. Timeouts, 5xx, 429 (respect Retry-After). Not 400/410, and not most 403s. The exception is APNs `403 ExpiredProviderToken`: your provider JWT is stale, so mint a new one and retry the same send.
   5. Record a per-(notification, device) send key before or atomically with the send. On redelivery, skip if it's already marked sent. Accept a tiny at-least-once window at the provider.
   </details>
2. Hands-on: a Go fake provider (`httptest`) that returns `429` 5% of the time, `410` for 2% of tokens, and 200 ms latency.
   - Build a delivery worker with a semaphore of 50, backoff and token pruning. Send 100k bulk notifications plus 100 OTPs.
   - Measure OTP p99 latency with one shared queue vs a separate lane. Expect minutes shared (≈400 s of queued bulk work), versus about provider latency when separate. That gap shrinks against a real, shared provider quota; reserve quota for transactional traffic.

## Links to practice items
- Blueprints: Multi-Channel Messaging Platform
- Workbench: Device Notification Fan-out
- Review Room: Assistant-written webhook delivery worker
- Field Notes: Millions of Open Connections (34)
