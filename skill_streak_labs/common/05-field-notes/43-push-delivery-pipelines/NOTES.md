# Push Delivery Pipelines

_Field Note · Infrastructure · ~30 min_

## Mental model

A notification system is a **multi-stage pipeline with a slow, rate-limited, unreliable last mile you don't own** (APNs, FCM, SMS gateways, email providers). Every design choice is about isolating that last mile: decide *who* gets *what* early and cheaply (fan-out, preferences, dedup), queue the resulting per-device work durably, and drain it with bounded concurrency, retries and token hygiene — while keeping urgent traffic (OTP, security alerts) on a separate lane so a marketing blast can never delay a login code.

```
 producer event ─> notify API ─> [ fan-out ] ─> [ prefs / quiet hours / dedup / rate caps ]
                                                     │
                       ┌──────────── priority lanes ─┴──────────────┐
                       v                                            v
              queue: transactional (OTP)                 queue: bulk/marketing
                       │                                            │
              workers (semaphore N) ── APNs / FCM / SMS / email ─── workers (semaphore M)
                       │   429 -> backoff+jitter   410/Unregistered -> delete token
                       └─> delivery log / metrics / callbacks
```

## Mechanics

1. **Intake.** Product teams call one API with `(template, recipients or segment, channel hints, priority, idempotency key, expires_at)`. Idempotency key prevents double sends on producer retries.
2. **Fan-out.** Resolve a segment ("all users in Cairo who enabled sports") to user ids in batches from a precomputed audience store, then to devices. Fan-out is itself a parallel batch job; never do it in the request.
3. **Policy stage.** Per user: channel preferences, opt-outs (legal requirement for marketing), quiet hours in the user's time zone, frequency caps ("max 3 marketing pushes/day"), collapse/dedup keys so "5 new likes" replaces earlier ones. Cheap checks first.
4. **Queues per priority/channel.** Separate queues (or partitions) for transactional vs bulk and per provider; workers scale per lane. Use expiry: an OTP that's 10 minutes old should be dropped, not delivered.
5. **Provider delivery.** Persistent HTTP/2 connections to APNs and FCM; bounded concurrency per provider/app; respect `429`/`Retry-After`; exponential backoff with jitter on 5xx/timeouts; at-least-once semantics. Collapse ids (APNs `apns-collapse-id`, at most 64 bytes; FCM `collapse_key`) merge notifications that are *displayed* on the device; neither provider deduplicates deliveries for you, so a retried send can still arrive twice unless your own send key stops it.
6. **Token lifecycle.** Device tokens rotate and die. APNs answers `410` with reason `Unregistered` (token inactive for the topic) or `ExpiredToken`; `400 BadDeviceToken` usually means a sandbox token sent to production or the reverse. FCM answers `UNREGISTERED` (HTTP 404), and `INVALID_ARGUMENT` (HTTP 400) for a bad token, but `INVALID_ARGUMENT` also covers a malformed payload, so delete the token only when the payload is known-good. FCM also expires Android tokens after 270 days of inactivity and treats a token as stale after a month without refresh; iOS tokens have no such expiry, so prune them yourself by `last_seen` (verified developer.apple.com "Handling notification responses from APNs" and firebase.google.com "Manage registration tokens", 2026-10-28). Delete dead tokens immediately; otherwise you waste capacity and providers may throttle you. Have the app refresh its token on start and about monthly; store `(user, device, token, platform, last_seen)`.
7. **Provider semantics that shape the design** (verified in the same docs, 2026-10-28).
   - Payload: APNs 4 KB (4096 bytes; VoIP 5 KB); FCM 4096 bytes, 2048 for topic messages. Send ids and short text, and let the app fetch the rest.
   - Offline devices: APNs stores a notification for up to 30 days depending on `apns-expiration` (`0` means try once, never store), and keeps only one stored notification per app per device, usually the latest. FCM's `ttl` runs from 0 to 2,419,200 s (4 weeks) and it stores at most 4 different collapse keys per device. So a burst sent to an offline phone arrives as one notification at best; the app must sync real state from your API, never from the push.
   - Auth: APNs token auth is an ES256 JWT signed with a `.p8` key; refresh it no more than once every 20 minutes and no less than once every 60. Minting a new JWT per request triggers `429 TooManyProviderTokenUpdates`. FCM HTTP v1 uses short-lived OAuth 2.0 access tokens from a service account.
