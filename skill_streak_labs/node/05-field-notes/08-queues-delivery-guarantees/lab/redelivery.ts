// node lab/redelivery.ts
// At-least-once delivery, for real: a consumer child process is SIGKILLed after it applied
// side effects but before it committed its offset. The restarted consumer re-reads the batch.
// The "log", "committed offset" and "effects table" are files in a temp dir.
import { fork } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync, appendFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { once } from 'node:events';
import { setTimeout as sleep } from 'node:timers/promises';

if (process.argv[2] === 'consumer') {
  const [, , , dir, dedupe] = process.argv as string[];
  const offFile = join(dir!, 'offset');
  const effects = join(dir!, 'effects');
  const processed = join(dir!, 'processed');
  const log = JSON.parse(readFileSync(join(dir!, 'log'), 'utf8')) as string[];
  let offset = existsSync(offFile) ? Number(readFileSync(offFile, 'utf8')) : 0;
  const seen = new Set(existsSync(processed) ? readFileSync(processed, 'utf8').split('\n') : []);
  while (offset < log.length) {
    const batch = log.slice(offset, offset + 10);
    for (const msg of batch) {
      if (dedupe === '1') {
        if (seen.has(msg)) continue;
        // effect + dedupe marker together (one DB transaction in the real version)
        appendFileSync(effects, `${msg}\n`);
        appendFileSync(processed, `${msg}\n`);
        seen.add(msg);
      } else {
        appendFileSync(effects, `${msg}\n`);
      }
    }
    process.send?.('batch-applied');
    await sleep(300); // the window: effects written, offset not committed yet
    offset += batch.length;
    writeFileSync(offFile, String(offset));
  }
  process.exit(0);
}

async function scenario(dedupe: boolean) {
  const dir = mkdtempSync(join(tmpdir(), 'redelivery-'));
  writeFileSync(join(dir, 'log'), JSON.stringify(Array.from({ length: 100 }, (_, i) => `m${i}`)));
  const start = () => fork(import.meta.filename, ['consumer', dir, dedupe ? '1' : '0']);

  const c1 = start();
  let applied = 0;
  c1.on('message', () => {
    if (++applied === 3) c1.kill('SIGKILL'); // crash during the third batch's commit window
  });
  await once(c1, 'exit');
  const c2 = start();
  await once(c2, 'exit');

  const rows = readFileSync(join(dir, 'effects'), 'utf8').trim().split('\n');
  const dupes = rows.length - new Set(rows).size;
  console.log(`dedupe=${dedupe}: 100 messages -> ${rows.length} effect rows, ${dupes} duplicates`);
}

await scenario(false);
await scenario(true);
