---
lesson: backend-engineering-L2-05-background-jobs
title: Moving work to background jobs
skill: backend-engineering
track: failure-handling
level: L2
status: verified
version-pin: "PostgreSQL 17.11, Redis 8.10.2, Node 22.22.3 (code items); concepts unpinned"
question-count: 12
updated: 2026-09-28
---

## backend-engineering-L2-05-background-jobs-q01

```yaml
id: backend-engineering-L2-05-background-jobs-q01
format: mcq
difficulty: 2
tags: [durable-enqueue, email-jobs, request-path]
source: https://redis.io/docs/latest/develop/pubsub/
last-verified: 2026-09-28
status: verified
also: [system-design-L2-04-message-queues]
```

### Stem

Signup sends the verification email over SMTP inside the request; the
provider's p99 is 4 s and its outages fail signups outright. How do you
move the email out of the request?

Constraints: every signup must eventually get its verification email;
PostgreSQL 17 holds users; Redis 8 is deployed; deploys restart API
processes several times a day.

### Options

- A) Insert an `email_jobs` row in the same transaction as the user, and have a worker send pending rows
- B) Send the email in the request with a 2 s timeout, and log and skip the email when the timeout fires
- C) Respond first, then send the email from the same process with `setImmediate` after the response
- D) Publish the job on a Redis pub/sub channel that an email worker process subscribes to

### Answer

A

### Why

The job must be exactly as durable as the signup it belongs to: written in
the same transaction, it exists if and only if the user does, and a worker
can retry it through a provider outage. The other hand-offs each have a
window where the work lives only in memory; Redis pub/sub is explicit that
it "exhibits at-most-once message delivery semantics ... If the subscriber
is unable to handle the message (for example, due to an error or a network
disconnect) the message is forever lost".

### Tradeoffs

- A) fits — accept: a worker that polls the table (q06), and a verification email that arrives seconds after signup rather than during it.
- B) wins when an occasional lost email is acceptable (a marketing notice) — here the email carries the verification link, and every provider outage loses the emails of everyone who signed up during it.
- C) breaks at the next deploy — a process restarted between the response and the send loses the email, with no record that it was owed.
- D) breaks at a worker restart — a message published while no subscriber is connected is delivered to nobody (q12), and the signup has already succeeded.

## backend-engineering-L2-05-background-jobs-q02

```yaml
id: backend-engineering-L2-05-background-jobs-q02
format: predict-output
difficulty: 3
tags: [enqueue-before-commit, visibility, race]
source: https://www.postgresql.org/docs/17/tutorial-transactions.html
last-verified: 2026-09-28
status: verified
trap: true
```

### Stem

The welcome-email worker sometimes logs "user not found" for users who
exist; the handler enqueues the job to an in-memory queue before its
transaction commits, and a worker picks it up at once. What does this
replay print?

### Code

```js
await api.query('BEGIN')
const { rows } = await api.query("INSERT INTO users (email) VALUES ('ana@example.com') RETURNING id")
enqueue({ type: 'welcome', userId: rows[0].id })   // job visible to workers now
await sendWelcome(queue.shift())                    // worker, on its own connection
await api.query('COMMIT')
await sendWelcome({ type: 'welcome', userId: rows[0].id })   // same job, after commit

// sendWelcome: SELECT email FROM users WHERE id = $1 on the worker's connection
```

### Options

- A) `user 1 -> ana@example.com` twice, since the insert has already run
- B) The worker blocks until the API commits, then prints `user 1 -> ana@example.com` twice
- C) `user 1 -> NOT FOUND`, then `user 1 -> ana@example.com` after the commit
- D) `user 1 -> NOT FOUND` twice, since the worker cached the empty result

### Answer

C

### Why

A transaction's "intermediate states between the steps are not visible to
other concurrent transactions" (PostgreSQL tutorial), so the worker's
separate connection cannot see the new user until the API commits. The job
left the transaction before the row did. Enqueue after the commit, or write
the job into the same transaction as the user (q01), so the job becomes
visible no earlier than the data it refers to.

### Why not

