// node lab/tracing.ts
// A 40-line tracer on AsyncLocalStorage, the mechanism OpenTelemetry's Node context manager uses.
import { AsyncLocalStorage, AsyncResource } from 'node:async_hooks';
import { randomBytes } from 'node:crypto';
import { setTimeout as sleep } from 'node:timers/promises';

type Span = { name: string; traceId: string; spanId: string; parentId?: string };
const als = new AsyncLocalStorage<Span>();
const finished: Span[] = [];

async function withSpan<T>(name: string, fn: () => Promise<T>): Promise<T> {
  const parent = als.getStore();
  const span: Span = {
    name,
    traceId: parent?.traceId ?? randomBytes(4).toString('hex'),
    spanId: randomBytes(2).toString('hex'),
    parentId: parent?.spanId,
  };
  try {
    return await als.run(span, fn);
  } finally {
    finished.push(span);
  }
}

// An in-process job queue whose worker loop was started at boot, outside any request.
const queue: (() => Promise<void>)[] = [];
let wake: (() => void) | undefined;
async function workerLoop() {
  for (;;) {
    const job = queue.shift();
    if (job) await job();
    else await new Promise<void>((r) => (wake = r));
  }
}
const enqueue = (job: () => Promise<void>) => {
  queue.push(job);
  wake?.();
};
void workerLoop();

const sendEmail = () => withSpan('send-email', () => sleep(1));
const auditLog = () => withSpan('audit-log', () => sleep(1));

async function createOrder(fixed: boolean) {
  await withSpan('create-order', async () => {
    void auditLog(); // fire-and-forget inside the request: ALS context follows it
    const job = () => sendEmail();
    enqueue(fixed ? AsyncResource.bind(job) : job); // queued: runs in the worker's context unless bound
    await sleep(5);
  });
}

for (const fixed of [false, true]) {
  finished.length = 0;
  await createOrder(fixed);
  await sleep(20);
  const root = finished.find((s) => s.name === 'create-order')!;
  console.log(`queue job bound=${fixed}`);
  for (const s of finished.filter((x) => x !== root)) {
    console.log(`  ${s.name.padEnd(10)} ${s.parentId === root.spanId ? 'child of create-order' : 'ORPHAN root trace ' + s.traceId}`);
  }
}

// Average vs p99 with 2% of requests taking 2 s.
const lat = Array.from({ length: 10_000 }, () => (Math.random() < 0.02 ? 2000 : 15 + Math.random() * 10));
const avg = lat.reduce((a, b) => a + b, 0) / lat.length;
const sorted = [...lat].sort((a, b) => a - b);
const pct = (q: number) => sorted[Math.floor(q * sorted.length)]!;
console.log(`latency: avg=${avg.toFixed(0)}ms p50=${pct(0.5).toFixed(0)}ms p99=${pct(0.99).toFixed(0)}ms p99.9=${pct(0.999).toFixed(0)}ms`);
process.exit(0);
