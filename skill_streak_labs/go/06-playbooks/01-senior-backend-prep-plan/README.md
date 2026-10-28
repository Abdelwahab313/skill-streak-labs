# Senior Backend Prep Plan

_Playbook_

## What it covers
How senior (L5+) backend loops differ from mid-level ones. It names four round formats (code review, production debugging, deeper system design, and coding, which still exists), explains what to look for in each, and gives an 8-week preparation timeline, common mistakes, and an FAQ.

## Key takeaways
- At senior level the loop tests judgement on real-looking code, not just puzzles. Expect at least one round where you read someone else's code and one where you chase a production symptom.
- A code review round is graded on what you catch *and* how you rank it: correctness and money/data loss first, then failure modes and concurrency, then security, then observability, and only then style.
- A debugging round rewards a visible process: restate the symptom, check cheap causes, narrow with evidence, then name the root cause and the fix. Guessing fast and being right by luck scores lower than reasoning out loud.
- System design goes one level deeper: back-of-envelope numbers, the data model, and one deep dive on the hardest part (consistency, hot keys, failure handling), not a box diagram of every service.
- Trade-off talk is the senior signal. For every choice, say what you give up and when you'd switch.
- Coding rounds have not gone away; keep a light LeetCode habit, but don't let it crowd out review and debugging practice.
- Common failure patterns: only grinding algorithms, never practising review out loud, reciting memorised design templates, coding silently, and skipping edge cases (retries, empty input, concurrency, time zones).
- Pick one language and use it everywhere so the language never slows you down.

## Checklist: 8-week plan mapped onto this repo
Paths are relative to this file. Practise from `PROBLEM.md` (or `NOTES.md` for field notes), then compare with the folder's `README.md`. Track progress in [TRACKER.md](../../TRACKER.md). The plan covers all 98 items; about 12 per week.

### Weeks 1-2: Foundations
- [ ] Read the round framework: [Running the design interview](../../05-field-notes/01-design-interview-flow/NOTES.md)
- [ ] [Growing a service](../../05-field-notes/02-growing-a-service/NOTES.md), [Napkin math](../../05-field-notes/03-napkin-math/NOTES.md), [Transactions, isolation and indexes](../../05-field-notes/04-transactions-isolation-indexes/NOTES.md)
- [ ] [DNS to WebSockets](../../05-field-notes/05-dns-to-websockets/NOTES.md), [HTTP APIs that age well](../../05-field-notes/06-http-apis-that-age-well/NOTES.md), [Cache patterns](../../05-field-notes/07-cache-patterns/NOTES.md)
- [ ] [Queues and delivery guarantees](../../05-field-notes/08-queues-delivery-guarantees/NOTES.md), [Replication and partitioning](../../05-field-notes/09-copies-vs-splits/NOTES.md), [Consistency and CAP](../../05-field-notes/10-consistency-spectrum/NOTES.md)
- [ ] [When remote calls fail](../../05-field-notes/11-when-remote-calls-fail/NOTES.md), [Metrics, logs, traces and SLOs](../../05-field-notes/12-metrics-logs-traces-slos/NOTES.md), [Load balancers](../../05-field-notes/13-load-balancer-choices/NOTES.md)
- [ ] First reviews, untimed: [Liveness route](../../01-review-room/01-payments-liveness-route/PROBLEM.md), [Partial profile edits](../../01-review-room/07-partial-profile-edits/PROBLEM.md), [Daily activity totals](../../01-review-room/09-daily-activity-totals/PROBLEM.md)
- [ ] First bug, untimed: [Order shows up twice](../../02-incident-drills/01-order-shows-up-twice/PROBLEM.md)

