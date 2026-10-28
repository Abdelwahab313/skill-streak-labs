// Emits GEOADD commands in the Redis wire protocol for `redis-cli --pipe`.
const n = Number(process.argv[2] ?? 100_000);
const batch = 1000;
const centerLat = 31.2357, centerLng = 29.955;

function resp(args: string[]): string {
  let s = `*${args.length}\r\n`;
  for (const a of args) s += `$${Buffer.byteLength(a)}\r\n${a}\r\n`;
  return s;
}

let out = '';
for (let i = 0; i < n; i += batch) {
  const args = ['GEOADD', 'drivers'];
  for (let j = i; j < Math.min(n, i + batch); j++) {
    const lng = centerLng + (Math.random() - 0.5) * 0.36;
    const lat = centerLat + (Math.random() - 0.5) * 0.36;
    args.push(lng.toFixed(6), lat.toFixed(6), `driver:${j}`);
  }
  out += resp(args);
  if (out.length > 1 << 20) { process.stdout.write(out); out = ''; }
}
process.stdout.write(out);
process.stderr.write(`emitted ${n} points in ${Math.ceil(n / batch)} GEOADD commands\n`);
