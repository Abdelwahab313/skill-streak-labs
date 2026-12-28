import { describe, expect, it } from 'vitest';
import {
  type Bundle,
  type Card,
  type Goal,
  type Lesson,
  type OutlineLevel,
  answerXp,
  belowGoal,
  covers,
  dayXp,
  grade,
  outline,
  settleXp,
  totalXp,
  trackXp,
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

describe('XP', () => {
  const difficulties = [1, 2, 3, 4, 5];

  it.each(difficulties)('a right answer of difficulty %i adds it to the track and the total (AC-01)', (d) => {
    const before = [{ id: 1, track: 'k', xp: 3 }];
    const answer = answerXp('pass', d);
    expect(answer).toEqual({ xp: d, held: false });
    const byTrack = trackXp([...before, { id: 2, track: 'k', xp: answer.xp }]);
    expect(byTrack).toEqual({ k: 3 + d });
    expect(totalXp(byTrack)).toBe(3 + d);
  });

  it("a wrong answer earns 1 at any difficulty, a reveal's own fail included (AC-02)", () => {
    const reveal: Card = { ...card('k', 'L1', 1, 1), input: 'reveal' };
    for (const d of [...difficulties, undefined]) {
      expect(answerXp('fail', d)).toEqual({ xp: 1, held: false });
      expect(answerXp(grade(reveal, 'fail'), d)).toEqual({ xp: 1, held: false });
    }
    const byTrack = trackXp([{ id: 1, track: 'k', xp: 1 }]);
    expect(byTrack).toEqual({ k: 1 });
    expect(totalXp(byTrack)).toBe(1);
  });

  it("a cross-listed card's XP goes to its home track only (AC-04)", () => {
    const crossListed = fixture.cards.find((c) => c.track === 'x')!;
    const rows = [{ id: 1, track: 'k', xp: 2 }];
    const after = trackXp([...rows, { id: 2, track: crossListed.track, xp: answerXp('pass', 4).xp }]);
    expect(after).toEqual({ k: 2, x: 4 });
  });

  // What an install does on a content load: held rows settle against the new bundle.
  type Row = { id: number; track: string; cardId: string; xp: number; held: boolean };
  const load = (rows: Row[], bundle: Bundle): Row[] =>
    rows.map((r) => {
      if (!r.held) return r;
      const published = bundle.cards.find((c) => c.id === r.cardId);
      const xp = settleXp(r.xp, published?.difficulty, published === undefined);
      return xp === null ? r : { ...r, xp, held: false };
    });
  const answered = (id: number, c: Card): Row => ({
    id,
    track: c.track,
    cardId: c.id,
    ...answerXp('pass', c.difficulty),
  });
  const rated = { ...card('k', 'L1', 1, 1), difficulty: 4 };
  const unrated = card('k', 'L1', 1, 2);
  const published = (...cards: Card[]): Bundle => ({ version: 'test', tracks: ['k'], cards });

  it('a lowered or retired card keeps the XP already counted, and a new answer uses the new difficulty (AC-05)', () => {
    const rows = [answered(1, rated)];
    const lowered = { ...rated, difficulty: 2 };
    expect(trackXp(load(rows, published(lowered)))).toEqual({ k: 4 });
    expect(trackXp(load(rows, published()))).toEqual({ k: 4 });
    expect(trackXp([...load(rows, published(lowered)), answered(2, lowered)])).toEqual({ k: 6 });
  });

  it('a publish that adds a card leaves track XP and the total exactly equal (AC-21)', () => {
    const rows = [answered(1, rated), answered(2, unrated)];
    const old = published(rated, unrated);
    const grown = published(rated, unrated, { ...card('k', 'L1', 1, 3), difficulty: 5 });
    const covered = (b: Bundle) => sum(outline(b, 'k', 'learn', new Set())).covered;
    expect(covered(grown)).toBe(covered(old) + 1);
    const [before, after] = [trackXp(load(rows, old)), trackXp(load(rows, grown))];
    expect(before).toEqual({ k: 4 });
    expect(after).toEqual(before);
    expect(totalXp(after)).toBe(totalXp(before));
  });

  it('Practice raises the total and no track; the total sums every track given (AC-08)', () => {
    const byTrack = trackXp([
      { id: 1, track: 'k', xp: 5 },
      { id: 2, track: 'removed', xp: 3 },
      { id: 3, track: 'retired', xp: 1 },
    ]);
    expect(totalXp(byTrack)).toBe(9);
    expect(totalXp(byTrack, 7)).toBe(16);
    expect(byTrack).toEqual({ k: 5, removed: 3, retired: 1 });
    expect(totalXp({})).toBe(0);
  });

  it('holds a right answer until its difficulty arrives (AC-45)', () => {
    expect(answerXp('fail')).toEqual({ xp: 1, held: false });
    expect(answerXp('pass')).toEqual({ xp: 0, held: true });
    expect(settleXp(0, undefined, false)).toBeNull();
    expect(settleXp(0, 3, false)).toBe(3);
    expect(settleXp(0, undefined, true)).toBe(1);
  });

  it('an overruled answer keeps its 1 while held, and never settles lower (AC-45)', () => {
    expect(settleXp(1, undefined, false)).toBeNull();
    expect(settleXp(1, 4, false)).toBe(4);
    expect(settleXp(1, 1, false)).toBe(1);
    expect(settleXp(1, undefined, true)).toBe(1);
    expect(settleXp(3, 2, false)).toBe(3);
    expect(settleXp(3, 2, true)).toBe(3);
  });

  it('a floor holds the rows it covers, and a later answer adds its full XP', () => {
    const floor = { upTo: 2, byTrack: { k: 9, gone: 4 } };
    const rows = [
      { id: 1, track: 'k', xp: 2 },
      { id: 2, track: 'k', xp: 3 },
    ];
    expect(trackXp(rows, floor)).toEqual({ k: 9, gone: 4 });
    const later = trackXp([...rows, { id: 3, track: 'k', xp: 5 }, { id: 4, track: 'new', xp: 1 }], floor);
    expect(later).toEqual({ k: 14, gone: 4, new: 1 });
    expect(totalXp(later)).toBe(19);
    expect(trackXp(rows, { upTo: 2, byTrack: { k: 1 } })).toEqual({ k: 5 });
  });

  it('sums a day', () => {
    expect(dayXp([{ xp: 4 }, { xp: 1 }, { xp: 0 }])).toBe(5);
    expect(dayXp([])).toBe(0);
  });
});
