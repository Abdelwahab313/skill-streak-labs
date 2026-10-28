// node lab/lb.ts
// Three real HTTP backends (0 ms, 0 ms, 500 ms) and a client-side balancer: round robin vs least connections.
import http from 'node:http';
import { once } from 'node:events';
import { setTimeout as sleep } from 'node:timers/promises';
import { performance } from 'node:perf_hooks';

async function backend(slowMs: number): Promise<number> {
  const s = http.createServer(async (_req, res) => {
    if (slowMs) await sleep(slowMs);
    res.end(String(slowMs));
  });
  s.listen(0);
  await once(s, 'listening');
  return (s.address() as { port: number }).port;
}

const ports = [await backend(0), await backend(0), await backend(500)];
const agent = new http.Agent({ keepAlive: true, maxSockets: Infinity });

function get(port: number): Promise<void> {
  return new Promise((resolve, reject) => {
    http
      .get({ port, path: '/', agent }, (res) => {
        res.resume();
        res.on('end', resolve);
      })
      .on('error', reject);
  });
}

async function run(policy: 'round_robin' | 'least_conn', total = 1500, concurrency = 30) {
  const inflight = [0, 0, 0];
  const sent = [0, 0, 0];
  const lat: number[] = [];
  let rr = 0;
  let issued = 0;
  const pick = () =>
    policy === 'round_robin' ? rr++ % 3 : inflight.indexOf(Math.min(...inflight));
  const worker = async () => {
    while (issued++ < total) {
      const i = pick();
      inflight[i]!++;
      sent[i]!++;
      const t = performance.now();
      await get(ports[i]!);
      lat.push(performance.now() - t);
      inflight[i]!--;
    }
  };
  const start = performance.now();
  await Promise.all(Array.from({ length: concurrency }, worker));
  const secs = (performance.now() - start) / 1000;
  lat.sort((a, b) => a - b);
  const p = (q: number) => lat[Math.floor(q * (lat.length - 1))]!.toFixed(0);
  const slow = lat.filter((x) => x >= 400).length;
  console.log(
    `${policy.padEnd(11)} sent=${JSON.stringify(sent)} slow=${((100 * slow) / lat.length).toFixed(1)}% ` +
      `p50=${p(0.5)}ms p90=${p(0.9)}ms p99=${p(0.99)}ms ${Math.round(lat.length / secs)} req/s`,
  );
}

await run('round_robin');
await run('least_conn');
process.exit(0);
