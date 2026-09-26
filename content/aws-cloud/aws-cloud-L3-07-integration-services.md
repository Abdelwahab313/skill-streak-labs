---
lesson: aws-cloud-L3-07-integration-services
title: SQS, SNS, EventBridge
skill: aws-cloud
track: technology-services
level: L3
status: verified
version-pin: "CLF-C02"
question-count: 12
updated: 2026-09-26
---

## aws-cloud-L3-07-integration-services-q01

```yaml
id: aws-cloud-L3-07-integration-services-q01
format: mcq
difficulty: 3
tags: [sqs, sns, messaging-patterns]
source: https://docs.aws.amazon.com/sns/latest/dg/welcome.html
last-verified: 2026-09-26
status: verified
```

### Stem

One event must trigger several independent consumers — an email service, an
analytics pipeline, and an audit logger — each processing every event at its
own pace. Which architecture fits?

### Options

- A) Three SNS topics, one per consumer, published to sequentially
- B) One SQS FIFO queue with three message groups
- C) A single SQS queue that all three consumers poll
- D) SNS topic fanning out to one SQS queue per consumer

### Answer

D

### Why

Fanout is the canonical SNS+SQS pattern: the publisher sends once to the
topic; each subscribed queue receives a copy, giving every consumer its own
durable, independently paced backlog with per-consumer retry and DLQ
semantics.

### Why not

- A) Triple-publishing couples the producer to its consumers and breaks
  atomicity (partial failures publish to some topics only).
- B) Message groups order messages within a group; they do not duplicate
  messages to multiple consumers.
- C) Consumers on one queue *compete* — each message is delivered to only
  one of them, so two of the three systems miss every event.

## aws-cloud-L3-07-integration-services-q02

```yaml
id: aws-cloud-L3-07-integration-services-q02
format: mcq
difficulty: 3
tags: [sqs, visibility-timeout, delivery-semantics]
source: https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/sqs-visibility-timeout.html
last-verified: 2026-09-26
status: verified
```

### Stem

An SQS standard-queue consumer takes about 90 seconds to process each
message, but the queue's visibility timeout is 30 seconds. What happens?

### Options

- A) Messages reappear to other consumers mid-processing, so work is duplicated
- B) SQS automatically extends the timeout while the consumer holds the message
- C) Messages are moved to the dead-letter queue after 30 seconds
- D) The consumer's ReceiveMessage calls start failing with a timeout error

### Answer

A

### Why

Visibility timeout is the window a received message stays hidden; if the
consumer neither deletes it nor calls ChangeMessageVisibility before it
lapses, the message becomes visible again and another (or the same)
consumer processes it a second time. The rule of thumb: set visibility
timeout comfortably above worst-case processing time, and extend it for
long work.

### Why not

- B) No automatic extension exists; heartbeat-style extension is explicit
  client code.
- C) DLQ movement happens only after `maxReceiveCount` receives per the
  redrive policy, not on a timer.
- D) Receiving is unaffected — the timeout governs message visibility, not
  API calls.

## aws-cloud-L3-07-integration-services-q03

```yaml
id: aws-cloud-L3-07-integration-services-q03
format: mcq
difficulty: 4
tags: [sqs-fifo, ordering, throughput]
source: https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/quotas-messages.html
last-verified: 2026-09-26
status: verified
```

### Stem

A payments team needs strict per-account ordering of transactions and
exactly-once processing semantics from the queue. Standard SQS offers
best-effort ordering and at-least-once delivery. What do they use, and what
is the throughput consequence?

### Options

- A) An SNS FIFO topic alone, since topics guarantee processing order end to end
- B) A standard queue with sequence numbers added in the payload — SQS reorders on delivery
- C) An SQS FIFO queue with MessageGroupId per account — ordering and deduplication, at bounded throughput (300 TPS per partition, 3,000 messages/s with batching; higher only in high-throughput mode)
- D) A standard queue with visibility timeout set to zero, which forces ordered delivery

### Answer

C

### Why

FIFO queues guarantee order *within a message group* and deduplicate within
a 5-minute window (content-based or explicit dedup ID) — the queue-side
half of exactly-once processing. The trade is capped throughput (outside
high-throughput mode) versus standard queues' "nearly unlimited" API calls
per second; per-account group IDs let
groups process in parallel while each account stays ordered.