### Weeks 3-4: Depth
- [ ] [Retries without double charges](../../05-field-notes/14-retries-without-double-charges/NOTES.md), [2PC](../../05-field-notes/15-atomic-commit-2pc/NOTES.md), [Sagas and outbox](../../05-field-notes/24-sagas-and-outbox/NOTES.md), [Failing gracefully](../../05-field-notes/27-failing-gracefully/NOTES.md)
- [ ] [Hash rings](../../05-field-notes/16-hash-rings/NOTES.md), [Raft](../../05-field-notes/17-consensus-with-raft/NOTES.md), [Index structures](../../05-field-notes/18-index-structures/NOTES.md), [WAL and crash safety](../../05-field-notes/19-wal-crash-safety/NOTES.md)
- [ ] [Service discovery](../../05-field-notes/20-how-services-find-each-other/NOTES.md), [Surviving a region outage](../../05-field-notes/22-surviving-region-outage/NOTES.md), [Distributed locks](../../05-field-notes/25-distributed-locks/NOTES.md), [Fleet-wide quotas](../../05-field-notes/26-fleet-wide-quotas/NOTES.md)
- [ ] [Inside Kafka](../../05-field-notes/36-inside-kafka/NOTES.md), [Redis under pressure](../../05-field-notes/37-redis-under-pressure/NOTES.md), [Double-entry books](../../05-field-notes/29-double-entry-books/NOTES.md)
- [ ] Code reviews, timed: [Refund ledger](../../01-review-room/02-refunds-as-ledger-reversals/PROBLEM.md), [Sharding](../../01-review-room/03-posts-across-three-nodes/PROBLEM.md), [Order-created event](../../01-review-room/04-emit-order-created/PROBLEM.md), [Redis cache](../../01-review-room/05-category-listings-redis/PROBLEM.md), [Idempotency middleware](../../01-review-room/06-retry-safe-charge-endpoint/PROBLEM.md), [Partial refunds](../../01-review-room/08-support-partial-refunds/PROBLEM.md)
- [ ] Workbench: [Concurrent wallet](../../04-workbench/01-concurrent-wallet/PROBLEM.md), [Stock holds](../../04-workbench/03-stock-holds-and-releases/PROBLEM.md)

### Weeks 5-6: Debugging and production
- [ ] Bug hunts: [Ledger drift](../../02-incident-drills/02-refund-retry-ledger-drift/PROBLEM.md), [Vanishing clicks](../../02-incident-drills/03-vanishing-clicks/PROBLEM.md), [Validator slows at peak](../../02-incident-drills/04-validator-slows-at-peak/PROBLEM.md), [Wrong day](../../02-incident-drills/05-digest-shows-wrong-day/PROBLEM.md), [Forged tokens](../../02-incident-drills/06-tokens-nobody-signed/PROBLEM.md)
- [ ] Bug hunts: [Worker pool leak](../../02-incident-drills/07-workers-outlive-the-pool/PROBLEM.md), [Self-promotion to admin](../../02-incident-drills/08-self-promotion-to-admin/PROBLEM.md), [Orphan spans](../../02-incident-drills/09-spans-without-a-parent/PROBLEM.md), [Cross-tenant receipt](../../02-incident-drills/10-someone-elses-receipt/PROBLEM.md)
- [ ] Code reviews with an ops flavour: [Kafka consumer](../../01-review-room/12-kafka-order-consumer/PROBLEM.md), [Instrumentation](../../01-review-room/14-instrument-order-pipeline/PROBLEM.md), [Recent orders](../../01-review-room/15-recent-orders-profile/PROBLEM.md), [Pricing cache](../../01-review-room/19-pricing-service-cache-shield/PROBLEM.md)
- [ ] [Sharing a platform](../../05-field-notes/28-sharing-a-platform/NOTES.md), [Caching at the edge](../../05-field-notes/30-caching-at-the-edge/NOTES.md), [CQRS and event sourcing](../../05-field-notes/31-separate-reads-stored-events/NOTES.md), [Batches and streams](../../05-field-notes/32-batches-and-streams/NOTES.md)
- [ ] [API gateways](../../05-field-notes/33-api-front-door/NOTES.md), [Millions of connections](../../05-field-notes/34-millions-of-connections/NOTES.md), [Scheduled jobs](../../05-field-notes/35-scheduled-jobs-fleet/NOTES.md), [Search engines](../../05-field-notes/38-search-engines/NOTES.md)
- [ ] Workbench: [Notification fan-out](../../04-workbench/02-device-notification-fanout/PROBLEM.md), [Crash-safe job queue](../../04-workbench/04-crash-safe-job-queue/PROBLEM.md), [Charge once](../../04-workbench/05-charge-once-processor/PROBLEM.md)