8. **Cancellation.** A pending notification may become irrelevant (order already delivered, campaign stopped). Check a cancel flag/version at dequeue time, not just at enqueue.
9. **Observability.** Per stage counts (requested → after policy → sent → provider accepted → opened), latency per lane (p50/p99 enqueue-to-provider-accept), token invalidation rate, provider error rates. Provider "accepted" ≠ delivered to the device.

## Trade-offs

| Decision | Option A | Option B |
|---|---|---|
| Fan-out timing | At send time (fresh audience, slow start) | Precomputed segments (fast, may be stale) |
| Queue topology | One queue (simple, head-of-line blocking) | Lanes per priority/provider (isolation, more ops) |
| Delivery guarantee | At-least-once + your own per-(notification, device) send key | At-most-once (no dup, may miss) |
| Rendering | At enqueue (consistent) | At send (localized, up-to-date data) |
| Build vs buy | In-house (control, cost at scale) | SNS/OneSignal/Braze (speed, vendor limits) |

## Failure modes in production

1. **OTP codes arrive minutes late during a marketing campaign** → shared queue, head-of-line blocking → separate transactional lane with reserved worker capacity.
2. **Users get the same push 3 times** → producer retry + worker retry without idempotency/collapse keys → idempotency key at intake, collapse id at provider, dedup window.
3. **Provider throttles the whole app** → retry storms without backoff on 429 → token bucket per provider, honor `Retry-After`, jitter.
4. **Send volume grows but opens flat** → stale/dead tokens never pruned → act on Unregistered responses; expire tokens not seen in N days.
5. **Push at 3 a.m.** → quiet hours computed in server time zone → user's IANA zone; deferral queue.
6. **Campaign can't be stopped** → no cancellation check at dequeue → per-campaign kill switch checked by workers.

## Worked interview answer

"Design the notification platform that many product teams use."

"One intake API with idempotency keys and a priority field. Behind it, fan-out workers resolve recipients to devices in batches, then a policy stage applies opt-outs, quiet hours in the user's zone, frequency caps and collapse keys — cheapest filters first so we don't do provider work for messages we'd drop. Output goes into separate queues per priority and channel: transactional like OTPs get their own lane and reserved capacity, so a ten-million-user marketing blast can't put a login code behind it. Delivery workers hold HTTP/2 connections to APNs and FCM with bounded concurrency, back off with jitter on 429s and honor Retry-After, and delete tokens the provider reports as unregistered. Messages carry expiry and are checked for cancellation at dequeue. Delivery is at-least-once, so I use collapse ids to hide duplicates. I'd monitor the funnel per stage and the enqueue-to-accept latency per lane, with an SLO on the transactional lane."

**Likely follow-ups**

- *How do you send a campaign to 50M users in under 10 minutes?* That's ~83k sends/s; pre-resolve the audience into partitions, scale delivery workers per provider within their rate limits, and stagger by time zone if the content allows.
- *How do you avoid sending a notification after the user already acted?* Check a cancellation/version flag at dequeue (e.g. order status), and set short expiry for time-sensitive messages.
- *How do you guarantee an OTP arrives?* You can't through push alone; send over SMS/email with fallback on timeout, keep a dedicated lane, and measure enqueue-to-provider-accept latency against an SLO.
- *Where do you store per-user preferences?* A low-latency KV keyed by user id, cached in the policy stage; changes must take effect before the next send, so invalidate on update.

## Hands-on lab

Stack-specific lab and notes: `ANGLE.md` in this folder.

## Further reading

- Apple Developer docs, "Sending notification requests to APNs" and "Handling notification responses from APNs": https://developer.apple.com/documentation/usernotifications
- Firebase docs, FCM HTTP v1 API and error codes: https://firebase.google.com/docs/cloud-messaging
- AWS Architecture Blog, "Exponential Backoff And Jitter" (Marc Brooker, 2015).
- Uber / Airbnb / LinkedIn engineering posts on notification platforms (pick one for a real-world reference architecture).
