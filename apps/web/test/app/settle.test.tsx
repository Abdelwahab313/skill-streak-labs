// 016 AC-45, AC-46: held right answers are counted after each content load, over the real loader.
import { act, cleanup, render } from '@testing-library/react';
import type { Bundle, Card } from 'core';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { makePorts } from '../../../../packages/app/test/fakes';
import { App } from '../../src/app/App';
import { useApp, type AppCtx } from '../../src/app/context';
import { boot } from '../../src/boot/boot';

const seen = vi.hoisted(() => ({ ctx: null as unknown, renders: [] as [string, number][] }));
vi.mock('../../src/app/router', () => ({
  setGuards: () => {},
  routes: [
    {
      path: '*',
      Component: () => {
        const ctx = useApp();
        seen.ctx = ctx;
        seen.renders.push([ctx.bundle.version, ctx.ports.storage.xpShown().total]);
        return null;
      },
    },
  ],
}));
const ctx = () => seen.ctx as AppCtx;

afterEach(() => {
  cleanup();
  seen.renders = [];
});

const card = (track: string, difficulty?: number): Card => ({
  id: `${track}-L1-01-q01`, track, level: 'L1', lesson: 1, q: 1, format: 'mcq', input: 'options', stem: [], options: [], answer: { key: 'A' }, why: [], difficulty,
});
/** A card only v2 has. */
const newer = (track: string): Card => ({ ...card(track, 5), id: `${track}-L1-01-q02`, q: 2 });
const DIFFICULTY: Record<string, number> = { go: 3, sql: 4, rust: 5 };

/** The content API: what each track answers with, and every track request made. */
function makeApi() {
  const api = {
    online: true,
    version: 'v1',
    /** Status per track; 200 when absent. */
    status: {} as Record<string, number>,
    /** Versions whose bundles predate 016. */
    old: [] as string[],
    requests: [] as string[],
    /** The next request whose path ends so is read now and answered when `release` runs. */
    holdNext: '',
    release: () => {},
    fetch: async (input: RequestInfo | URL) => {
      const res = await api.answer(input);
      if (api.holdNext && String(input).endsWith(api.holdNext)) {
        api.holdNext = '';
        await new Promise<void>((done) => (api.release = done));
      }
      return res;
    },
    answer: async (input: RequestInfo | URL) => {
      if (!api.online) throw new TypeError('offline');
      const path = String(input);
      if (path.endsWith('/manifest')) {
        return Response.json({ bank_version: api.version, tracks: Object.keys(DIFFICULTY).map((slug) => ({ slug, cards: 1, bytes: 1, sha256: 'x' })) });
      }
      const [, version, slug] = /content\/([^/]+)\/tracks\/(.+)$/.exec(path)!;
      api.requests.push(slug!);
      const status = api.status[slug!];
      if (status) return new Response(null, { status });
      const body: Bundle = api.old.includes(version!)
        ? { version: version!, tracks: [slug!], cards: [card(slug!)] }
        : { version: version!, tracks: [slug!], cards: [card(slug!, DIFFICULTY[slug!]), ...(version === 'v2' ? [newer(slug!)] : [])], lessons: [{ track: slug!, level: 'L1', lesson: 1, title: 't', domain: 'd' }] };
      return Response.json(body);
    },
  };
  return api;
}

function makeCache() {
  const rows = new Map<string, Response>();
  return {
    match: async (url: string) => rows.get(url)?.clone(),
    put: async (url: string, res: Response) => void rows.set(url, res),
    keys: async () => [...rows.keys()].map((url) => ({ url })),
    delete: async (req: { url: string }) => rows.delete(req.url),
  };
}

/** An install with `go` active and one held right answer per track in `held`. */
function install(held: string[]) {
  const ports = makePorts();
  ports.storage.completeOnboarding([{ track: 'go', goal: 'learn' }]);
  for (const track of held) {
    ports.storage.answer({
      cardId: card(track).id, track, localDay: '2026-09-20', verdict: 'pass', selfGraded: false, msTaken: 0, now: new Date('2026-09-20T10:00:00Z'),
      timeZone: 'UTC', bundleVersion: 'v0',
    });
  }
  const api = makeApi();
  const cache = makeCache();
  const open = async () => {
    const booted = await boot({
      openStore: async () => 'ok', createPorts: () => ports, openCache: async () => cache as never, fetch: (url) => api.fetch(url),
      apiUrl: 'http://api.test', reloadForLock: () => false,
    });
    render(<App boot={booted} />);
    await flush();
  };
  return { ports, api, open, xp: () => ports.storage.xpShown().byTrack, held: () => ports.storage.heldXp().map((h) => h.track) };
}
const flush = () => act(() => new Promise<void>((r) => setTimeout(r, 20)));
const reload = async () => {
  await act(() => ctx().reloadContent());
  await flush();
};

