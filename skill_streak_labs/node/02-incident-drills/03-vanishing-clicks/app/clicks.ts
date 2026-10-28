import { createServer, type Server } from 'node:http';
import { setImmediate as nextTurn } from 'node:timers/promises';

// Receives aggregated click counts, e.g. one INSERT ... ON CONFLICT DO UPDATE batch.
export interface Sink {
  write(batch: ReadonlyMap<string, number>): Promise<void>;
}

export class MemorySink implements Sink {
  private readonly totals = new Map<string, number>();

  async write(batch: ReadonlyMap<string, number>): Promise<void> {
    const rows = [...batch];
    await nextTurn();
    for (const [k, v] of rows) this.totals.set(k, (this.totals.get(k) ?? 0) + v);
  }

  total(key: string): number {
    return this.totals.get(key) ?? 0;
  }
}

export class Counter {
  private readonly counts = new Map<string, number>();
  private readonly sink: Sink;
  private timer: NodeJS.Timeout | undefined;

  constructor(sink: Sink) {
    this.sink = sink;
  }

  inc(campaign: string): void {
    this.counts.set(campaign, (this.counts.get(campaign) ?? 0) + 1);
  }

  snapshot(): Map<string, number> {
    return new Map(this.counts);
  }

  async flush(): Promise<void> {
    if (this.counts.size === 0) return;
    await this.sink.write(this.counts);
    this.counts.clear();
  }

  // Flushes every intervalMs until stop(), which flushes once more.
  start(intervalMs: number): void {
    this.timer = setInterval(() => {
      this.flush();
    }, intervalMs);
  }

  async stop(): Promise<void> {
    clearInterval(this.timer);
    this.timer = undefined;
    await this.flush();
  }

  // POST /click?campaign=<id>
  server(): Server {
    return createServer((req, res) => {
      if (req.method !== 'POST') {
        res.writeHead(405).end('method not allowed');
        return;
      }
      const campaign = new URL(req.url ?? '/', 'http://localhost').searchParams.get('campaign');
      if (!campaign) {
        res.writeHead(400).end('campaign required');
        return;
      }
      this.inc(campaign);
      res.writeHead(202).end();
    });
  }
}
