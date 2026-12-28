// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import type { Bundle, Card, Goal, Verdict } from 'core';
import { describe, expect, it } from 'vitest';
import { useTrackMap, type TrackMapFlow } from '../src/flows/trackMap';
import { useTracks } from '../src/flows/tracks';
import { makePorts, type FakePorts } from './fakes';

const LISTED = ['go', 'rust', 'linux', 'sql'];

const card = (level: Card['level'], q: number): Card => ({
  id: `sql-${level}-01-q0${q}`, track: 'sql', level, lesson: 1, q, format: 'mcq', input: 'options', difficulty: 3,
  stem: [], options: [], answer: { key: 'A' }, why: [],
});
const [l1, l2a, l2b, l3] = [card('L1', 1), card('L2', 1), card('L2', 2), card('L3', 1)];

/** One track's own bundle, as `trackBundle(slug)` returns it. */
const fetched: Bundle = {
  version: 'test.1',
  tracks: ['sql'],
  lessons: (['L1', 'L2', 'L3'] as const).map((level) => ({ track: 'sql', level, lesson: 1, title: `${level} title`, domain: 'queries' })),
  cards: [l1, l2a, l2b, l3],
};
const bundle: Bundle = { ...fetched, tracks: LISTED };

function install(active: [string, Goal][]) {
  const ports = makePorts();
  ports.storage.completeOnboarding(active.map(([track, goal]) => ({ track, goal })));
  ports.storage.events = [];
  return ports;
}

const open = (ports: FakePorts) => renderHook(() => useTrackMap({ bundle, slug: 'sql', ports }));

const answer = (ports: FakePorts, c: Card, localDay: string, verdict: Verdict) =>
  ports.storage.answer({
    cardId: c.id, track: c.track, localDay, verdict, selfGraded: false, msTaken: 0, now: new Date(`${localDay}T10:00:00Z`),
    timeZone: 'UTC', bundleVersion: 'test.1', difficulty: c.difficulty,
  });

const figures = (flow: TrackMapFlow) => flow.levels.map((l) => [l.level, l.met, l.covered]);

describe('useTrackMap (016 US3)', () => {
  it('a first answer adds one met card, and a later wrong answer changes nothing (AC-16)', () => {
    const ports = install([['sql', 'refresh']]);
    const hook = open(ports);
    expect(figures(hook.result.current)).toEqual([['L1', 0, 0], ['L2', 0, 2], ['L3', 0, 1]]);

    answer(ports, l2a, '2026-09-27', 'pass');
    hook.rerender();
    expect(figures(hook.result.current)).toEqual([['L1', 0, 0], ['L2', 1, 2], ['L3', 0, 1]]);
    expect(hook.result.current.levels[1]!.domains[0]!.lessons[0]).toMatchObject({ met: 1, covered: 2 });

    answer(ports, l2a, '2026-09-28', 'fail');
    hook.rerender();
    expect(figures(hook.result.current)).toEqual([['L1', 0, 0], ['L2', 1, 2], ['L3', 0, 1]]);
    expect(hook.result.current.levels[1]!.domains[0]!.lessons[0]).toMatchObject({ met: 1, covered: 2 });
  });

  it('follows a goal changed on the Tracks screen, with the same XP (AC-20)', () => {
    const ports = install([['sql', 'refresh']]);
    answer(ports, l1, '2026-09-27', 'pass');
    answer(ports, l2a, '2026-09-27', 'fail');
    const before = open(ports);
    expect(before.result.current).toMatchObject({ goal: 'refresh', xp: 4 });
    expect(figures(before.result.current)).toEqual([['L1', 0, 0], ['L2', 1, 2], ['L3', 0, 1]]);
    before.unmount();

    const tracks = renderHook(() => useTracks({ bundleTracks: LISTED, ports }));
    act(() => tracks.result.current.changeGoal('sql', 'learn'));

    const after = open(ports);
    expect(after.result.current).toMatchObject({ goal: 'learn', xp: 4 });
    expect(figures(after.result.current)).toEqual([['L1', 1, 1], ['L2', 1, 2], ['L3', 0, 1]]);
  });

  it('adds on the first pick, changes the goal on the next, and closes the slot on the next visit (AC-50)', () => {
    const ports = install([['go', 'learn']]);
    // Answered while the track was active before; its XP and met cards stay (AC-32).
    answer(ports, l1, '2026-09-26', 'pass');
    ports.storage.saveSession('2026-09-27', ['go-L1-01-q01'], 'UTC');
    ports.storage.events = [];
    const session = ports.storage.getSession('2026-09-27');

    const hook = open(ports);
    expect(hook.result.current).toMatchObject({ goal: null, xp: 3, active: 1, atCap: false, slotOpen: true });
    expect(figures(hook.result.current)).toEqual([['L1', 0, 0], ['L2', 0, 0], ['L3', 0, 0]]);

    act(() => hook.result.current.pick('learn'));
    expect(ports.storage.events).toEqual(['addTrack sql learn']);
    expect(hook.result.current).toMatchObject({ goal: 'learn', xp: 3, active: 2, slotOpen: true });
    expect(figures(hook.result.current)).toEqual([['L1', 1, 1], ['L2', 0, 2], ['L3', 0, 1]]);

    act(() => hook.result.current.pick('learn'));
    expect(ports.storage.events).toEqual(['addTrack sql learn']);

    act(() => hook.result.current.pick('polish'));
    expect(ports.storage.events).toEqual(['addTrack sql learn', 'setGoal sql polish']);
    expect(hook.result.current).toMatchObject({ goal: 'polish', xp: 3, active: 2, slotOpen: true });
    expect(figures(hook.result.current)).toEqual([['L1', 0, 0], ['L2', 0, 0], ['L3', 0, 1]]);
    expect(ports.storage.getSession('2026-09-27')).toEqual(session);
    hook.unmount();

    expect(open(ports).result.current).toMatchObject({ goal: 'polish', slotOpen: false });
  });

  it('keeps the cap when it draws from a fetched bundle', () => {
    const ports = install([['go', 'learn'], ['rust', 'learn'], ['linux', 'learn']]);
    const hook = open(ports);
    expect(hook.result.current).toMatchObject({ goal: null, xp: 0, active: 3, atCap: true, slotOpen: true });
    act(() => hook.result.current.pick('learn'));
    expect(ports.storage.events).toEqual([]);
    expect(hook.result.current.goal).toBeNull();
  });

  it('keeps the slot open after a third track is added', () => {
    const ports = install([['go', 'learn'], ['rust', 'learn']]);
    const hook = open(ports);
    act(() => hook.result.current.pick('refresh'));
    expect(hook.result.current).toMatchObject({ goal: 'refresh', active: 3, atCap: true, slotOpen: true });
    act(() => hook.result.current.pick('learn'));
    expect(ports.storage.events).toEqual(['addTrack sql refresh', 'setGoal sql learn']);
  });
});
