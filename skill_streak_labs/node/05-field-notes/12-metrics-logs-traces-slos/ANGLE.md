# Metrics, Logs, Traces and SLOs: Node.js angle

Shared notes: [NOTES.md](NOTES.md)

## Notes on the shared text

- In Node, context rides on `AsyncLocalStorage` and follows promises and timers automatically, but work that runs from a pool, queue or EventEmitter created outside the request (a worker loop started at boot, a connection pool callback) runs in *that* context and produces an orphan root span. Bind it (`AsyncResource.bind`, OTel `context.bind`).
- Orphan root spans come from an in-process queue/pool that lost the `AsyncLocalStorage` context; bind the callback to the active context at dispatch time.
- "The runtime's saturation signal" in the worked answer: event-loop delay.

## Hands-on lab

**Part A — runnable now, zero dependencies:** [`lab/tracing.ts`](lab/tracing.ts) is a 40-line tracer on `AsyncLocalStorage` (the mechanism OpenTelemetry's Node context manager is built on). A request span fires an audit log (fire-and-forget) and enqueues an email job on an in-process queue whose worker loop started at boot. Then it prints average vs percentiles for 10,000 synthetic requests with 2% taking 2 s.

```bash
node lab/tracing.ts
```

Measured output (Node v22.22.3, 2026-10-27; trace ids random):

```
queue job bound=false
  audit-log  child of create-order
  send-email ORPHAN root trace 7b5f1c2b
queue job bound=true
  audit-log  child of create-order
  send-email child of create-order
latency: avg=59ms p50=20ms p99=2000ms p99.9=2000ms
```

- The fire-and-forget call keeps its parent: ALS context follows promises, timers and `setImmediate` created inside the request. The queued job loses it, because it runs from the worker loop's async context, which was created at boot. `AsyncResource.bind(job)` captures the context at enqueue time and fixes it; across processes, the equivalent is writing `traceparent` into the message headers.
- Average 59 ms looks healthy while 2% of users wait 2 s: p99 shows it, the average and p50 hide it. With exactly 1% slow, p99 sits on the boundary between fast and slow, which is why a single percentile is never enough.

**Part B — real Prometheus + Jaeger (needs Docker; not run here).**

```bash
docker run -d --name jaeger -p 16686:16686 -p 4317:4317 -p 4318:4318 jaegertracing/jaeger:2.22.0   # Jaeger v2 all-in-one: UI 16686, OTLP gRPC 4317 / HTTP 4318
docker run -d --name prom -p 9090:9090 prom/prometheus   # add a scrape config for host:9464
npm i prom-client @opentelemetry/sdk-node @opentelemetry/auto-instrumentations-node @opentelemetry/exporter-trace-otlp-http   # not installed here
```

Node service sketch (`prom-client` and `@opentelemetry/api`):

```ts
import client from 'prom-client';
import { trace, context } from '@opentelemetry/api';

const lat = new client.Histogram({ name: 'http_request_duration_seconds', help: 'latency', labelNames: ['route'] });

async function handler(req: IncomingMessage, res: ServerResponse) {
  const end = lat.startTimer({ route: '/orders' });
  await trace.getTracer('orders').startActiveSpan('create-order', async (span) => {
    if (Math.random() < 0.02) await sleep(2000); // 2% slow
    emailQueue.push(context.bind(context.active(), sendEmail)); // without bind: orphan root span
    span.end();
  });
  end();
  res.end('ok');
}
// expose `await client.register.metrics()` on :9464/metrics; OTLP/HTTP exporter to localhost:4318
```

Load it with `hey -z 60s -c 20 http://localhost:8080/orders`. Then in Prometheus compare:
- `sum(rate(http_request_duration_seconds_sum[1m])) / sum(rate(http_request_duration_seconds_count[1m]))`: the average, around 0.04 s (2% × 2 s);
- `histogram_quantile(0.99, sum by (le)(rate(http_request_duration_seconds_bucket[1m])))`: about 1.75 s, not 2 s. The 0.99 rank falls halfway through the slow 2%, and with prom-client's default buckets those sit in the 1-2.5 s bucket, so the estimate interpolates to 1 + 0.5 × 1.5.

In Jaeger (localhost:16686) the slow traces are easy to find, and without `context.bind` `send-email` appears as its own root trace.

## Node.js angle

- Context propagation rides on `AsyncLocalStorage`; it follows promises and timers, but not work run from a queue/pool created outside the request (see the lab). Bind with `AsyncResource.bind` or OTel `context.bind`.
- Export event-loop delay (`perf_hooks.monitorEventLoopDelay`) and GC pause time; a p99 latency spike with flat CPU% across the fleet is usually one blocked loop.
- `process.stdout` writes are synchronous for files and TTYs on POSIX and asynchronous for pipes; heavy `console.log` in a hot path can block the loop. Use a structured JSON logger such as pino with an asynchronous destination (`pino.destination({ sync: false })` or a transport).
- OpenTelemetry auto-instrumentation patches modules at load time, so it must be registered before the app imports `http`, `pg` etc. CommonJS: `node --require @opentelemetry/auto-instrumentations-node/register app.js`. ESM: `node --experimental-loader=@opentelemetry/instrumentation/hook.mjs --import ./telemetry.js app.js`, because imports are resolved before any of your code runs.

## Classic traps interviewers probe

- Context not propagated across queues/pools (in Node: work run from a context created outside the request loses `AsyncLocalStorage`), so traces break.

## How to test your understanding here

2. Hands-on: `node lab/tracing.ts` (runs now) shows an orphan span from an in-process queue and its fix, plus avg ~60 ms (it moves a few ms between runs) vs p99 2,000 ms with 2% slow requests. Then a Node service with `prom-client` histogram + OpenTelemetry tracing to a local Jaeger (`jaegertracing/jaeger:2.22.0`, Jaeger v2). Make 2% of requests sleep 2s. Expected: average latency barely moves, p99 jumps; Jaeger shows the slow span. Push a job onto an in-process queue without `context.bind` and see it appear as a detached root span.
