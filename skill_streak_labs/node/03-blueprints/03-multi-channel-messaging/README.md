# Multi-Channel Messaging Platform

Practice brief: [PROBLEM.md](PROBLEM.md)

_Blueprint · distributed · mid · 7 parts · 60 min_

## Prompt
Backend that sends push, email, and SMS notifications on behalf of many product teams, respecting user preferences and provider limits.

## Requirements to pin down
Functional
- Producer API for 40 internal teams: send to a user or a segment, schedule, cancel, query status; templated content.
- Preferences: opt-out per user, per category, per channel; quiet hours in the user's local time zone. A preference change applies to anything not yet handed to a provider within 1 minute.
- Frequency cap: at most 5 marketing pushes per user per day.
- Status (delivered, failed, opened) queryable for 30 days.
- A running campaign can be cancelled and stops within 1 minute.

Non-functional
- Transactional (OTPs, receipts): p99 under 5 s from request to provider hand-off. Marketing: delivered within 2 hours of the scheduled time.
- At most once per notification per channel per user, even though producers retry. This is an explicit choice of loss over duplicates.
- Provider limits: email 50,000/s account-wide; SMS 500/s per sender number × 20 numbers = 10,000/s; push providers rarely throttle but return invalid-token errors.
- SMS costs $0.0075 per message; finance watches it.
- US and EU regions; EU users' data stays in the EU.

Questions to ask (each has an answer in the facts table)
- Volume, peaks, and the largest single send?
- Channel mix, and each provider's limits?
- Duplicate policy: at most once, or at least once?
- How quickly must cancellation and preference changes apply?
- Where must user data live?

## Back-of-envelope numbers
- Volume: 500M a day ≈ 5.8K/s average; 10× campaign peaks ≈ 58K/s.
- Per channel at average / peak:
  - Push (70%): 4.1K/s / 40.5K/s notifications. Users average 1.8 devices, so about 73K/s device sends at peak.
  - Email (25%): 1.4K/s / 14.5K/s, under the 50,000/s provider limit.
  - SMS (5%): 290/s / 2.9K/s, under the 10,000/s number capacity, but a campaign that targets SMS heavily is not.
- The largest send: 50M users in a 2-hour window ≈ 6.9K users/s. As email alone it takes 1,000 s at 50,000/s; as SMS alone 5,000 s (83 minutes) at 10,000/s, and it would consume all SMS capacity that OTPs also need.
- SMS cost: 25M SMS a day (5% of 500M) ≈ $187,500 a day. One 50M-user SMS campaign would cost $375,000, which is why SMS needs a per-team budget and an approval step for large sends.
- Devices: 200M users × 1.8 = 360M device tokens.
- Status storage: 500M rows a day × 30 days = 15B rows; at ~200 B each about 3 TB (more if push status is kept per device). Time-partitioned by day and dropped after 30 days.

## API + data model sketch
```
POST /v1/notifications {team, category, priority: transactional|marketing, recipient|segment_id,
                        template_id, data, channels?, send_at?, idempotency_key}
     -> 202 {notification_id}        (same idempotency_key + team -> same id, no second send)
DELETE /v1/campaigns/{id}            (cancel; stops within 1 minute)
GET  /v1/notifications/{id}/status
```
```
preferences(user_id, category, channel, enabled)       user_profile(user_id, home_region, time_zone)
devices(user_id, token, platform, last_seen, invalid_at)
notification(id, team, idempotency_key, UNIQUE(team, idempotency_key), category, priority, status, send_at)
campaign(id, team, segment_id, status: scheduled|running|cancelled|done, budget)
delivery(notification_id, user_id, channel, status, provider_msg_id, sent_at,
         UNIQUE(notification_id, user_id, channel))
marketing_push_count(user_id, local_date, count)
```