### Why not

- A) SNS FIFO preserves order into subscribed FIFO queues, but "end-to-end
  exactly-once processing" still requires the FIFO *queue* semantics at the
  consumer edge.
- B) SQS never reorders for you; payload sequence numbers push reordering
  complexity into every consumer.
- D) Zero visibility timeout maximizes duplicate delivery; it has nothing
  to do with ordering.

## aws-cloud-L3-07-integration-services-q04

```yaml
id: aws-cloud-L3-07-integration-services-q04
format: cloze-config
difficulty: 3
tags: [sqs, dead-letter-queue, redrive-policy]
source: https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/sqs-dead-letter-queues.html
last-verified: 2026-09-26
status: verified
```

### Stem

Messages that fail processing five times should move to a dead-letter
queue. Fill in the redrive policy attribute that sets this threshold.

### Config

```json
{
  "QueueName": "orders",
  "Attributes": {
    "RedrivePolicy": "{\"deadLetterTargetArn\":\"arn:aws:sqs:eu-west-1:111122223333:orders-dlq\",\"____\":\"5\"}"
  }
}
```

### Answer

`maxReceiveCount`

### Why

`maxReceiveCount` in the redrive policy is the receive threshold: when a
message has been received that many times without deletion, SQS moves it to
the DLQ. Sizing it interacts with visibility timeout — too low a count plus
a short timeout dead-letters slow-but-healthy work.

## aws-cloud-L3-07-integration-services-q05

```yaml
id: aws-cloud-L3-07-integration-services-q05
format: debug-snippet
difficulty: 4
tags: [eventbridge, event-patterns, rules]
source: https://docs.aws.amazon.com/eventbridge/latest/userguide/eb-create-pattern.html
last-verified: 2026-09-26
status: verified
```

### Stem

This draft EventBridge pattern should match S3 object-created events for
bucket `invoices-prod`, but it fails validation when the rule is created.
What is wrong with the pattern?

### Code

```json
{
  "source": ["aws.s3"],
  "detail-type": ["Object Created"],
  "detail": {
    "bucket": {
      "name": "invoices-prod"
    }
  }
}
```

### Options

- A) Pattern values must be arrays — `"name": "invoices-prod"` must be `"name": ["invoices-prod"]`
- B) S3 cannot publish to EventBridge; only SNS receives S3 events
- C) `source` must be `"s3.amazonaws.com"` for AWS service events
- D) `detail-type` matching is case-insensitive in EventBridge, so the mixed-case "Object Created" value can never match the normalized event field

### Answer

A

### Why

In an event pattern, "the value to match is in a JSON array, surrounded by
square brackets" — every leaf is a list of candidates (OR within the array,
AND across fields). A bare string at a leaf is not a valid match value.

### Why not

- B) S3 has native EventBridge delivery (enabled per bucket) precisely for
  this pattern.
- C) `aws.s3` is the correct event `source`; `s3.amazonaws.com` is the
  eventSource field inside CloudTrail-based events — a different envelope.
- D) EventBridge uses "exact character-by-character matching without
  case-folding", and "Object Created" is exactly what S3's EventBridge
  integration emits.

## aws-cloud-L3-07-integration-services-q06

```yaml
id: aws-cloud-L3-07-integration-services-q06
format: what-breaks
difficulty: 4
tags: [sns, delivery, retries, dlq]
source: https://docs.aws.amazon.com/sns/latest/dg/sns-message-delivery-retries.html
last-verified: 2026-09-26
status: verified
```

### Stem

An SNS topic delivers order events directly to an HTTPS webhook (no queue in
between, no subscription DLQ configured). The webhook's host goes down for a
day. What happens to that day's events?

### Scenario

HTTPS subscription with default delivery policy; SNS retries per its HTTP/S
delivery policy (total retry time for an HTTP/S endpoint cannot exceed 3,600
seconds), then gives up per message.

### Options

