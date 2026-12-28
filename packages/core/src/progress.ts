import type { Bundle, Card } from './bundle';
import type { Verdict } from './grade';
import type { Goal } from './session';

// Rules: specs/1-mvp/016-track-map/spec.md FR-003.

export interface OutlineLesson {
  level: Card['level'];
  lesson: number;
  /** null when the bundle has no lessons for the track. */
  title: string | null;
  cards: number;
  covered: number;
  met: number;
}

export interface OutlineDomain {
  domain: string;
  lessons: OutlineLesson[];
}

export interface OutlineLevel {
  level: Card['level'];
  below: boolean;
  covered: number;
  met: number;
  domains: OutlineDomain[];
}

const LEVELS: Card['level'][] = ['L1', 'L2', 'L3', 'L4', 'BR'];
export const LEVEL_RANK: Record<Card['level'], number> = { L1: 0, L2: 1, L3: 2, L4: 3, BR: 4 };
const START_LEVEL: Record<Goal, Card['level']> = { learn: 'L1', refresh: 'L2', polish: 'L3' };

export function belowGoal(level: Card['level'], goal: Goal): boolean {
  return LEVEL_RANK[level] < LEVEL_RANK[START_LEVEL[goal]];
}

/** Whether the goal takes this card into the daily session and the track's progress. */
export function covers(card: Card, goal: Goal): boolean {
  return (card.intent === undefined || card.intent.includes(goal)) && !belowGoal(card.level, goal);
}

/**
 * A track's levels, domains and lessons with their met and covered counts. `met` holds the
 * ids of met cards; a null `goal` (track not added) gives card counts only.
 */
export function outline(bundle: Bundle, track: string, goal: Goal | null, met: Set<string>): OutlineLevel[] {
  const cards = bundle.cards.filter((c) => c.track === track);
  const listed = (bundle.lessons ?? []).filter((l) => l.track === track);
  const lessons: { level: Card['level']; lesson: number; title: string | null; domain: string }[] =
    listed.length > 0
      ? listed
      : [...new Map(cards.map((c) => [`${c.level}-${c.lesson}`, c])).values()].map((c) => ({
          level: c.level,
          lesson: c.lesson,
          title: null,
          domain: '',
        }));

  return LEVELS.flatMap((level) => {
    const domains = new Map<string, OutlineLesson[]>();
    const total = { covered: 0, met: 0 };
    for (const l of lessons.filter((x) => x.level === level).sort((a, b) => a.lesson - b.lesson)) {
      const own = cards.filter((c) => c.level === level && c.lesson === l.lesson);
      if (own.length === 0) continue;
      const covered = goal === null ? [] : own.filter((c) => covers(c, goal));
      const row: OutlineLesson = {
        level,
        lesson: l.lesson,
        title: l.title,
        cards: own.length,
        covered: covered.length,
        met: covered.filter((c) => met.has(c.id)).length,
      };
      total.covered += row.covered;
      total.met += row.met;
      domains.set(l.domain, [...(domains.get(l.domain) ?? []), row]);
    }
    if (domains.size === 0) return [];
    return [
      {
        level,
        below: goal !== null && belowGoal(level, goal),
        ...total,
        domains: [...domains].map(([domain, rows]) => ({ domain, lessons: rows })),
      },
    ];
  });
}

export interface XpRow {
  id: number;
  track: string;
  xp: number;
}

/** The track XP an install showed when its rows were replaced; `upTo` is the last replaced row id. */
export interface XpFloor {
  upTo: number;
  byTrack: Record<string, number>;
}

/** XP of a new answer. A right answer whose difficulty is not known yet is held at 0. */
export function answerXp(verdict: Verdict, difficulty?: number): { xp: number; held: boolean } {
  if (verdict === 'fail') return { xp: 1, held: false };
  return difficulty === undefined ? { xp: 0, held: true } : { xp: difficulty, held: false };
}

/** XP of a held right answer after a content load, or null while it stays held. */
export function settleXp(current: number, difficulty: number | undefined, retired: boolean): number | null {
  if (retired) return Math.max(current, 1);
  return difficulty === undefined ? null : Math.max(current, difficulty);
}

/** XP per track. Rows up to `floor.upTo` count for at least the floor; later rows add in full. */
export function trackXp(rows: XpRow[], floor?: XpFloor): Record<string, number> {
  const upTo = floor?.upTo ?? 0;
  const byTrack: Record<string, number> = {};
  const add = (r: XpRow) => (byTrack[r.track] = (byTrack[r.track] ?? 0) + r.xp);
  rows.filter((r) => r.id <= upTo).forEach(add);
  for (const [track, xp] of Object.entries(floor?.byTrack ?? {})) byTrack[track] = Math.max(byTrack[track] ?? 0, xp);
  rows.filter((r) => r.id > upTo).forEach(add);
  return byTrack;
}

export function totalXp(byTrack: Record<string, number>, practice = 0): number {
  return Object.values(byTrack).reduce((sum, xp) => sum + xp, practice);
}

export function dayXp(reviews: { xp: number }[]): number {
  return reviews.reduce((sum, r) => sum + r.xp, 0);
}
