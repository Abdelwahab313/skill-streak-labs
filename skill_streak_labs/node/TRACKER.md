# SkillStreak Labs tracker (Node.js / TypeScript)

Node/TypeScript mirror of [`../go/`](../go/) (Go). Same folders and numbering; progress here is tracked separately.
Mark a cell `x` when done; `~` partial.
"Explained" = said the answer out loud in 5 minutes without notes.

How to use each folder: practice from `PROBLEM.md` (no spoilers) with a timer, then compare with `README.md` (answer notes).
`ANGLE.md` in a folder holds the Node.js-specific part of that item: file names, run commands, the hands-on lab, and stack phrasing for the shared text. Briefs, field notes, blueprints and playbooks shared with the other tracks are symlinks into `../common/` in the repository; edit them there.
Code is TypeScript run natively by Node >= 22.18 (type stripping), tests on `node:test`, zero runtime deps. Setup once: `npm install`. Run from this folder:
- Type-check: `npm run typecheck`.
- Review Room `pr/` and Incident Drills `app/`: `npm test` runs the author's tests and passes as shipped; your job is the test that fails. Your files (`pr/review.test.ts`, `app/zz_repro.test.ts`) are excluded from `npm test`, so it stays green; run them with `npm run test:mine`, or one item with `node --test "01-review-room/<NN>-*/**/*.test.ts"` (author tests plus yours).
- Workbench `starter/`: `npm run test:build` (or one item: `node --test "04-workbench/<NN>-*/**/*.test.ts"`) fails with "not implemented" until you build it; `reference.ts.txt` is the answer.
- Field Notes: `NOTES.md` is the full write-up (with a "Node.js angle" section); runnable labs live in `lab/` and run from the item folder (`cd 05-field-notes/<NN>-*/ && node lab/<file>.ts`); a `(verify)` marker, where one remains, flags a figure not yet checked against official docs.

Total: 98 items (92 practice items + 6 playbooks).

## Review Room (19)

| # | Title | Read | Issues listed | Tests written | Explained |
|---|---|---|---|---|---|
| 01 | [Expose a liveness route for payments](01-review-room/01-payments-liveness-route/PROBLEM.md) |  |  |  |  |
| 02 | [Record refunds as reversing ledger entries](01-review-room/02-refunds-as-ledger-reversals/PROBLEM.md) |  |  |  |  |
| 03 | [Spread posts across three database nodes](01-review-room/03-posts-across-three-nodes/PROBLEM.md) |  |  |  |  |
| 04 | [Emit order.created when checkout completes](01-review-room/04-emit-order-created/PROBLEM.md) |  |  |  |  |
| 05 | [Put category listings behind Redis](01-review-room/05-category-listings-redis/PROBLEM.md) |  |  |  |  |
| 06 | [Make the charge endpoint safe to retry](01-review-room/06-retry-safe-charge-endpoint/PROBLEM.md) |  |  |  |  |
| 07 | [Allow partial edits to user profiles](01-review-room/07-partial-profile-edits/PROBLEM.md) |  |  |  |  |
| 08 | [Let support issue partial refunds via API](01-review-room/08-support-partial-refunds/PROBLEM.md) |  |  |  |  |
| 09 | [Serve per-user daily activity totals](01-review-room/09-daily-activity-totals/PROBLEM.md) |  |  |  |  |
| 10 | [Report build info on the health route](01-review-room/10-build-info-health-route/PROBLEM.md) |  |  |  |  |
| 11 | [Authenticate mobile clients with bearer tokens](01-review-room/11-bearer-token-auth/PROBLEM.md) |  |  |  |  |
| 12 | [Replace the order poller with a Kafka consumer](01-review-room/12-kafka-order-consumer/PROBLEM.md) |  |  |  |  |
| 13 | [Assistant-written webhook delivery worker](01-review-room/13-assistant-webhook-worker/PROBLEM.md) |  |  |  |  |
| 14 | [Instrument the order pipeline](01-review-room/14-instrument-order-pipeline/PROBLEM.md) |  |  |  |  |
| 15 | [Show recent orders on the profile page](01-review-room/15-recent-orders-profile/PROBLEM.md) |  |  |  |  |
| 16 | [Delegate login lookups to the identity service](01-review-room/16-identity-service-login/PROBLEM.md) |  |  |  |  |
| 17 | [Ship version two of the orders listing](01-review-room/17-orders-listing-v2/PROBLEM.md) |  |  |  |  |
| 18 | [Let customers subscribe to webhooks](01-review-room/18-customer-webhook-subscriptions/PROBLEM.md) |  |  |  |  |
| 19 | [Shield the pricing service with a cache](01-review-room/19-pricing-service-cache-shield/PROBLEM.md) |  |  |  |  |

