import { describe, expect, it } from 'vitest';
import {
  type Bundle,
  type Card,
  type Goal,
  type Lesson,
  type OutlineLevel,
  belowGoal,
  covers,
  outline,
} from '../src/index';

function card(track: string, level: Card['level'], lesson: number, q: number, intent?: Goal[]): Card {
  return {
    id: `${track}-${level}-0${lesson}-q0${q}`,
    track,
    level,
    lesson,
    q,
    format: 'mcq',
    input: 'options',
    ...(intent ? { intent } : {}),
    stem: [],
    answer: { key: 'A' },
    why: [],
  };
}

const lesson = (track: string, level: Card['level'], n: number, title: string, domain: string): Lesson => ({
  track,
  level,
  lesson: n,
  title,
  domain,
});

// Listed out of order; L2 lesson 4 has no card, and x's card names k in `also`.
const fixture: Bundle = {
  version: 'test',
  tracks: ['k', 'x'],
  lessons: [
    lesson('k', 'L3', 1, 'Policies', 'security'),
    lesson('k', 'L2', 4, 'Quotas', 'capacity'),
    lesson('k', 'L2', 3, 'Snapshots', 'storage'),
    lesson('k', 'L2', 2, 'Services', 'networking'),
    lesson('k', 'L2', 1, 'Volumes', 'storage'),
    lesson('k', 'L1', 1, 'Pods', 'workloads'),
    lesson('x', 'L2', 1, 'Elsewhere', 'other'),
  ],
  cards: [
    card('k', 'L3', 1, 1),
    card('k', 'L3', 1, 2, ['polish']),
    card('k', 'L2', 3, 1, ['learn', 'refresh']),
    card('k', 'L2', 2, 1, ['learn']),
    card('k', 'L2', 1, 1),
    card('k', 'L2', 1, 2, ['learn']),
    card('k', 'L1', 1, 1),
    card('k', 'L1', 1, 2),
    { ...card('x', 'L2', 1, 1), also: ['k'] } as Card,
  ],
};

const met = new Set(['k-L1-01-q01', 'k-L2-01-q01', 'k-L2-01-q02', 'k-L3-01-q02', 'x-L2-01-q01']);
const GOALS: Goal[] = ['learn', 'refresh', 'polish'];

const figures = (levels: OutlineLevel[]) => levels.map((l) => [l.level, l.below, l.met, l.covered]);
const rows = (level: OutlineLevel) => level.domains.flatMap((d) => d.lessons);
const row = (levels: OutlineLevel[], level: Card['level'], n: number) =>
  rows(levels.find((l) => l.level === level)!).find((r) => r.lesson === n)!;
const sum = (items: { met: number; covered: number }[]) =>
  items.reduce((s, i) => ({ met: s.met + i.met, covered: s.covered + i.covered }), { met: 0, covered: 0 });

describe('covers and belowGoal', () => {
  it.each([
    ['learn', ['L1', 'L2', 'L3', 'L4', 'BR'], []],
    ['refresh', ['L2', 'L3', 'L4', 'BR'], ['L1']],
    ['polish', ['L3', 'L4', 'BR'], ['L1', 'L2']],
  ] as [Goal, Card['level'][], Card['level'][]][])('%s starts at its own level', (goal, inside, below) => {
    for (const level of inside) {
      expect(belowGoal(level, goal)).toBe(false);
      expect(covers(card('k', level, 1, 1), goal)).toBe(true);
    }
    for (const level of below) {
      expect(belowGoal(level, goal)).toBe(true);
      expect(covers(card('k', level, 1, 1), goal)).toBe(false);
    }
  });

  it('leaves out a card whose intent excludes the goal', () => {
    expect(covers(card('k', 'L3', 1, 1, ['learn', 'polish']), 'refresh')).toBe(false);
    expect(covers(card('k', 'L3', 1, 1, ['learn', 'polish']), 'polish')).toBe(true);
  });
});