## High-level design
- Each region (US, EU) runs a full stack; a global intake routes each user's work to their home region, and EU users' preferences, tokens and status rows never leave the EU.
- Intake validates, deduplicates producer retries on `(team, idempotency_key)`, persists, and enqueues.
- Fan-out workers page through a segment in batches, check the campaign status between batches, and emit per-user jobs.
- Send-time checks (not fan-out-time), so a preference change or a cancel applies within 1 minute: preferences and campaign status are read with a cache TTL of at most 30 s; quiet hours use the user's current time zone; the 5-a-day cap is an atomic check-and-increment on `marketing_push_count`.
- At most once per channel: the worker inserts the `delivery` row (status `sending`) before calling the provider. The unique constraint makes a redelivered job a no-op. A crash between the insert and the provider call loses that notification, which is the accepted cost of at-most-once.
- Per-channel queues with separate transactional and marketing lanes, plus reserved capacity for transactional traffic (for example 2 of the 20 SMS numbers and a share of email throughput), so a 50M campaign never delays an OTP.
- Channel senders enforce provider limits with token buckets per provider and per team, back off with jitter on throttling, and use a circuit breaker per provider.
- Push invalid-token responses (APNs `410 Unregistered`, FCM `UNREGISTERED`) mark the device invalid in bulk; the 3M-in-an-hour curveball is about 830 updates/s, batched.
- Provider webhooks and open-tracking update `delivery`.

## Hard parts / where it breaks
- Campaign sent twice by a bug: campaign-level idempotency key, a content-hash dedup per (campaign, user, channel), and a confirmation step plus per-team quotas for sends above a threshold.
- SMS provider down during a peak: OTPs fail over to a second SMS provider or to push/email; a provider timeout with unknown outcome is not retried under at-most-once, and the user can request a new OTP.
- Cancellation racing fan-out: jobs already enqueued check campaign status at send time; in-flight provider calls finish.
- The duplicate window that remains: a provider that accepted a message but timed out before replying looks like a failure; at-most-once means we do not resend.
- GDPR erasure with notifications queued: delete preferences and device tokens at once, so queued jobs find no recipient and drop; purge or anonymise status rows within the erasure deadline.
- User moves from New York to Berlin: quiet hours follow the profile's current time zone; moving the home region to the EU is a data migration of that user's rows, after which routing changes.
- Stale device tokens waste push quota; clean them up on every invalid-token response.

## How to test the design here
- Node note: JavaScript in one process runs on one thread, so "concurrent" tests interleave only at `await` points. Put a random `await setTimeout(Math.random() * 3)` between every read and write to surface races (import it from `node:timers/promises`; the global `setTimeout` needs a callback and can't be awaited), fire callers with `Promise.all`, and use `worker_threads` or several processes against the shared store (Redis/Postgres) for real parallelism. Run with `node --test`; the `TestXxx` names below are labels, written as `test('no duplicate delivery on redelivery', ...)` titles in `node:test`.
- TypeScript prototype: `fanout.ts` + `sender.ts` with an in-memory queue and a fake provider (configurable 429 rate, latency, invalid tokens).
  - `TestNoDuplicateDeliveryOnRedelivery`: redeliver every job twice; the fake provider receives each (user, channel) once.
  - `TestCancelStopsUnsentJobs`: cancel after 30% fan-out; the provider sees no sends after the cancel point (allow in-flight).
  - `TestTransactionalNotStarvedByBulk`: enqueue 1 M bulk + 100 OTP; OTP p99 latency stays under target.
  - `TestProviderRateRespected`: provider limit 100/s; measured send rate ≤ 100/s over a 10 s window while 50 concurrent async senders compete for tokens.
  - `TestInvalidTokenPruned`: provider returns unregistered; the device is marked invalid and never retried.
  - `TestFrequencyCapAtomic`: 20 concurrent marketing pushes to one user; exactly 5 are sent.
- Chaos: the provider returns 50% 503 for 1 min; verify the breaker opens, the queue grows, and drains after recovery with no duplicates.

## Interview follow-ups
- Push vs pull for an in-app inbox? Store the inbox and pull it; push is only a wake-up.
- Exactly once to the user? Not possible end to end. This system chose at most once per channel; at least once would move the delivery record after the provider call and accept duplicates instead.
- Per-team fairness? Weighted fair queuing or per-team token buckets in front of shared channel workers.
- Digesting (batch 10 likes into 1)? Delay window per (user, category) and aggregate before send.
- Migrating 40 teams off their old senders? Offer an adapter with the old interface, move one team at a time behind a flag, and compare delivery metrics before and after.