### Weeks 7-8: Mock interviews
- [ ] Design rounds, 60 min each, on paper: [Short links](../../03-blueprints/01-short-links-service/PROBLEM.md), [Gateway throttling](../../03-blueprints/02-gateway-throttling/PROBLEM.md), [Multi-channel messaging](../../03-blueprints/03-multi-channel-messaging/PROBLEM.md), [Seat sale rush](../../03-blueprints/04-seat-sale-rush/PROBLEM.md)
- [ ] Senior design rounds: [Ride matching](../../03-blueprints/05-city-rides-matchmaker/PROBLEM.md), [Multi-tenant SaaS](../../03-blueprints/06-one-platform-many-tenants/PROBLEM.md), [Payments ledger](../../03-blueprints/07-money-ledger-bank-matching/PROBLEM.md), [Telemetry platform](../../03-blueprints/08-telemetry-platform/PROBLEM.md)
- [ ] Case-study notes before the matching design round: [Nearby search](../../05-field-notes/21-nearby-search/NOTES.md), [Approximate answers](../../05-field-notes/23-approximate-answers/NOTES.md), [Object stores](../../05-field-notes/39-how-object-stores-work/NOTES.md), [Wide-row databases](../../05-field-notes/40-wide-row-databases/NOTES.md), [Short links](../../05-field-notes/41-short-links-heavy-load/NOTES.md), [Messaging apps](../../05-field-notes/42-messaging-apps/NOTES.md), [Push delivery](../../05-field-notes/43-push-delivery-pipelines/NOTES.md)
- [ ] [Order books](../../05-field-notes/44-order-books/NOTES.md), [Selling limited seats](../../05-field-notes/45-selling-limited-seats/NOTES.md), [Riders and pricing](../../05-field-notes/46-riders-and-demand-pricing/NOTES.md), [Home timelines](../../05-field-notes/47-home-timelines/NOTES.md), [Crawling the web](../../05-field-notes/48-crawling-the-web/NOTES.md), [Streaming video](../../05-field-notes/49-streaming-video/NOTES.md), [Co-editing](../../05-field-notes/50-real-time-co-editing/NOTES.md)
- [ ] Remaining code reviews, cold and timed: [Bearer token auth](../../01-review-room/11-bearer-token-auth/PROBLEM.md), [Assistant webhook worker](../../01-review-room/13-assistant-webhook-worker/PROBLEM.md), [Identity service login](../../01-review-room/16-identity-service-login/PROBLEM.md), [Orders listing v2](../../01-review-room/17-orders-listing-v2/PROBLEM.md), [Webhook subscriptions](../../01-review-room/18-customer-webhook-subscriptions/PROBLEM.md), [Approve-it exercise](../../01-review-room/10-build-info-health-route/PROBLEM.md)
- [ ] Rapid-fire question drills: [Senior backend questions](../02-senior-backend-question-bank/README.md), [System design questions](../06-system-design-question-bank/README.md)
- [ ] Re-read the playbooks: [Answering code review questions](../03-answering-code-review-questions/README.md), [Debugging under pressure](../04-debugging-under-pressure/README.md), [Component vs system design](../05-component-vs-system-design/README.md)
- [ ] Record yourself on two rounds; review where you went silent or guessed

### Every week
- [ ] One review and one bug explained out loud in 5 minutes without notes
- [ ] One LeetCode medium to keep coding warm
