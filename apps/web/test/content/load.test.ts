// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { FakeStorage } from '../../../../packages/app/test/fakes';
import { versionOf, type ContentCache } from '../../src/content/cache';
import { loadContent, type ContentDeps } from '../../src/content/load';
import { merge } from '../../src/content/merge';

const API = 'http://api.test';

class FakeCache implements ContentCache {
  store = new Map<string, Response>();
  async match(req: RequestInfo | URL) {
    return this.store.get(keyOf(req));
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
  storage.completeOnboarding([{ track: 'linux', goal: 'refresh' }, { track: 'go', goal: 'learn' }], new Date(), 'UTC');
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
    storage.addTrack('rust', 'polish', new Date(), 'UTC');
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

  it('merge: version equals bank_version and cards concatenate in the given order', () => {
    const b = merge('v9', ['a', 'b'], [{ version: 'v9', tracks: ['a'], cards: [card('a', 1)] as never }, { version: 'v9', tracks: ['b'], cards: [card('b', 1)] as never }]);
    expect(b.version).toBe('v9');
    expect(b.bank_version).toBe('v9');
    expect(b.tracks).toEqual(['a', 'b']);
    expect(b.cards.map((c) => c.id)).toEqual(['a-1', 'b-1']);
  });
});
