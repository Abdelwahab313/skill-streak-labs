// Run: node lab/dst.ts
process.env.TZ = 'America/New_York';

const zone = 'America/New_York';
const fmt = new Intl.DateTimeFormat('en-US', {
  timeZone: zone,
  hourCycle: 'h23',
  year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', timeZoneName: 'short',
});

function wall(ms: number): string {
  const p = Object.fromEntries(fmt.formatToParts(ms).map((x) => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day} ${p.hour}:${p.minute} ${p.timeZoneName}`;
}

// Every UTC instant whose wall-clock rendering in `zone` equals the requested local time.
function candidates(y: number, mo: number, d: number, h: number, mi: number): string[] {
  const want = `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')} ${String(h).padStart(2, '0')}:${String(mi).padStart(2, '0')}`;
  const naive = Date.UTC(y, mo - 1, d, h, mi);
  const out: string[] = [];
  for (let offH = -14; offH <= 14; offH++) {
    const ms = naive - offH * 3_600_000;
    if (wall(ms).startsWith(want)) out.push(`${new Date(ms).toISOString()}  (${wall(ms)})`);
  }
  return out;
}

for (const [label, args] of [
  ['spring forward 2026-03-08 02:30', [2026, 3, 8, 2, 30]],
  ['fall back     2026-11-01 01:30', [2026, 11, 1, 1, 30]],
  ['normal        2026-06-01 02:30', [2026, 6, 1, 2, 30]],
] as const) {
  const [y, mo, d, h, mi] = args;
  const js = new Date(y, mo - 1, d, h, mi);
  console.log(label);
  console.log(`  new Date(...) local -> ${js.toISOString()}  (${wall(js.getTime())})`);
  const c = candidates(y, mo, d, h, mi);
  console.log(`  instants matching that wall time: ${c.length}`);
  for (const x of c) console.log(`    ${x}`);
}
