import { describe, expect, it } from 'vitest';
import { COPY } from '../src/copy';
import type { Session } from '../src/ports';
import { widgetRecord, widgetState, type WidgetInput } from '../src/widget';

const ZONE = 'Europe/Berlin';
const NOW = new Date('2026-12-21T09:30:00Z');
const DAY = '2026-12-21';
const ids = (n: number) => Array.from({ length: n }, (_, i) => `c${i}`);
const session = (over: Partial<Session> = {}): Session => ({ localDay: DAY, cardIds: ids(12), createdAt: 1, doneAt: null, ...over });
const input = (over: Partial<WidgetInput> = {}): WidgetInput => ({
  hasTracks: true,
  session: session(),
  answeredIds: new Set(),
  doneDay: null,
  now: NOW,
  timeZone: ZONE,
  ...over,
});

describe('widgetState (008 SC-001, data-model truth table)', () => {
  it('no tracks or no session is none', () => {
    expect(widgetState(input({ hasTracks: false }))).toEqual({ state: 'none', remaining: 0, total: 0 });
    expect(widgetState(input({ session: null }))).toEqual({ state: 'none', remaining: 0, total: 0 });
  });

  it('a 12-card session with 0 and 5 reviews is due 12 and due 7', () => {
    expect(widgetState(input())).toEqual({ state: 'due', remaining: 12, total: 12 });
    expect(widgetState(input({ answeredIds: new Set(ids(5)) }))).toEqual({ state: 'due', remaining: 7, total: 12 });
  });

  it('12 reviews with done_at set, and a 3-card session with 3 reviews and done_at, are done', () => {
    expect(widgetState(input({ session: session({ doneAt: 5 }), answeredIds: new Set(ids(12)) }))).toEqual({ state: 'done', remaining: 0, total: 12 });
    expect(widgetState(input({ session: session({ cardIds: ids(3), doneAt: 5 }), answeredIds: new Set(ids(3)) }))).toEqual({ state: 'done', remaining: 0, total: 3 });
  });

  it('doneDay equal to the local day with done_at null is done', () => {
    expect(widgetState(input({ doneDay: DAY })).state).toBe('done');
  });

  it('an empty session is nothing', () => {
    expect(widgetState(input({ session: session({ cardIds: [] }) }))).toEqual({ state: 'nothing', remaining: 0, total: 0 });
  });

  it('an empty session that is done is done', () => {
    expect(widgetState(input({ session: session({ cardIds: [], doneAt: 5 }) }))).toEqual({ state: 'done', remaining: 0, total: 0 });
    expect(widgetState(input({ session: session({ cardIds: [] }), doneDay: DAY }))).toEqual({ state: 'done', remaining: 0, total: 0 });
  });

  it('reviews of ids outside the session do not count', () => {
    expect(widgetState(input({ answeredIds: new Set(['x', 'c0']) })).remaining).toBe(11);
  });

  it('throws when the session is not for the local day of now in the zone', () => {
    expect(() => widgetState(input({ session: session({ localDay: '2026-12-20' }) }))).toThrow();
  });
});

describe('widgetRecord (008 SC-001, FR-001, FR-005, FR-006, FR-011)', () => {
  it('renders Terminal strings and the mono font', () => {
    const r = widgetRecord(input({ answeredIds: new Set(ids(5)) }), COPY.terminal, 'mono');
    expect(r).toMatchObject({ v: 1, local_day: DAY, state: 'due', remaining: 7, total: 12, title: 'skillstreak', line: '7 due', pending_line: 'session ready', label_font: 'mono' });
    expect(r).not.toHaveProperty('streak');
    expect(r).not.toHaveProperty('streak_line');
  });

  it('renders Plain strings and the sans font', () => {
    const r = widgetRecord(input({ answeredIds: new Set(ids(5)) }), COPY.plain, 'sans');
    expect(r).toMatchObject({ title: 'SkillStreak', line: '7 cards due', pending_line: "Today's session is ready", label_font: 'sans' });
  });

  it('uses widget.dueOne when one card is left', () => {
    const one = input({ answeredIds: new Set(ids(11)) });
    expect(widgetRecord(one, COPY.terminal, 'mono').line).toBe('1 due');
    expect(widgetRecord(one, COPY.plain, 'sans').line).toBe('1 card due');
  });

  it('renders done, nothing and none under both skins', () => {
    const done = input({ session: session({ doneAt: 5 }) });
    expect(widgetRecord(done, COPY.terminal, 'mono').line).toBe('✔ exit 0');
    expect(widgetRecord(done, COPY.plain, 'sans').line).toBe('Done for today');
    const nothing = input({ session: session({ cardIds: [] }) });
    expect(widgetRecord(nothing, COPY.terminal, 'mono').line).toBe('nothing due');
    expect(widgetRecord(nothing, COPY.plain, 'sans').line).toBe('Nothing due today');
    const none = input({ hasTracks: false });
    expect(widgetRecord(none, COPY.terminal, 'mono').line).toBe('not started');
    expect(widgetRecord(none, COPY.plain, 'sans').line).toBe('Open to start');
  });

  it('next_day_at is the start of the next learner day (04:00) in the zone', () => {
    for (const [timeZone, next] of [
      ['Europe/Berlin', '2026-12-22T03:00:00Z'],
      ['America/Los_Angeles', '2026-12-22T12:00:00Z'],
    ] as const) {
      const now = new Date('2026-12-21T12:00:00Z');
      const r = widgetRecord(input({ now, timeZone }), COPY.terminal, 'mono');
      expect(r.next_day_at).toBe(Date.parse(next));
      expect(r.written_at).toBe(now.getTime());
    }
  });

  it('carries a streak line only for streak ≥ 1', () => {
    for (const streak of [undefined, null, 0]) {
      const r = widgetRecord(input({ streak }), COPY.terminal, 'mono');
      expect(r).not.toHaveProperty('streak_line');
      expect(r).not.toHaveProperty('streak');
    }
    expect(widgetRecord(input({ streak: 7 }), COPY.terminal, 'mono')).toMatchObject({ streak: 7, streak_line: 'uptime 7d' });
    expect(widgetRecord(input({ streak: 7 }), COPY.plain, 'sans')).toMatchObject({ streak: 7, streak_line: '7-day streak' });
  });

  it('with no session the record is for the local day of now', () => {
    expect(widgetRecord(input({ hasTracks: false, session: null }), COPY.terminal, 'mono').local_day).toBe(DAY);
  });
});
