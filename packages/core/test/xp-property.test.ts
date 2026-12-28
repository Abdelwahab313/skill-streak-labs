import { expect, it } from 'vitest';
import {
  type Card,
  type Goal,
  type Verdict,
  type XpFloor,
  answerXp,
  covers,
  grade,
  settleXp,
  totalXp,
  trackXp,
} from '../src/index';

const SEQUENCES = 10_000;
const MAX_OPS = 60;
const TRACKS = ['a', 'b', 'c'];
const GOALS: Goal[] = ['learn', 'refresh', 'polish'];
const LEVELS: Card['level'][] = ['L1', 'L2', 'L3', 'L4', 'BR'];

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface Published {
  card: Card;
  difficulty: number;
  /** false while the loaded bundle does not carry the difficulty yet (AC-45). */
  known: boolean;
  retired: boolean;
}

interface Row {
  id: number;
  track: string;
  card: Published;
  verdict: Verdict;
  xp: number;
  held: boolean;
}

const OPS = [
  'pass', 'pass', 'pass', 'fail', 'fail', 'reveal-fail', 'overrule', 'overrule', 'undo', 'goal', 'remove', 're-add',
  'raise', 'lower', 'lower', 'retire', 'add', 'settle', 'restore', 'practice',
] as const;
type Op = (typeof OPS)[number];
const PUBLISH: Op[] = ['raise', 'lower', 'retire', 'add'];

/** One install. `apply` returns false when the operation has nothing to act on. */
class Install {
  cards: Published[] = [];
  rows: Row[] = [];
  floor: XpFloor | undefined;
  practice = 0;
  goals = new Map<string, Goal>(TRACKS.map((t) => [t, 'learn']));
  pending: Row | null = null;
  nextId = 1;
  floorsAbove = 0;

  constructor(private random: () => number) {
    for (let i = 0; i < 9; i++) this.publishCard();
  }

  pick<T>(from: readonly T[]): T | undefined {
    return from[Math.floor(this.random() * from.length)];
  }

  publishCard() {
    const card = {
      id: `card-${this.cards.length}`,
      track: this.pick(TRACKS)!,
      level: this.pick(LEVELS)!,
      input: this.pick(['typed', 'reveal'] as const)!,
      answer: { accepted: ['right'] },
    } as Card;
    this.cards.push({
      card,
      difficulty: 1 + Math.floor(this.random() * 5),
      known: this.random() < 0.7,
      retired: false,
    });
  }

  shown() {
    const byTrack = trackXp(this.rows, this.floor);
    return { byTrack, total: totalXp(byTrack, this.practice) };
  }

  answer(input: 'typed' | 'reveal' | undefined, right: boolean): boolean {
    const target = this.pick(
      this.cards.filter(({ card, retired }) => {
        const goal = this.goals.get(card.track);
        return !retired && goal !== undefined && covers(card, goal) && (input === undefined || card.input === input);
      }),
    );
    if (!target) return false;
    const response = target.card.input === 'reveal' ? (right ? 'pass' : 'fail') : right ? 'right' : 'wrong';
    const verdict = grade(target.card, response);
    const xp = answerXp(verdict, target.known ? target.difficulty : undefined);
    this.rows.push({ id: this.nextId++, track: target.card.track, card: target, verdict, ...xp });
    return true;
  }

  /** Next stores a pending overrule. */
  next() {
    const row = this.pending;
    if (!row) return;
    const right = answerXp('pass', row.card.known ? row.card.difficulty : undefined);
    row.verdict = 'pass';
    row.xp = Math.max(row.xp, right.xp);
    row.held = right.held;
    this.pending = null;
  }

  settle() {
    for (const row of this.rows.filter((r) => r.held)) {
      const { difficulty, known, retired } = row.card;
      const settled = settleXp(row.xp, known ? difficulty : undefined, retired);
      if (settled === null) continue;
      row.xp = settled;
      row.held = false;
    }
  }

