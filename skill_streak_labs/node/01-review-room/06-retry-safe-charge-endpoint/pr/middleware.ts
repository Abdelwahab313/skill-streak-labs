import type { IncomingMessage, ServerResponse } from 'node:http';

export const HEADER = 'idempotency-key';

export type Handler = (req: IncomingMessage, res: ServerResponse) => Promise<void>;

export interface StoredRecord {
  body: string;
}

export interface Store {
  get(key: string): Promise<StoredRecord | undefined>;
  set(key: string, rec: StoredRecord): Promise<void>;
}

// idempotency replays the stored response when a request repeats an
// Idempotency-Key, so a mobile retry doesn't create a second charge.
export function idempotency(store: Store) {
  return (next: Handler): Handler => async (req, res) => {
    const key = req.headers[HEADER];
    if (typeof key !== 'string' || key === '') {
      await next(req, res);
      return;
    }

    const existing = await store.get(key);
    if (existing) {
      res.setHeader('Content-Type', 'application/json');
      res.setHeader('Idempotent-Replayed', 'true');
      res.end(existing.body);
      return;
    }

    const chunks: Buffer[] = [];
    const write = res.write.bind(res);
    const end = res.end.bind(res);
    res.write = ((chunk: string | Buffer, ...rest: unknown[]) => {
      chunks.push(Buffer.from(chunk));
      return (write as (...a: unknown[]) => boolean)(chunk, ...rest);
    }) as typeof res.write;
    res.end = ((chunk?: string | Buffer, ...rest: unknown[]) => {
      if (chunk !== undefined && typeof chunk !== 'function') chunks.push(Buffer.from(chunk));
      return (end as (...a: unknown[]) => ServerResponse)(chunk, ...rest);
    }) as typeof res.end;

    await next(req, res);
    await store.set(key, { body: Buffer.concat(chunks).toString() });
  };
}

// MemoryStore is the default store; each instance keeps its own map.
export class MemoryStore implements Store {
  private readonly recs = new Map<string, StoredRecord>();

  async get(key: string): Promise<StoredRecord | undefined> {
    return this.recs.get(key);
  }

  async set(key: string, rec: StoredRecord): Promise<void> {
    this.recs.set(key, rec);
  }
}
