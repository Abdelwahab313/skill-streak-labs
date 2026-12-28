import { fireEvent, render, screen } from '@testing-library/react-native';
import type { Bundle } from 'core';
import type { Review } from '../src/db';

jest.mock('../src/db', () => ({
  dayRecords: jest.fn(() => []),
  answer: jest.fn(() => ({ reviewId: 1, done: false })),
  overrule: jest.fn(() => true),
  getReviews: jest.fn((): Review[] => []),
  // 006: Done reads the door schedule; one done day, so no card here.
  getKv: jest.fn(() => null),
  setKv: jest.fn(),
  localSummary: jest.fn(() => ({ daysDone: 1, activeTracks: ['go'] })),
}));
jest.mock('../src/auth', () => ({ currentEmail: jest.fn(async () => null) }));

// The libraries' own jest mocks (the real modules need the native worklets runtime; see
// docs.swmansion.com "Testing with Jest"), with reduced motion on: Done renders its final
// state with no animation (T022 Verify).
jest.mock('react-native-worklets', () => require('react-native-worklets/lib/module/mock'));
jest.mock('react-native-reanimated', () => ({
  ...require('react-native-reanimated/mock'),
  useReducedMotion: () => true,
}));

import { answer, getReviews, overrule } from '../src/db';
import { Done, NothingDue } from '../src/screens/Done';
import { Session } from '../src/screens/Session';
import { colors } from '../src/theme';

const full = require('../assets/content.json') as Bundle;

// One card per input mode from the real bundle (order is exercised in inputs.test.tsx).
const IDS = {
  options: 'go-L2-01-interfaces-q01', // answer.key 'C'
  typed: 'go-L2-01-interfaces-q04', // accepted ['type']
  reveal: 'go-L2-01-interfaces-q02',
};
const cardIds = [IDS.options, IDS.typed, IDS.reveal];
const bundle: Bundle = { ...full, cards: full.cards.filter((c) => cardIds.includes(c.id)) };
const TZ = 'Europe/Berlin';
const DAY = '2026-09-27';

beforeAll(() => {
  const byId = new Map(bundle.cards.map((c) => [c.id, c]));
  expect(byId.get(IDS.options)).toMatchObject({ input: 'options', answer: { key: 'C' } });
  expect(byId.get(IDS.typed)).toMatchObject({ input: 'typed', answer: { accepted: ['type'] } });
  expect(byId.get(IDS.reveal)).toMatchObject({ input: 'reveal' });
});

afterEach(() => jest.clearAllMocks());

const state = (testID: string) => screen.getByTestId(testID).props.accessibilityState;