- A) The insert ran inside an open transaction; to every other connection the row does not exist yet.
- B) A plain SELECT never waits on another transaction's uncommitted insert; it reads its snapshot and finds nothing.
- D) The second call runs a fresh query after the commit and sees the row; nothing in the worker caches results.

### Verified-output

```
enqueued {"type":"welcome","userId":1}
worker: user 1 -> NOT FOUND
worker: user 1 -> ana@example.com
```

Node v22.22.3, `pg` 8.23.0, two connections to docker postgres:17
(PostgreSQL 17.11), default READ COMMITTED.

## backend-engineering-L2-05-background-jobs-q03

```yaml
id: backend-engineering-L2-05-background-jobs-q03
format: debug-snippet
difficulty: 2
tags: [at-least-once, idempotent-handler, job-id]
source: https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/standard-queues-at-least-once-delivery.html
last-verified: 2026-09-28
status: verified
```

### Stem

A worker crashed after crediting a wallet but before acknowledging the job,
the queue redelivered it, and the user got $20 instead of $10. The handler
and a replay are below; what fixes it?

### Code

```js
async function handleJob(job) {
  await db.query('UPDATE wallets SET balance_cents = balance_cents + $2 WHERE user_id = $1',
                 [job.userId, job.amountCents])
}
```

```
job job-9c2e applied +1000
job job-9c2e applied +1000
balance_cents=2000
```

### Options

- A) Acknowledge the job as soon as it is received, before running it, so it is not delivered twice
- B) Record the job id with `ON CONFLICT DO NOTHING` in the credit's transaction; credit only if inserted
- C) Take a Redis lock on the job id while the handler runs, so two workers cannot run it at the same time
- D) Set the queue's maximum receives to 1, so a job that failed once is not handed out a second time

### Answer

B

### Why

The queue delivers at least once, and SQS says it plainly: "you might get
that message copy again when you receive messages. Design your applications
to be idempotent". Recording the job id in the same transaction as the
credit makes the second delivery a no-op: the insert conflicts, nothing is
credited, and a crash before commit leaves neither row nor credit. In the
rerun the second delivery printed "already applied, skipped" and the balance
stayed at 1000.

### Why not

- A) Acknowledging first turns a crash mid-job into a lost credit instead of a double one.
- C) The two runs were sequential, a crash and a redelivery, so a lock held during each run never overlaps the other.
- D) A redelivery after a crash is the queue working; capping receives at 1 sends every job whose worker died to the dead-letter queue.

### Verified-output

```
job job-9c2e applied +1000
job job-9c2e applied +1000
balance_cents=2000
== with the wallet_credits row in the same transaction
job job-9c2e applied
job job-9c2e already applied, skipped
balance_cents=1000
```

Node v22.22.3, `pg` 8.23.0, docker postgres:17 (PostgreSQL 17.11); the
handler is called twice with the same job to stand in for the redelivery.

## backend-engineering-L2-05-background-jobs-q04

```yaml
id: backend-engineering-L2-05-background-jobs-q04
format: what-breaks
difficulty: 2
tags: [poison-jobs, dead-letter-queue, max-receives]
source: https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/sqs-dead-letter-queues.html
last-verified: 2026-09-28
status: verified
also: [system-design-L2-04-message-queues]
```

### Stem

One malformed image job crashes the thumbnail worker every time, the queue
has no redrive policy, and the thumbnail backlog has grown for six hours.
Which change do you make?

Constraints: 4 workers; the job fails the same way on every attempt; other
jobs are valid; failed jobs must be kept for someone to inspect.

### Scenario

```
00:00  job img-7731 received -> worker crash, redelivered after visibility timeout
...    img-7731 received 212 times, crashing a worker each time
06:00  queue depth 48,000, oldest message 6 h
```

### Options

- A) Raise the visibility timeout to 12 hours so that the bad job comes back far less often per day
- B) Catch the exception in the worker, log it, and delete the message so the job is gone
- C) Add workers until throughput covers the time lost to the crashing job
- D) Add a redrive policy with `maxReceiveCount = 5` that moves the job to a dead-letter queue

### Answer

D

