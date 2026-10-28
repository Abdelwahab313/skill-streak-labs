// Emits PFADD commands (Redis wire protocol) for `redis-cli --pipe`; reports the exact count on stderr.
import { randomBytes } from 'node:crypto';

const n = Number(process.argv[2] ?? 1_000_000);
const batch = 1000;
const exact = new Set<string>();

function resp(args: string[]): string {
  let s = `*${args.length}\r\n`;
  for (const a of args) s += `$${Buffer.byteLength(a)}\r\n${a}\r\n`;
  return s;
}

const heapBefore = process.memoryUsage().heapUsed;
let out = '';
for (let i = 0; i < n; i += batch) {
  const args = ['PFADD', 'uv'];
  for (let j = i; j < Math.min(n, i + batch); j++) {
    const id = randomBytes(16).toString('hex');
    exact.add(id);
    args.push(id);
  }
  out += resp(args);
  if (out.length > 1 << 20) { process.stdout.write(out); out = ''; }
}
process.stdout.write(out);
const heapMb = (process.memoryUsage().heapUsed - heapBefore) / 1024 / 1024;
process.stderr.write(`exact distinct: ${exact.size}; exact Set costs ~${heapMb.toFixed(0)} MB of heap\n`);
