# Multi-Channel Messaging Platform

_Blueprint · distributed · mid · 7 parts · 60 min_

## Prompt as the interviewer says it
"Every product team here sends notifications (push, email, SMS), and each built its own sender. We want one platform for all of them. It should respect what users opted into and not get us banned by the providers. Design it."

## Facts the interviewer reveals only if asked
| If you ask about… | The interviewer says |
|---|---|
| Producers | 40 internal teams, calling an API or publishing events. |
| Volume | 500M notifications/day on average. Marketing campaigns cause 10x peaks. |
| Largest single send | One campaign can target 50M users. |
| Channel mix | 70% push, 25% email, 5% SMS. |
| Users and devices | 200M users with an average of 1.8 devices each. |
| Transactional latency | OTPs and payment receipts: p99 under 5 seconds from request to provider hand-off. |
| Marketing latency | Delivered within 2 hours of the scheduled time. |
| Preferences | Opt-out per user, per category, per channel. Quiet hours in the user's local time zone. A preference change applies to anything not yet handed to a provider within 1 minute. |
| Frequency caps | At most 5 marketing pushes per user per day. |
| Provider limits | Email provider: 50,000/s account-wide. SMS: 500/s per sender number, with 20 numbers. Push providers rarely throttle but return invalid-token errors. |
| SMS cost | $0.0075 per message. Finance watches it closely. |
| Duplicates | Producers retry. A user must get a given notification at most once per channel. |
| Status | Teams want delivered/failed/opened status, queryable for 30 days. |
| Cancellation | A running campaign can be cancelled and must stop within 1 minute. |
| Regions | US and EU. EU users' data stays in the EU. |

## The 7 parts
| Part | Minutes | What you must produce |
|---|---|---|
| 1. Requirements | 5 | Notification types and priorities, guarantees (at-most-once per channel, caps), out of scope. |
| 2. Estimation | 5 | Per-channel send rate at average and peak, compared with the provider limits; status storage for 30 days. |
| 3. API | 5 | The producer API (send, schedule, cancel, status) and the idempotency contract. |
| 4. Data model | 7 | Notification, delivery attempt, preferences, device tokens, and campaign state. |
| 5. High-level design | 13 | Intake, fan-out, preference check, per-channel queues and senders, status feedback, two regions. |
| 6. Deep dive | 15 | The interviewer picks one: campaign fan-out at 50M, priority isolation, or provider throttling and retries. |
| 7. Failures & wrap-up | 10 | Provider outage, duplicates, bad campaign; monitoring and the first metrics on the on-call dashboard. |

## Curveballs
- A bug sends the same 50M-user campaign twice in a row. What stops the second one, and at which layer?
- The SMS provider is down for 30 minutes during a peak. What happens to OTPs?
- A 50M campaign is in progress when an OTP is requested. Does the OTP wait behind it?
- 3M device tokens come back invalid in one hour after an OS update. What does your system do with them?
- A user moves from New York to Berlin. Which quiet hours apply, and which region holds their data now?
- Legal gets a GDPR erasure request for a user with notifications queued. What gets deleted, and when?

## Scoring rubric
- **Mid:** Uses queues per channel, checks preferences, retries failed sends.
- **Senior:** Checks the estimated rates against provider limits and designs around the bottleneck. Keeps transactional and marketing traffic apart, and makes the at-most-once and cancel-within-1-minute guarantees concrete. Knows where the duplicate window still is.
- **Staff:** Treats the system as a multi-tenant platform: per-team quotas, cost controls on SMS, and safe defaults that stop one team's mistake reaching 50M users. Plans the migration of 40 teams off their old senders.

## Practice protocol
1. Set a 60-minute timer. Read only the prompt, and cover the facts table.
2. Say each question out loud before you uncover its row.
3. Draw on paper or in Excalidraw. Keep one diagram and evolve it.
4. Record yourself and check the clock at every part boundary.
5. Afterwards, grade yourself against the rubric, then read [README.md](README.md). Log gaps in `../../TRACKER.md`.
6. Next day: answer the curveballs cold, five minutes each.
