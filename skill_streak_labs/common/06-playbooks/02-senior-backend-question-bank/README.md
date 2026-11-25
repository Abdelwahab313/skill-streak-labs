# Senior Backend Question Bank

_Playbook_

## What it covers
A bank of 41 questions across system design, data and caching, distributed systems and reliability, debugging and operations, code review, APIs and security, concurrency, and behavioural rounds. Each comes with a short senior-level answer and the mistake that usually sinks candidates.

## Key takeaways
- Most questions are the same few ideas in different clothes: idempotency, contention, consistency, failure handling, and measuring before guessing.
- A senior answer names the trade-off and the failure mode, not just the mechanism. "Use a cache" is mid-level; "cache-aside with request coalescing because the hot key will stampede on expiry" is senior.
- Always say what happens when the dependency you just added fails (store down, broker slow, cache cold).
- For debugging questions, describe the first 10 minutes concretely: what dashboard, what query, what you rule out.
- For behavioural questions, use a real story with a decision, a cost, and what you would change. Generic STAR without a trade-off reads as junior.
- Use this list as a drill: answer out loud in under 2 minutes, then open the answer.

## Checklist
Answers below are my own short versions. Links go to the deeper local folder.

### System design
- [ ] Design a rate limiter for a public API. What happens when its store goes down?
  <details><summary>Answer</summary>Token bucket per API key in Redis, updated atomically with a Lua script, checked at the gateway. Decide fail-open vs fail-closed per route: fail open for most reads with a local in-memory fallback limit, fail closed for expensive or abuse-prone endpoints. Watch clock skew and hot keys. See <a href="../../03-blueprints/02-gateway-throttling/PROBLEM.md">Blueprints: rate limiter</a> and <a href="../../05-field-notes/26-fleet-wide-quotas/NOTES.md">deep dive</a>.</details>
- [ ] Design a URL shortener. How do you generate the short codes?
  <details><summary>Answer</summary>Base62 of a unique id from a range-allocated counter (each app node leases a block), or random 7-char codes with a unique constraint and retry on collision. Hashing the URL gives duplicates for free but collides and leaks guessability. Reads dominate, so cache redirects at the edge and keep analytics off the redirect path. See <a href="../../03-blueprints/01-short-links-service/PROBLEM.md">Blueprints</a>, <a href="../../05-field-notes/41-short-links-heavy-load/NOTES.md">at scale</a>.</details>
- [ ] Design a news feed. Fan-out on write or on read?
  <details><summary>Answer</summary>Hybrid. Fan-out on write into per-user timelines for normal accounts; fan-out on read for celebrity accounts, merged at read time. Cap timeline length, and skip writing to inactive users. See <a href="../../05-field-notes/47-home-timelines/NOTES.md">news feed fan-out</a>.</details>
- [ ] Design a ticket or seat booking system. How do you stop two people buying the same seat?
  <details><summary>Answer</summary>A short hold with a TTL, taken atomically (conditional UPDATE on seat status, or unique constraint on (event, seat)), then payment, then confirm. Expired holds release the seat. Put a virtual queue in front for on-sale spikes. See <a href="../../03-blueprints/04-seat-sale-rush/PROBLEM.md">Blueprints</a>, <a href="../../05-field-notes/45-selling-limited-seats/NOTES.md">deep dive</a>, <a href="../../04-workbench/03-stock-holds-and-releases/PROBLEM.md">Workbench</a>.</details>
- [ ] Design a notification system that sends email, push and SMS.
  <details><summary>Answer</summary>Producers emit intents; a router applies user preferences, quiet hours and dedup; per-channel queues and workers respect provider rate limits; retries with backoff; dead-letter on permanent failure; invalid tokens are pruned. Idempotency key per (user, notification) so retries don't double-send. See <a href="../../03-blueprints/03-multi-channel-messaging/PROBLEM.md">Blueprints</a>, <a href="../../04-workbench/02-device-notification-fanout/PROBLEM.md">Workbench</a>.</details>
- [ ] Explain a consistency trade-off you made in a real system.
  <details><summary>Answer</summary>Pick one story: what was eventually consistent, what anomaly users could see, why that was acceptable, and what guard you added (read-your-writes via primary for the writer, version checks). Name the cost of the stronger option you rejected. See <a href="../../05-field-notes/10-consistency-spectrum/NOTES.md">consistency and CAP</a>.</details>
