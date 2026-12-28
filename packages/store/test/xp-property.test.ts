// The AC-07 property of packages/core/test/xp-property.test.ts, over the store's own SQL.
import { expect, it } from 'vitest';
import { covers, grade, replay, settleXp as settledXp, type Card } from 'core';
import {
  addTrack,
  answer,
  getActiveTracks,
  getCardStates,
  heldXp,
  markAllUnsynced,
  openDb,
  overrule,
  pendingBatch,
  removeTrack,
  replaceAll,
  setGoal,
  settleXp,
  xpRows,
  xpShown,
  type Goal,
} from '../src/db';
import { bind, type SqlDb } from '../src/sqlite';
import { openNodeDb } from './nodeSqlite';

const SEQUENCES = 300;
const MAX_OPS = 60;
const TRACKS = ['a', 'b', 'c'];
const GOALS: Goal[] = ['learn', 'refresh', 'polish'];
const LEVELS: Card['level'][] = ['L1', 'L2', 'L3', 'L4', 'BR'];
const TZ = 'UTC';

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

const OPS = [
  'pass', 'pass', 'pass', 'fail', 'fail', 'reveal-fail', 'overrule', 'overrule', 'undo', 'goal', 'remove', 're-add',
  'raise', 'lower', 'lower', 'retire', 'add', 'settle', 'restore', 'keep-account', 'practice',
] as const;
type Op = (typeof OPS)[number];

/** One install. `apply` returns false when the operation has nothing to act on. */
class Install {
  cards: Published[] = [];
  practice = 0;
  last: { id: number; card: Published; verdict: string } | null = null;
  pending: { id: number; card: Published } | null = null;
  floorsAbove = 0;
  private clock = Date.UTC(2027, 0, 1, 12);

  constructor(
    private random: () => number,
    private handle: SqlDb,
  ) {
    TRACKS.forEach((t) => addTrack(t, 'learn', this.now(), TZ));
    for (let i = 0; i < 9; i++) this.publishCard();
  }

  pick<T>(from: readonly T[]): T | undefined {
    return from[Math.floor(this.random() * from.length)];
  }

  /** A day later each time, so no answer is a double submit. */
  now(): Date {
    return new Date((this.clock += 86_400_000));
  }

  publishCard() {
    const card = {
      id: `card-${this.cards.length}`,
      track: this.pick(TRACKS)!,
      level: this.pick(LEVELS)!,
      input: this.pick(['typed', 'reveal'] as const)!,
      answer: { accepted: ['right'] },
    } as Card;
    this.cards.push({ card, difficulty: 1 + Math.floor(this.random() * 5), known: this.random() < 0.7, retired: false });
  }

  answer(input: 'typed' | 'reveal' | undefined, right: boolean): boolean {
    const goals = new Map(getActiveTracks().map((t) => [t.track, t.goal]));
    const target = this.pick(
      this.cards.filter(({ card, retired }) => {
        const goal = goals.get(card.track);
        return !retired && goal !== undefined && covers(card, goal) && (input === undefined || card.input === input);
      }),
    );
    if (!target) return false;
    const { card, known, difficulty } = target;
    const verdict = grade(card, card.input === 'reveal' ? (right ? 'pass' : 'fail') : right ? 'right' : 'wrong');
    const now = this.now();
    const { reviewId } = answer({
      cardId: card.id, track: card.track, localDay: now.toISOString().slice(0, 10), verdict, selfGraded: card.input === 'reveal',
      msTaken: 1000, now, timeZone: TZ, bundleVersion: 'b', difficulty: known ? difficulty : undefined,
    })!;
    this.last = { id: reviewId, card: target, verdict };
    return true;
  }

  /** Next stores a pending overrule. */
  next() {
    if (!this.pending) return;
    const { id, card } = this.pending;
    expect(overrule(id, 'typed', new Date(this.clock), card.known ? card.difficulty : undefined)).toBe(true);
    this.pending = null;
    this.last = null;
  }

  /** What a content load does: only held rows may change. */
  settle() {
    const held = heldXp();
    const before = this.handle.getAllSync<{ id: number; xp: number }>('SELECT id, xp FROM review WHERE xp_held = 0 ORDER BY id');
    const current = new Map(xpRows().map((r) => [r.id, r.xp]));
    settleXp(
      held.flatMap(({ id, cardId }) => {
        const { known, difficulty, retired } = this.cards.find((c) => c.card.id === cardId)!;
        const xp = settledXp(current.get(id)!, known ? difficulty : undefined, retired);
        return xp === null ? [] : [{ id, xp }];
      }),
    );
    const after = new Map(xpRows().map((r) => [r.id, r.xp]));
    expect(before.map(({ id }) => ({ id, xp: after.get(id) }))).toEqual(before.map(({ id, xp }) => ({ id, xp })));
  }

