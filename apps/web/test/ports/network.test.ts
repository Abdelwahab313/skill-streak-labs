import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { answer, bind, completeOnboarding, getKv, openDb, saveSession, setKv } from 'store';
import { openNodeDb } from '../nodeSqlite';
import { createNetwork } from '../../src/ports/network';

type Init = { method: string; headers: Record<string, string>; body?: string };
const API = 'http://api.test';

let calls: { url: string; init: Init }[];
const fetchMock = vi.fn(async (url: string, init: Init) => {
  calls.push({ url, init });
  return { ok: true, status: 200, json: async () => ({}) };
});
const auth = { accessToken: vi.fn(async (): Promise<string | null> => 'tok'), refresh: vi.fn(async () => false), signOut: vi.fn(async () => {}) };

beforeEach(() => {
  bind(openNodeDb());
  openDb();
  setKv('learner_id', 'L1');
  calls = [];
});
afterEach(() => vi.useRealTimers());

function seedDone() {
  const now = new Date('2026-09-30T10:00:00Z');
  completeOnboarding([{ track: 'go', goal: 'refresh' }], now, 'UTC');
  saveSession('2026-09-30', ['go-a'], 'UTC');
  answer({ cardId: 'go-a', track: 'go', localDay: '2026-09-30', verdict: 'pass', selfGraded: false, msTaken: 900, now, timeZone: 'UTC', bundleVersion: 'v1' });
}

describe('network port (FR-013, FR-016)', () => {
  it('syncs as the web platform with the package version', async () => {
    seedDone();
    const net = createNetwork({ auth, captureDayDone: vi.fn(), apiUrl: API, fetch: fetchMock });
    await net.syncNow();
    expect(calls.map((c) => c.url)).toEqual([`${API}/v1/install/sync`, `${API}/v1/sync`]);
    for (const c of calls) expect(c.init.headers).toMatchObject({ 'X-Platform': 'web', 'X-App-Version': '1.0.0' });
    expect(net.getSyncStatus()).toBe('ok');
  });

  it('hands each done day to analytics once', async () => {
    seedDone();
    const captureDayDone = vi.fn();
    const net = createNetwork({ auth, captureDayDone, apiUrl: API, fetch: fetchMock });
    await net.syncNow();
    await net.syncNow();
    expect(captureDayDone).toHaveBeenCalledTimes(1);
  });

  it('retries a failed upload only while the page is visible', async () => {
    vi.useFakeTimers();
    seedDone();
    let visible: DocumentVisibilityState = 'hidden';
    vi.spyOn(document, 'visibilityState', 'get').mockImplementation(() => visible);
    const failing = vi.fn(async () => ({ ok: false, status: 503, json: async () => ({}) }));
    const net = createNetwork({ auth, captureDayDone: vi.fn(), apiUrl: API, fetch: failing });
    await net.syncNow();
    expect(net.getSyncStatus()).toBe('retrying');
    await vi.advanceTimersByTimeAsync(5_000);
    expect(failing).toHaveBeenCalledTimes(1);
    visible = 'visible';
    await net.syncNow();
    expect(failing).toHaveBeenCalledTimes(2);
    await vi.advanceTimersByTimeAsync(15_000);
    expect(failing).toHaveBeenCalledTimes(3);
  });

  it('onReachable fires on the online event and unsubscribes', () => {
    const net = createNetwork({ auth, captureDayDone: vi.fn(), apiUrl: API, fetch: fetchMock });
    const listener = vi.fn();
    const off = net.onReachable(listener);
    window.dispatchEvent(new Event('online'));
    off();
    window.dispatchEvent(new Event('online'));
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('noteTimeZone records a zone change for the next batch', () => {
    const net = createNetwork({ auth, captureDayDone: vi.fn(), apiUrl: API, fetch: fetchMock });
    net.noteTimeZone('Africa/Cairo', new Date(1000));
    expect([getKv('tz'), getKv('tz_since')]).toEqual(['Africa/Cairo', '1000']);
    expect(calls).toEqual([]);
  });
});
