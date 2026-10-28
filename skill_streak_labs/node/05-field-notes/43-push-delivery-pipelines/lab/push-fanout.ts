// Run: node lab/push-fanout.ts
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { setTimeout as sleep } from 'node:timers/promises';

const LATENCY_MS = 50;
const PROVIDER_RPS = 600;
const BULK = 4000;
const OTPS = 100;

// Fake provider: fixed latency, ~2% dead tokens (410), token-bucket rate limit (429 + Retry-After).
let bucket = PROVIDER_RPS;
setInterval(() => (bucket = Math.min(PROVIDER_RPS, bucket + PROVIDER_RPS / 20)), 50).unref();
const hash = (s: string) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);

const server = createServer((req, res) => {
  const token = new URL(req.url ?? '/', 'http://x').searchParams.get('token') ?? '';
  if (bucket < 1) {
    res.writeHead(429, { 'Retry-After': '1' }).end();
    return;
  }
  bucket--;
  setTimeout(() => res.writeHead(hash(token) % 50 === 0 ? 410 : 200).end(), LATENCY_MS);
});
await new Promise<void>((r) => server.listen(0, r));
const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;

type Job = { token: string; otp: boolean; enqueuedAt: number };
type Stats = { otpLatencies: number[]; sent429: number; deleted: Set<string>; failed: number };

async function deliver(job: Job, stats: Stats, backoff: boolean): Promise<void> {
  let ok = false;
  for (let attempt = 0; attempt < 5; attempt++) {
    const res = await fetch(`${base}/send?token=${job.token}`, { method: 'POST' });
    await res.arrayBuffer();
    if (res.status === 200) {
      ok = true;
      break;
    }
    if (res.status === 410) {
      stats.deleted.add(job.token);
      ok = true;
      break;
    }
    stats.sent429++;
    if (backoff) {
      const ms = Math.min(2 ** attempt * 100, 2000);
      await sleep(ms / 2 + Math.random() * ms); // ± 50% jitter
    }
  }
  if (!ok) stats.failed++;
  if (job.otp) stats.otpLatencies.push(performance.now() - job.enqueuedAt);
}

function lane(queue: Job[], workers: number, stats: Stats, backoff: boolean, done: () => boolean): Promise<void>[] {
  return Array.from({ length: workers }, async () => {
    while (!done() || queue.length) {
      const job = queue.shift();
      if (job) await deliver(job, stats, backoff);
      else await sleep(5);
    }
  });
}

async function run(label: string, separateLane: boolean, backoff: boolean): Promise<void> {
  const stats: Stats = { otpLatencies: [], sent429: 0, deleted: new Set(), failed: 0 };
  const bulkQ: Job[] = [];
  const otpQ: Job[] = separateLane ? [] : bulkQ;
  let otpsEnqueued = false;
  const t0 = performance.now();
  for (let i = 0; i < BULK; i++) bulkQ.push({ token: `dev${i}`, otp: false, enqueuedAt: t0 });

  const workers = [
    ...lane(bulkQ, 50, stats, backoff, () => otpsEnqueued),
    ...(separateLane ? lane(otpQ, 10, stats, backoff, () => otpsEnqueued) : []),
  ];
  await sleep(500);
  const tOtp = performance.now();
  for (let i = 0; i < OTPS; i++) otpQ.push({ token: `otp${i}`, otp: true, enqueuedAt: tOtp });
  otpsEnqueued = true;
  await Promise.all(workers);

  const l = stats.otpLatencies.sort((a, b) => a - b);
  const p99 = l[Math.ceil(l.length * 0.99) - 1]!;
  console.log(
    `${label}: total ${((performance.now() - t0) / 1000).toFixed(1)} s, OTP p99 ${p99.toFixed(0)} ms, ` +
      `429s ${stats.sent429}, gave up after 5 attempts ${stats.failed}, tokens pruned (410) ${stats.deleted.size}`,
  );
}

await run('shared queue, backoff    ', false, true);
await run('separate OTP lane, backoff', true, true);
await run('separate OTP lane, no backoff', true, false);
server.close();
