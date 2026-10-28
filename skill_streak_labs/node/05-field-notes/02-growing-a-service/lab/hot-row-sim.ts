// node lab/hot-row-sim.ts
// Simulates `UPDATE counters SET n=n+1 WHERE id=$1`: each row lock is held ~2 ms,
// so writers to the same row queue. Compares one hot row with 16 rows.
import { setTimeout as sleep } from 'node:timers/promises';
import { performance } from 'node:perf_hooks';

class RowLock {
  private tail: Promise<void> = Promise.resolve();
  async withLock(holdMs: number): Promise<void> {
    const prev = this.tail;
    let release!: () => void;
    this.tail = new Promise((r) => (release = r));
    await prev;
    await sleep(holdMs);
    release();
  }
}

async function run(concurrency: number, rows: number, totalOps: number) {
  const locks = Array.from({ length: rows }, () => new RowLock());
  const lat: number[] = [];
  let issued = 0;
  const start = performance.now();
  const worker = async () => {
    while (issued < totalOps) {
      issued++;
      const t = performance.now();
      await locks[Math.floor(Math.random() * rows)]!.withLock(2);
      lat.push(performance.now() - t);
    }
  };
  await Promise.all(Array.from({ length: concurrency }, worker));
  const secs = (performance.now() - start) / 1000;
  lat.sort((a, b) => a - b);
  const p = (q: number) => lat[Math.min(lat.length - 1, Math.floor(q * lat.length))]!.toFixed(1);
  console.log(
    `rows=${String(rows).padStart(2)} c=${String(concurrency).padStart(3)}  ` +
      `${Math.round(totalOps / secs)} ops/s  p50=${p(0.5)}ms  p99=${p(0.99)}ms`,
  );
}

for (const rows of [1, 16]) for (const c of [10, 100]) await run(c, rows, 2000);
