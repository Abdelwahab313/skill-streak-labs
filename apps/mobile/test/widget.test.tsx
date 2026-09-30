// 008 SC-009, FR-002, FR-012: the hook writes the widget record once per state change, never on
// a timer or an unchanged render; SC-008: without the native module both calls are no-ops.
import { render } from '@testing-library/react-native';
import type { AppView, Session, Skin } from 'app';

let mockReviews: { cardId: string }[] = [];
jest.mock('../src/db', () => ({ getReviews: jest.fn(() => mockReviews) }));
let mockNow = new Date('2026-12-21T09:30:00Z');
jest.mock('../src/clock', () => ({ clock: { now: () => mockNow, timeZone: () => 'Europe/Berlin' } }));
const mockSet = jest.fn(async (_json: string) => {});
jest.mock('../modules/skillstreak-widget', () => ({ setWidgetState: (json: string) => mockSet(json), clearWidgetState: jest.fn(async () => {}) }));

import { useWidgetSync } from '../src/widget';

const DAY = '2026-12-21';
const ids = Array.from({ length: 12 }, (_, i) => `c${i}`);
const session = (over: Partial<Session> = {}): Session => ({ localDay: DAY, cardIds: ids, createdAt: 1, doneAt: null, ...over });

function view(over: Partial<AppView> = {}): AppView {
  const s = session();
  return {
    today: { session: s, timeZone: 'Europe/Berlin' },
    doneDay: null,
    updateRequired: false,
    playable: (x) => x,
    effectiveTracks: () => [],
    reloadToday: () => {},
    clear: () => {},
    markDone: () => {},
    sync: () => {},
    pauseSync: () => {},
    ...over,
  };
}

interface Props {
  v: AppView;
  s: Session | null;
  remaining: number | null;
  skin: Skin;
  streak?: number | null;
}
function Harness({ v, s, remaining, skin, streak }: Props) {
  useWidgetSync({ view: v, session: s, remaining, skin, streak });
  return null;
}

const written = () => mockSet.mock.calls.map(([json]) => JSON.parse(json));

beforeEach(() => {
  mockSet.mockClear();
  mockReviews = [];
  mockNow = new Date('2026-12-21T09:30:00Z');
});

describe('useWidgetSync (008 SC-009)', () => {
  it('writes once on mount, once per answer, once on done, once on a skin change, none otherwise', async () => {
    const v = view();
    const r = await render(<Harness v={v} s={session()} remaining={null} skin="terminal" />);
    expect(written()).toHaveLength(1);
    expect(written()[0]).toMatchObject({ state: 'due', remaining: 12, total: 12, line: '12 due', label_font: 'mono' });

    for (const [n, left] of [[1, 11], [2, 10], [3, 9]] as const) {
      mockReviews = ids.slice(0, n).map((cardId) => ({ cardId }));
      await r.rerender(<Harness v={v} s={session()} remaining={left} skin="terminal" />);
    }
    expect(written()).toHaveLength(4);
    expect(written()[3]).toMatchObject({ remaining: 9, line: '9 due' });

    await r.rerender(<Harness v={view({ doneDay: DAY })} s={session()} remaining={9} skin="terminal" />);
    expect(written()).toHaveLength(5);
    expect(written()[4]).toMatchObject({ state: 'done', line: '✔ exit 0' });

    await r.rerender(<Harness v={view({ doneDay: DAY })} s={session()} remaining={9} skin="plain" />);
    expect(written()).toHaveLength(6);
    expect(written()[5]).toMatchObject({ state: 'done', line: 'Done for today', title: 'SkillStreak', label_font: 'sans' });

    await r.rerender(<Harness v={view({ doneDay: DAY })} s={session()} remaining={9} skin="plain" />);
    expect(written()).toHaveLength(6);
  });

  it('never writes from a timer', async () => {
    jest.useFakeTimers();
    try {
      await render(<Harness v={view()} s={session()} remaining={null} skin="terminal" />);
      expect(written()).toHaveLength(1);
      jest.advanceTimersByTime(3_600_000);
      expect(written()).toHaveLength(1);
    } finally {
      jest.useRealTimers();
    }
  });

  it('clear() leaves a none record', async () => {
    const r = await render(<Harness v={view()} s={session()} remaining={null} skin="terminal" />);
    await r.rerender(<Harness v={view({ today: null })} s={null} remaining={null} skin="terminal" />);
    expect(written()).toHaveLength(2);
    expect(written()[1]).toMatchObject({ state: 'none', line: 'not started' });
  });

  it('skips a session that is not for today', async () => {
    await render(<Harness v={view()} s={session({ localDay: '2026-12-20' })} remaining={null} skin="terminal" />);
    expect(written()).toHaveLength(0);
  });

  it('a rejected native write does not throw and warns once', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    mockSet.mockRejectedValueOnce(new Error('boom'));
    await render(<Harness v={view()} s={session()} remaining={null} skin="terminal" />);
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(warn).toHaveBeenCalledTimes(1);
    warn.mockRestore();
  });
});

describe('the streak line (008 T023, US4)', () => {
  it('writes once when the streak changes, with the streak line, and not when it stays', async () => {
    const v = view({ doneDay: DAY });
    const r = await render(<Harness v={v} s={session()} remaining={null} skin="terminal" streak={6} />);
    expect(written()).toHaveLength(1);
    expect(written()[0]).toMatchObject({ streak: 6, streak_line: 'uptime 6d' });
    await r.rerender(<Harness v={v} s={session()} remaining={null} skin="terminal" streak={7} />);
    expect(written()).toHaveLength(2);
    expect(written()[1]).toMatchObject({ streak: 7, streak_line: 'uptime 7d' });
    await r.rerender(<Harness v={v} s={session()} remaining={null} skin="terminal" streak={7} />);
    expect(written()).toHaveLength(2);
  });
});

describe('skillstreak-widget without the native module (008 SC-008)', () => {
  it('resolves both calls as no-ops', async () => {
    const actual = jest.requireActual('../modules/skillstreak-widget') as typeof import('../modules/skillstreak-widget');
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    await expect(actual.setWidgetState('{}')).resolves.toBeUndefined();
    await expect(actual.clearWidgetState()).resolves.toBeUndefined();
    expect(warn).not.toHaveBeenCalled();
    warn.mockRestore();
  });
});
