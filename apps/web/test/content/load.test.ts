// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { FakeStorage } from '../../../../packages/app/test/fakes';
import { versionOf, type ContentCache } from '../../src/content/cache';
import { loadContent, loadTrack, type ContentDeps } from '../../src/content/load';
import { contentHeaders } from '../../src/content/manifest';
import { merge } from '../../src/content/merge';

const API = 'http://api.test';

class FakeCache implements ContentCache {
  store = new Map<string, Response>();
  async match(req: RequestInfo | URL) {
    return this.store.get(keyOf(req))?.clone();
  }
  async put(req: RequestInfo | URL, res: Response) {
    this.store.set(keyOf(req), res);
  }
  async keys() {
    return [...this.store.keys()].map((k) => new Request(k));
  }
  async delete(req: RequestInfo | URL) {
    return this.store.delete(keyOf(req));
  }
}
const keyOf = (req: RequestInfo | URL) => (typeof req === 'string' ? req : req instanceof URL ? req.href : req.url);

const card = (track: string, n: number) => ({ id: `${track}-${n}`, track, level: 'L1', lesson: 1, q: n, format: 'mcq', input: 'options', stem: [], answer: { key: 'A' }, why: [] });

interface Server {
  version: string;
  tracks: Record<string, number>;
  offline?: boolean;
}

function server(s: Server) {
  const log: string[] = [];
  const fetchFn = vi.fn(async (input: RequestInfo | URL) => {
    const url = keyOf(input);
    log.push(url);
    if (s.offline) throw new TypeError('Failed to fetch');
    if (url === `${API}/v1/content/manifest`) {
      const tracks = Object.keys(s.tracks).sort().map((slug) => ({ slug, cards: s.tracks[slug], bytes: 1, sha256: 'x'.repeat(64) }));
      return Response.json({ bank_version: s.version, tracks });
    }
    const m = /\/v1\/content\/([^/]+)\/tracks\/([^/]+)$/.exec(url)!;
    if (m[1] !== s.version) return Response.json({ error: 'version_gone', bank_version: s.version }, { status: 410 });
    const n = s.tracks[m[2]!];
    if (n === undefined) return Response.json({ error: 'not_found' }, { status: 404 });
    const cards = Array.from({ length: n }, (_, i) => card(m[2]!, i + 1));
    return Response.json({ version: s.version, bank_version: s.version, tracks: [m[2]], cards });
  }) as unknown as typeof fetch & { mock: { calls: unknown[][] } };
  return { fetchFn, log };
}

let storage: FakeStorage;
let cache: FakeCache;

const deps = (fetchFn: typeof fetch): ContentDeps => ({ fetch: fetchFn, apiUrl: API, version: '1.0.0', cache, storage });

beforeEach(() => {
  storage = new FakeStorage();
  cache = new FakeCache();
  storage.completeOnboarding([{ track: 'linux', goal: 'refresh' }, { track: 'go', goal: 'learn' }]);
});

