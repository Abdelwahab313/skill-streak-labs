import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { Bundle, Card } from '../src/bundle';
import { belowGoal, outline } from '../src/progress';
import type { Goal } from '../src/session';

const bundle: Bundle = JSON.parse(readFileSync(new URL('./fixtures/linux-outline.json', import.meta.url), 'utf8'));
const metCards = bundle.cards.filter((c) => c.q % 3 === 0);
const met = new Set(metCards.map((c) => c.id));

type Figures = {
  track: [covered: number, met: number];
  levels: Partial<Record<Card['level'], { level: [covered: number, met: number]; lessons: [lesson: number, covered: number, met: number][] }>>;
};

// SC-002: the numbers come from the SQL on the 016 T020 card, run on the question rows of the
// same draft. After regenerating the fixture, run the SQL again; never copy them from core.
const SQL: Record<Goal, Figures> = {
  learn: {
    track: [244, 78],
    levels: {
      L1: { level: [53, 21], lessons: [[1, 14, 6], [2, 9, 5], [3, 10, 3], [4, 8, 3], [5, 12, 4]] },
      L2: { level: [67, 23], lessons: [[1, 12, 4], [2, 10, 1], [3, 12, 4], [4, 8, 3], [5, 8, 4], [6, 9, 3], [7, 8, 4]] },
      L3: { level: [57, 14], lessons: [[1, 11, 2], [2, 9, 1], [3, 9, 3], [4, 6, 2], [5, 7, 1], [6, 5, 2], [7, 10, 3]] },
      L4: { level: [44, 12], lessons: [[1, 9, 3], [2, 10, 3], [3, 11, 3], [4, 8, 1], [5, 6, 2]] },
      BR: { level: [23, 8], lessons: [[1, 8, 3], [2, 9, 5], [3, 6, 0]] },
    },
  },
  refresh: {
    track: [327, 103],
    levels: {
      L2: { level: [103, 32], lessons: [[1, 17, 5], [2, 13, 6], [3, 14, 4], [4, 14, 3], [5, 12, 2], [6, 16, 6], [7, 17, 6]] },
      L3: { level: [111, 34], lessons: [[1, 18, 6], [2, 15, 5], [3, 15, 4], [4, 17, 5], [5, 13, 4], [6, 13, 3], [7, 20, 7]] },
      L4: { level: [78, 27], lessons: [[1, 13, 4], [2, 15, 4], [3, 19, 6], [4, 14, 6], [5, 17, 7]] },
      BR: { level: [35, 10], lessons: [[1, 13, 5], [2, 11, 2], [3, 11, 3]] },
    },
  },
  polish: {
    track: [211, 73],
    levels: {
      L3: { level: [95, 35], lessons: [[1, 15, 6], [2, 12, 5], [3, 14, 6], [4, 13, 4], [5, 14, 6], [6, 11, 3], [7, 16, 5]] },
      L4: { level: [71, 24], lessons: [[1, 15, 4], [2, 13, 5], [3, 14, 4], [4, 12, 5], [5, 17, 6]] },
      BR: { level: [45, 14], lessons: [[1, 15, 4], [2, 16, 5], [3, 14, 5]] },
    },
  },
};

describe.each(['learn', 'refresh', 'polish'] as const)('outline on the real linux track, %s (016 SC-002)', (goal) => {
  const levels = outline(bundle, 'linux', goal, met);
  const { track, levels: expected } = SQL[goal];

  it('lesson and level figures equal the SQL counts', () => {
    const counted = levels.filter((l) => !l.below);
    expect(
      Object.fromEntries(
        counted.map((l) => [
          l.level,
          {
            level: [l.covered, l.met],
            lessons: l.domains
              .flatMap((d) => d.lessons)
              .map((r) => [r.lesson, r.covered, r.met])
              .sort((a, b) => a[0] - b[0]),
          },
        ]),
      ),
    ).toEqual(expected);
  });

  it('levels below the goal, where the SQL has no rows, count 0', () => {
    const below = levels.filter((l) => l.below).flatMap((l) => [l, ...l.domains.flatMap((d) => d.lessons)]);
    expect(below.filter((r) => r.covered !== 0 || r.met !== 0)).toEqual([]);
  });

  it('the track figure equals the SQL count', () => {
    expect([levels.reduce((n, l) => n + l.covered, 0), levels.reduce((n, l) => n + l.met, 0)]).toEqual(track);
  });

  it('some met cards at or above the start level are left out by intent', () => {
    const leftOut = metCards.filter((c) => !belowGoal(c.level, goal) && !c.intent!.includes(goal));
    expect(leftOut.length).toBeGreaterThan(0);
  });
});
