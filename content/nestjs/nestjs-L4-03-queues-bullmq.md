---
lesson: nestjs-L4-03-queues-bullmq
title: Queues with BullMQ
skill: nestjs
track: advanced
level: L4
status: verified
version-pin: "NestJS 12.x (Node 22)"
question-count: 12
updated: 2026-09-26
---

## nestjs-L4-03-queues-bullmq-q01

```yaml
id: nestjs-L4-03-queues-bullmq-q01
skill: nestjs
level: L4
lesson: nestjs-L4-03-queues-bullmq
format: predict-output
difficulty: 4
trap: true
tags: [bullmq, priority, job-options]
source: https://docs.nestjs.com/application/queues
last-verified: 2026-09-26
status: verified
```

### Stem

The queue is paused, four jobs are added, then it is resumed. The consumer
pushes each `job.name` to `order`. What is printed?

### Code

```ts
await queue.pause();
await queue.add('A-prio5', {}, { priority: 5 });
await queue.add('B-prio1', {}, { priority: 1 });
await queue.add('C-noprio', {});
await queue.add('D-noprio', {});
await queue.resume();
// ...after the jobs finish
console.log(order.join(','));
```

### Answer

`C-noprio,D-noprio,B-prio1,A-prio5`

### Why

"`0` (the default) means no explicit priority; jobs without a priority are
processed before prioritized jobs, and among prioritized jobs, lower numbers
are processed first." Giving urgent jobs `priority: 1` therefore puts them
behind every unprioritised job.

### Verified-output

```text
C-noprio,D-noprio,B-prio1,A-prio5
```

docker node:22 (v22.23.3), @nestjs/bullmq 12.0.0, bullmq 6.3.9, Redis 7.4.11

## nestjs-L4-03-queues-bullmq-q02

```yaml
id: nestjs-L4-03-queues-bullmq-q02
skill: nestjs
level: L4
lesson: nestjs-L4-03-queues-bullmq
format: predict-output
difficulty: 4
tags: [bullmq, job-id, idempotency]
source: https://docs.nestjs.com/application/queues
last-verified: 2026-09-26
status: verified
```

### Stem

A webhook retry adds the same job twice. The consumer counts runs of
`'charge'` in `runs`. What is printed once the queue drains?

### Code

```ts
const j1 = await queue.add('charge', {}, { jobId: 'order-42' });
const j2 = await queue.add('charge', {}, { jobId: 'order-42' });
// ...after processing
console.log(j1.id, j2.id, runs);
```

### Answer

`order-42 order-42 1`

### Why

"A job with an ID that already exists is not added": the second `add()`
resolves to the existing job instead of enqueuing a new one, so a
deterministic `jobId` makes producers idempotent.

### Verified-output

```text
order-42 order-42 1
```

docker node:22 (v22.23.3), @nestjs/bullmq 12.0.0, bullmq 6.3.9, Redis 7.4.11

## nestjs-L4-03-queues-bullmq-q03

```yaml
id: nestjs-L4-03-queues-bullmq-q03
skill: nestjs
level: L4
lesson: nestjs-L4-03-queues-bullmq
format: what-breaks
difficulty: 4
trap: true
tags: [bullmq, retries, attempts]
source: https://docs.nestjs.com/application/queues
last-verified: 2026-09-26
status: verified
```

### Stem

The payment-sync job hits a flaky API. The team assumes "BullMQ retries
failed jobs". What happens when `process()` throws once?

### Scenario

```ts
await this.syncQueue.add('sync', { accountId });
```

### Options

- A) The job fails for good after one try, since `attempts` defaults to 1
- B) The job is retried three times with exponential backoff by default
- C) The job returns to `waiting` and is retried until it finally succeeds
- D) The worker crashes and restarts, re-running the job on the next boot

### Answer

A

### Why

`attempts` is "the total number of attempts to try the job until it
completes (defaults to 1)", so a single throw moves the job to `failed`
(real run: `attemptsMade 1`, state `failed`; with `attempts: 3` it ran 3
times before failing).

### Why not

- B) Retries and backoff happen only when you configure them.
- C) Failed jobs move to the failed set, not back to waiting.
- D) A throwing `process()` fails the job; the worker keeps running.

## nestjs-L4-03-queues-bullmq-q04

```yaml
id: nestjs-L4-03-queues-bullmq-q04
skill: nestjs
level: L4
lesson: nestjs-L4-03-queues-bullmq
format: fill-blank
difficulty: 3
variant-of: nestjs-L4-03-queues-bullmq-q03
tags: [bullmq, retries, backoff]
source: https://docs.nestjs.com/application/queues
last-verified: 2026-09-26
status: verified
```

### Stem

Fill the job option that spaces out the three attempts.

### Code

```ts
await this.syncQueue.add('sync', { accountId }, {
  attempts: 3,
  ____: { type: 'exponential', delay: 1000 },
});
```

### Answer

`backoff`

### Why

