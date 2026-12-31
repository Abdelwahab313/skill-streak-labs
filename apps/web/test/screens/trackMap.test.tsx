import { act, cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { RouterProvider, createMemoryRouter } from 'react-router';
import type { AppView } from 'app';
import type { Bundle, Card, Goal } from 'core';
import { makePorts, type FakePorts } from '../../../../packages/app/test/fakes';
import { AppContext, type AppCtx } from '../../src/app/context';
import { routes, setGuards } from '../../src/app/router';

const scrollTo = vi.fn();
beforeEach(() => vi.stubGlobal('scrollTo', scrollTo));
afterEach(() => {
  cleanup();
  scrollTo.mockClear();
  vi.unstubAllGlobals();
});

const card = (track: string, level: Card['level'], lesson: number, q: number, intent?: Goal[]): Card => ({
  id: `${track}-${level}-${lesson}-${q}`, track, level, lesson, q, intent, format: 'mcq', input: 'options', difficulty: 3,
  stem: [], options: [], answer: { key: 'A' }, why: [],
});
const lesson = (track: string, level: Card['level'], n: number, title: string, domain: string) => ({ track, level, lesson: n, title, domain });

const LISTED = ['go', 'linux', 'rust'];
const BUNDLE: Bundle = {
  version: 'v',
  tracks: LISTED,
  // Out of order, so the page has to sort.
  lessons: [
    lesson('go', 'BR', 1, 'Outage', 'incidents'),
    lesson('go', 'L4', 1, 'Scheduler', 'runtime'),
    lesson('go', 'L2', 3, 'Maps', 'data-types'),
    lesson('go', 'L2', 2, 'Channels', 'concurrency'),
    lesson('go', 'L2', 1, 'Slices', 'data-types'),
    lesson('go', 'L3', 2, 'No cards yet', 'runtime'),
    lesson('go', 'L3', 1, 'Escape analysis', 'runtime'),
    lesson('go', 'L1', 1, 'Packages', 'basics'),
    lesson('linux', 'L1', 1, 'Files', 'basics'),
  ],
  cards: [
    card('go', 'L1', 1, 1), card('go', 'L1', 1, 2),
    card('go', 'L2', 1, 1), card('go', 'L2', 1, 2), card('go', 'L2', 1, 3),
    card('go', 'L2', 2, 1), card('go', 'L2', 2, 2, ['learn']),
    card('go', 'L2', 3, 1, ['learn']),
    card('go', 'L3', 1, 1), card('go', 'L4', 1, 1), card('go', 'BR', 1, 1),
    card('linux', 'L1', 1, 1),
  ],
};
const only = (...tracks: string[]): Bundle => ({
  ...BUNDLE,
  lessons: BUNDLE.lessons!.filter((l) => tracks.includes(l.track)),
  cards: BUNDLE.cards.filter((c) => tracks.includes(c.track)),
});

const answer = (ports: FakePorts, id: string) =>
  ports.storage.answer({
    cardId: id, track: id.split('-')[0]!, localDay: '2026-09-27', timeZone: 'UTC', now: ports.clock.now(), verdict: 'pass', selfGraded: false, msTaken: 1, bundleVersion: 'v', difficulty: 3,
  });

interface Opts {
  active?: [string, Goal][];
  bundle?: Bundle;
  prepare?: (ports: FakePorts) => void;
}

async function open(path: string, { active = [['go', 'refresh'], ['linux', 'learn']], bundle = BUNDLE, prepare }: Opts = {}) {
  const ports = makePorts();
  ports.storage.completeOnboarding(active.map(([track, goal]) => ({ track, goal })));
  prepare?.(ports);
  setGuards({ storage: ports.storage, tracks: () => bundle.tracks, signedIn: async () => false });
  const trackBundle = vi.fn<AppCtx['trackBundle']>(async () => 'offline');
  // Offline: no manifest came, so no sizes.
  const ctx: AppCtx = {
    ports, bundle, content: { state: 'ready', pending: [] }, sizes: null, view: { updateRequired: false } as unknown as AppView, email: null,
    reloadContent: async () => {}, trackBundle, dots: null, setDots: () => {},
  };
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  const ui = (value: AppCtx) => (
    <AppContext.Provider value={value}>
      <RouterProvider router={router} />
    </AppContext.Provider>
  );
  const { rerender } = render(ui(ctx));
  await act(async () => {});
  return { ports, router, trackBundle, user: userEvent.setup(), load: (next: Bundle) => rerender(ui({ ...ctx, bundle: next })) };
}

const page = () => screen.getByTestId('screen-track-map');
const meta = () => screen.getByTestId('map-meta').textContent;
const outlineBox = () => document.querySelector<HTMLElement>('[data-anchor="outline"]')!;
const levels = () => [...page().querySelectorAll<HTMLElement>('[data-testid^="level-"]')];
const rowsIn = (el: HTMLElement) => [...el.querySelectorAll<HTMLElement>('[data-testid^="lesson-"]')];
const text = (el: Element | null) => el?.textContent ?? null;
/** What a sighted learner reads in the figure slot. */
const figure = (testid: string) => {
  const slot = screen.getByTestId(testid).querySelector('.lesson-figure')!;
  return text(slot.querySelector('[aria-hidden]') ?? slot);
};
const levelFigure = (level: string) => text(screen.getByTestId(`level-${level}`).querySelector('.level-figure'));

describe('TrackMap (016 US3)', () => {
  it('AC-14 shows the name, goal, XP, levels in order, their domains and their lessons by number', async () => {
    await open('/tracks/go', {
      prepare: (ports) => {
        ports.storage.setKv('xp_floor', JSON.stringify({ upTo: 0, byTrack: { go: 1904 } }));
        answer(ports, 'go-L2-1-1');
      },
    });
    expect(text(screen.getByRole('heading', { level: 1 }))).toBe('Go');
    expect(meta()).toBe('Refresh · 1,907 XP');
    expect(levels().map((l) => l.dataset.testid)).toEqual(['level-L1', 'level-L2', 'level-L3', 'level-L4', 'level-BR']);
    const l2 = screen.getByTestId('level-L2');
    expect(within(l2).getAllByRole('heading', { level: 3 }).map(text)).toEqual(['Data types', 'Concurrency']);
    expect(rowsIn(l2).map((r) => r.dataset.testid)).toEqual(['lesson-L2-1', 'lesson-L2-3', 'lesson-L2-2']);
    expect(text(screen.getByTestId('lesson-L2-1').querySelector('.lesson-title'))).toBe('Slices');
    expect(figure('lesson-L2-1')).toBe('1 / 3');
    // AC-24: a lesson without cards is not listed.
    expect(screen.queryByTestId('lesson-L3-2')).toBeNull();
    expect(page().textContent).not.toContain('%');
  });

  it("AC-15 a level's figure is the sum of its rows", async () => {
    await open('/tracks/go', { prepare: (ports) => ['go-L2-1-1', 'go-L2-1-3', 'go-L2-2-1'].forEach((id) => answer(ports, id)) });
    const figures = ['lesson-L2-1', 'lesson-L2-2'].map(figure);
    expect(figures).toEqual(['2 / 3', '1 / 1']);
    const sum = (i: number) => figures.reduce((n, f) => n + Number(f!.split(' / ')[i]), 0);
    expect(levelFigure('L2')).toBe(`${sum(0)} of ${sum(1)} met`);
  });

  it('AC-17 a click or Enter on a lesson row does nothing, and the row is no link or button', async () => {
    const { router, user } = await open('/tracks/go');
    const row = screen.getByTestId('lesson-L2-1');
    await user.click(row);
    await user.type(row, '{Enter}');
    expect(router.state.location.pathname).toBe('/tracks/go');
    expect(within(outlineBox()).queryAllByRole('button')).toEqual([]);
    expect(within(outlineBox()).queryAllByRole('link')).toEqual([]);
  });

  it('AC-18 a level below the goal is marked, with card counts and no figure', async () => {
    await open('/tracks/go', { prepare: (ports) => answer(ports, 'go-L1-1-1') });
    expect(levelFigure('L1')).toBe('Below your goal');
    expect(figure('lesson-L1-1')).toBe('2 cards');
  });

  it("AC-19 cards outside the goal's intent are not covered; a row with none covered shows its card count", async () => {
    await open('/tracks/go');
    expect(figure('lesson-L2-2')).toBe('0 / 1');
    expect(figure('lesson-L2-3')).toBe('1 card');
    expect(levelFigure('L2')).toBe('0 of 4 met');
  });

  it('AC-44 without an outline the rows show level and number under one unnamed domain', async () => {
    await open('/tracks/go', { bundle: { ...BUNDLE, lessons: undefined } });
    const l2 = screen.getByTestId('level-L2');
    expect(within(l2).queryAllByRole('heading', { level: 3 })).toEqual([]);
    expect(rowsIn(l2).map((r) => text(r.querySelector('.lesson-title')))).toEqual(['L2, lesson 1', 'L2, lesson 2', 'L2, lesson 3']);
  });

  it.each([
    ['unknown', '/tracks/nope', [['go', 'refresh']]],
    ['held as retired, though active here', '/tracks/cobol', [['go', 'refresh'], ['cobol', 'learn']]],
  ] as [string, string, [string, Goal][]][])('AC-23 a slug the manifest does not list (%s) redirects to /tracks', async (_name, path, active) => {
    const { router } = await open(path, { active });
    expect(router.state.location.pathname).toBe('/tracks');
    expect(screen.getByTestId('screen-track-catalogue')).toBeTruthy();
  });

  it('AC-40 without an active track it redirects to /onboarding', async () => {
    const { router } = await open('/tracks/go', { active: [] });
    expect(router.state.location.pathname).toBe('/onboarding');
  });

  it('AC-41 offline, an active track renders from the cache and the local store, with no notice', async () => {
    const { trackBundle } = await open('/tracks/go', { prepare: (ports) => answer(ports, 'go-L2-1-1') });
    expect(meta()).toBe('Refresh · 3 XP');
    expect(levelFigure('L2')).toBe('1 of 4 met');
    expect(page().querySelector('.notice')).toBeNull();
    expect(trackBundle).not.toHaveBeenCalled();
  });

  it('an active track without its cards says so, and fills in when they arrive', async () => {
    const { load } = await open('/tracks/go', { bundle: only('linux') });
    expect(text(screen.getByRole('heading', { level: 1 }))).toBe('Go');
    expect(meta()).toBe('Refresh · 0 XP');
    expect(text(outlineBox())).toBe('Cards on their way');
    expect(outlineBox().dataset.waiting).toBe('true');
    const box = outlineBox();
    load(BUNDLE);
    expect(outlineBox()).toBe(box);
    expect(levels()).toHaveLength(5);
    expect(outlineBox().dataset.waiting).toBeUndefined();
    expect(screen.queryByText('Cards on their way')).toBeNull();
  });

  it('a track that is not active shows its name and XP, without a goal', async () => {
    await open('/tracks/rust', { prepare: (ports) => ports.storage.setKv('xp_floor', JSON.stringify({ upTo: 0, byTrack: { rust: 88 } })) });
    expect(text(screen.getByRole('heading', { level: 1 }))).toBe('Rust');
    expect(meta()).toBe('88 XP');
    expect(text(outlineBox())).toBe('');
  });

  it('only the last lesson row carries the outline-end anchor', async () => {
    await open('/tracks/go');
    const ends = document.querySelectorAll<HTMLElement>('[data-anchor="outline-end"]');
    expect([...ends].map((e) => e.dataset.testid)).toEqual(['lesson-BR-1']);
  });

  it("opens at the top, and again on another track's page", async () => {
    const { router } = await open('/tracks/go');
    expect(scrollTo.mock.calls).toEqual([[0, 0]]);
    await act(() => router.navigate('/tracks/linux'));
    expect(text(screen.getByRole('heading', { level: 1 }))).toBe('Linux');
    expect(meta()).toBe('Learn · 0 XP');
    expect(scrollTo.mock.calls).toEqual([[0, 0], [0, 0]]);
  });

  it('Back opens /tracks', async () => {
    const { router, user } = await open('/tracks/go');
    await user.click(screen.getByTestId('map-back'));
    expect(router.state.location.pathname).toBe('/tracks');
  });
});