  restore(check: () => void) {
    const byTrack = this.shown().byTrack;
    this.rows = this.rows.map((r) => ({ ...r, id: this.nextId++, ...answerXp(r.verdict) }));
    this.floor = { upTo: this.nextId - 1, byTrack };
    check();
    this.settle();
    const rebuilt = trackXp(this.rows);
    const above = TRACKS.some(
      (t) => (byTrack[t] ?? 0) > (rebuilt[t] ?? 0) && !this.rows.some((r) => r.track === t && r.held),
    );
    if (above) this.floorsAbove++;
  }

  apply(op: Op, check: () => void): boolean {
    if (op === 'undo') {
      if (!this.pending) return false;
      this.pending = null;
      return true;
    }
    this.next();
    check();
    const live = this.cards.filter((c) => !c.retired);
    switch (op) {
      case 'pass':
        return this.answer(undefined, true);
      case 'fail':
        return this.answer('typed', false);
      case 'reveal-fail':
        return this.answer('reveal', false);
      case 'overrule': {
        const last = this.rows.at(-1);
        if (!last || last.verdict !== 'fail' || last.card.card.input !== 'typed') return false;
        this.pending = last;
        return true;
      }
      case 'goal': {
        const track = this.pick([...this.goals.keys()]);
        if (track === undefined) return false;
        this.goals.set(track, this.pick(GOALS)!);
        return true;
      }
      case 'remove': {
        const track = this.pick([...this.goals.keys()]);
        return track !== undefined && this.goals.delete(track);
      }
      case 're-add': {
        const track = this.pick(TRACKS.filter((t) => !this.goals.has(t)));
        if (track === undefined) return false;
        this.goals.set(track, this.pick(GOALS)!);
        return true;
      }
      case 'raise':
      case 'lower': {
        const step = op === 'raise' ? 1 : -1;
        const card = this.pick(live.filter((c) => c.difficulty + step >= 1 && c.difficulty + step <= 5));
        if (!card) return false;
        card.difficulty += step;
        return true;
      }
      case 'retire': {
        const card = this.pick(live);
        if (!card) return false;
        card.retired = true;
        return true;
      }
      case 'add':
        this.publishCard();
        return true;
      case 'settle':
        for (const c of this.cards) c.known ||= this.random() < 0.5;
        this.settle();
        return true;
      case 'restore':
        this.restore(check);
        return true;
      case 'practice':
        this.practice += 1 + Math.floor(this.random() * 5);
        return true;
    }
  }
}

it('no track XP and no total ever drops, over 10,000 random sequences (AC-07, SC-001)', { timeout: 60_000 }, () => {
  const counts = new Map<Op, number>(OPS.map((op) => [op, 0]));
  let floorsAbove = 0;
  let sequences = 0;

  for (let seed = 1; seed <= SEQUENCES; seed++) {
    const random = mulberry32(seed);
    const install = new Install(random);
    const length = 1 + Math.floor(random() * MAX_OPS);
    let previous = install.shown();
    for (let step = 1; step <= length; step++) {
      const op = OPS[Math.floor(random() * OPS.length)]!;
      const fail = (what: string): never => {
        throw new Error(`seed ${seed}, operation ${step} (${op}): ${what}`);
      };
      const check = () => {
        const now = install.shown();
        for (const [track, xp] of Object.entries(previous.byTrack)) {
          const after = now.byTrack[track] ?? 0;
          if (after < xp) fail(`track ${track} fell from ${xp} to ${after}`);
        }
        if (now.total < previous.total) fail(`total fell from ${previous.total} to ${now.total}`);
        previous = now;
      };
      const applied = install.apply(op, check);
      const before = previous;
      check();
      if (PUBLISH.includes(op) && JSON.stringify(previous) !== JSON.stringify(before)) fail('a publish changed XP');
      if (applied) counts.set(op, counts.get(op)! + 1);
    }
    floorsAbove += install.floorsAbove;
    sequences++;
  }

  expect(sequences).toBeGreaterThanOrEqual(10_000);
  for (const [op, count] of counts) expect(count, op).toBeGreaterThan(0);
  expect(floorsAbove, 'restores with the floor above the rebuilt sum').toBeGreaterThan(0);
});
