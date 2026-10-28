# System Design Question Bank

_Playbook_

## What it covers
The framework interviewers expect in a design round, the nine fundamentals every design question draws on, four commonly asked questions, how senior expectations differ, and how to prepare fundamental by fundamental.

## Key takeaways
- Run a fixed sequence: requirements, estimation, API, data model, high-level design, one deep dive, then failure modes. Interviewers notice when you skip estimation or the deep dive.
- Most designs are combinations of the same fundamentals. If you own those, a new prompt is mostly recombination.
- Numbers drive decisions: QPS, storage and bandwidth tell you whether one box is enough and where the bottleneck is.
- Senior answers pick a deep dive themselves (the hardest part: contention, hot keys, ordering, consistency) instead of waiting to be asked.
- Always cover failure: what happens when each dependency is slow or down, and how you'd notice.

## Checklist

### Fundamentals, mapped to local deep dives
- [ ] Framework: [The design round itself](../../05-field-notes/01-design-interview-flow/NOTES.md)
- [ ] Estimation and scale: [Back-of-envelope estimation](../../05-field-notes/03-napkin-math/NOTES.md), [Scaling fundamentals](../../05-field-notes/02-growing-a-service/NOTES.md)
- [ ] Databases and data modelling: [Transactions, Isolation and Indexes](../../05-field-notes/04-transactions-isolation-indexes/NOTES.md), [Indexing deep dive](../../05-field-notes/18-index-structures/NOTES.md), [Wide-column stores](../../05-field-notes/40-wide-row-databases/NOTES.md)
- [ ] Caching: [Caching basics](../../05-field-notes/07-cache-patterns/NOTES.md), [Redis at scale](../../05-field-notes/37-redis-under-pressure/NOTES.md), [CDN and edge](../../05-field-notes/30-caching-at-the-edge/NOTES.md)
- [ ] Consistency and CAP: [Consistency models](../../05-field-notes/10-consistency-spectrum/NOTES.md)
- [ ] Replication, partitioning, sharding: [Replication and partitioning](../../05-field-notes/09-copies-vs-splits/NOTES.md), [Consistent hashing](../../05-field-notes/16-hash-rings/NOTES.md)
- [ ] Queues, async messaging, idempotency: [Queues](../../05-field-notes/08-queues-delivery-guarantees/NOTES.md), [Kafka](../../05-field-notes/36-inside-kafka/NOTES.md), [Idempotency](../../05-field-notes/14-retries-without-double-charges/NOTES.md)
- [ ] Distributed locking and consensus: [Distributed lock](../../05-field-notes/25-distributed-locks/NOTES.md), [Raft](../../05-field-notes/17-consensus-with-raft/NOTES.md)
- [ ] Failures, timeouts, retries, resilience: [Failures and retries](../../05-field-notes/11-when-remote-calls-fail/NOTES.md), [Resilience patterns](../../05-field-notes/27-failing-gracefully/NOTES.md)
- [ ] Observability: [Observability basics](../../05-field-notes/12-metrics-logs-traces-slos/NOTES.md)

### The four named questions: my answer outlines
- [ ] **Design a URL shortener**
  <details><summary>Outline</summary>Reads far exceed writes. Short code from a leased counter in base62 (no collisions, no coordination per write) or random code with a unique constraint. Key-value store keyed by code; CDN and in-memory cache for redirects; 301 vs 302 decided by whether you need analytics. Deep dive: hot links and cache stampede; analytics through an async event stream, not on the redirect path. Local: <a href="../../03-blueprints/01-short-links-service/PROBLEM.md">Blueprints</a>, <a href="../../05-field-notes/41-short-links-heavy-load/NOTES.md">at scale</a>.</details>
- [ ] **Design a chat system** (like WhatsApp or Slack)
  <details><summary>Outline</summary>Persistent WebSocket connections on gateway nodes, a session registry mapping user to gateway, per-conversation sequence numbers for ordering, messages stored before ack, fan-out to members' devices, offline delivery via push, and client acks for delivery and read receipts. Deep dive: reconnect storms after a deploy, and presence that is approximate by design. Local: <a href="../../05-field-notes/42-messaging-apps/NOTES.md">chat at scale</a>, <a href="../../05-field-notes/34-millions-of-connections/NOTES.md">real-time transport</a>.</details>
- [ ] **Design a push notification system**
  <details><summary>Outline</summary>Intent API, preference and quiet-hours filter, dedup by idempotency key, priority queues per channel, workers that respect APNs/FCM limits, retries with backoff, token invalidation on provider feedback, and cancellation for not-yet-sent messages. Deep dive: fan-out to millions for a broadcast without starving transactional sends. Local: <a href="../../05-field-notes/43-push-delivery-pipelines/NOTES.md">push at scale</a>, <a href="../../03-blueprints/03-multi-channel-messaging/PROBLEM.md">Blueprints</a>, <a href="../../04-workbench/02-device-notification-fanout/PROBLEM.md">Workbench</a>.</details>
- [ ] **Design a matching engine or order book**
  <details><summary>Outline</summary>Single-threaded matching per instrument for determinism, price-time priority with price levels as sorted maps of FIFO queues, a sequenced input log so state can be rebuilt by replay, risk checks before the book, and market data published from the output log. Deep dive: latency (in-memory, no locks on the hot path) and failover via a hot standby replaying the same log. Local: <a href="../../05-field-notes/44-order-books/NOTES.md">matching engine</a>.</details>

### Senior expectations to self-check after each mock
- [ ] Did I write numbers down and use them to make a decision?
- [ ] Did I choose the deep dive myself and go two levels into it?
- [ ] Did I cover what breaks when each dependency is slow or down?
- [ ] Did I name what I'd change at 10x scale?