### Why

A job that fails deterministically is retried forever unless something
counts its failures. "The maxReceiveCount is the number of times a consumer
can receive a message from a source queue before it is moved to a
dead-letter queue" (SQS developer guide): after five crashes img-7731 is
set aside where it can be inspected, and the workers go back to the 48,000
valid jobs. The docs also advise setting it "high enough to allow for
sufficient retries", so transient failures still get retried.

### Tradeoffs

- A) breaks at the next worker crash for a healthy job — every job whose worker dies now waits 12 hours to be retried, and the bad job still crashes a worker twice a day.
- B) wins when failed jobs have no value once logged — here they must be kept for inspection, and a deleted message cannot be replayed after the fix.
- C) breaks at the loop — the bad job keeps crashing a worker per attempt however many there are, and the extra workers only let it do so more often.
- D) fits — accept: a dead-letter queue to watch and alarm on, and five crashes per bad job before it is set aside.

## backend-engineering-L2-05-background-jobs-q05

```yaml
id: backend-engineering-L2-05-background-jobs-q05
format: predict-output
difficulty: 3
tags: [skip-locked, postgres-queue, worker-crash]
source: https://www.postgresql.org/docs/17/sql-select.html#SQL-FOR-UPDATE-SHARE
last-verified: 2026-09-28
status: verified
```

### Stem

Your jobs table is the queue, and each worker claims a job with the query
below inside a transaction that stays open while it works. Worker 1 claims
a job and is then killed; what does worker 2's claim return while worker 1
is alive, and after it dies?

### Code

```sql
-- jobs: (1, 'invoice-7'), (2, 'invoice-8'), both pending
-- worker 1: BEGIN; then the claim; then works for 30 s before COMMIT
-- worker 2 runs the claim twice: while worker 1 works, and 1 s after worker 1 is killed
SELECT id, kind FROM jobs WHERE done_at IS NULL
 ORDER BY id FOR UPDATE SKIP LOCKED LIMIT 1;
```

### Options

- A) While alive: it waits until worker 1 commits. After the kill: `1 | invoice-7`
- B) While alive: `2 | invoice-8`. After the kill: `1 | invoice-7`
- C) While alive: `2 | invoice-8`. After the kill: `2 | invoice-8`, since job 1 stays locked
- D) While alive: `1 | invoice-7`, the same job. After the kill: `2 | invoice-8`

### Answer

B

### Why

"With SKIP LOCKED, any selected rows that cannot be immediately locked are
skipped", which the SELECT docs describe as the tool "to avoid lock
contention with multiple consumers accessing a queue-like table", so worker
2 skips job 1 and takes job 2. The row lock belongs to worker 1's
transaction; when its connection dies the transaction is rolled back, the
lock is released, and job 1 is claimable again. Without SKIP LOCKED, worker
2 waited behind worker 1 for more than 3 s.

### Why not

- A) Waiting is the behavior without SKIP LOCKED, which the rerun confirmed; with it, locked rows are passed over.
- C) Row locks do not outlive their transaction; a dead connection aborts the transaction and frees the row.
- D) The whole point of the lock is that a second claimer cannot take a row another transaction holds.

### Verified-output

```
== worker 2 polls while worker 1 is alive
 id |   kind    
----+-----------
  2 | invoice-8
(1 row)

worker 1 process killed (connection closed)
== worker 2 polls after worker 1 died
 id |   kind    
----+-----------
  1 | invoice-7
(1 row)
```

docker postgres:17 (PostgreSQL 17.11), three psql sessions; the claim
without `SKIP LOCKED` was still waiting when `timeout 3` ended it.

## backend-engineering-L2-05-background-jobs-q06

```yaml
id: backend-engineering-L2-05-background-jobs-q06
format: order-steps
difficulty: 2
tags: [postgres-queue, claim-work-commit, job-lifecycle]
source: https://www.postgresql.org/docs/17/sql-select.html#SQL-FOR-UPDATE-SHARE
last-verified: 2026-09-28
status: verified
```

### Stem

