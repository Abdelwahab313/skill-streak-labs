import { act, cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { RouterProvider, createMemoryRouter } from 'react-router';
import type { AppView } from 'app';
import type { Bundle, Card, Goal } from 'core';
import { makePorts, type FakePorts } from '../../../../packages/app/test/fakes';
import { App } from '../../src/app/App';
import { AppContext, type AppCtx } from '../../src/app/context';
import { t } from '../../src/app/copy';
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

const LISTED = ['go', 'linux', 'rust', 'sql'];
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
/** What `trackBundle('rust')` brings: its own `tracks` names rust alone. */
const RUST: Bundle = {
  version: 'v',
  tracks: ['rust'],
  lessons: [lesson('rust', 'L1', 1, 'Cargo', 'basics'), lesson('rust', 'L2', 1, 'Borrowing', 'ownership')],
  cards: [card('rust', 'L1', 1, 1), card('rust', 'L2', 1, 1), card('rust', 'L2', 1, 2), card('rust', 'L2', 1, 3, ['learn'])],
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
  trackBundle?: AppCtx['trackBundle'];
}

async function open(path: string, { active = [['go', 'refresh'], ['linux', 'learn']], bundle = BUNDLE, prepare, trackBundle: answers = async () => 'offline' }: Opts = {}) {
  const ports = makePorts();
  ports.storage.completeOnboarding(active.map(([track, goal]) => ({ track, goal })));
  prepare?.(ports);
  setGuards({ storage: ports.storage, tracks: () => bundle.tracks, signedIn: async () => false });
  const trackBundle = vi.fn(answers);
  const reloadContent = vi.fn(async () => {});
  // Offline: no manifest came, so no sizes.
  const ctx: AppCtx = {
    ports, bundle, content: { state: 'ready', pending: [] }, sizes: null, view: { updateRequired: false } as unknown as AppView, email: null,
    reloadContent, trackBundle, dots: null, setDots: () => {},
  };
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  const ui = (value: AppCtx) => (
    <AppContext.Provider value={value}>
      <RouterProvider router={router} />
    </AppContext.Provider>
  );
  const { rerender } = render(ui(ctx));
  await act(async () => {});
  return { ports, router, trackBundle, reloadContent, user: userEvent.setup(), load: (next: Bundle) => rerender(ui({ ...ctx, bundle: next })) };
}

const page = () => screen.getByTestId('screen-track-map');
const meta = () => screen.getByTestId('map-meta').textContent;
const progress = () => screen.getByTestId('map-progress');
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

  it.each([
    ['learn', ['go-L1-1-1', 'go-L2-2-2'], '2 of 11 met'],
    ['refresh', ['go-L1-1-1', 'go-L2-1-1', 'go-L2-2-2'], '1 of 7 met'],
    ['polish', ['go-L2-1-1', 'go-L3-1-1', 'go-BR-1-1'], '2 of 3 met'],
  ] as [Goal, string[], string][])("AC-14 the track's Progress sums the levels not below the goal (%s)", async (goal, met, want) => {
    await open('/tracks/go', { active: [['go', goal]], prepare: (ports) => met.forEach((id) => answer(ports, id)) });
    expect(text(progress())).toBe(want);
    const shown = levels().map((l) => /^(\d+) of (\d+) met$/.exec(text(l.querySelector('.level-figure')) ?? '')).filter((m) => m !== null);
    const sum = (i: number) => shown.reduce((n, m) => n + Number(m[i]), 0);
    expect(want).toBe(`${sum(1)} of ${sum(2)} met`);
    expect(progress().querySelector('.progress-line')).not.toBeNull();
    expect(screen.getByTestId('map-meta').compareDocumentPosition(progress()) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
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
    expect(progress().childElementCount).toBe(0);
    expect(outlineBox().dataset.waiting).toBe('true');
    const box = outlineBox();
    load(BUNDLE);
    expect(outlineBox()).toBe(box);
    expect(levels()).toHaveLength(5);
    expect(outlineBox().dataset.waiting).toBeUndefined();
    expect(screen.queryByText('Cards on their way')).toBeNull();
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

const slot = () => screen.queryByTestId('goal-slot');
const checked = () => within(slot()!).getAllByRole('radio').filter((r) => r.getAttribute('aria-checked') === 'true').map((r) => r.dataset.testid);
const slotTitle = () => text(within(slot()!).getByRole('heading', { level: 2 }));
const writes = (ports: FakePorts) => ports.storage.events.filter((e) => /^(addTrack|setGoal|removeTrack|saveSession)/.test(e));
const rust = async () => RUST;
const THREE: [string, Goal][] = [['go', 'refresh'], ['linux', 'learn'], ['sql', 'polish']];

describe('TrackMap of an un-added track (016 US5)', () => {
  it('AC-29 shows the outline with card counts, the XP and the goal choice, nothing preselected', async () => {
    const { trackBundle } = await open('/tracks/rust', {
      trackBundle: rust,
      prepare: (ports) => ports.storage.setKv('xp_floor', JSON.stringify({ upTo: 0, byTrack: { rust: 88 } })),
    });
    expect(trackBundle).toHaveBeenCalledExactlyOnceWith('rust');
    expect(meta()).toBe('88 XP');
    expect(levels().map((l) => l.dataset.testid)).toEqual(['level-L1', 'level-L2']);
    expect(figure('lesson-L2-1')).toBe('3 cards');
    expect(levelFigure('L2')).toBeNull();
    expect(slotTitle()).toBe(t('map.addTitle'));
    expect(within(slot()!).getAllByRole('radio')).toHaveLength(3);
    expect(checked()).toEqual([]);
    expect(text(screen.getByTestId('map-note'))).toBe(t('tracks.note'));
    expect(slot()!.compareDocumentPosition(outlineBox()) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('AC-30 a goal picked adds the track once, shows its figures at once and leaves today alone', async () => {
    const { ports, user, reloadContent } = await open('/tracks/rust', {
      trackBundle: rust,
      prepare: (p) => p.storage.saveSession('2026-09-27', ['go-L2-1-1', 'linux-L1-1-1'], 'UTC'),
    });
    const today = ports.storage.getSession('2026-09-27');
    const before = writes(ports);
    const note = screen.getByTestId('map-note');
    expect(note.getAttribute('role')).toBe('status');
    expect(reloadContent).not.toHaveBeenCalled();
    await user.click(screen.getByTestId('goal-refresh'));

    expect(writes(ports)).toEqual([...before, 'addTrack rust refresh']);
    expect(reloadContent).toHaveBeenCalledTimes(1);
    expect(meta()).toBe('Refresh · 0 XP');
    expect(levelFigure('L1')).toBe('Below your goal');
    expect(levelFigure('L2')).toBe('0 of 2 met');
    expect(checked()).toEqual(['goal-refresh']);
    expect(slotTitle()).toBe(t('map.goalTitle'));
    expect(screen.getByTestId('map-note')).toBe(note);
    expect(text(note)).toBe(t('map.added'));
    expect(document.activeElement).toBe(screen.getByTestId('goal-refresh'));
    expect(ports.storage.getSession('2026-09-27')).toEqual(today);
  });

  it('the track Progress slot is empty until the add, then fills in place above the goal slot', async () => {
    const { user } = await open('/tracks/rust', { trackBundle: rust });
    const box = progress();
    expect(box.childElementCount).toBe(0);
    expect(box.compareDocumentPosition(slot()!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    await user.click(screen.getByTestId('goal-refresh'));
    expect(progress()).toBe(box);
    expect(text(box)).toBe('0 of 2 met');
  });

  it('AC-50 another pick changes the goal, adds nothing again, and the slot is gone on the next visit', async () => {
    const { ports, router, user, reloadContent } = await open('/tracks/rust', { trackBundle: rust });
    const before = writes(ports);
    await user.click(screen.getByTestId('goal-refresh'));
    await user.click(screen.getByTestId('goal-learn'));
    expect(writes(ports)).toEqual([...before, 'addTrack rust refresh', 'setGoal rust learn']);
    expect(reloadContent).toHaveBeenCalledTimes(1);
    expect(meta()).toBe('Learn · 0 XP');
    expect(levelFigure('L2')).toBe('0 of 3 met');
    expect(checked()).toEqual(['goal-learn']);
    expect(text(screen.getByTestId('map-note'))).toBe(t('map.added'));

    await act(() => router.navigate('/tracks'));
    await act(() => router.navigate('/tracks/rust'));
    expect(meta()).toBe('Learn · 0 XP');
    expect(slot()).toBeNull();
  });

  it('the slot stays after a third track is added, without the cap message', async () => {
    const { ports, user } = await open('/tracks/rust', { trackBundle: rust });
    await user.click(screen.getByTestId('goal-polish'));
    expect(ports.storage.getActiveTracks()).toHaveLength(3);
    expect(checked()).toEqual(['goal-polish']);
    expect(screen.queryByTestId('map-cap')).toBeNull();
  });

  it('AC-31 with 3 active tracks it shows the cap message, no goal choice, and the way to Tracks', async () => {
    const { router, user } = await open('/tracks/rust', { active: THREE, trackBundle: rust });
    expect(text(screen.getByTestId('map-cap'))).toBe(t('tracks.cap', { n: 3, max: 3 }));
    expect(slot()).toBeNull();
    expect(screen.queryAllByRole('radio')).toEqual([]);
    expect(figure('lesson-L2-1')).toBe('3 cards');
    await user.click(screen.getByTestId('map-change-tracks'));
    expect(router.state.location.pathname).toBe('/profile/tracks');
  });

  it('AC-32 a removed track added again shows its earlier met cards and XP', async () => {
    const { user } = await open('/tracks/rust', {
      active: [['go', 'refresh'], ['rust', 'refresh']],
      trackBundle: rust,
      prepare: (ports) => {
        answer(ports, 'rust-L2-1-1');
        ports.storage.removeTrack('rust');
      },
    });
    expect(meta()).toBe('3 XP');
    await user.click(screen.getByTestId('goal-refresh'));
    expect(meta()).toBe('Refresh · 3 XP');
    expect(levelFigure('L2')).toBe('1 of 2 met');
  });

  it('while the bundle loads, the name, XP and goal slot show, and a goal can be picked', async () => {
    let arrive!: (b: Bundle) => void;
    const { ports, user } = await open('/tracks/rust', { trackBundle: () => new Promise((resolve) => (arrive = resolve)) });
    expect(text(screen.getByRole('heading', { level: 1 }))).toBe('Rust');
    expect(meta()).toBe('0 XP');
    expect(text(outlineBox())).toBe('Getting Rust ready');
    expect(outlineBox().dataset.waiting).toBe('true');
    await user.click(screen.getByTestId('goal-learn'));
    expect(ports.storage.events).toContain('addTrack rust learn');
    expect(text(outlineBox())).toBe('Getting Rust ready');
    await act(async () => arrive(RUST));
    expect(levelFigure('L2')).toBe('0 of 3 met');
    expect(outlineBox().dataset.waiting).toBeUndefined();
  });

  it('AC-43 offline without a cached bundle it says so; Try again and coming back online fetch again', async () => {
    const answers: Awaited<ReturnType<AppCtx['trackBundle']>>[] = ['offline', 'offline', RUST];
    const { ports, trackBundle, user } = await open('/tracks/rust', { trackBundle: async () => answers.shift()! });
    const notice = () => screen.queryByTestId('map-offline');
    expect(text(notice())).toContain(t('map.offline'));
    expect(text(notice())).toContain(t('map.offlineSub'));
    expect(notice()!.dataset.tone).toBe('plain');
    expect(slot()).not.toBeNull();
    await user.click(screen.getByTestId('map-retry'));
    expect(trackBundle).toHaveBeenCalledTimes(2);
    expect(notice()).not.toBeNull();
    await act(async () => ports.network.fireReachable());
    expect(trackBundle).toHaveBeenCalledTimes(3);
    expect(notice()).toBeNull();
    expect(levels()).toHaveLength(2);
    await act(async () => ports.network.fireReachable());
    expect(trackBundle).toHaveBeenCalledTimes(3);
  });

  it('012 T062 after Try again focus stays on the outline: loading, a second failure, the levels', async () => {
    const arrive: ((b: Bundle | 'offline') => void)[] = [];
    const { user } = await open('/tracks/rust', { trackBundle: () => new Promise((resolve) => arrive.push(resolve)) });
    await act(async () => arrive[0]!('offline'));
    screen.getByTestId('map-retry').focus();
    await user.keyboard('{Enter}');
    expect(text(outlineBox())).toBe('Getting Rust ready');
    expect(document.activeElement).toBe(outlineBox());
    await act(async () => arrive[1]!('offline'));
    expect(document.activeElement).toBe(outlineBox());
    await user.tab();
    expect(document.activeElement).toBe(screen.getByTestId('map-retry'));
    await user.keyboard('{Enter}');
    await act(async () => arrive[2]!(RUST));
    expect(levels()).toHaveLength(2);
    expect(document.activeElement).toBe(outlineBox());
  });

  it('012 T062 an automatic retry leaves focus where it is, and the loading line is a status', async () => {
    const answers = [Promise.resolve('offline' as const), new Promise<Bundle>(() => {})];
    const { ports, trackBundle } = await open('/tracks/rust', { trackBundle: () => answers.shift()! });
    screen.getByTestId('map-back').focus();
    await act(async () => ports.network.fireReachable());
    expect(trackBundle).toHaveBeenCalledTimes(2);
    expect(document.activeElement).toBe(screen.getByTestId('map-back'));
    expect(text(within(outlineBox()).getByRole('status'))).toBe('Getting Rust ready');
  });

  it('added offline, it fills in when the content reload brings the cards', async () => {
    const { user, load } = await open('/tracks/rust');
    await user.click(screen.getByTestId('goal-refresh'));
    expect(screen.getByTestId('map-offline')).toBeTruthy();
    load({ ...BUNDLE, lessons: [...BUNDLE.lessons!, ...RUST.lessons!], cards: [...BUNDLE.cards, ...RUST.cards] });
    expect(screen.queryByTestId('map-offline')).toBeNull();
    expect(levelFigure('L2')).toBe('0 of 2 met');
    expect(slotTitle()).toBe(t('map.goalTitle'));
  });

  it('a track gone from the bank redirects to /tracks', async () => {
    const { router } = await open('/tracks/rust', { trackBundle: async () => 'gone' });
    expect(router.state.location.pathname).toBe('/tracks');
  });

  it('a gone answer after the learner has left does not pull them back to /tracks', async () => {
    let arrive!: (r: 'gone') => void;
    const { router } = await open('/tracks/rust', { trackBundle: () => new Promise((resolve) => (arrive = resolve)) });
    await act(() => router.navigate('/profile/tracks'));
    await act(async () => arrive('gone'));
    expect(router.state.location.pathname).toBe('/profile/tracks');
  });

  it("from an active track's page to an un-added one's, the slot shows", async () => {
    const { router } = await open('/tracks/go', { trackBundle: rust });
    expect(slot()).toBeNull();
    await act(() => router.navigate('/tracks/rust'));
    expect(slot()).not.toBeNull();
    expect(levels()).toHaveLength(2);
  });

  it("FR-004 in the app, opening the page and adding the track leave today's session as built", async () => {
    window.history.replaceState(null, '', '/tracks/rust');
    const ports = makePorts();
    ports.storage.completeOnboarding([{ track: 'go', goal: 'refresh' }]);
    const loaded = { bundle: only('go'), content: { state: 'ready' as const, pending: [] }, sizes: { go: 10, linux: 1, rust: 4, sql: 0 } };
    const loadContent = vi.fn(async () => ({ ...loaded, bundle: { ...loaded.bundle, cards: [...loaded.bundle.cards, ...RUST.cards] } }));
    render(<App boot={{ ports, ...loaded, version: '1.0.0', keepWhich: null, loadContent, loadTrack: rust }} />);
    await screen.findByTestId('level-L2');
    const built = [...ports.storage.sessions.values()].map((s) => s.cardIds);
    expect(built).toHaveLength(1);
    expect(built[0]!.length).toBeGreaterThan(0);
    expect(built[0]!.every((id) => id.startsWith('go-'))).toBe(true);
    expect(loadContent).not.toHaveBeenCalled();
    await userEvent.setup().click(screen.getByTestId('goal-learn'));
    expect(loadContent).toHaveBeenCalledTimes(1);
    expect(levelFigure('L2')).toBe('0 of 3 met');
    expect([...ports.storage.sessions.values()].map((s) => s.cardIds)).toEqual(built);
    window.history.replaceState(null, '', '/');
  });
});
