// 016 AC-38: the launch build without 016. The real App, routes, screens and content loader, flag off.
import { act, cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { Bundle, Card } from 'core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { makePorts } from '../../../../packages/app/test/fakes';
import { App } from '../../src/app/App';
import { boot } from '../../src/boot/boot';

vi.mock('../../src/app/features', () => ({ TRACK_MAP: false }));

beforeEach(() => vi.stubGlobal('scrollTo', () => {}));
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const p = (t: string) => [{ p: [{ t }] }];
const card = (track: string, q: number): Card => ({
  id: `${track}-L1-01-q0${q}`, track, level: 'L1', lesson: 1, q, format: 'mcq', input: 'options', stem: p(`stem ${q}`),
  options: [p('a'), p('b'), p('c'), p('d')], answer: { key: 'B' }, why: p('because'), difficulty: 2,
});

/** The app at `path`: `go` is active with two cards, `sql` is listed and not active, and each track in `held` has a held right answer. */
async function open(path: string, held = ['sql']) {
  window.history.replaceState(null, '', path);
  const ports = makePorts();
  ports.auth.token = 'tok'; // no sign-in prompt over Done
  ports.storage.completeOnboarding([{ track: 'go', goal: 'learn' }]);
  for (const track of held) {
    ports.storage.answer({
      cardId: card(track, 1).id, track, localDay: '2026-09-20', verdict: 'pass', selfGraded: false, msTaken: 0, now: new Date('2026-09-20T10:00:00Z'),
      timeZone: 'UTC', bundleVersion: 'v0',
    });
  }
  const fetched: string[] = [];
  const manifests = vi.fn();
  const fetch = async (input: RequestInfo | URL) => {
    const url = String(input);
    if (url.endsWith('/manifest')) {
      manifests();
      return Response.json({ bank_version: 'v1', tracks: ['go', 'sql'].map((slug) => ({ slug, cards: 2, bytes: 1, sha256: 'x' })) });
    }
    const track = url.split('/').at(-1)!;
    fetched.push(track);
    const body: Bundle = { version: 'v1', tracks: [track], cards: [card(track, 1), card(track, 2)], lessons: [{ track, level: 'L1', lesson: 1, title: 't', domain: 'd' }] };
    return Response.json(body);
  };
  const cache = { match: async () => undefined, put: async () => {}, keys: async () => [], delete: async () => false };
  const booted = await boot({
    openStore: async () => 'ok', createPorts: () => ports, openCache: async () => cache as never, fetch, apiUrl: 'http://api.test', reloadForLock: () => false,
  });
  render(<App boot={booted} />);
  await flush();
  return { ports, fetched, manifests, user: userEvent.setup() };
}
const flush = () => act(() => new Promise<void>((r) => setTimeout(r, 20)));
const text = () => document.body.textContent;

describe('016 cut from the launch build (AC-38)', () => {
  it.each(['/tracks', '/tracks/go', '/tracks/sql'])('%s redirects to /', async (path) => {
    const { fetched } = await open(path);
    expect(window.location.pathname).toBe('/');
    expect(screen.getByTestId('card')).toBeTruthy();
    expect(fetched).toEqual(['go']);
  });

  it('the verdict, Done and Profile show no XP, and Profile no track catalogue row', async () => {
    const { ports, user } = await open('/');
    for (const [key, verdict] of [['B', 'pass'], ['A', 'fail']] as const) {
      await user.click(screen.getByTestId(`option-${key}`));
      await user.click(screen.getByTestId('check'));
      expect(ports.storage.reviews.at(-1)!.verdict).toBe(verdict);
      expect(screen.getByTestId('verdict')).toBeTruthy();
      expect(text()).not.toContain('XP');
      await user.click(screen.getByTestId('next'));
    }
    await flush();
    expect(screen.getByTestId('done')).toBeTruthy();
    expect(screen.queryByTestId('done-xp')).toBeNull();
    expect(text()).not.toContain('XP');

    await user.click(screen.getByTestId('avatar'));
    expect(screen.getByTestId('screen-profile')).toBeTruthy();
    expect(screen.queryByTestId('profile-all-tracks')).toBeNull();
    expect(text()).not.toContain('XP');
  });

  it('held answers stay held: no bundle fetched for a track that is not active, no reload back online', async () => {
    const { ports, fetched, manifests } = await open('/', ['go', 'sql']);
    const held = () => ports.storage.heldXp().map((h) => h.track);
    expect(held()).toEqual(['go', 'sql']);
    expect(fetched).toEqual(['go']);
    act(() => ports.network.fireReachable());
    await flush();
    expect(manifests).toHaveBeenCalledTimes(1);
    expect(held()).toEqual(['go', 'sql']);
  });
});
