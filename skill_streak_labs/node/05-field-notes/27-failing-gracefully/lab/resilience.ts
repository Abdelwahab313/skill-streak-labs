import { setTimeout as sleep } from 'node:timers/promises';
import { performance } from 'node:perf_hooks';

const DURATION_MS = 5000;

const depA = (signal: AbortSignal) => sleep(2000, undefined, { signal });
const depB = (signal: AbortSignal) => sleep(10, undefined, { signal });

class Semaphore {
  private free: number;
  private readonly waiters: Array<() => void> = [];
  constructor(size: number) { this.free = size; }

  tryAcquire(): boolean {
    if (this.free > 0) { this.free--; return true; }
    return false;
  }
  acquire(signal: AbortSignal): Promise<void> {
    if (this.tryAcquire()) return Promise.resolve();
    return new Promise((resolve, reject) => {
      const grant = () => { signal.removeEventListener('abort', onAbort); resolve(); };
      const onAbort = () => {
        const i = this.waiters.indexOf(grant);
        if (i >= 0) this.waiters.splice(i, 1);
        reject(signal.reason);
      };
      signal.addEventListener('abort', onAbort, { once: true });
      this.waiters.push(grant);
    });
  }
  release(): void {
    const next = this.waiters.shift();
    if (next) next(); else this.free++;
  }
}

async function call(sem: Semaphore, dep: (s: AbortSignal) => Promise<unknown>, timeoutMs: number, rejectWhenFull: boolean): Promise<boolean> {
  const signal = AbortSignal.timeout(timeoutMs);
  if (rejectWhenFull) {
    if (!sem.tryAcquire()) return false;
  } else {
    try { await sem.acquire(signal); } catch { return false; }
  }
  try { await dep(signal); return true; } catch { return false; } finally { sem.release(); }
}

async function load(semA: Semaphore, semB: Semaphore, rejectAWhenFull: boolean): Promise<string> {
  const jobs: Array<Promise<boolean>> = [];
  const bResults: Array<Promise<boolean>> = [];
  const end = performance.now() + DURATION_MS;
  while (performance.now() < end) {
    jobs.push(call(semA, depA, 3000, rejectAWhenFull));
    const b = call(semB, depB, 200, false);
    bResults.push(b);
    jobs.push(b);
    await sleep(10); // ~100 rps to each dependency
  }
  await Promise.all(jobs);
  const ok = (await Promise.all(bResults)).filter(Boolean).length;
  return `B success ${ok}/${bResults.length} (${((100 * ok) / bResults.length).toFixed(1)}%)`;
}

type State = 'closed' | 'open' | 'half-open';
class OpenCircuitError extends Error {}

class CircuitBreaker {
  state: State = 'closed';
  private requests = 0;
  private failures = 0;
  private openedAt = 0;
  private readonly minRequests: number;
  private readonly failureRatio: number;
  private readonly openMs: number;
  constructor(minRequests: number, failureRatio: number, openMs: number) {
    this.minRequests = minRequests; this.failureRatio = failureRatio; this.openMs = openMs;
  }
  private to(s: State): void { console.log(`    breaker ${this.state} -> ${s}`); this.state = s; }

  async exec<T>(fn: () => Promise<T>): Promise<T> {
    if (this.state === 'open') {
      if (performance.now() - this.openedAt < this.openMs) throw new OpenCircuitError('circuit open');
      this.to('half-open');
    }
    try {
      const v = await fn();
      if (this.state === 'half-open') { this.to('closed'); this.requests = this.failures = 0; }
      else this.requests++;
      return v;
    } catch (e) {
      this.requests++; this.failures++;
      if (this.state === 'half-open' || (this.requests >= this.minRequests && this.failures / this.requests >= this.failureRatio)) {
        this.to('open'); this.openedAt = performance.now(); this.requests = this.failures = 0;
      }
      throw e;
    }
  }
}

async function breakerDemo(): Promise<void> {
  const cb = new CircuitBreaker(20, 0.5, 5000);
  for (let i = 1; i <= 25; i++) {
    const t0 = performance.now();
    let outcome: string;
    try { await cb.exec(() => depA(AbortSignal.timeout(200))); outcome = 'ok'; }
    catch (e) { outcome = e instanceof OpenCircuitError ? 'rejected (open)' : 'timeout'; }
    const us = (performance.now() - t0) * 1000;
    if (i >= 19) console.log(`    call ${i}: ${outcome} in ${us < 1000 ? `${us.toFixed(0)} us` : `${(us / 1000).toFixed(0)} ms`}`);
  }
}

function retryAmplification(): void {
  let downstream = 0;
  const failing = (): boolean => { downstream++; return false; };
  const withRetries = (fn: () => boolean, attempts: number, budget?: { tokens: number }) => (): boolean => {
    for (let i = 0; i < attempts; i++) {
      if (i > 0) {
        if (budget && budget.tokens < 1) return false;
        if (budget) budget.tokens--;
      }
      if (fn()) return true;
    }
    return false;
  };
  const nested = (budget?: { tokens: number }) =>
    withRetries(withRetries(withRetries(failing, 4, budget), 4, budget), 4, budget);

  downstream = 0;
  nested()();
  console.log(`    3 layers x (1 + 3 retries), 1 top-level call: downstream calls = ${downstream}`);

  downstream = 0;
  const unbounded = nested();
  for (let i = 0; i < 100; i++) unbounded();
  const without = downstream;

  downstream = 0;
  const budget = { tokens: 10 };
  const bounded = nested(budget);
  for (let i = 0; i < 100; i++) { budget.tokens = Math.min(10, budget.tokens + 0.1); bounded(); }
  console.log(`    100 top-level calls: without budget ${without} downstream calls, with 10% retry budget ${downstream}`);
}

console.log(`Experiment 1, one shared pool of 10 (A: 2 s latency, 3 s timeout), ${DURATION_MS / 1000} s at 100 rps each:`);
const shared = new Semaphore(10);
console.log(`    ${await load(shared, shared, false)}`);
console.log('Experiment 2, bulkheads: A gets 5 slots and is rejected when full, B gets its own 5:');
console.log(`    ${await load(new Semaphore(5), new Semaphore(5), true)}`);
console.log('Experiment 3, circuit breaker on A (200 ms timeout, trips at >=20 calls and >=50% failures):');
await breakerDemo();
console.log('Experiment 4, retry amplification:');
retryAmplification();
