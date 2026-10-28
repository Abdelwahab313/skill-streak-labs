// node lab/retries.ts
// Part 1: the ambiguous failure. The server commits the charge, then the response is lost
// (like a toxiproxy `timeout` toxic). The client times out and retries.
// Part 2: retry timing of 100 clients with and without full jitter.
import http from 'node:http';
import { once } from 'node:events';

const charges = new Map<string, number>(); // idem key -> amount
let anonymous = 0;

const server = http.createServer(async (req, _res) => {
  let body = '';
  for await (const chunk of req) body += chunk;
  const { amount } = JSON.parse(body) as { amount: number };
  const key = req.headers['idempotency-key'];
  if (typeof key === 'string') {
    if (!charges.has(key)) charges.set(key, amount); // ON CONFLICT (idem_key) DO NOTHING
  } else {
    anonymous++;
  }
  // committed — and the response never arrives
});
server.listen(0);
await once(server, 'listening');
const url = `http://localhost:${(server.address() as { port: number }).port}/charges`;

async function charge(n: number, keyed: boolean) {
  const key = `charge-${n}`; // one key per logical charge, reused across attempts
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      await fetch(url, {
        method: 'POST',
        headers: keyed ? { 'idempotency-key': key, 'content-type': 'application/json' } : { 'content-type': 'application/json' },
        body: JSON.stringify({ amount: 10 }),
        signal: AbortSignal.timeout(100),
      });
      return;
    } catch {
      // TimeoutError: we do not know whether the server committed
    }
  }
}

await Promise.all(Array.from({ length: 50 }, (_, i) => charge(i, false)));
console.log(`naive retries: 50 logical charges -> ${anonymous} rows`);
await Promise.all(Array.from({ length: 50 }, (_, i) => charge(i, true)));
console.log(`keyed retries: 50 logical charges -> ${charges.size} rows`);
server.closeAllConnections();
server.close();

// Part 2: when do 100 clients that failed at t=0 send attempts 1..3? base 100 ms, exponential.
function histogram(jitter: boolean) {
  const buckets = new Map<number, number>();
  for (let c = 0; c < 100; c++) {
    let t = 0;
    for (let attempt = 0; attempt < 3; attempt++) {
      const cap = 100 * 2 ** attempt;
      t += jitter ? Math.random() * cap : cap;
      const b = Math.floor(t / 50) * 50;
      buckets.set(b, (buckets.get(b) ?? 0) + 1);
    }
  }
  return [...buckets.entries()].sort((a, b) => a[0] - b[0]);
}
for (const jitter of [false, true]) {
  const h = histogram(jitter);
  const peak = Math.max(...h.map(([, n]) => n));
  console.log(`\njitter=${jitter}: ${h.length} non-empty 50 ms buckets, busiest bucket ${peak} requests`);
  for (const [b, n] of h.slice(0, 8)) console.log(`  ${String(b).padStart(4)} ms ${'#'.repeat(Math.ceil(n / 4))} ${n}`);
}