`backoff` is the "backoff setting for automatic retries if the job fails";
without it, retries run back to back and hammer the flaky dependency.

## nestjs-L4-03-queues-bullmq-q05

```yaml
id: nestjs-L4-03-queues-bullmq-q05
skill: nestjs
level: L4
lesson: nestjs-L4-03-queues-bullmq
format: debug-snippet
difficulty: 4
tags: [bullmq, processors, named-jobs]
source: https://docs.nestjs.com/application/queues
last-verified: 2026-09-26
status: verified
```

### Stem

Porting a `@nestjs/bull` consumer to `@nestjs/bullmq`, the build fails:
`@nestjs/bullmq` has no exported member `Process`. What is the BullMQ way?

### Code

```ts
@Processor('audio')
export class AudioConsumer {
  @Process('transcode')
  async transcode(job: Job) { /* ... */ }
}
```

### Options

- A) Import `Process` from `bullmq` itself, which still ships the decorator
- B) Replace `@Process('transcode')` with `@OnWorkerEvent('transcode')`
- C) Register one `@Processor('audio:transcode')` class for each job name
- D) Extend `WorkerHost`, implement `process(job)` and switch on `job.name`

### Answer

D

### Why

BullMQ dropped per-name handler methods "because it caused confusion": "use
a `switch` statement on the job name"; the consumer "must extend
`WorkerHost` and implement its `process()` method" (the package exports
`Processor`, `WorkerHost`, `OnWorkerEvent`, but no `Process`).

### Why not

- A) `bullmq` exports no Nest decorators.
- B) Worker events observe job state; they do not process jobs.
- C) The processor name is the queue name; `audio:transcode` is another queue.

## nestjs-L4-03-queues-bullmq-q06

```yaml
id: nestjs-L4-03-queues-bullmq-q06
skill: nestjs
level: L4
lesson: nestjs-L4-03-queues-bullmq
format: what-breaks
difficulty: 3
trap: true
tags: [bullmq, processors, providers]
source: https://docs.nestjs.com/application/queues
last-verified: 2026-09-26
status: verified
```

### Stem

A refactor moves `EmailConsumer` into its own file and imports it in
`EmailModule`, but it is left out of `providers`. The producer keeps adding
jobs. What happens?

### Scenario

```ts
@Module({
  imports: [BullModule.registerQueue({ name: 'email' })],
  providers: [EmailService], // EmailConsumer missing
})
export class EmailModule {}
```

### Options

- A) Boot fails because the `'email'` queue has no registered consumer class
- B) Jobs are handled by a default no-op processor and marked as completed
- C) Jobs pile up in `waiting`: no worker is created for the `'email'` queue
- D) Jobs fail at once with "no processor" and move into the failed set

### Answer

C

### Why

"Consumers must be registered as `providers` so the `@nestjs/bullmq` package
can pick them up"; without one, nothing consumes the queue and jobs sit in
`waiting` (real run on a queue with no consumer: state `waiting`).

### Why not

- A) A queue without consumers is legal; producers may live elsewhere.
- B) There is no default processor.
- D) No worker exists to fail the jobs.

## nestjs-L4-03-queues-bullmq-q07

```yaml
id: nestjs-L4-03-queues-bullmq-q07
skill: nestjs
level: L4
lesson: nestjs-L4-03-queues-bullmq
format: predict-output
difficulty: 3
tags: [bullmq, job-data, serialization]
source: https://docs.nestjs.com/application/queues
last-verified: 2026-09-26
status: verified
```

### Stem

The producer adds `{ at: new Date() }`. What does the job's return value hold?

### Code

```ts
async process(job: Job) {
  return typeof job.data.at;
}
```

### Answer

`string`

### Why

"Job data must be serializable, because jobs are stored in Redis": the data is
JSON-encoded, so the `Date` comes back as an ISO string and any class
instance comes back as a plain object without its methods.

### Verified-output

```text
string
```

docker node:22 (v22.23.3), @nestjs/bullmq 12.0.0, bullmq 6.3.9, Redis 7.4.11

## nestjs-L4-03-queues-bullmq-q08

```yaml
id: nestjs-L4-03-queues-bullmq-q08
skill: nestjs
level: L4
lesson: nestjs-L4-03-queues-bullmq
format: mcq
difficulty: 4
tags: [bullmq, concurrency, throughput]
source: https://docs.bullmq.io/guide/workers/concurrency
last-verified: 2026-09-26
status: verified
```

### Stem

Each image job waits 100 ms on an HTTP call. With `@Processor('images')` and
no options, the backlog barely moves. What explains it?

### Options

- A) BullMQ holds each job for a fixed 100 ms visibility timeout
- B) A worker runs one job at a time unless `concurrency` is raised
- C) Redis serialises job fetches, so any single worker is the ceiling
- D) The `WorkerHost` runs `process()` synchronously, blocking I/O

### Answer

B

### Why

