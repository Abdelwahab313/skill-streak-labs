import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { RouterProvider, createMemoryRouter } from 'react-router';
import type { Goal } from 'core';
import { makePorts } from '../../../../packages/app/test/fakes';
import { AppContext, type AppCtx } from '../../src/app/context';
import { trackName } from '../../src/app/copy';
import type { Sizes } from '../../src/boot/types';
import { TrackCatalogue } from '../../src/screens/TrackCatalogue';

// The manifest's order, which is not alphabetical here so a sort would show.
const SIZES: Record<string, number> = {
  rust: 380, go: 402, 'aws-cloud': 371, linux: 1402, sql: 1, appsec: 20, postgres: 365, nestjs: 340, kubernetes: 390, algorithms: 350, nodejs: 12, typescript: 14,
};
const SLUGS = Object.keys(SIZES);
const scrollTo = vi.fn();

beforeEach(() => vi.stubGlobal('scrollTo', scrollTo));
afterEach(() => {
  cleanup();
  scrollTo.mockClear();
  vi.unstubAllGlobals();
});

function mount(active: [string, Goal][] = [['go', 'refresh'], ['linux', 'learn']], sizes: Sizes = SIZES, prepare?: (ports: ReturnType<typeof makePorts>) => void) {
  const ports = makePorts();
  ports.storage.completeOnboarding(active.map(([track, goal]) => ({ track, goal })));
  prepare?.(ports);
  const ctx = { ports, bundle: { version: 'v', tracks: SLUGS, cards: [] }, sizes } as unknown as AppCtx;
  const router = createMemoryRouter(
    [
      { path: '/tracks', element: <TrackCatalogue /> },
      { path: '*', element: null },
    ],
    { initialEntries: ['/tracks'] },
  );
  const ui = (value: AppCtx) => (
    <AppContext.Provider value={value}>
      <RouterProvider router={router} />
    </AppContext.Provider>
  );
  const { rerender } = render(ui(ctx));
  return { router, user: userEvent.setup(), reload: (next: Sizes) => rerender(ui({ ...ctx, sizes: next })) };
}

let card = 0;
const answer = (ports: ReturnType<typeof makePorts>, track: string, difficulty: number) =>
  ports.storage.answer({
    cardId: `${track}-${++card}`, track, localDay: '2026-09-27', timeZone: 'UTC', now: ports.clock.now(), verdict: 'pass', selfGraded: false, msTaken: 1, bundleVersion: 'v', difficulty,
  });
const row = (slug: string) => screen.getByTestId(`catalogue-${slug}`);
const sub = (slug: string) => row(slug).querySelector('.t-caption')!.textContent;
const value = (slug: string) => row(slug).querySelector('.row-value')?.textContent ?? null;

describe('TrackCatalogue (016 US4)', () => {
  it('AC-27 lists every manifest track in order: name, size, XP, and the goal when active', () => {
    mount(undefined, undefined, (ports) => {
      answer(ports, 'go', 4);
      answer(ports, 'go', 3);
    });
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('All tracks');
    const rows = SLUGS.map(row);
    expect([...rows[0]!.parentElement!.children]).toEqual(rows);
    for (const slug of SLUGS) expect(within(row(slug)).getByText(trackName(slug))).toBeTruthy();
    expect(sub('go')).toBe('402 cards · 7 XP');
    expect(sub('linux')).toBe('1,402 cards · 0 XP');
    expect(sub('sql')).toBe('1 card · 0 XP');
    expect(SLUGS.filter((s) => value(s) !== null)).toEqual(['go', 'linux']);
    expect([value('go'), value('linux')]).toEqual(['Refresh', 'Learn']);
    expect(screen.queryByTestId('catalogue-offline')).toBeNull();
  });

  it('writes XP with a thousands separator', () => {
    mount(undefined, undefined, (ports) => ports.storage.setKv('xp_floor', JSON.stringify({ upTo: 0, byTrack: { go: 1907 } })));
    expect(sub('go')).toBe('402 cards · 1,907 XP');
  });

  it('AC-27 a row opens /tracks/:slug, active or not', async () => {
    const { router, user } = mount();
    await user.click(row('rust'));
    expect(router.state.location.pathname).toBe('/tracks/rust');
  });

  it('AC-06 a removed track keeps its XP and shows no goal', () => {
    mount([['go', 'refresh'], ['postgres', 'polish']], undefined, (ports) => {
      answer(ports, 'postgres', 5);
      ports.storage.removeTrack('postgres');
    });
    expect(sub('postgres')).toBe('365 cards · 5 XP');
    expect(value('postgres')).toBeNull();
  });

  it('AC-42 offline: the last known tracks with their XP, no counts, and the notice under the heading', () => {
    mount(undefined, null, (ports) => answer(ports, 'go', 4));
    expect(screen.getByTestId('catalogue-offline').textContent).toBe('Card counts need a connection.');
    expect(screen.getByTestId('catalogue-offline').dataset.tone).toBe('plain');
    expect(screen.getByRole('heading', { level: 1 }).nextElementSibling).toBe(screen.getByTestId('catalogue-offline'));
    expect(SLUGS.map(sub)).toEqual(SLUGS.map((s) => (s === 'go' ? '4 XP' : '0 XP')));
  });

  it('a reload that brings the counts changes nothing while the page is open', () => {
    const { reload } = mount(undefined, null);
    const before = screen.getByTestId('screen-track-catalogue').innerHTML;
    reload(SIZES);
    expect(screen.getByTestId('screen-track-catalogue').innerHTML).toBe(before);
    expect(screen.getByTestId('catalogue-offline')).toBeTruthy();
    cleanup();
    mount();
    expect(screen.queryByTestId('catalogue-offline')).toBeNull();
  });

  it('Back opens /profile', async () => {
    const { router, user } = mount();
    await user.click(screen.getByTestId('catalogue-back'));
    expect(router.state.location.pathname).toBe('/profile');
  });

  it('opens at the top, once', () => {
    mount();
    expect(scrollTo.mock.calls).toEqual([[0, 0]]);
  });
});