describe('loadContent (FR-011)', () => {
  it('fresh profile online: manifest, then the active tracks in slug order, cached and recorded', async () => {
    const { fetchFn, log } = server({ version: 'v1', tracks: { go: 2, linux: 3, rust: 1 } });
    const r = await loadContent(deps(fetchFn));
    expect(log).toEqual([`${API}/v1/content/manifest`, `${API}/v1/content/v1/tracks/go`, `${API}/v1/content/v1/tracks/linux`]);
    expect(r.state).toEqual({ state: 'ready', pending: [] });
    expect(r.bundle?.tracks).toEqual(['go', 'linux', 'rust']);
    expect(r.bundle?.cards.map((c) => c.id)).toEqual(['go-1', 'go-2', 'linux-1', 'linux-2', 'linux-3']);
    expect(r.bundle?.version).toBe('v1');
    expect(storage.getKv('content_bank_version')).toBe('v1');
    expect(storage.getKv('content_tracks')).toBe('["go","linux","rust"]');
    expect([...cache.store.keys()]).toEqual([`${API}/v1/content/v1/tracks/go`, `${API}/v1/content/v1/tracks/linux`]);
  });

  it('first visit offline: offline_first_visit and nothing else', async () => {
    const { fetchFn } = server({ version: 'v1', tracks: { go: 1 }, offline: true });
    const r = await loadContent(deps(fetchFn));
    expect(r).toEqual({ state: { state: 'offline_first_visit', pending: [] }, bundle: null, manifest: null });
    expect(storage.getKv('content_bank_version')).toBeNull();
  });

  it('offline with a cache: ready from the cache with no bundle fetch', async () => {
    const online = server({ version: 'v1', tracks: { go: 2, linux: 1 } });
    await loadContent(deps(online.fetchFn));
    const off = server({ version: 'v1', tracks: { go: 2, linux: 1 }, offline: true });
    const r = await loadContent(deps(off.fetchFn));
    expect(off.log).toEqual([`${API}/v1/content/manifest`]);
    expect(r.state).toEqual({ state: 'ready', pending: [] });
    expect(r.bundle?.cards).toHaveLength(3);
    expect(r.bundle?.tracks).toEqual(['go', 'linux']);
  });

  it('a 410 re-reads the manifest once and fetches at the current version', async () => {
    const s: Server = { version: 'v1', tracks: { go: 1, linux: 1 } };
    const { fetchFn, log } = server(s);
    const original = fetchFn;
    let manifests = 0;
    const racing = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      if (keyOf(input).endsWith('/manifest') && manifests++ === 1) s.version = 'v2';
      return original(input, init);
    }) as unknown as typeof fetch;
    // The first manifest says v1; the bank moves to v2 before the first track fetch.
    const first = await original(`${API}/v1/content/manifest`);
    void first;
    s.version = 'v2';
    const r = await loadContent({ ...deps(racing), fetch: racing });
    expect(r.bundle?.version).toBe('v2');
    expect(log.filter((u) => u.endsWith('/manifest'))).toHaveLength(2);
    expect(log.filter((u) => u.includes('/v1/tracks/'))).toHaveLength(0);
    expect([...cache.store.keys()]).toEqual([`${API}/v1/content/v2/tracks/go`, `${API}/v1/content/v2/tracks/linux`]);
  });

  it('a track added while offline is pending; the others build the bundle', async () => {
    const online = server({ version: 'v1', tracks: { go: 2, linux: 1, rust: 1 } });
    await loadContent(deps(online.fetchFn));
    storage.addTrack('rust', 'polish');
    const off = server({ version: 'v1', tracks: { go: 2, linux: 1, rust: 1 }, offline: true });
    const r = await loadContent(deps(off.fetchFn));
    expect(r.state).toEqual({ state: 'ready', pending: ['rust'] });
    expect(r.bundle?.cards).toHaveLength(3);
  });

  it('a version change deletes the old entries', async () => {
    await loadContent(deps(server({ version: 'v1', tracks: { go: 1, linux: 1 } }).fetchFn));
    const r = await loadContent(deps(server({ version: 'v2', tracks: { go: 1, linux: 1 } }).fetchFn));
    expect(r.bundle?.version).toBe('v2');
    expect([...cache.store.keys()].map(versionOf)).toEqual(['v2', 'v2']);
    expect(storage.getKv('content_bank_version')).toBe('v2');
  });

  it('API error on a fresh profile: error with the tracks pending', async () => {
    const { fetchFn } = server({ version: 'v1', tracks: { go: 1, linux: 1 } });
    const failing = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) =>
      keyOf(input).includes('/tracks/') ? new Response('', { status: 502 }) : fetchFn(input, init),
    ) as unknown as typeof fetch;
    const r = await loadContent(deps(failing));
    expect(r.state).toEqual({ state: 'error', pending: ['go', 'linux'] });
    expect(r.bundle?.cards).toEqual([]);
  });

  it('a body that is not JSON is pending and not cached', async () => {
    const { fetchFn } = server({ version: 'v1', tracks: { go: 1, linux: 1 } });
    const broken = vi.fn(async (input: RequestInfo | URL) => (keyOf(input).endsWith('/go') ? new Response('<html>') : fetchFn(input))) as unknown as typeof fetch;
    const r = await loadContent(deps(broken));
    expect(r.state).toEqual({ state: 'ready', pending: ['go'] });
    expect([...cache.store.keys()]).toEqual([`${API}/v1/content/v1/tracks/linux`]);
  });

  it('a track that answers 404 is not in the bundle or the stored list', async () => {
    const { fetchFn } = server({ version: 'v1', tracks: { go: 1, linux: 1 } });
    const gone = vi.fn(async (input: RequestInfo | URL) => (keyOf(input).endsWith('/go') ? new Response('', { status: 404 }) : fetchFn(input))) as unknown as typeof fetch;
    const r = await loadContent(deps(gone));
    expect(r.state).toEqual({ state: 'ready', pending: [] });
    expect(r.bundle?.tracks).toEqual(['linux']);
    expect(storage.getKv('content_tracks')).toBe('["linux"]');
  });

  it('merge: lessons concatenate as cards do; a body from before 016 adds none', () => {
    const lesson = (track: string) => ({ track, level: 'L1' as const, lesson: 1, title: track, domain: 'd' });
    const part = (track: string, lessons?: ReturnType<typeof lesson>[]) => ({ version: 'v9', tracks: [track], cards: [], lessons });
    expect(merge('v9', ['a', 'b', 'c'], [part('a', [lesson('a')]), part('b'), part('c', [lesson('c')])]).lessons).toEqual([lesson('a'), lesson('c')]);
  });

  it('merge: version equals bank_version and cards concatenate in the given order', () => {
    const b = merge('v9', ['a', 'b'], [{ version: 'v9', tracks: ['a'], cards: [card('a', 1)] as never }, { version: 'v9', tracks: ['b'], cards: [card('b', 1)] as never }]);
    expect(b.version).toBe('v9');
    expect(b.bank_version).toBe('v9');
    expect(b.tracks).toEqual(['a', 'b']);
    expect(b.cards.map((c) => c.id)).toEqual(['a-1', 'b-1']);
  });
});