  /** `keep` is the share of the log the account holds. */
  restore(keep: number, check: () => void) {
    markAllUnsynced();
    const log = pendingBatch(100_000);
    const reviews = log.reviews.filter(() => this.random() < keep);
    const shown = xpShown().byTrack;
    replaceAll({ ...log, reviews, active_tracks: getActiveTracks(), time_zone: TZ }, 'learner');
    this.last = null;
    check();
    const { cards } = replay(
      reviews.map((r) => ({
        uid: r.id, cardId: r.card_id, verdict: r.verdict, answeredAt: r.answered_at, overruled: r.overruled, overruledAt: r.overruled_at,
      })),
    );
    expect(new Map([...getCardStates()].map(([id, s]) => [id, s.fsrs]))).toEqual(
      new Map([...cards].map(([id, c]) => [id, JSON.stringify(c)])),
    );
    this.settle();
    const rebuilt = this.handle.getAllSync<{ track: string; xp: number; held: number }>(
      'SELECT c.track, sum(r.xp) AS xp, sum(r.xp_held) AS held FROM review r JOIN card_state c ON c.card_id = r.card_id GROUP BY c.track',
    );
    if (rebuilt.some((r) => r.held === 0 && shown[r.track]! > r.xp)) this.floorsAbove++;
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
    const active = getActiveTracks().map((t) => t.track);
    switch (op) {
      case 'pass':
        return this.answer(undefined, true);
      case 'fail':
        return this.answer('typed', false);
      case 'reveal-fail':
        return this.answer('reveal', false);
      case 'overrule':
        if (!this.last || this.last.verdict !== 'fail' || this.last.card.card.input !== 'typed') return false;
        this.pending = this.last;
        return true;
      case 'goal': {
        const track = this.pick(active);
        if (track === undefined) return false;
        setGoal(track, this.pick(GOALS)!, this.now(), TZ);
        return true;
      }
      case 'remove': {
        const track = this.pick(active);
        if (track === undefined) return false;
        removeTrack(track, this.now(), TZ);
        return true;
      }
      case 're-add': {
        const track = this.pick(TRACKS.filter((t) => !active.includes(t)));
        if (track === undefined) return false;
        addTrack(track, this.pick(GOALS)!, this.now(), TZ);
        return true;
      }
      // Each publish is followed by the content load that brings it to the install.
      case 'raise':
      case 'lower': {
        const step = op === 'raise' ? 1 : -1;
        const card = this.pick(live.filter((c) => c.difficulty + step >= 1 && c.difficulty + step <= 5));
        if (!card) return false;
        card.difficulty += step;
        this.settle();
        return true;
      }
      case 'retire': {
        const card = this.pick(live);
        if (!card) return false;
        card.retired = true;
        this.settle();
        return true;
      }
      case 'add':
        this.publishCard();
        this.settle();
        return true;
      case 'settle':
        for (const c of this.cards) c.known ||= this.random() < 0.5;
        this.settle();
        return true;
      case 'restore':
        this.restore(1, check);
        return true;
      case 'keep-account':
        this.restore(0.5, check);
        return true;
      case 'practice':
        this.practice += 1 + Math.floor(this.random() * 5);
        return true;
    }
  }
}

it('no track XP and no total ever drops on SQLite, over 300 random sequences (AC-05, AC-07, AC-21, AC-46)', { timeout: 60_000 }, () => {
  const counts = new Map<Op, number>(OPS.map((op) => [op, 0]));
  let floorsAbove = 0;

  for (let seed = 1; seed <= SEQUENCES; seed++) {
    const random = mulberry32(seed);
    const handle = openNodeDb();
    bind(handle);
    openDb();
    const install = new Install(random, handle);
    const length = 1 + Math.floor(random() * MAX_OPS);
    let previous = xpShown();
    for (let step = 1; step <= length; step++) {
      const op = OPS[Math.floor(random() * OPS.length)]!;
      const check = () => {
        const now = xpShown(install.practice);
        for (const [track, xp] of Object.entries(previous.byTrack)) {
          const after = now.byTrack[track] ?? 0;
          if (after < xp) throw new Error(`track ${track} fell from ${xp} to ${after}`);
        }
        if (now.total < previous.total) throw new Error(`total fell from ${previous.total} to ${now.total}`);
        previous = now;
      };
      try {
        if (install.apply(op, check)) counts.set(op, counts.get(op)! + 1);
        check();
      } catch (cause) {
        throw new Error(`seed ${seed}, operation ${step} (${op}): ${(cause as Error).message}`, { cause });
      }
    }
    floorsAbove += install.floorsAbove;
    handle.raw.close();
  }

  for (const [op, count] of counts) expect(count, op).toBeGreaterThan(0);
  expect(floorsAbove, 'restores with the floor above the rebuilt sum').toBeGreaterThan(0);
});