You are writing the loop for a worker that pulls short jobs (under a
second) from a PostgreSQL `jobs` table. Order one iteration so that a crash
at any step leaves the job either done or claimable again.

### Steps

- A) `BEGIN`
- B) Claim one pending job with `SELECT ... FOR UPDATE SKIP LOCKED LIMIT 1`
- C) Run the job's work, writing its effects through the same transaction where it can
- D) Mark the job done with `UPDATE jobs SET done_at = now() WHERE id = $1`
- E) `COMMIT`

### Answer

A, B, C, D, E

### Why

The row lock taken in B lasts until the transaction ends, which keeps other
workers off the job while it runs (q05). Marking it done and committing
last means a crash anywhere before E rolls back the claim, the done flag
and the effects written through the same transaction together, so the job
is simply claimable again. Keeping the transaction open for the work is
what limits this loop to short jobs: a long one would hold a connection and
a lock for its whole run.

## backend-engineering-L2-05-background-jobs-q07

```yaml
id: backend-engineering-L2-05-background-jobs-q07
format: mcq
difficulty: 3
tags: [queue-isolation, batch-vs-interactive, priorities]
source: https://sre.google/sre-book/handling-overload/
last-verified: 2026-09-28
status: verified
```

### Stem

The nightly export enqueues 200,000 jobs at 01:00, and password-reset
emails sent during the export wait up to 40 minutes behind it in the same
queue. What do you change?

Constraints: SQS standard queues, which have no message priorities; 6
workers; exports may finish any time before 08:00; users in every
timezone reset passwords around the clock.

### Options

- A) Add workers until the export drains in minutes, so the resets wait only briefly behind it
- B) Add a `priority` attribute to each message and have workers process high-priority jobs first
- C) Put resets and exports on separate queues, with workers that serve the reset queue first
- D) Move the export to 04:00, the hour with the fewest password resets across all regions

### Answer

C

### Why

The SRE book separates traffic by how much delay it tolerates: batch jobs
default to a class "for which partial unavailability is expected" and
"can retry requests minutes or even hours later", while interactive
requests "will result in user-visible impact" if they fail. A shared FIFO
line cannot express that; two queues can. The export still finishes long
before 08:00, and a reset never waits behind 200,000 jobs again.

### Tradeoffs

- A) wins when the backlog is short-lived and the budget allows — here draining 200,000 jobs in minutes needs dozens of workers that sit idle 23 hours a day.
- B) breaks at the queue — SQS standard queues deliver in no priority order, so workers would receive the export's messages and the resets mixed and could only reorder the handful they hold.
- C) fits — accept: two queues and two sets of alarms, and exports that slow down whenever resets are busy.
- D) breaks at the resets that happen at 04:00 — with users in every timezone, some still land behind the export at any hour.

## backend-engineering-L2-05-background-jobs-q08

```yaml
id: backend-engineering-L2-05-background-jobs-q08
format: cloze-config
difficulty: 2
tags: [delayed-jobs, message-timers, sqs]
source: https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/sqs-message-timers.html
last-verified: 2026-09-28
status: verified
```

### Stem

A signup should get a "finish setting up" nudge 10 minutes after signing
up, and you want the queue itself to hold the message back rather than a
worker sleeping. Fill in the option that sets that delay on the message.

### Config

```
aws sqs send-message \
  --queue-url https://sqs.eu-west-1.amazonaws.com/123456789012/nudges \
  --message-body '{"user":17,"kind":"finish-setup"}' \
  --____ 600
```

### Answer

`delay-seconds`

### Why

A message timer makes a message invisible to consumers for its delay: "if
you send a message with a 45-second timer, it remains hidden from consumers
for the first 45 seconds" (SQS developer guide), and per-message it is set
with `DelaySeconds`, `--delay-seconds` on the CLI. The maximum is 15
minutes, so a 10-minute nudge fits; for a day-later reminder the docs point
to EventBridge Scheduler instead. `--visibility-timeout` is a receive-side
setting and would not delay the first delivery.

## backend-engineering-L2-05-background-jobs-q09