- [ ] How would you scale a database that is at its limit?
  <details><summary>Answer</summary>Measure first: is it CPU, I/O, connections, or locks? Then in order: fix queries and indexes, add a pooler, add read replicas, cache hot reads, archive cold data, partition, and only then shard by a key that matches the access pattern. See <a href="../../05-field-notes/09-copies-vs-splits/NOTES.md">replication and partitioning</a>.</details>
- [ ] How do you handle a multi-tenant system where one customer is far larger than the rest?
  <details><summary>Answer</summary>Per-tenant quotas and rate limits, separate queues or bulkheads so their load can't starve others, and the option to move a large tenant to dedicated shards or cells. Tenant id in every key and query. See <a href="../../03-blueprints/06-one-platform-many-tenants/PROBLEM.md">Blueprints</a>, <a href="../../05-field-notes/28-sharing-a-platform/NOTES.md">deep dive</a>.</details>

### Data and caching
- [ ] SQL or NoSQL for this system?
  <details><summary>Answer</summary>Start from access patterns and invariants. Relational when you need transactions across rows, ad-hoc queries and constraints; wide-column or key-value when access is by known key at very high write volume. Default to Postgres unless a number says otherwise. See <a href="../../05-field-notes/40-wide-row-databases/NOTES.md">wide-column stores</a>.</details>
- [ ] A query got slow. How do you find out why?
  <details><summary>Answer</summary>Check whether it's one query or everything (lock waits, CPU, I/O). Then `EXPLAIN (ANALYZE, BUFFERS)`: look for a seq scan, a bad row estimate, or a changed plan after data growth or stale statistics. Check pg_stat_statements for regressions. See <a href="../../05-field-notes/18-index-structures/NOTES.md">indexing deep dive</a>.</details>
- [ ] How do you invalidate a cache?
  <details><summary>Answer</summary>Prefer short TTLs plus delete-on-write (not update-on-write, which races). For stronger freshness, invalidate from CDC events after commit. Version keys for bulk changes. Accept and state the staleness window. See <a href="../../05-field-notes/07-cache-patterns/NOTES.md">caching basics</a>.</details>
- [ ] What is a cache stampede and how do you prevent it?
  <details><summary>Answer</summary>A hot key expires and many requests miss at once and hammer the origin. Prevent with request coalescing (single-flight), jittered TTLs, early probabilistic refresh, and serving stale while revalidating. See <a href="../../05-field-notes/37-redis-under-pressure/NOTES.md">Redis at scale</a>, <a href="../../01-review-room/19-pricing-service-cache-shield/PROBLEM.md">pricing cache review</a>.</details>