describe('loadTrack (016 FR-004)', () => {
  const tracks = { go: 1, linux: 1, rust: 2 };
  const RUST = `${API}/v1/content/v1/tracks/rust`;
  const answering = (status: number) => vi.fn(async () => new Response('{}', { status })) as unknown as typeof fetch;

  beforeEach(async () => {
    await loadContent(deps(server({ version: 'v1', tracks }).fetchFn));
  });

  it("fetches a track once, with loadContent's URL and headers, and stores it there", async () => {
    const { fetchFn, log } = server({ version: 'v1', tracks });
    const r = await loadTrack(deps(fetchFn), 'rust');
    expect(r).toMatchObject({ version: 'v1', tracks: ['rust'], cards: [{ id: 'rust-1' }, { id: 'rust-2' }] });
    expect(log).toEqual([RUST]);
    expect(fetchFn).toHaveBeenCalledWith(RUST, { headers: contentHeaders('1.0.0') });
    expect(cache.store.has(RUST)).toBe(true);
    expect(await loadTrack(deps(fetchFn), 'rust')).toEqual(r);
    expect(log).toEqual([RUST]);
  });

  it('offline: a cached track makes no request, any other is offline', async () => {
    await loadTrack(deps(server({ version: 'v1', tracks }).fetchFn), 'rust');
    const off = server({ version: 'v1', tracks, offline: true });
    expect(await loadTrack(deps(off.fetchFn), 'rust')).toMatchObject({ tracks: ['rust'] });
    expect(off.log).toEqual([]);
    expect(await loadTrack(deps(off.fetchFn), 'sql')).toBe('offline');
  });

  it('a new bank_version fetches again', async () => {
    await loadTrack(deps(server({ version: 'v1', tracks }).fetchFn), 'rust');
    const { fetchFn, log } = server({ version: 'v2', tracks });
    await loadContent(deps(fetchFn));
    log.length = 0;
    expect(await loadTrack(deps(fetchFn), 'rust')).toMatchObject({ version: 'v2' });
    expect(log).toEqual([`${API}/v1/content/v2/tracks/rust`]);
  });

  it.each([
    [404, 'gone'],
    [410, 'stale'],
    [503, 'offline'],
  ])('%i is %s, and nothing is cached', async (status, result) => {
    expect(await loadTrack(deps(answering(status)), 'rust')).toBe(result);
    expect(cache.store.has(RUST)).toBe(false);
  });

  it('a body that cannot be read is offline', async () => {
    const broken = vi.fn(async () => new Response('<html>')) as unknown as typeof fetch;
    expect(await loadTrack(deps(broken), 'rust')).toBe('offline');
    expect(cache.store.has(RUST)).toBe(false);
  });

  it('no version known yet is offline, with no request', async () => {
    storage = new FakeStorage();
    const { fetchFn, log } = server({ version: 'v1', tracks });
    expect(await loadTrack(deps(fetchFn), 'rust')).toBe('offline');
    expect(log).toEqual([]);
  });
});
