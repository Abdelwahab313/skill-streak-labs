// Run: node lab/chat-seq.ts
import { setTimeout as sleep } from 'node:timers/promises';

type Msg = { seq: number; body: string };
type Mode = { dedup: boolean; serialize: boolean };

let x = 7;
const rand = () => ((x = (x * 1664525 + 1013904223) >>> 0) / 2 ** 32);

class Server {
  private seq = new Map<string, number>();
  readonly log = new Map<string, Msg[]>();
  private seen = new Map<string, number>();
  private tail = new Map<string, Promise<unknown>>();

  private mode: Mode;

  constructor(mode: Mode) {
    this.mode = mode;
  }

  // Per-conversation queue: the async equivalent of a mutex around "read seq, store, bump seq".
  private serial<T>(conv: string, fn: () => Promise<T>): Promise<T> {
    const prev = this.tail.get(conv) ?? Promise.resolve();
    const run = prev.then(fn, fn);
    this.tail.set(conv, run.catch(() => undefined));
    return run;
  }

  send(conv: string, clientId: string, body: string): Promise<number> {
    const op = async () => {
      const key = `${conv}/${clientId}`;
      if (this.mode.dedup && this.seen.has(key)) return this.seen.get(key)!;
      const next = (this.seq.get(conv) ?? 0) + 1;
      await sleep(rand() * 2); // durable write to the message store
      this.seq.set(conv, next);
      const m = { seq: next, body };
      const list = this.log.get(conv) ?? [];
      list.push(m);
      this.log.set(conv, list);
      this.seen.set(key, next);
      return next;
    };
    return this.mode.serialize ? this.serial(conv, op) : op();
  }

  since(conv: string, after: number): Msg[] {
    return (this.log.get(conv) ?? []).filter((m) => m.seq > after);
  }
}

async function simulate(mode: Mode): Promise<string> {
  const s = new Server(mode);
  const conv = 'c1';
  const clients = [0, 1, 2].map((c) => ({ id: c, cursor: 0, local: [] as Msg[] }));

  await Promise.all(
    clients.map(async (c) => {
      for (let i = 0; i < 1000; i++) {
        const clientMsgId = `client${c.id}-${i}`;
        await sleep(rand() * 5);
        await s.send(conv, clientMsgId, `${c.id}:${i}`);
        if (rand() < 0.1) await s.send(conv, clientMsgId, `${c.id}:${i}`); // ack lost, retry same id
        if (rand() < 0.7) {
          // sometimes "disconnected": skip this poll, catch up on a later one
          const fresh = s.since(conv, c.cursor);
          c.local.push(...fresh);
          if (fresh.length) c.cursor = fresh[fresh.length - 1]!.seq;
        }
      }
    }),
  );
  for (const c of clients) {
    const fresh = s.since(conv, c.cursor);
    c.local.push(...fresh);
  }

  const log = s.log.get(conv)!;
  const sorted = [...log].sort((a, b) => a.seq - b.seq);
  const seqs = sorted.map((m) => m.seq);
  const uniqueSeqs = new Set(seqs).size;
  const gapless = seqs.every((q, i) => q === i + 1);
  const same = clients.every((c) => JSON.stringify(c.local) === JSON.stringify(log));
  return `messages=${log.length} uniqueSeqs=${uniqueSeqs} seqs1..N=${gapless} clientsMatchLog=${same}`;
}

console.log(`dedup + per-conversation serialization: ${await simulate({ dedup: true, serialize: true })}`);
console.log(`no dedup:                               ${await simulate({ dedup: false, serialize: true })}`);
console.log(`dedup, but no serialization:            ${await simulate({ dedup: true, serialize: false })}`);