- A) The messages fail over automatically to the subscriber's registered email address, SNS's fallback protocol when an HTTPS endpoint stays unreachable through the retry window
- B) SNS pauses the whole topic until every subscriber is healthy
- C) SNS buffers them indefinitely and replays when the endpoint returns
- D) They are lost — once SNS exhausts the retry policy for an HTTP endpoint, undeliverable messages are discarded unless a subscription DLQ was attached

### Answer

D

### Why

SNS is a push service with bounded retries, not a store: each message's
delivery attempts follow the retry policy, and when exhausted the message is
dropped — unless the subscription has a redrive policy to an SQS DLQ. This
is why "SNS → SQS → consumer" (durable buffer) is preferred over direct
HTTP push for anything that must survive downstream outages.

### Why not

- A) There is no cross-protocol failover between subscriptions.
- B) Subscriptions are independent; one failing endpoint never blocks the
  topic or other subscribers.
- C) Indefinite buffering is SQS behavior (up to 14 days retention); SNS
  offers nothing comparable for standard HTTP delivery.

## aws-cloud-L3-07-integration-services-q07

```yaml
id: aws-cloud-L3-07-integration-services-q07
format: command-recall
difficulty: 3
tags: [sqs, cli, long-polling]
source: https://docs.aws.amazon.com/cli/latest/reference/sqs/receive-message.html
last-verified: 2026-09-26
status: verified
```

### Stem

Using the AWS CLI, receive up to 10 messages from the queue at `$QUEUE_URL`
using long polling with a 20-second wait. What is the command?

### Answer

`aws sqs receive-message --queue-url $QUEUE_URL --max-number-of-messages 10 --wait-time-seconds 20`
(accepted: flags in any order)

### Why

`--wait-time-seconds` up to 20 turns the call into a long poll: SQS holds
the connection until a message arrives or the wait expires, cutting empty
responses and cost versus short polling. `--max-number-of-messages` caps a
batch at 10 — both limits are fixed API maxima worth knowing cold.

## aws-cloud-L3-07-integration-services-q08

```yaml
id: aws-cloud-L3-07-integration-services-q08
format: mcq
difficulty: 3
tags: [eventbridge, sns, service-selection]
source: https://docs.aws.amazon.com/eventbridge/latest/userguide/eb-what-is.html
last-verified: 2026-09-26
status: verified
```

### Stem

An integration needs content-based routing of events by fields deep in the
payload, native ingestion of events from AWS services and SaaS partners
(e.g. Datadog, Zendesk), input transformation before delivery, and
scheduled invocation. Which service is designed for this?

### Options

- A) Amazon SNS
- B) Amazon EventBridge
- C) AWS Step Functions
- D) Amazon SQS

### Answer

B

### Why

EventBridge is the event *bus*: rules match on any event field
(content-based routing), partner event sources deliver SaaS events
natively, input transformers reshape payloads per target, and the scheduler
handles cron/rate invocation. SNS filters on message attributes and (with
payload-based filtering) bodies, but the SaaS-source and transformation
requirements are EventBridge's territory.

### Why not

- A) SNS is high-fanout pub/sub with simpler filtering — no partner event
  sources or per-target input transformation.
- C) Step Functions orchestrates a workflow you define; it is a *target*
  for events, not a routing bus.
- D) SQS is point-to-point buffering with no routing logic at all.

## aws-cloud-L3-07-integration-services-q09

```yaml
id: aws-cloud-L3-07-integration-services-q09
format: fill-blank
difficulty: 3
tags: [sns, message-filtering, subscription]
source: https://docs.aws.amazon.com/sns/latest/dg/sns-message-filtering-scope.html
last-verified: 2026-09-26
status: verified
```

### Stem

Only `order_cancelled` events should reach the refunds queue subscribed to
the orders topic. Fill in the subscription attribute name that holds this
JSON filter.

### Code

```bash
aws sns set-subscription-attributes \
  --subscription-arn arn:aws:sns:eu-west-1:111122223333:orders:1a2b3c4d \
  --attribute-name ____ \
  --attribute-value '{"event_type": ["order_cancelled"]}'
```

### Answer

`FilterPolicy`

### Why

A subscription `FilterPolicy` makes SNS drop non-matching messages before
delivery, replacing consumer-side "receive and ignore" logic. By default it
matches message *attributes*; setting `FilterPolicyScope` to `MessageBody`
applies it to the payload instead.

