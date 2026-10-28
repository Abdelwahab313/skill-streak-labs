import type { Scheduler } from './pool.ts';

// Real timers, counted so tests can see what is live. dispose() force-clears anything the code
// under test left behind, so a test file can always exit.
export class TestScheduler implements Scheduler {
  readonly live = new Set<NodeJS.Timeout>();

  setInterval(fn: () => void, ms: number): NodeJS.Timeout {
    const h = setInterval(fn, ms);
    this.live.add(h);
    return h;
  }

  clearInterval(handle: NodeJS.Timeout): void {
    clearInterval(handle);
    this.live.delete(handle);
  }

  dispose(): void {
    for (const h of this.live) clearInterval(h);
    this.live.clear();
  }
}

export function deferred(): { promise: Promise<void>; resolve: () => void } {
  let resolve!: () => void;
  const promise = new Promise<void>((r) => (resolve = r));
  return { promise, resolve };
}
