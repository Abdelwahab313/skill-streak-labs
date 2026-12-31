// @vitest-environment node
import { afterEach, expect, it, vi } from 'vitest';
import * as channel from 'expo-sqlite-web/WorkerChannel';

// Imported through the `expo-sqlite-web` plugin in vite.config.ts, so this is the patched bridge.
const { invokeWorkerSync, sendWorkerResult } = channel as typeof channel & {
  sendWorkerResult(message: { id: number; result: unknown; error: Error | null; syncTrait: unknown }): void;
};

let message: unknown;
const worker = { postMessage: (m: unknown) => { message = m; } } as unknown as Worker;

// Node 22 has no Atomics.pause, and without it the bridge takes its other branch.
(Atomics as unknown as { pause: () => void }).pause = () => {};

afterEach(() => vi.restoreAllMocks());

it('returns the result of a worker that answers after 9 s', () => {
  let reads = 0;
  vi.spyOn(performance, 'now').mockImplementation(() => {
    if (++reads === 1500) sendWorkerResult({ id: 1, result: 'late', error: null, syncTrait: message });
    return reads === 1 ? 0 : 9_000;
  });
  expect(invokeWorkerSync(worker, 'exec', {})).toBe('late');
});

it('gives up after 10 s', () => {
  let reads = 0;
  vi.spyOn(performance, 'now').mockImplementation(() => (++reads === 1 ? 0 : 10_001));
  expect(() => invokeWorkerSync(worker, 'exec', {})).toThrow('Sync operation timeout');
  expect(reads).toBe(2);
});