A worker's concurrency defaults to 1, so I/O-bound jobs run strictly one
after another; `@Processor('images', { concurrency: 5 })` lets one worker
overlap them (real run: max 1 job active by default, 3 with
`concurrency: 3`).

### Why not

- A) BullMQ uses locks, not a fixed visibility delay.
- C) One worker can fetch and run several jobs concurrently.
- D) `process()` is async; the limit is the concurrency setting.

## nestjs-L4-03-queues-bullmq-q09

```yaml
id: nestjs-L4-03-queues-bullmq-q09
skill: nestjs
level: L4
lesson: nestjs-L4-03-queues-bullmq
format: mcq
difficulty: 4
tags: [bullmq, sandboxed-processors, dependency-injection]
source: https://docs.nestjs.com/application/queues
last-verified: 2026-09-26
status: verified
```

### Stem

A CPU-heavy PDF job moves to a sandboxed processor file registered with
`processors: [join(import.meta.dirname, 'processor.js')]`. The team wants to
keep injecting `PdfService`. What is the catch?

### Options

- A) Dependency injection is unavailable; the file must build its own deps
- B) Only request-scoped providers can be injected into sandboxed processors
- C) Nest injects providers but serialises them to the forked process first
- D) The processor file must export a class decorated with `@Processor()`

### Answer

A

### Why

"Because your function runs in a forked process, dependency injection (and
the IoC container) isn't available. Your processor function must contain (or
create) all instances of the external dependencies it needs." The payoff is
isolation: a crash or blocking code does not stall the main worker.

### Why not

- B) No providers of any scope reach the forked process.
- C) Providers are not serialised across processes.
- D) The file exports a processor function, not a Nest class.

## nestjs-L4-03-queues-bullmq-q10

```yaml
id: nestjs-L4-03-queues-bullmq-q10
skill: nestjs
level: L4
lesson: nestjs-L4-03-queues-bullmq
format: mcq
difficulty: 4
tags: [bullmq, remove-on-complete, redis-memory]
source: https://docs.nestjs.com/application/queues
last-verified: 2026-09-26
status: verified
```

### Stem

A queue processes 2 million jobs a day with default job options. Redis memory
climbs steadily for weeks. Why?

### Options

- A) Failed jobs are retried forever, and each retry stores a fresh copy
- B) BullMQ logs every job's progress history in Redis with no size limit
- C) Job scheduler keys are never expired once each job has been processed
- D) Completed jobs are kept by default, so every finished job stays stored

### Answer

D

### Why

`removeOnComplete` controls cleanup, and "by default, the job is kept in the
completed set" (failed jobs likewise stay in the failed set). Set a count or
age, e.g. `removeOnComplete: { age: 3600, count: 1000 }` (real run: all
finished jobs still counted by `getCompletedCount()`).

### Why not

- A) Jobs are not retried unless `attempts` is set, and never forever.
- B) Progress is one field per job, not a growing history.
- C) No schedulers are involved with plain `add()` jobs.

## nestjs-L4-03-queues-bullmq-q11

```yaml
id: nestjs-L4-03-queues-bullmq-q11
skill: nestjs
level: L4
lesson: nestjs-L4-03-queues-bullmq
format: fill-blank
difficulty: 3
tags: [bullmq, request-scope, job-ref]
source: https://docs.nestjs.com/application/queues
last-verified: 2026-09-26
status: verified
```

### Stem

Fill the token a request-scoped consumer injects to receive the current job.

### Code

```ts
@Processor({ name: 'audio', scope: Scope.REQUEST })
export class AudioConsumer extends WorkerHost {
  constructor(@Inject(____) private jobRef: Job) { super(); }
}
```

### Answer

`JOB_REF`

### Why

A request-scoped consumer gets a new instance "exclusively for each job", so
the current job can be injected through the constructor with the `JOB_REF`
token from `@nestjs/bullmq`.

## nestjs-L4-03-queues-bullmq-q12

```yaml
id: nestjs-L4-03-queues-bullmq-q12
skill: nestjs
level: L4
lesson: nestjs-L4-03-queues-bullmq
format: mcq
difficulty: 3
tags: [bullmq, pause, queue-management]
source: https://docs.nestjs.com/application/queues
last-verified: 2026-09-26
status: verified
```

### Stem

During an incident, on-call runs `await exportQueue.pause()` while three
export jobs are mid-run. What happens to those three?

### Options

- A) They are cancelled and returned to the front of the waiting list
- B) They are frozen in place until `resume()` is called on the queue
- C) They keep running to completion; only new jobs stop being picked up
- D) They are failed at once with a "queue paused" reason, like an abort

### Answer

C

### Why

"A paused queue doesn't process new jobs until it's resumed, but jobs already
being processed continue until they finish." To stop in-flight work, the job
code itself has to check for cancellation.

### Why not

- A) Pausing never touches active jobs.
- B) Nothing can freeze a running `process()` call.
- D) Active jobs are not failed by a pause.
