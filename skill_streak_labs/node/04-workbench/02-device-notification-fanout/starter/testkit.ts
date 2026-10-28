import assert from 'node:assert/strict';
import { NotificationService } from './notify.ts';
import { type Clock, type Notification, type Provider, type Report, emptyReport } from './types.ts';

export const t0 = Date.UTC(2026, 0, 1, 12, 0, 0);

// sleep() resolves immediately and advances now() by ms; it records every sleep.
export class FakeClock implements Clock {
  #now = t0;
  readonly sleeps: number[] = [];
  now(): number { return this.#now; }
  async sleep(ms: number, signal?: AbortSignal): Promise<void> {
    signal?.throwIfAborted();
    this.#now += ms;
    this.sleeps.push(ms);
  }
}

type Behaviour = (token: string, n: Notification, signal: AbortSignal) => void | Promise<void>;

// Records every call; `fn` decides the outcome (undefined fn = success).
export class FakeProvider implements Provider {
  readonly calls = new Map<string, number>();
  readonly sent = new Map<string, number>(); // `${notificationId}/${token}` -> successful sends
  #fn: Behaviour | undefined;
  constructor(fn?: Behaviour) { this.#fn = fn; }

  async send(token: string, n: Notification, signal: AbortSignal): Promise<void> {
    this.calls.set(token, (this.calls.get(token) ?? 0) + 1);
    await this.#fn?.(token, n, signal);
    const k = `${n.id}/${token}`;
    this.sent.set(k, (this.sent.get(k) ?? 0) + 1);
  }

  callsFor(token: string): number { return this.calls.get(token) ?? 0; }
  totalCalls(): number { let t = 0; for (const c of this.calls.values()) t += c; return t; }
}

export function register(s: NotificationService, user: string, ...tokens: string[]): void {
  for (const t of tokens) s.registerDevice(user, t);
}

export const tokens = (prefix: string, n: number): string[] =>
  Array.from({ length: n }, (_, i) => `${prefix}-${String(i).padStart(4, '0')}`);

export const note = (id: string, userId: string, extra: Partial<Notification> = {}): Notification =>
  ({ id, userId, category: 'orders', body: 'hi', createdAt: t0, ...extra });

export const report = (r: Partial<Report>): Report => ({ ...emptyReport(), ...r });

export function wantReport(got: Report, want: Partial<Report>): void {
  assert.deepEqual(got, report(want));
}

export function deferred(): { promise: Promise<void>; resolve: () => void } {
  let resolve!: () => void;
  const promise = new Promise<void>((r) => { resolve = r; });
  return { promise, resolve };
}

export const range = (n: number): number[] => Array.from({ length: n }, (_, i) => i);