```yaml
id: backend-engineering-L2-05-background-jobs-q09
format: mcq
difficulty: 2
tags: [cron, duplicate-runs, idempotent-jobs]
source: https://www.postgresql.org/docs/17/sql-insert.html
last-verified: 2026-09-28
status: verified
```

### Stem

The monthly invoicing cron is defined in the app image, so it runs on each
of the 6 API instances, and customers received 6 invoices for September.
Which fix do you ship this sprint?

Constraints: no new infrastructure this sprint; instances are replaced
during deploys without notice; one invoice per customer per month is the
rule.

### Options

- A) Run the cron only on the instance whose hostname sorts first, and skip it on the other five
- B) Add a unique key on `(customer_id, period)` and insert invoices with `ON CONFLICT DO NOTHING`
- C) Sleep a random 0-600 s before each run, so that the six runs no longer start together
- D) Move the job to a managed scheduler that triggers exactly one run a month

### Answer

B

### Why

The invariant is one invoice per customer per month, so put it where it
cannot be skipped: a unique key makes a second insert for the same period a
no-op, and "ON CONFLICT DO NOTHING simply avoids inserting a row as its
alternative action" (PostgreSQL docs). Six runs then produce one invoice
each, whichever instances happen to exist on the 1st; in the rerun the
first run inserted 3 rows and the next five inserted 0.

### Tradeoffs

- A) breaks at a deploy on the 1st — the first-sorting instance can be the one being replaced, and the month goes uninvoiced.
- B) fits — accept: six instances each read the customer list, and five of them do the work for nothing.
- C) breaks at overlap — six runs spread across ten minutes still each insert invoices, only later.
- D) wins when new infrastructure is allowed this sprint — and even a scheduler's one run can be retried, so the unique key is still the guard.

### Verified-output

```
INSERT 0 3
INSERT 0 0
INSERT 0 0
INSERT 0 0
INSERT 0 0
INSERT 0 0
 customer_id | invoices 
-------------+----------
           1 |        1
           2 |        1
           3 |        1
(3 rows)
```

docker postgres:17 (PostgreSQL 17.11); the same insert run six times, one
per instance, against `UNIQUE (customer_id, period)`.

## backend-engineering-L2-05-background-jobs-q10

```yaml
id: backend-engineering-L2-05-background-jobs-q10
format: what-breaks
difficulty: 2
tags: [message-size, claim-check, payload-storage]
source: https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/quotas-messages.html
last-verified: 2026-09-28
status: verified
```

### Stem

The PDF-stamping job carries the whole uploaded PDF base64-encoded in the
SQS message body, and uploads over a certain size now fail to enqueue. How
do you pass the file to the job?

Constraints: uploads are up to 40 MB; files already land in S3 on upload;
workers have read access to the bucket.

### Scenario

```
upload 380 KB  -> enqueue ok
upload 900 KB  -> base64 body 1.2 MB -> SendMessage rejected, body too large
```

### Options

- A) Gzip the PDF before base64-encoding it so that most bodies fit under the limit
- B) Split each PDF into chunks that fit in one message and reassemble them in the worker
- C) Switch to a FIFO queue, which accepts larger messages than a standard queue
- D) Put the S3 key and upload id in the message; the worker reads the file from S3

### Answer

D

### Why

SQS caps messages: "The maximum is 1,048,576 bytes (1 MiB)", and base64
inflates binary by a third, so a 900 KB PDF already exceeds it; a 40 MB
upload never will fit. The file is already in S3, so the message only needs
to say where it is. The SQS docs point larger payloads the same way: a
message "that contains a reference to a message payload in Amazon S3".

### Tradeoffs

- A) breaks at uploads well under the 40 MB limit — PDFs are already compressed internally, so gzip gains little and a 5 MB file still cannot fit.
- B) wins when the workers cannot reach any shared store — here the file is already in S3, and chunks that arrive in any order and are redelivered separately would need a reassembly store of their own.
- C) breaks at the same 1 MiB — the quota is per message, and FIFO queues add ordering, not size.
- D) fits — accept: a worker that must handle a missing or deleted object, and a lifecycle rule so the bucket does not keep every upload forever.