describe('outline', () => {
  it('orders levels, domains by lowest lesson and lessons by number, and omits a lesson with no card (AC-24)', () => {
    const shape = outline(fixture, 'k', 'learn', met).map((l) => [
      l.level,
      l.domains.map((d) => [d.domain, d.lessons.map((r) => r.title)]),
    ]);
    expect(shape).toEqual([
      ['L1', [['workloads', ['Pods']]]],
      ['L2', [['storage', ['Volumes', 'Snapshots']], ['networking', ['Services']]]],
      ['L3', [['security', ['Policies']]]],
    ]);
  });

  it('orders all five levels L1, L2, L3, L4, BR', () => {
    const cards = (['BR', 'L3', 'L1', 'L4', 'L2'] as const).map((level) => card('k', level, 1, 1));
    const levels = outline({ version: 'test', tracks: ['k'], cards }, 'k', 'learn', met);
    expect(levels.map((l) => l.level)).toEqual(['L1', 'L2', 'L3', 'L4', 'BR']);
  });

  it.each([
    ['learn', [['L1', false, 1, 2], ['L2', false, 2, 4], ['L3', false, 0, 1]], { met: 3, covered: 7 }],
    ['refresh', [['L1', true, 0, 0], ['L2', false, 1, 2], ['L3', false, 0, 1]], { met: 1, covered: 3 }],
    ['polish', [['L1', true, 0, 0], ['L2', true, 0, 0], ['L3', false, 1, 2]], { met: 1, covered: 2 }],
  ] as [Goal, unknown[], { met: number; covered: number }][])(
    '%s: level figures, and Progress over the levels not below the goal',
    (goal, expected, progress) => {
      const levels = outline(fixture, 'k', goal, met);
      expect(figures(levels)).toEqual(expected);
      expect(sum(levels.filter((l) => !l.below))).toEqual(progress);
    },
  );

  it.each(GOALS)('%s: a level figure is the sum of its rows (AC-15)', (goal) => {
    for (const level of outline(fixture, 'k', goal, met)) {
      expect({ met: level.met, covered: level.covered }).toEqual(sum(rows(level)));
    }
  });

  it.each(GOALS)('%s: a level below the goal keeps card counts and no figures (AC-18)', (goal) => {
    const levels = outline(fixture, 'k', goal, met);
    for (const level of levels) expect(level.below).toBe(belowGoal(level.level, goal));
    for (const level of levels.filter((l) => l.below)) {
      expect(sum(rows(level))).toEqual({ met: 0, covered: 0 });
      expect(rows(level).every((r) => r.cards > 0)).toBe(true);
    }
  });

  it.each([
    ['learn', { cards: 2, covered: 2, met: 2 }, { cards: 1, covered: 1, met: 0 }],
    ['refresh', { cards: 2, covered: 1, met: 1 }, { cards: 1, covered: 0, met: 0 }],
    ['polish', { cards: 2, covered: 0, met: 0 }, { cards: 1, covered: 0, met: 0 }],
  ] as const)('%s: cards whose intent excludes the goal leave the covered and met counts (AC-19)', (goal, one, two) => {
    const levels = outline(fixture, 'k', goal, met);
    expect(row(levels, 'L2', 1)).toMatchObject(one);
    expect(row(levels, 'L2', 2)).toMatchObject(two);
  });

  it('polish: a covered level still leaves out a card whose intent excludes the goal (AC-19)', () => {
    const excluded = card('k', 'L3', 2, 1, ['learn', 'refresh']);
    expect(covers(excluded, 'polish')).toBe(false);
    const grown: Bundle = {
      ...fixture,
      lessons: [...fixture.lessons!, lesson('k', 'L3', 2, 'Admission', 'security')],
      cards: [...fixture.cards, excluded],
    };
    const levels = outline(grown, 'k', 'polish', new Set([excluded.id]));
    expect(levels.find((l) => l.level === 'L3')!.below).toBe(false);
    expect(row(levels, 'L3', 2)).toMatchObject({ cards: 1, covered: 0, met: 0 });
  });

  it.each(GOALS)('%s: a published card raises covered only (AC-21)', (goal) => {
    const before = outline(fixture, 'k', goal, met);
    const grown = { ...fixture, cards: [...fixture.cards, card('k', 'L3', 1, 3)] };
    const after = outline(grown, 'k', goal, met);
    const [was, now] = [row(before, 'L3', 1), row(after, 'L3', 1)];
    expect(now).toEqual({ ...was, cards: was.cards + 1, covered: was.covered + 1 });
    expect(sum(after)).toEqual({ met: sum(before).met, covered: sum(before).covered + 1 });
  });

  it.each([
    ['learn', 'k-L1-01-q01', 'L1'],
    ['refresh', 'k-L2-01-q01', 'L2'],
    ['polish', 'k-L3-01-q02', 'L3'],
  ] as const)('%s: a retired met card leaves both counts (AC-22)', (goal, id, level) => {
    const before = outline(fixture, 'k', goal, met);
    const after = outline({ ...fixture, cards: fixture.cards.filter((c) => c.id !== id) }, 'k', goal, met);
    const [was, now] = [row(before, level, 1), row(after, level, 1)];
    expect(now).toEqual({ ...was, cards: was.cards - 1, covered: was.covered - 1, met: was.met - 1 });
    expect(sum(after)).toEqual({ met: sum(before).met - 1, covered: sum(before).covered - 1 });
  });

  it.each(GOALS)('%s: without lessons for the track, rows come from the cards under one unnamed domain (AC-44)', (goal) => {
    const named = outline(fixture, 'k', goal, met);
    for (const lessons of [undefined, fixture.lessons!.filter((l) => l.track !== 'k')]) {
      const bare = outline({ ...fixture, lessons }, 'k', goal, met);
      expect(figures(bare)).toEqual(figures(named));
      expect(bare.map((l) => l.domains.map((d) => d.domain))).toEqual([[''], [''], ['']]);
      expect(rows(bare[1]!).map((r) => [r.level, r.lesson, r.title])).toEqual([
        ['L2', 1, null],
        ['L2', 2, null],
        ['L2', 3, null],
      ]);
    }
  });

  it('shows card counts only when the track is not added', () => {
    const levels = outline(fixture, 'k', null, met);
    expect(figures(levels)).toEqual([['L1', false, 0, 0], ['L2', false, 0, 0], ['L3', false, 0, 0]]);
    expect(levels.flatMap(rows).map((r) => [r.cards, r.covered, r.met])).toEqual([
      [2, 0, 0],
      [2, 0, 0],
      [1, 0, 0],
      [1, 0, 0],
      [2, 0, 0],
    ]);
  });
});