## aws-cloud-L3-07-integration-services-q10

```yaml
id: aws-cloud-L3-07-integration-services-q10
format: what-breaks
difficulty: 4
tags: [sqs, retention, backlog]
source: https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/quotas-messages.html
last-verified: 2026-09-26
status: verified
```

### Stem

A consumer fleet is turned off for a two-week maintenance freeze while
producers keep writing to the SQS queue (default retention settings). What
does the team find at restart?

### Scenario

SQS message retention was left at its default of 4 days; the freeze lasted
14 days; producers wrote continuously.

### Options

- A) Messages persisted but their bodies were truncated to metadata after day 4
- B) Everything older than 4 days is gone — SQS silently deletes messages past the retention period, so roughly the first 10 days of the freeze's traffic no longer exists
- C) The queue rejected producers once it held 120,000 messages
- D) All 14 days of messages are waiting; SQS retains until deleted

### Answer

B

### Why

`MessageRetentionPeriod` defaults to 4 days (configurable from 60 seconds to
1,209,600 seconds, i.e. 14 days), and expiry is silent — no DLQ, no metric event per
message. Any planned consumer outage longer than retention must raise the
setting to the 14-day maximum first; the asymmetry between "queues buffer
outages" and "only up to retention" is what bites.

### Why not

- A) Truncation is invented — expiry removes the whole message.
- C) Standard queues have no meaningful stored-message cap for producers;
  backpressure by count is not an SQS mechanism.
- D) Retain-until-deleted overstates it; retention is the hard ceiling and
  4 days is the default, not 14.

## aws-cloud-L3-07-integration-services-q11

```yaml
id: aws-cloud-L3-07-integration-services-q11
format: fill-blank
difficulty: 4
tags: [eventbridge, archive-replay, recovery]
source: https://docs.aws.amazon.com/eventbridge/latest/userguide/eb-archive-event.html
last-verified: 2026-09-26
status: verified
```

### Stem

After a bad deploy dropped a consumer's events, the team can reprocess
history because the bus's events were being recorded. Fill in the
EventBridge feature pair (record, then reprocess).

### Code

```text
incident recovery, eventbridge bus "orders-bus":
  precondition: an event ____ exists on the bus (records matching events)
  action:       start a replay from it for 2026-09-17T00:00 → 2026-09-18T06:00
                targeting the repaired rule
```

### Answer

`archive`

### Why

EventBridge archives capture events matching a pattern with a chosen
retention; a replay re-emits an archive's events for a time window to
selected rules. It is the bus's built-in answer to "consumer bug ate two
days of events" — provided the archive was created *before* the incident.

## aws-cloud-L3-07-integration-services-q12

```yaml
id: aws-cloud-L3-07-integration-services-q12
format: mcq
difficulty: 4
tags: [sqs, sns, coupling, buffering]
source: https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/welcome.html
last-verified: 2026-09-26
status: verified
```

### Stem

A checkout service calls an inventory service synchronously; inventory's
brief slowdowns cascade into checkout timeouts during sales. The team
inserts SQS between them. Which property of the new design absorbs the
slowdowns?

### Options

- A) SQS increases inventory's compute capacity during spikes
- B) The queue deduplicates orders, reducing inventory's workload
- C) The queue decouples producer from consumer rates — checkout enqueues at full speed while inventory drains the backlog at its own pace
- D) SQS takes over the retries — it re-invokes the failed inventory API calls itself with tighter backoff than checkout's HTTP client could manage, hiding the slowdowns

### Answer

C

### Why

Queue-based load leveling is the point: the producer's latency becomes
"time to enqueue" (fast and constant) rather than "time for the consumer to
finish", and traffic bursts become queue depth instead of timeouts.
The cost is asynchrony — checkout must be redesigned to not need an
immediate inventory answer.

### Why not

- A) Queues change *when* work happens, not how much capacity exists —
  scaling consumers on queue depth is a separate (common) addition.
- B) Standard queues don't deduplicate at all, and dedup was never the
  bottleneck described.
- D) SQS performs no calls into the consumer; consumers poll and process at
  their own rate.