## Incident Drills (10)

| # | Title | Read | Repro test | Fixed + green | Explained |
|---|---|---|---|---|---|
| 01 | [The Order That Shows Up Twice](02-incident-drills/01-order-shows-up-twice/PROBLEM.md) |  |  |  |  |
| 02 | [Refund Retries and the Drifting Ledger](02-incident-drills/02-refund-retry-ledger-drift/PROBLEM.md) |  |  |  |  |
| 03 | [Vanishing Clicks](02-incident-drills/03-vanishing-clicks/PROBLEM.md) |  |  |  |  |
| 04 | [The Validator Slows Down at Peak](02-incident-drills/04-validator-slows-at-peak/PROBLEM.md) |  |  |  |  |
| 05 | [Yesterday's Digest Shows Today](02-incident-drills/05-digest-shows-wrong-day/PROBLEM.md) |  |  |  |  |
| 06 | [Tokens Nobody Signed](02-incident-drills/06-tokens-nobody-signed/PROBLEM.md) |  |  |  |  |
| 07 | [Workers That Outlive the Pool](02-incident-drills/07-workers-outlive-the-pool/PROBLEM.md) |  |  |  |  |
| 08 | [Promote Yourself to Admin](02-incident-drills/08-self-promotion-to-admin/PROBLEM.md) |  |  |  |  |
| 09 | [Spans Without a Parent](02-incident-drills/09-spans-without-a-parent/PROBLEM.md) |  |  |  |  |
| 10 | [Someone Else's Receipt](02-incident-drills/10-someone-elses-receipt/PROBLEM.md) |  |  |  |  |

## Blueprints (HLD) (8)

| # | Title | Read | Design drawn (45 min) | Riskiest piece prototyped | Explained |
|---|---|---|---|---|---|
| 01 | [Short Links Service](03-blueprints/01-short-links-service/PROBLEM.md) |  |  |  |  |
| 02 | [Gateway Throttling Service](03-blueprints/02-gateway-throttling/PROBLEM.md) |  |  |  |  |
| 03 | [Multi-Channel Messaging Platform](03-blueprints/03-multi-channel-messaging/PROBLEM.md) |  |  |  |  |
| 04 | [Seat Sale Rush](03-blueprints/04-seat-sale-rush/PROBLEM.md) |  |  |  |  |
| 05 | [City Rides Matchmaker](03-blueprints/05-city-rides-matchmaker/PROBLEM.md) |  |  |  |  |
| 06 | [One Platform, Many Tenants](03-blueprints/06-one-platform-many-tenants/PROBLEM.md) |  |  |  |  |
| 07 | [Money Movement Ledger and Bank Matching](03-blueprints/07-money-ledger-bank-matching/PROBLEM.md) |  |  |  |  |
| 08 | [Telemetry Platform for Customer Fleets](03-blueprints/08-telemetry-platform/PROBLEM.md) |  |  |  |  |

## Workbench (LLD) (5)

| # | Title | Read | Stage 1-2 | Stage 3-4 + race clean | Explained |
|---|---|---|---|---|---|
| 01 | [Concurrent Wallet](04-workbench/01-concurrent-wallet/PROBLEM.md) |  |  |  |  |
| 02 | [Device Notification Fan-out](04-workbench/02-device-notification-fanout/PROBLEM.md) |  |  |  |  |
| 03 | [Stock Holds and Releases](04-workbench/03-stock-holds-and-releases/PROBLEM.md) |  |  |  |  |
| 04 | [Job Queue That Survives Crashes](04-workbench/04-crash-safe-job-queue/PROBLEM.md) |  |  |  |  |
| 05 | [Charge Once, Answer Twice](04-workbench/05-charge-once-processor/PROBLEM.md) |  |  |  |  |

## Field Notes (50)

| # | Title | Read | Self-quiz | Experiment run | Explained |
|---|---|---|---|---|---|
| 01 | [Running the 45-Minute Design Interview](05-field-notes/01-design-interview-flow/NOTES.md) |  |  |  |  |
| 02 | [Growing a Service: Up, Then Out](05-field-notes/02-growing-a-service/NOTES.md) |  |  |  |  |
| 03 | [Napkin Math for Capacity](05-field-notes/03-napkin-math/NOTES.md) |  |  |  |  |
| 04 | [Transactions, Isolation and Indexes](05-field-notes/04-transactions-isolation-indexes/NOTES.md) |  |  |  |  |
| 05 | [From DNS to WebSockets](05-field-notes/05-dns-to-websockets/NOTES.md) |  |  |  |  |
| 06 | [HTTP APIs That Age Well](05-field-notes/06-http-apis-that-age-well/NOTES.md) |  |  |  |  |
| 07 | [Cache Patterns and Their Trade-offs](05-field-notes/07-cache-patterns/NOTES.md) |  |  |  |  |
| 08 | [Message Queues and Delivery Guarantees](05-field-notes/08-queues-delivery-guarantees/NOTES.md) |  |  |  |  |
| 09 | [Copies vs Splits: Replication and Partitioning](05-field-notes/09-copies-vs-splits/NOTES.md) |  |  |  |  |
| 10 | [The Consistency Spectrum and CAP](05-field-notes/10-consistency-spectrum/NOTES.md) |  |  |  |  |
| 11 | [When Remote Calls Fail](05-field-notes/11-when-remote-calls-fail/NOTES.md) |  |  |  |  |
| 12 | [Metrics, Logs, Traces and SLOs](05-field-notes/12-metrics-logs-traces-slos/NOTES.md) |  |  |  |  |
| 13 | [Choosing and Tuning Load Balancers](05-field-notes/13-load-balancer-choices/NOTES.md) |  |  |  |  |
| 14 | [Retries Without Double Charges](05-field-notes/14-retries-without-double-charges/NOTES.md) |  |  |  |  |
| 15 | [Atomic Commit Across Services: 2PC](05-field-notes/15-atomic-commit-2pc/NOTES.md) |  |  |  |  |
| 16 | [Hash Rings and Data Placement](05-field-notes/16-hash-rings/NOTES.md) |  |  |  |  |
| 17 | [Consensus with Raft](05-field-notes/17-consensus-with-raft/NOTES.md) |  |  |  |  |
| 18 | [Index Structures and Their Costs](05-field-notes/18-index-structures/NOTES.md) |  |  |  |  |
| 19 | [Log Before You Write: WAL and Crash Safety](05-field-notes/19-wal-crash-safety/NOTES.md) |  |  |  |  |
| 20 | [How Services Find Each Other](05-field-notes/20-how-services-find-each-other/NOTES.md) |  |  |  |  |
| 21 | [Nearby Search: Indexing Location](05-field-notes/21-nearby-search/NOTES.md) |  |  |  |  |
| 22 | [Surviving a Region Outage](05-field-notes/22-surviving-region-outage/NOTES.md) |  |  |  |  |
| 23 | [Approximate Answers: Bloom, HLL, Count-Min](05-field-notes/23-approximate-answers/NOTES.md) |  |  |  |  |
| 24 | [Cross-Service Payment Flows: Sagas and Outbox](05-field-notes/24-sagas-and-outbox/NOTES.md) |  |  |  |  |
| 25 | [One Worker at a Time: Distributed Locks](05-field-notes/25-distributed-locks/NOTES.md) |  |  |  |  |
| 26 | [Quotas Across a Fleet](05-field-notes/26-fleet-wide-quotas/NOTES.md) |  |  |  |  |
| 27 | [Failing Gracefully: Breakers, Bulkheads, Backpressure](05-field-notes/27-failing-gracefully/NOTES.md) |  |  |  |  |
| 28 | [Sharing a Platform Between Customers](05-field-notes/28-sharing-a-platform/NOTES.md) |  |  |  |  |
| 29 | [Double-Entry Books and Reconciliation](05-field-notes/29-double-entry-books/NOTES.md) |  |  |  |  |
| 30 | [Caching at the Edge](05-field-notes/30-caching-at-the-edge/NOTES.md) |  |  |  |  |
| 31 | [Separate Reads, Stored Events](05-field-notes/31-separate-reads-stored-events/NOTES.md) |  |  |  |  |
| 32 | [Batches and Streams](05-field-notes/32-batches-and-streams/NOTES.md) |  |  |  |  |
| 33 | [The Front Door: API Gateways](05-field-notes/33-api-front-door/NOTES.md) |  |  |  |  |
| 34 | [Millions of Open Connections](05-field-notes/34-millions-of-connections/NOTES.md) |  |  |  |  |
| 35 | [Scheduled Jobs Across Many Machines](05-field-notes/35-scheduled-jobs-fleet/NOTES.md) |  |  |  |  |
| 36 | [Inside Kafka](05-field-notes/36-inside-kafka/NOTES.md) |  |  |  |  |
| 37 | [Redis Caching Under Pressure](05-field-notes/37-redis-under-pressure/NOTES.md) |  |  |  |  |
| 38 | [Search Engines and Inverted Indexes](05-field-notes/38-search-engines/NOTES.md) |  |  |  |  |
| 39 | [How Object Stores Work](05-field-notes/39-how-object-stores-work/NOTES.md) |  |  |  |  |
| 40 | [Partitioned Wide-Row Databases](05-field-notes/40-wide-row-databases/NOTES.md) |  |  |  |  |
| 41 | [Short Links Under Heavy Load](05-field-notes/41-short-links-heavy-load/NOTES.md) |  |  |  |  |
| 42 | [Messaging Apps at Scale](05-field-notes/42-messaging-apps/NOTES.md) |  |  |  |  |
| 43 | [Push Delivery Pipelines](05-field-notes/43-push-delivery-pipelines/NOTES.md) |  |  |  |  |
| 44 | [Order Books and Matching](05-field-notes/44-order-books/NOTES.md) |  |  |  |  |
| 45 | [Selling Limited Seats Safely](05-field-notes/45-selling-limited-seats/NOTES.md) |  |  |  |  |
| 46 | [Matching Riders and Pricing Demand](05-field-notes/46-riders-and-demand-pricing/NOTES.md) |  |  |  |  |
| 47 | [Building Home Timelines](05-field-notes/47-home-timelines/NOTES.md) |  |  |  |  |
| 48 | [Crawling the Web Politely](05-field-notes/48-crawling-the-web/NOTES.md) |  |  |  |  |
| 49 | [Streaming Video to Every Screen](05-field-notes/49-streaming-video/NOTES.md) |  |  |  |  |
| 50 | [Real-Time Co-Editing: OT and CRDTs](05-field-notes/50-real-time-co-editing/NOTES.md) |  |  |  |  |

## Playbooks (6)

| # | Title | Read | Checklist done |
|---|---|---|---|
| 01 | [Senior Backend Prep Plan](06-playbooks/01-senior-backend-prep-plan/README.md) |  |  |
| 02 | [Senior Backend Question Bank](06-playbooks/02-senior-backend-question-bank/README.md) |  |  |
| 03 | [Answering Code Review Questions](06-playbooks/03-answering-code-review-questions/README.md) |  |  |
| 04 | [Debugging Under Interview Pressure](06-playbooks/04-debugging-under-pressure/README.md) |  |  |
| 05 | [Component Design vs System Design Rounds](06-playbooks/05-component-vs-system-design/README.md) |  |  |
| 06 | [System Design Question Bank](06-playbooks/06-system-design-question-bank/README.md) |  |  |