describe('Session', () => {
  it('selects, checks, records the verdicts, and hands off after the last next (US1 AS1-AS3)', async () => {
    const onDone = jest.fn();
    const log = jest.spyOn(console, 'log').mockImplementation(() => {});
    await render(<Session bundle={bundle} session={{ localDay: DAY, cardIds }} onDone={onDone} />);
    expect(screen.getByTestId('card')).toBeTruthy();
    expect(screen.getAllByTestId(/^dot-/)).toHaveLength(3);

    // 1: options. Check is disabled until a selection; a changed selection is not graded.
    expect(state('check').disabled).toBe(true);
    await fireEvent.press(screen.getByTestId('check'));
    expect(answer).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByTestId('option-A'));
    await fireEvent.press(screen.getByTestId('option-B'));
    expect(screen.queryByTestId('verdict')).toBeNull();
    expect(answer).not.toHaveBeenCalled();
    expect(state('check').disabled).toBe(false);
    await fireEvent.press(screen.getByTestId('check'));
    expect(screen.getByTestId('verdict')).toHaveTextContent('fail');
    expect(screen.getByTestId('diff-chosen')).toHaveTextContent('- B');
    expect(screen.getByTestId('diff-correct')).toHaveTextContent('+ C');
    expect(screen.queryByTestId('overrule')).toBeNull(); // FR-005: typed cards only
    expect(answer).toHaveBeenCalledTimes(1);
    expect(log).toHaveBeenCalledWith('verdict_ms', expect.any(Number));
    expect(screen.queryByTestId('check')).toBeNull();
    await fireEvent.press(screen.getByTestId('next'));
    expect(onDone).not.toHaveBeenCalled();

    // 2: typed, right answer; the Check button carries the `submit` id here.
    expect(screen.queryByTestId('verdict')).toBeNull();
    await fireEvent.changeText(screen.getByTestId('typed'), ' type ');
    await fireEvent.press(screen.getByTestId('submit'));
    expect(screen.getByTestId('verdict')).toHaveTextContent('pass');
    await fireEvent.press(screen.getByTestId('next'));

    // 3: reveal, self-graded pass; no Check button while selecting.
    expect(screen.queryByTestId('check')).toBeNull();
    await fireEvent.press(screen.getByTestId('reveal'));
    await fireEvent.press(screen.getByTestId('pass'));
    expect(screen.getByTestId('verdict')).toHaveTextContent('pass');
    expect(onDone).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByTestId('next'));
    expect(onDone).toHaveBeenCalledTimes(1);

    expect(answer).toHaveBeenCalledTimes(3);
    const calls = (answer as jest.Mock).mock.calls.map(([a]) => a);
    expect(calls[0]).toMatchObject({ cardId: IDS.options, track: 'go', localDay: DAY, verdict: 'fail', selfGraded: false, timeZone: expect.any(String) });
    expect(calls[1]).toMatchObject({ cardId: IDS.typed, verdict: 'pass', selfGraded: false });
    expect(calls[2]).toMatchObject({ cardId: IDS.reveal, verdict: 'pass', selfGraded: true });
    for (const c of calls) {
      expect(c.msTaken).toBeGreaterThanOrEqual(0);
      expect(c.now).toBeInstanceOf(Date);
    }
    log.mockRestore();
  });

  it('stores nothing when unmounted with a selection but no Check (SC-004)', async () => {
    const view = await render(<Session bundle={bundle} session={{ localDay: DAY, cardIds }} onDone={jest.fn()} />);
    await fireEvent.press(screen.getByTestId('option-C'));
    await view.unmount();
    expect(answer).not.toHaveBeenCalled();
  });

  it('grades once on a double Check', async () => {
    await render(<Session bundle={bundle} session={{ localDay: DAY, cardIds }} onDone={jest.fn()} />);
    await fireEvent.press(screen.getByTestId('option-C'));
    const check = screen.getByTestId('check');
    await fireEvent.press(check);
    await fireEvent.press(check);
    expect(answer).toHaveBeenCalledTimes(1);
  });

  it('lets a typed fail be overruled to pass, once (US3 AS3)', async () => {
    (answer as jest.Mock).mockReturnValueOnce({ reviewId: 42, done: false });
    await render(<Session bundle={bundle} session={{ localDay: DAY, cardIds: [IDS.typed] }} onDone={jest.fn()} />);
    await fireEvent.changeText(screen.getByTestId('typed'), 'struct');
    await fireEvent.press(screen.getByTestId('submit'));
    expect(screen.getByTestId('verdict')).toHaveTextContent('fail');
    expect(screen.getByTestId('dot-0')).toHaveStyle({ backgroundColor: colors.error });

    await fireEvent.press(screen.getByTestId('overrule'));
    expect(screen.getByTestId('verdict')).toHaveTextContent('pass');
    expect(screen.getByTestId('dot-0')).toHaveStyle({ backgroundColor: colors.accent });
    expect(screen.queryByTestId('overrule')).toBeNull();
    // The shared flow stores the overrule on Next (014 FR-032), so it can still be undone before then.
    expect(overrule).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByTestId('next'));
    expect(overrule).toHaveBeenCalledTimes(1);
    expect(overrule).toHaveBeenCalledWith(42, 'typed', expect.any(Date), undefined);
  });

  it('moves on when the db refuses the overrule at Next', async () => {
    (overrule as jest.Mock).mockReturnValueOnce(false);
    const onDone = jest.fn();
    (answer as jest.Mock).mockReturnValueOnce({ reviewId: 43, done: false });
    await render(<Session bundle={bundle} session={{ localDay: DAY, cardIds: [IDS.typed] }} onDone={onDone} />);
    await fireEvent.changeText(screen.getByTestId('typed'), 'struct');
    await fireEvent.press(screen.getByTestId('submit'));
    await fireEvent.press(screen.getByTestId('overrule'));
    await fireEvent.press(screen.getByTestId('next'));
    expect(overrule).toHaveBeenCalledTimes(1);
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  describe('resume (US4 AS1)', () => {
    // 12 go cards with the known typed card sixth, so the resumed card is recognisable.
    const others = full.cards.filter((c) => c.track === 'go' && !cardIds.includes(c.id)).slice(0, 11);
    const ids12 = [...others.slice(0, 5).map((c) => c.id), IDS.typed, ...others.slice(5).map((c) => c.id)];
    const bundle12: Bundle = { ...full, cards: full.cards.filter((c) => ids12.includes(c.id)) };
    const review = (i: number, over: Partial<Review>): Review => ({
      id: i + 1,
      cardId: ids12[i]!,
      localDay: DAY,
      answeredAt: 0,
      verdict: 'pass',
      overruled: false,
      selfGraded: false,
      msTaken: 0,
      cardBefore: null,
      xp: 0,
      ...over,
    });

    it('starts at the first card without a review and seeds the dots from existing ones', async () => {
      expect(ids12).toHaveLength(12);
      (getReviews as jest.Mock).mockReturnValueOnce([
        review(0, {}),
        review(1, { verdict: 'fail' }),
        review(2, { verdict: 'pass', overruled: true }),
        review(3, { verdict: 'fail' }),
        review(4, {}),
      ]);
      const onDone = jest.fn();
      await render(<Session bundle={bundle12} session={{ localDay: DAY, cardIds: ids12 }} onDone={onDone} />);
      expect(getReviews).toHaveBeenCalledWith(DAY);
      expect(screen.getByTestId('typed')).toBeTruthy(); // card 6
      expect(screen.queryByTestId('verdict')).toBeNull();
      const dots = screen.getAllByTestId(/^dot-/);
      expect(dots).toHaveLength(12);
      const expected = [colors.accent, colors.error, colors.accent, colors.error, colors.accent];
      expected.forEach((c, i) => expect(dots[i]).toHaveStyle({ backgroundColor: c }));
      for (let i = 5; i < 12; i++) expect(dots[i]).not.toHaveStyle({ backgroundColor: colors.accent });
      expect(dots[5]).toHaveStyle({ borderColor: colors.text }); // the ring sits on card 6
      expect(onDone).not.toHaveBeenCalled();
    });

    it('hands off at once when every card already has a review', async () => {
      (getReviews as jest.Mock).mockReturnValueOnce(ids12.map((_, i) => review(i, {})));
      const onDone = jest.fn();
      await render(<Session bundle={bundle12} session={{ localDay: DAY, cardIds: ids12 }} onDone={onDone} />);
      expect(screen.queryByTestId('card')).toBeNull();
      expect(onDone).toHaveBeenCalledTimes(1);
    });
  });
});

