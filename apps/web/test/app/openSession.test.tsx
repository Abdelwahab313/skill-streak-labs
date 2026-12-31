// 012 edge case "Bank version changes mid-session": a bundle that arrives under an open session waits
// for it to close. The real App, routes and content loader.
import { act, cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { Bundle, Card } from 'core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { makePorts } from '../../../../packages/app/test/fakes';
import { App } from '../../src/app/App';
import type { AppCtx } from '../../src/app/context';
import { boot } from '../../src/boot/boot';

const seen = vi.hoisted(() => ({ ctx: null as unknown, trackMap: true }));
vi.mock('../../src/app/features', () => ({
  get TRACK_MAP() {
    return seen.trackMap;
  },
}));
vi.mock('../../src/app/Layout', async (original) => {
  const { Layout, ...rest } = await original<typeof import('../../src/app/Layout')>();
  const { useApp } = await import('../../src/app/context');
  return {
    ...rest,
    Layout: () => {
      seen.ctx = useApp();
      return <Layout />;
    },
  };
});
const ctx = () => seen.ctx as AppCtx;

beforeEach(() => {
  seen.trackMap = true;
  window.history.replaceState(null, '', '/');
  vi.stubGlobal('scrollTo', () => {});
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const p = (t: string) => [{ p: [{ t }] }];
const card = (q: number): Card => ({
  id: `go-L1-01-q0${q}`, track: 'go', level: 'L1', lesson: 1, q, format: 'mcq', input: 'options', stem: p(`stem ${q}`),
  options: [p('a'), p('b'), p('c'), p('d')], answer: { key: 'B' }, why: p('because'), difficulty: 2,
});
const CARDS = [1, 2, 3].map(card);
const lesson = (track: string) => ({ track, level: 'L1' as const, lesson: 1, title: 't', domain: 'd' });

/** `go` active with a session of three cards on screen; with `pending`, `sql` is active too and its fetch fails. */
async function open({ pending = false } = {}) {
  const ports = makePorts();
  ports.auth.token = 'tok'; // no sign-in prompt over Done
  ports.storage.completeOnboarding(['go', ...(pending ? ['sql'] : [])].map((track) => ({ track, goal: 'learn' as const })));
  const api = { version: 'v1', cards: CARDS };
  const rows = new Map<string, Response>();
  const cache = {
    match: async (url: string) => rows.get(url)?.clone(),
    put: async (url: string, res: Response) => void rows.set(url, res),
    keys: async () => [...rows.keys()].map((url) => ({ url })),
    delete: async (req: { url: string }) => rows.delete(req.url),
  };
  const fetch = async (input: RequestInfo | URL) => {
    const path = String(input);
    if (path.endsWith('/manifest')) {
      return Response.json({ bank_version: api.version, tracks: ['go', 'sql'].map((slug) => ({ slug, cards: 1, bytes: 1, sha256: 'x' })) });
    }
    if (path.endsWith('/sql')) return new Response(null, { status: 503 });
    const body: Bundle = { version: api.version, tracks: ['go'], cards: api.cards, lessons: [lesson('go')] };
    return Response.json(body);
  };
  const booted = await boot({
    openStore: async () => 'ok', createPorts: () => ports, openCache: async () => cache as never, fetch, apiUrl: 'http://api.test', reloadForLock: () => false,
  });
  render(<App boot={booted} />);
  await act(async () => {});
  const ids = ctx().view.today!.session.cardIds;
  expect(ids).toHaveLength(3);
  return {
    ports,
    ids,
    user: userEvent.setup(),
    /** The bank moves to v2 without the cards in `gone`. */
    publish: (gone: string[]) => {
      api.version = 'v2';
      api.cards = [...CARDS.filter((c) => !gone.includes(c.id)), card(9)];
    },
  };
}
type Opened = Awaited<ReturnType<typeof open>>;

const flush = () => act(() => new Promise<void>((r) => setTimeout(r, 20)));
const onScreen = () => screen.getByTestId('card').textContent;
const stemOf = (id: string) => `stem ${CARDS.find((c) => c.id === id)!.q}`;

/** Picks B on the first card, runs `reload`, then finishes the session. */
async function finishAcross({ user, ids, ports }: Opened, reload: () => Promise<unknown>) {
  await user.click(screen.getByTestId('option-B'));
  await reload();
  await flush();
  expect(ctx().content.state).toBe('ready');
  expect(ports.storage.getKv('content_bank_version')).toBe('v2');
  expect(onScreen()).toContain(stemOf(ids[0]!));
  expect(screen.getByTestId('option-B').getAttribute('aria-checked')).toBe('true');
  expect(ctx().bundle.version).toBe('v1');

  await user.click(screen.getByTestId('check'));
  await user.click(screen.getByTestId('next'));
  for (const id of ids.slice(1)) {
    expect(onScreen()).toContain(stemOf(id));
    await user.click(screen.getByTestId('option-B'));
    await user.click(screen.getByTestId('check'));
    await user.click(screen.getByTestId('next'));
  }
  await flush();
  expect(ports.storage.reviews.map((r) => r.cardId)).toEqual(ids);
  expect(ctx().bundle.version).toBe('v2');
  expect(screen.getByTestId('done')).toBeTruthy();
}

it('a card on `/` holds no element from the 016 pages (016 AC-28)', async () => {
  await open();
  expect(onScreen()).toContain('stem');
  expect(document.querySelectorAll('[data-testid^="screen-track-"]')).toHaveLength(0);
});

describe('a content reload under an open session', () => {
  it.each<[string, (ids: string[]) => string[]]>([
    ['the card on screen', (ids) => ids.slice(0, 1)],
    ['a later card', (ids) => ids.slice(1, 2)],
    ['every card of the session', (ids) => ids],
  ])('whose bundle lacks %s waits until the session is finished', async (_, gone) => {
    const s = await open();
    s.publish(gone(s.ids));
    await finishAcross(s, () => act(() => ctx().reloadContent()));
  });

  it('waits with the 016 flag off too, through the pending-track retry', async () => {
    seen.trackMap = false;
    const s = await open({ pending: true });
    expect(ctx().content.pending).toEqual(['sql']);
    s.publish(s.ids.slice(0, 1));
    await finishAcross(s, () => act(async () => s.ports.lifecycle.fireForeground()));
  });

  it('applies when the session is closed before its end', async () => {
    const s = await open();
    s.publish(s.ids.slice(0, 1));
    await act(() => ctx().reloadContent());
    expect(ctx().bundle.version).toBe('v1');
    await s.user.click(screen.getByTestId('session-close'));
    await flush();
    expect(ctx().bundle.version).toBe('v2');
  });
});