describe('settling held answers after a content load', () => {
  it('the first render already shows the settled figure of an active track', async () => {
    const { api, open, held } = install(['go']);
    await open();
    expect(seen.renders[0]).toEqual(['v1', 3]);
    expect(held()).toEqual([]);
    expect(api.requests).toEqual(['go']);
  });

  it('a later load settles before its bundle is shown', async () => {
    const { api, open, held } = install(['go']);
    api.old = ['v1'];
    await open();
    expect(seen.renders.at(-1)).toEqual(['v1', 0]);
    expect(held()).toEqual(['go']);
    api.version = 'v2';
    await reload();
    expect(seen.renders.find(([version]) => version === 'v2')).toEqual(['v2', 3]);
    expect(held()).toEqual([]);
  });

  it('settles each track that is not active after one fetch, and never again', async () => {
    const { api, open, xp, held } = install(['go', 'sql', 'rust']);
    await open();
    expect(xp()).toEqual({ go: 3, sql: 4, rust: 5 });
    expect(held()).toEqual([]);
    expect(api.requests).toEqual(['go', 'sql', 'rust']);
    expect(ctx().bundle.cards.map((c) => c.track)).toEqual(['go']);
    await reload();
    expect(api.requests).toEqual(['go', 'sql', 'rust']);
  });

  it('offline leaves the answer held, and coming back online settles it', async () => {
    const { ports, api, open, xp, held } = install([]);
    await open(); // caches `go`, so nothing is pending later
    cleanup();
    ports.storage.answer({
      cardId: card('sql').id, track: 'sql', localDay: '2026-09-20', verdict: 'pass', selfGraded: false, msTaken: 0, now: new Date('2026-09-20T10:00:00Z'),
      timeZone: 'UTC', bundleVersion: 'v0',
    });
    api.online = false;
    await open();
    expect(ctx().content.pending).toEqual([]);
    expect(held()).toEqual(['sql']);
    expect(xp()).toEqual({ sql: 0 });

    api.online = true;
    act(() => ports.network.fireReachable());
    await flush();
    expect(xp()).toEqual({ sql: 4 });
    expect(held()).toEqual([]);

    const loads = vi.spyOn(api, 'fetch');
    act(() => ports.network.fireReachable());
    await flush();
    expect(loads).not.toHaveBeenCalled();
  });

  it('a track that answers 404 or 503 stays held for the next load, and the others settle', async () => {
    const { api, open, xp, held } = install(['sql', 'rust']);
    api.status = { sql: 503 };
    await open();
    expect(held()).toEqual(['sql']);
    expect(xp()).toEqual({ sql: 0, rust: 5 });
    api.status = { sql: 404 };
    await reload();
    expect(held()).toEqual(['sql']);
    api.status = {};
    await reload();
    expect(xp()).toEqual({ sql: 4, rust: 5 });
    expect(held()).toEqual([]);
  });

  it('a 410 that never clears makes two requests, then stops', async () => {
    const { api, open, held } = install(['sql']);
    api.status = { sql: 410 };
    await open();
    await flush();
    expect(api.requests.filter((slug) => slug === 'sql')).toHaveLength(2);
    expect(held()).toEqual(['sql']);
  });
});

describe('a restored answer to a card newer than the bundle at hand', () => {
  /** Adds a held right answer to the v2-only card of `track`, as a restore does. */
  const restore = ({ ports }: ReturnType<typeof install>, track: string) =>
    ports.storage.answer({
      cardId: newer(track).id, track, localDay: '2026-09-21', verdict: 'pass', selfGraded: false, msTaken: 0, now: new Date('2026-09-21T10:00:00Z'),
      timeZone: 'UTC', bundleVersion: 'v2',
    });
  const release = async (api: ReturnType<typeof makeApi>) => {
    act(() => api.release());
    await flush();
  };

  it('is not settled by a v1 track fetch in flight', async () => {
    const i = install(['sql']);
    i.api.holdNext = '/sql';
    await i.open();
    restore(i, 'sql');
    await release(i.api);
    expect(i.xp()).toEqual({ sql: 4 });
    expect(i.held()).toEqual(['sql']);
    i.api.version = 'v2';
    await reload();
    expect(i.xp()).toEqual({ sql: 9 });
    expect(i.held()).toEqual([]);
  });

  it('is not settled by a v1 content load in flight', async () => {
    const i = install([]);
    await i.open();
    i.api.holdNext = '/manifest';
    let loading!: Promise<void>;
    act(() => void (loading = ctx().reloadContent()));
    await flush();
    restore(i, 'go');
    restore(i, 'sql');
    i.api.version = 'v2';
    await release(i.api);
    await act(() => loading);
    expect(ctx().bundle.version).toBe('v1');
    expect(i.xp()).toEqual({ go: 0, sql: 0 });
    expect(i.held()).toEqual(['go', 'sql']);
    await reload();
    expect(i.xp()).toEqual({ go: 5, sql: 5 });
    expect(i.held()).toEqual([]);
  });

  it('is not picked up by a pass that runs before the reload of the restore', async () => {
    const i = install(['sql']);
    i.api.holdNext = '/sql';
    await i.open();
    restore(i, 'rust');
    await release(i.api);
    expect(i.xp()).toEqual({ sql: 4, rust: 0 });
    expect(i.held()).toEqual(['rust']);
    expect(i.api.requests).toEqual(['go', 'sql']);
    i.api.version = 'v2';
    await reload();
    expect(i.xp()).toEqual({ sql: 4, rust: 5 });
    expect(i.held()).toEqual([]);
  });
});