describe('Done', () => {
  it('shows the summary line from the day’s reviews and the next-session time', async () => {
    const t0 = Date.parse('2026-09-27T10:00:00Z');
    const review = (over: Partial<Review>): Review => ({
      id: 1,
      cardId: 'x',
      localDay: DAY,
      answeredAt: t0,
      verdict: 'pass',
      overruled: false,
      selfGraded: false,
      msTaken: 0,
      cardBefore: null,
      xp: 0,
      ...over,
    });
    (getReviews as jest.Mock).mockReturnValueOnce([
      review({ id: 1, answeredAt: t0 + 5_000, msTaken: 5_000 }), // session started at t0
      review({ id: 2, answeredAt: t0 + 60_000, verdict: 'fail' }),
      review({ id: 3, answeredAt: t0 + 125_000, verdict: 'pass', overruled: true }),
    ]);
    await render(<Done localDay={DAY} timeZone={TZ} />);
    expect(getReviews).toHaveBeenCalledWith(DAY);
    expect(screen.getByTestId('summary')).toHaveTextContent('real 2:05 · 67% first-attempt');
    expect(screen.getByTestId('seal')).toHaveTextContent('✔ exit 0');
    expect(screen.getByTestId('next-session')).toHaveTextContent(/^next session opens at \w{3} 04:00$/);
  });

  it('renders the nothing-due state', async () => {
    await render(<NothingDue timeZone={TZ} />);
    expect(screen.getByTestId('nothing-due')).toHaveTextContent('nothing due today');
    expect(screen.getByTestId('next-session')).toHaveTextContent(/^next session opens at/);
  });
});
