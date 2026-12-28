// settleHeld over the in-memory storage: which bundle may settle a held right answer (016 AC-45),
// and what a content load leaves alone (AC-05, AC-21, AC-22).
import { outline, type Bundle, type Card } from 'core';
import { beforeEach, describe, expect, it } from 'vitest';
import { settleHeld } from '../src/flows/xp';
import { FakeStorage } from './fakes';

const card = (id: string, difficulty?: number, track = 'go'): Card => ({
  id, track, level: 'L1', lesson: 1, q: 1, format: 'mcq', input: 'options', stem: [], answer: {}, why: [], difficulty,
});
/** A bundle with the outline of every track in `tracks`. */
const bundle = (cards: Card[], tracks = ['go']): Bundle => ({
  version: '1', tracks, cards, lessons: tracks.map((track) => ({ track, level: 'L1', lesson: 1, title: 't', domain: 'd' })),
});

let storage: FakeStorage;
let day = 0;
const give = (cardId: string, verdict: 'pass' | 'fail', difficulty?: number, track = 'go') => {
  const now = new Date(Date.UTC(2026, 11, 1 + day++, 10));
  return storage.answer({
    cardId, track, localDay: now.toISOString().slice(0, 10), verdict, selfGraded: false, msTaken: 0, now, timeZone: 'UTC', bundleVersion: '1', difficulty,
  })!.reviewId;
};
const load = (b: Bundle | null, listed: string[] | null = ['go', 'sql'], known = new Set(heldIds())) => settleHeld({ storage, listed, known, bundleOf: () => b });
const xpOf = (id: number) => storage.reviews.find((r) => r.id === id)!.xp;
const heldIds = () => storage.heldXp().map((h) => h.id);
const counts = (b: Bundle) => {
  const [l] = outline(b, 'go', 'learn', new Set(storage.getCardStates().keys()));
  return { covered: l!.covered, met: l!.met };
};

beforeEach(() => {
  storage = new FakeStorage();
  day = 0;
});

describe('settleHeld, a held right answer (AC-45)', () => {
  it('earns its difficulty once the bundle carries it', () => {
    const id = give('a', 'pass');
    expect(xpOf(id)).toBe(0);
    load(bundle([card('a', 4)]));
    expect(xpOf(id)).toBe(4);
    expect(heldIds()).toEqual([]);
  });

  it('earns 1 when the outline of its track no longer has the card', () => {
    const id = give('a', 'pass');
    load(bundle([card('b', 4)]));
    expect(xpOf(id)).toBe(1);
    expect(heldIds()).toEqual([]);
  });

  it('earns 1 when the manifest no longer lists its track', () => {
    const id = give('a', 'pass');
    load(null, ['sql']);
    expect(xpOf(id)).toBe(1);
    expect(heldIds()).toEqual([]);
  });

  it('an overruled answer keeps its 1 until the difficulty arrives', () => {
    const id = give('a', 'fail');
    expect(storage.overrule(id, 'typed', new Date())).toBe(true);
    load(null);
    expect(xpOf(id)).toBe(1);
    expect(heldIds()).toEqual([id]);
    load(bundle([card('a', 5)]));
    expect(xpOf(id)).toBe(5);
    expect(heldIds()).toEqual([]);
  });

  it.each<[string, Bundle | null, string[] | null]>([
    ['no manifest came', bundle([card('a', 4)]), null],
    ['no manifest came and the card is absent', bundle([card('b', 4)]), null],
    ['there is no bundle', null, ['go']],
    ['the bundle is from before 016', { version: '0', tracks: ['go'], cards: [card('a')] }, ['go']],
    ['a bundle from before 016 lacks the card', { version: '0', tracks: ['go'], cards: [card('b')] }, ['go']],
    ['the merged bundle lacks its track', bundle([card('s', 2, 'sql')], ['sql']), ['go', 'sql']],
    ['the bundle has the card without a difficulty', bundle([card('a')]), ['go']],
  ])('stays held when %s', (_, b, listed) => {
    const id = give('a', 'pass');
    load(b, listed);
    expect(xpOf(id)).toBe(0);
    expect(heldIds()).toEqual([id]);
  });

  it.each<[string, Bundle | null, string[]]>([
    ['present', bundle([card('a', 4)]), ['go']],
    ['absent', bundle([card('b', 4)]), ['go']],
    ['of an unlisted track', null, ['sql']],
  ])('an answer outside `known` stays held when its card is %s', (_, b, listed) => {
    const id = give('a', 'pass');
    load(b, listed, new Set([id + 1]));
    expect(xpOf(id)).toBe(0);
    expect(heldIds()).toEqual([id]);
  });

  it('settles each row from its own track in one call', () => {
    const go = give('a', 'pass');
    const sql = give('s', 'pass', undefined, 'sql');
    const gone = give('r', 'pass', undefined, 'rust');
    const bundles: Record<string, Bundle> = { go: bundle([card('a', 3)]) };
    settleHeld({ storage, listed: ['go', 'sql'], known: new Set(heldIds()), bundleOf: (slug) => bundles[slug] ?? null });
    expect([go, sql, gone].map(xpOf)).toEqual([3, 0, 1]);
    expect(heldIds()).toEqual([sql]);
  });
});

describe('settleHeld, answers already counted', () => {
  it('a lowered difficulty changes nothing; the next answer uses it (AC-05)', () => {
    give('a', 'pass', 5);
    give('b', 'fail', 3);
    const before = storage.xpRows();
    load(bundle([card('a', 2), card('b', 3)]));
    expect(storage.xpRows()).toEqual(before);
    expect(storage.xpShown()).toEqual({ byTrack: { go: 6 }, total: 6 });
    give('a', 'pass', 2);
    expect(storage.xpShown()).toEqual({ byTrack: { go: 8 }, total: 8 });
  });

  it('added cards raise the covered count; met and XP stay (AC-21)', () => {
    give('a', 'pass', 3);
    give('b', 'fail', 2);
    const v1 = bundle([card('a', 3), card('b', 2)]);
    const before = storage.xpRows();
    expect(counts(v1)).toEqual({ covered: 2, met: 2 });
    const v2 = bundle([...v1.cards, card('n', 5)]);
    load(v2);
    expect(counts(v2)).toEqual({ covered: 3, met: 2 });
    expect(storage.xpRows()).toEqual(before);
  });

  it('a retired card leaves both counts; counted XP stays, a held right answer earns its 1 (AC-22, AC-45)', () => {
    const counted = give('a', 'pass', 4);
    const held = give('a', 'pass');
    give('b', 'pass', 3);
    expect(counts(bundle([card('a', 4), card('b', 3)]))).toEqual({ covered: 2, met: 2 });
    expect(storage.xpShown().total).toBe(7);

    const v2 = bundle([card('b', 3)]);
    load(v2);
    expect(counts(v2)).toEqual({ covered: 1, met: 1 });
    expect([xpOf(counted), xpOf(held)]).toEqual([4, 1]);
    expect(storage.xpShown()).toEqual({ byTrack: { go: 8 }, total: 8 });

    load(v2);
    expect(storage.xpShown().total).toBe(8);
  });
});
