import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { makePorts } from '../../../../packages/app/test/fakes';
import { boot, browserDeps, type BootDeps } from '../../src/boot/boot';

const { openStore } = vi.hoisted(() => ({ openStore: vi.fn() }));
vi.mock('../../src/storage/db', () => ({ openStore }));
vi.mock('../../src/ports', () => ({ createPorts: vi.fn() }));

const cache = { match: vi.fn(async () => undefined), put: vi.fn(async () => {}), keys: vi.fn(async () => []), delete: vi.fn(async () => true) };

function deps(over: Partial<BootDeps> = {}): BootDeps {
  const ports = makePorts();
  return {
    openStore: vi.fn(async () => 'ok' as const),
    createPorts: vi.fn(() => ports),
    openCache: vi.fn(async () => cache as never),
    fetch: vi.fn(async () => {
      throw new TypeError('offline');
    }) as never,
    apiUrl: 'http://api.test',
    reloadForLock: vi.fn(() => false),
    ...over,
  };
}

describe('boot', () => {
  it('stops at the guard: no ports, no content', async () => {
    const d = deps({ openStore: vi.fn(async () => 'otherTab' as const) });
    expect(await boot(d)).toEqual({ guard: 'otherTab' });
    expect(d.createPorts).not.toHaveBeenCalled();
    expect(d.openCache).not.toHaveBeenCalled();
  });

  it('reloads once instead of guarding when the pool may still be held by the page just left', async () => {
    const d = deps({ openStore: vi.fn(async () => 'otherTab' as const), reloadForLock: vi.fn(() => true) });
    let settled = false;
    void boot(d).then(() => (settled = true));
    await new Promise((r) => setTimeout(r, 20));
    expect(d.reloadForLock).toHaveBeenCalledTimes(1);
    expect(settled).toBe(false);
    expect(d.createPorts).not.toHaveBeenCalled();
  });

  it('opens the store before the ports and hands over the content state', async () => {
    const order: string[] = [];
    const d = deps();
    const create = d.createPorts;
    d.openStore = vi.fn(async () => {
      order.push('store');
      return 'ok' as const;
    });
    d.createPorts = vi.fn(() => {
      order.push('ports');
      return create();
    });
    const r = await boot(d);
    expect(order).toEqual(['store', 'ports']);
    if ('guard' in r && r.guard) throw new Error('guarded');
    expect(r.version).toBe('1.0.0');
    expect(r.content.state).toBe('offline_first_visit');
    expect(r.bundle).toBeNull();
    expect(r.keepWhich).toBeNull();
  });

  it('reads a pending keep-which choice', async () => {
    const ports = makePorts();
    const me = { learner_id: 'l1', summary: { days_done: 3, active_tracks: ['go'] } };
    ports.storage.setKv('keep_which_pending', JSON.stringify(me));
    const r = await boot(deps({ createPorts: () => ports }));
    if ('guard' in r && r.guard) throw new Error('guarded');
    expect(r.keepWhich).toEqual(me);
  });

  it("sizes are the manifest's card counts, null when no manifest came; loadTrack reads the same content (016)", async () => {
    let online = true;
    const fetchFn = vi.fn(async (input: RequestInfo | URL) => {
      if (!online) throw new TypeError('offline');
      if (String(input).endsWith('/manifest')) {
        return Response.json({ bank_version: 'v1', tracks: [{ slug: 'go', cards: 12, bytes: 1, sha256: 'x' }, { slug: 'rust', cards: 7, bytes: 1, sha256: 'x' }] });
      }
      return Response.json({ version: 'v1', tracks: ['rust'], cards: [] });
    });
    const r = await boot(deps({ fetch: fetchFn as never }));
    if ('guard' in r && r.guard) throw new Error('guarded');
    expect(r.sizes).toEqual({ go: 12, rust: 7 });
    expect(await r.loadTrack('rust')).toEqual({ version: 'v1', tracks: ['rust'], cards: [] });
    expect(fetchFn).toHaveBeenLastCalledWith('http://api.test/v1/content/v1/tracks/rust', expect.anything());
    online = false;
    expect((await r.loadContent()).sizes).toBeNull();
  });

  it('sizes are null on a first visit offline', async () => {
    const r = await boot(deps());
    if ('guard' in r && r.guard) throw new Error('guarded');
    expect(r.sizes).toBeNull();
  });
});

describe('browserDeps: the pool looks taken', () => {
  const reload = vi.fn();
  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal('location', { reload });
    sessionStorage.clear();
    reload.mockClear();
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  /** One page load whose open ends in `result`; true when it reloads instead of guarding. */
  async function pageLoad(result: 'ok' | 'otherTab') {
    openStore.mockResolvedValueOnce(result);
    const d = await browserDeps();
    const before = reload.mock.calls.length;
    const reloads = (await d.openStore()) === 'otherTab' && d.reloadForLock();
    vi.advanceTimersByTime(300);
    expect(reload.mock.calls.length - before).toBe(reloads ? 1 : 0);
    return reloads;
  }

  it('reloads twice in a row, then guards and leaves the next try its full set', async () => {
    expect(await pageLoad('otherTab')).toBe(true);
    expect(await pageLoad('otherTab')).toBe(true);
    expect(await pageLoad('otherTab')).toBe(false);
    expect(sessionStorage.getItem('ss.lockReloads')).toBeNull();
  });

  it('gives the next page its full set after one that opened, however close they are', async () => {
    expect(await pageLoad('otherTab')).toBe(true);
    expect(await pageLoad('ok')).toBe(false);
    expect(await pageLoad('otherTab')).toBe(true);
    expect(await pageLoad('otherTab')).toBe(true);
    expect(await pageLoad('otherTab')).toBe(false);
  });

  it('guards when the count is not a number', async () => {
    sessionStorage.setItem('ss.lockReloads', 'x');
    expect(await pageLoad('otherTab')).toBe(false);
    expect(sessionStorage.getItem('ss.lockReloads')).toBeNull();
  });

  describe('sessionStorage throws', () => {
    beforeEach(() => {
      const blocked = () => {
        throw new DOMException('denied', 'SecurityError');
      };
      vi.stubGlobal('sessionStorage', { getItem: blocked, setItem: blocked, removeItem: blocked });
    });

    it("keeps the browser's own guard", async () => {
      openStore.mockResolvedValueOnce('browser');
      expect(await (await browserDeps()).openStore()).toBe('browser');
    });

    it('opens a free store', async () => {
      openStore.mockResolvedValueOnce('ok');
      expect(await (await browserDeps()).openStore()).toBe('ok');
    });

    it('guards at once, with no reload, when the pool looks taken', async () => {
      expect(await pageLoad('otherTab')).toBe(false);
    });
  });
});