- [ ] How do you choose a partition key?
  <details><summary>Answer</summary>High cardinality, even load, and matching the main query so most reads hit one partition. Watch for hot partitions (celebrity user, today's date) and add a suffix or split when needed. See <a href="../../05-field-notes/16-hash-rings/NOTES.md">consistent hashing</a>.</details>
- [ ] A user updates their profile and then sees the old one. What happened?
  <details><summary>Answer</summary>Read-after-write violation: replica lag or a stale cache entry. Fix with read-your-writes (route that user's reads to primary for a few seconds, or carry a version/LSN), and delete the cache entry on write. See <a href="../../05-field-notes/10-consistency-spectrum/NOTES.md">consistency</a>.</details>

### Distributed systems and reliability
- [ ] How do you make a payment API safe to retry?
  <details><summary>Answer</summary>Client-generated idempotency key, scoped to the tenant, stored with a request fingerprint and the final response, reserved atomically before the side effect. Pass the key to the PSP too. See <a href="../../05-field-notes/14-retries-without-double-charges/NOTES.md">idempotency</a>, <a href="../../01-review-room/06-retry-safe-charge-endpoint/PROBLEM.md">review</a>, <a href="../../04-workbench/05-charge-once-processor/PROBLEM.md">Workbench</a>.</details>
- [ ] Is exactly-once delivery possible?
  <details><summary>Answer</summary>Not delivery across a network. You get at-least-once delivery plus idempotent processing (dedup table or transactional offsets), which gives exactly-once effects. See <a href="../../05-field-notes/08-queues-delivery-guarantees/NOTES.md">queues</a>.</details>
- [ ] How should retries work?
  <details><summary>Answer</summary>Only for idempotent or keyed operations, only on retryable errors, with exponential backoff and full jitter, a cap, a total deadline, and a retry budget so retries can't multiply load during an outage. See <a href="../../05-field-notes/11-when-remote-calls-fail/NOTES.md">failures and retries</a>.</details>
- [ ] What does a circuit breaker do, and when does it hurt?
  <details><summary>Answer</summary>Stops calling a failing dependency after an error threshold and probes later. It hurts when thresholds are wrong (trips on one bad instance and cuts all traffic) or when there is no useful fallback. See <a href="../../05-field-notes/27-failing-gracefully/NOTES.md">resilience patterns</a>.</details>
- [ ] Saga or two-phase commit?
  <details><summary>Answer</summary>2PC for a few participants you control that support prepare, and you can tolerate blocking on coordinator failure. Saga for long-running, cross-service flows: local commits plus compensations, accepting intermediate states. See <a href="../../05-field-notes/15-atomic-commit-2pc/NOTES.md">2PC</a>, <a href="../../05-field-notes/24-sagas-and-outbox/NOTES.md">saga</a>.</details>
- [ ] How do you write to your database and publish an event atomically?
  <details><summary>Answer</summary>Transactional outbox: write the event row in the same transaction, and a relay or CDC publishes it, at least once, so consumers dedupe. Never publish before or after commit in application code. See <a href="../../05-field-notes/24-sagas-and-outbox/NOTES.md">outbox</a>, <a href="../../01-review-room/04-emit-order-created/PROBLEM.md">review</a>.</details>
- [ ] How do you implement a distributed lock safely?
  <details><summary>Answer</summary>A lease with a TTL plus a fencing token that the protected resource checks, so a paused former holder can't write. Prefer a consensus store (etcd) or a DB row lock; treat Redis locks as efficiency locks, not correctness locks. See <a href="../../05-field-notes/25-distributed-locks/NOTES.md">distributed lock</a>.</details>

### Debugging and operations
- [ ] A read endpoint's p99 latency tripled overnight and nothing was deployed. Walk me through the first hour.
  <details><summary>Answer</summary>Confirm scope (one endpoint, region or tenant?), check what did change: traffic mix, data volume, config, dependencies, cron jobs, cert or DNS. Look at saturation (CPU, pool waits, GC), then traces of slow requests to find the span that grew. Mitigate first, then root-cause. See <a href="../04-debugging-under-pressure/README.md">debugging guide</a>, <a href="../../02-incident-drills/04-validator-slows-at-peak/PROBLEM.md">bug hunt</a>.</details>
- [ ] You inherit a service with no tests and a reputation for breaking. What do you do first?
  <details><summary>Answer</summary>Add observability and alerts, then characterisation tests around the riskiest paths, then make deploys small and reversible. Fix the top incident causes before refactoring anything.</details>
- [ ] How do you set up observability for a new service?
  <details><summary>Answer</summary>RED metrics per endpoint, USE for resources, structured logs with request and trace ids, distributed tracing across async boundaries, and SLOs with burn-rate alerts. See <a href="../../05-field-notes/12-metrics-logs-traces-slos/NOTES.md">observability</a>, <a href="../../01-review-room/14-instrument-order-pipeline/PROBLEM.md">review</a>.</details>
- [ ] Tell me about an incident you handled.
  <details><summary>Answer</summary>Real story: detection, impact, mitigation time, root cause, and the systemic fix (not "we added a check"). Say what you would detect earlier next time.</details>
- [ ] A health check endpoint takes the service down. How?
  <details><summary>Answer</summary>Liveness that checks dependencies, so a DB blip makes the orchestrator restart every instance at once; or an expensive check with no timeout that exhausts the pool. Separate liveness from readiness and keep liveness cheap. See <a href="../../01-review-room/01-payments-liveness-route/PROBLEM.md">review</a>.</details>

### Code review
- [ ] What do you look for when reviewing a payments pull request?
  <details><summary>Answer</summary>Money as integers, idempotency, atomicity of balance changes, double-spend under concurrency, retries around non-idempotent calls, ledger entries that balance, audit trail, and what happens when the PSP times out. See <a href="../../01-review-room/02-refunds-as-ledger-reversals/PROBLEM.md">refund ledger</a>, <a href="../../01-review-room/08-support-partial-refunds/PROBLEM.md">partial refund</a>.</details>
- [ ] How do you avoid false positives in a review?
  <details><summary>Answer</summary>Back each comment with a concrete failure scenario or a test that would fail. If you can't describe the input that breaks it, ask a question instead of blocking. See <a href="../03-answering-code-review-questions/README.md">code review playbook</a>.</details>
- [ ] What is wrong with a retry loop around a non-idempotent call?
  <details><summary>Answer</summary>A timeout doesn't mean failure: the first call may have succeeded, so the retry duplicates the side effect (double charge, duplicate email). Add an idempotency key or make the operation idempotent first.</details>
- [ ] A handler catches an exception and returns success. Is that a problem?
  <details><summary>Answer</summary>Yes: the caller thinks it worked, won't retry, and data is silently lost. Return an error status or record the failure for a retry path, and log with context.</details>

### APIs and security
- [ ] Offset or cursor pagination?
  <details><summary>Answer</summary>Cursor (keyset on a unique, ordered key) for large or changing lists: stable under inserts and fast at depth. Offset only for small, static lists or when users need page numbers. See <a href="../../02-incident-drills/01-order-shows-up-twice/PROBLEM.md">pagination bug</a>, <a href="../../01-review-room/17-orders-listing-v2/PROBLEM.md">v2 listing review</a>.</details>
- [ ] How do you version an API?
  <details><summary>Answer</summary>Additive changes without a version bump; URL or header versions for breaking changes; a deprecation window with usage metrics before removal. See <a href="../../05-field-notes/06-http-apis-that-age-well/NOTES.md">API design</a>.</details>
- [ ] What are common mistakes when verifying a JWT?
  <details><summary>Answer</summary>Trusting the `alg` header (none, or HS/RS confusion), not checking `exp`/`nbf`/`iss`/`aud`, non-constant-time signature compare, and not rotating keys. See <a href="../../02-incident-drills/06-tokens-nobody-signed/PROBLEM.md">bug hunt</a>, <a href="../../01-review-room/11-bearer-token-auth/PROBLEM.md">review</a>.</details>
- [ ] How do you prevent one user from reading another user's data?
  <details><summary>Answer</summary>Authorise on every object access (owner or tenant check in the query itself), never trust ids from the client, add row-level security as a backstop, and test for IDOR explicitly. See <a href="../../02-incident-drills/10-someone-elses-receipt/PROBLEM.md">cross-tenant receipt</a> and <a href="../../03-blueprints/06-one-platform-many-tenants/PROBLEM.md">multi-tenant design</a>.</details>
- [ ] How do you store passwords?
  <details><summary>Answer</summary>A slow, salted, memory-hard hash (argon2id, or bcrypt/scrypt) with tuned cost, never encryption or fast hashes. Rate-limit login and support rehashing on login when parameters change.</details>

### Concurrency
- [ ] Optimistic or pessimistic locking?
  <details><summary>Answer</summary>Optimistic (version column, retry on conflict) when conflicts are rare; pessimistic (`SELECT ... FOR UPDATE`) when contention is high or retries are expensive. Keep locked sections short.</details>
- [ ] What causes a deadlock and how do you avoid it?
  <details><summary>Answer</summary>Two transactions each hold a lock the other wants. Avoid by locking in a consistent order, keeping transactions short, and retrying on deadlock errors.</details>
- [ ] Two requests both read a balance of 100 and both withdraw 80. How do you stop it?
  <details><summary>Answer</summary>Make the check and write atomic: `UPDATE ... SET balance = balance - 80 WHERE id = ? AND balance >= 80` and check rows affected, or a row lock, or a version check. See <a href="../../04-workbench/01-concurrent-wallet/PROBLEM.md">thread-safe wallet</a>.</details>

### Behavioural
- [ ] Tell me about a time you disagreed with a teammate or a decision.
  <details><summary>Answer</summary>Show you argued with data, disagreed and committed (or escalated properly), and that the relationship stayed intact. Include the outcome and what you learned.</details>
- [ ] Describe a project where the direction was ambiguous.
  <details><summary>Answer</summary>Show how you reduced ambiguity: wrote down assumptions, found the real stakeholder, shipped a small probe, and set a decision date.</details>
- [ ] Tell me about a project you led and what you would do differently.
  <details><summary>Answer</summary>Scope, your decisions, the trade-offs, the result in numbers, and one honest thing you'd change. Avoid a story where everything went perfectly.</details>