## backend-engineering-L2-05-background-jobs-q11

```yaml
id: backend-engineering-L2-05-background-jobs-q11
format: what-breaks
difficulty: 3
tags: [graceful-shutdown, deploys, in-flight-jobs]
source: https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/sqs-visibility-timeout.html
last-verified: 2026-09-28
status: verified
```

### Stem

Every deploy kills the video workers mid-job, and each killed job restarts
from scratch 15 minutes later when its message becomes visible again. Which
change do you make?

Constraints: jobs take 2-8 minutes; the platform sends SIGTERM and kills
the process 10 minutes later; visibility timeout is 15 minutes; jobs are
idempotent.

### Scenario

```
14:00:00  deploy: SIGTERM to worker-3 (job vid-551 at 70%)
14:00:00  worker-3 exits at once, message not deleted
14:15:00  vid-551 visible again, restarted from 0% on worker-5
```

### Options

- A) On SIGTERM, stop receiving, finish the jobs in flight, delete their messages, then exit
- B) Allow deploys only outside business hours, when the workers have little work in flight
- C) Delete each message as soon as it is received, so a killed job is not picked up a second time
- D) Lower the visibility timeout to 1 minute so that a killed job restarts sooner

### Answer

A

### Why

A message is only removed when the consumer deletes it; otherwise "the
message becomes visible again in the queue and can be retrieved by another
consumer" when the visibility timeout expires (SQS developer guide). The
platform already gives 10 minutes between SIGTERM and the kill, longer than
the 8-minute worst case, so a worker that stops taking work and drains what
it holds finishes and deletes every message before it exits; the deploy
costs no restarts.

### Tradeoffs

- A) fits — accept: shutdowns take up to 8 minutes, so deploys roll more slowly, and the drain logic needs a test.
- B) wins when deploys are rare and the fleet is idle at night — here jobs run around the clock, and the kill still restarts whatever is in flight.
- C) breaks at the kill — a job whose message is already deleted is lost when its worker dies, instead of retried.
- D) breaks at every healthy job longer than a minute — its message reappears while it is still running and a second worker starts it again.

## backend-engineering-L2-05-background-jobs-q12

```yaml
id: backend-engineering-L2-05-background-jobs-q12
format: predict-output
difficulty: 2
tags: [redis-pubsub, at-most-once, no-subscriber]
source: https://redis.io/docs/latest/develop/pubsub/
last-verified: 2026-09-28
status: verified
trap: true
```

### Stem

The email worker was restarting when the API published a welcome job to a
Redis pub/sub channel. What do the three commands print?

### Code

```
PUBLISH jobs:email '{"job":"welcome","user":17}'
PUBSUB NUMSUB jobs:email
# the worker reconnects and runs: SUBSCRIBE jobs:email
```

### Options

- A) `1`, then `jobs:email 0`; the message is kept and delivered when the worker subscribes
- B) `0`, then `jobs:email 0`; the message is kept and delivered when the worker subscribes
- C) `0`, then `jobs:email 0`; the worker's subscription receives nothing, the message is gone
- D) An error, since PUBLISH is refused on a channel that has no subscriber at the moment

### Answer

C

### Why

PUBLISH returns the number of clients that received the message, 0 here,
and Redis does not store it for later: "Once the message is sent by the
Redis server, there's no chance of it being sent again. If the subscriber
is unable to handle the message ... the message is forever lost" (Redis
pub/sub docs). A job channel needs storage: a list or stream in Redis, or
a table in the database (q01); the rerun's `LPUSH` onto a list left the job
waiting with `LLEN` 1.

### Why not

- A) The count is receivers at publish time; with no subscriber it is 0, and nothing is queued.
- B) The 0 is right, but pub/sub keeps no backlog; a subscriber receives only messages published after it subscribed.
- D) Publishing to an empty channel is allowed and simply reaches nobody, which is why the loss is silent.

### Verified-output

```
0
jobs:email
0
== with a list as the queue
1
1
```

docker redis:8 (redis_version 8.10.2), redis-cli; the list block ran
`LPUSH q:email '{...}'` then `LLEN q:email`.
