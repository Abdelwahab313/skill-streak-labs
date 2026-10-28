import { closeSync, fsyncSync, mkdtempSync, openSync, rmSync, writeSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { performance } from 'node:perf_hooks';

type SyncMode = 'none' | 'each' | 'group';

const n = Number(process.argv[2] ?? 2000);
const dir = mkdtempSync(join(tmpdir(), 'wal-lab-'));
const record = Buffer.from('x'.repeat(100) + '\n');

function run(label: string, mode: SyncMode, group = 50): void {
  const fd = openSync(join(dir, `${label}.log`), 'a');
  const t0 = performance.now();
  for (let i = 1; i <= n; i++) {
    writeSync(fd, record);
    if (mode === 'each' || (mode === 'group' && i % group === 0)) fsyncSync(fd);
  }
  if (mode !== 'none') fsyncSync(fd);
  const ms = performance.now() - t0;
  closeSync(fd);
  const rate = Math.round(n / (ms / 1000));
  console.log(`${label.padEnd(16)} ${n} appends in ${ms.toFixed(1).padStart(8)} ms -> ${String(rate).padStart(9)} appends/s`);
}

try {
  run('no-fsync', 'none');
  run('fsync-each', 'each');
  run('group-commit-50', 'group', 50);
} finally {
  rmSync(dir, { recursive: true, force: true });
}
