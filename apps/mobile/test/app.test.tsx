import { act, fireEvent, render, screen, within } from '@testing-library/react-native';
import { AppState } from 'react-native';
import type { Bundle } from 'core';
import type { Session as SessionRow } from '../src/db';

// An in-memory `session` table so the test can see what App reads and writes.
const mockStore = new Map<string, SessionRow>();
let mockTracks: { track: string; goal: string; position: number }[] = [];

jest.mock('../src/db', () => ({
  openDb: jest.fn(),
  getActiveTracks: jest.fn(() => mockTracks),
  completeOnboarding: jest.fn((picks: { track: string; goal: string }[]) => {
    mockTracks = picks.map((p, position) => ({ ...p, position }));
  }),
  setGoal: jest.fn((track: string, goal: string) => {
    mockTracks = mockTracks.map((t) => (t.track === track ? { ...t, goal } : t));
  }),
  addTrack: jest.fn(),
  removeTrack: jest.fn(),
  getCardStates: jest.fn(() => new Map()),
  getSession: jest.fn((day: string) => mockStore.get(day) ?? null),
  saveSession: jest.fn((day: string, cardIds: string[]) => {
    mockStore.set(day, { localDay: day, cardIds, createdAt: 1, doneAt: null });
  }),
  answer: jest.fn(() => ({ reviewId: 1, done: false })),
  getReviews: jest.fn(() => []),
}));

// The clock: `localDay` is what App asks for the calendar day, so the test moves the day by
// changing what it returns. `buildSession` is fixed so the new day's card list is known.
jest.mock('core', () => ({
  ...jest.requireActual('core'),
  localDay: jest.fn(),
  buildSession: jest.fn(),
}));

jest.mock('expo-font', () => ({ useFonts: () => [true, null] }));

// See session.test.tsx: the libraries' own jest mocks, reduced motion on.
jest.mock('react-native-worklets', () => require('react-native-worklets/lib/module/mock'));
jest.mock('react-native-reanimated', () => ({
  ...require('react-native-reanimated/mock'),
  useReducedMotion: () => true,
}));

import { buildSession, localDay } from 'core';
import { completeOnboarding, getSession, saveSession, setGoal } from '../src/db';
import App from '../App';

const full = require('../assets/content.json') as Bundle;

// Real cards from the bundle so Session renders them (same ids as session.test.tsx).
const DAY1_IDS = ['go-L2-01-interfaces-q01', 'go-L2-01-interfaces-q04', 'go-L2-01-interfaces-q02'];
const DAY2_IDS = ['go-L2-01-interfaces-q04', 'go-L2-01-interfaces-q02'];
const DAY1 = '2026-09-27';
const DAY2 = '2026-09-28';
const ZONE1 = 'Europe/Berlin';
const ZONE2 = 'Pacific/Auckland';

let today = DAY1;
let zone = ZONE1;

/** The listener App registered most recently (it re-subscribes when the session changes). */
async function foreground(state: 'background' | 'active') {
  const calls = (AppState.addEventListener as jest.Mock).mock.calls.filter(([type]) => type === 'change');
  const listener = calls[calls.length - 1]![1] as (s: string) => void;
  await act(async () => listener(state));
}

beforeAll(() => {
  const ids = new Set(full.cards.map((c) => c.id));
  for (const id of [...DAY1_IDS, ...DAY2_IDS]) expect(ids.has(id)).toBe(true);
  jest.spyOn(Intl.DateTimeFormat.prototype, 'resolvedOptions').mockImplementation(() => ({ timeZone: zone }) as Intl.ResolvedDateTimeFormatOptions);
  jest.spyOn(AppState, 'addEventListener');
  (localDay as jest.Mock).mockImplementation(() => today);
  (buildSession as jest.Mock).mockImplementation(() => DAY2_IDS);
  jest.spyOn(console, 'log').mockImplementation(() => {});
});

afterAll(() => jest.restoreAllMocks());

beforeEach(() => {
  mockTracks = [{ track: 'go', goal: 'refresh', position: 0 }];
  mockStore.clear();
  mockStore.set(DAY1, { localDay: DAY1, cardIds: DAY1_IDS, createdAt: 1, doneAt: null });
  (getSession as jest.Mock).mockClear();
  (saveSession as jest.Mock).mockClear();
  (buildSession as jest.Mock).mockClear();
  (localDay as jest.Mock).mockClear();
});

describe('App day rollover (US4 AS2)', () => {
  it('builds the new day’s session on foreground after midnight and leaves yesterday’s row alone', async () => {
    today = DAY1;
    zone = ZONE1;
    await render(<App />);
    expect(getSession).toHaveBeenCalledWith(DAY1);
    expect(saveSession).not.toHaveBeenCalled();
    expect(screen.getAllByTestId(/^dot-/)).toHaveLength(3);

    // Some progress on day 1, then the app goes to the background.
    await fireEvent.press(screen.getByTestId('option-A'));
    expect(screen.getByTestId('verdict')).toBeTruthy();
    await foreground('background');
    expect(saveSession).not.toHaveBeenCalled();

    // Midnight passes while backgrounded.
    today = DAY2;
    await foreground('active');

    expect(saveSession).toHaveBeenCalledTimes(1);
    expect(saveSession).toHaveBeenCalledWith(DAY2, DAY2_IDS, ZONE1);
    expect(buildSession).toHaveBeenCalledWith(full, expect.any(Array), expect.any(Map), DAY2, ZONE1);
    expect(getSession).toHaveBeenLastCalledWith(DAY2);
    // Yesterday: unfinished, untouched.
    expect(mockStore.get(DAY1)).toEqual({ localDay: DAY1, cardIds: DAY1_IDS, createdAt: 1, doneAt: null });

    // The new day's Session starts from scratch.
    expect(screen.getAllByTestId(/^dot-/)).toHaveLength(2);
    expect(screen.queryByTestId('verdict')).toBeNull();
  });

  it('does nothing on foreground when the day is unchanged', async () => {
    today = DAY1;
    zone = ZONE1;
    await render(<App />);
    await fireEvent.press(screen.getByTestId('option-A'));
    await foreground('background');
    await foreground('active');
    expect(saveSession).not.toHaveBeenCalled();
    expect(screen.getByTestId('verdict')).toBeTruthy();
    expect(screen.getAllByTestId(/^dot-/)).toHaveLength(3);
  });

  it('re-reads the time zone on foreground so a zone change while backgrounded counts', async () => {
    today = DAY1;
    zone = ZONE1;
    await render(<App />);
    expect(localDay).toHaveBeenLastCalledWith(expect.any(Date), ZONE1);

    // Landed in a zone where it is already tomorrow.
    zone = ZONE2;
    today = DAY2;
    await foreground('active');

    expect(localDay).toHaveBeenLastCalledWith(expect.any(Date), ZONE2);
    expect(saveSession).toHaveBeenCalledWith(DAY2, DAY2_IDS, ZONE2);
    expect(buildSession).toHaveBeenCalledWith(full, expect.any(Array), expect.any(Map), DAY2, ZONE2);
    expect(screen.getAllByTestId(/^dot-/)).toHaveLength(2);
  });
});

describe('App onboarding gate (US1)', () => {
  beforeEach(() => {
    today = DAY1;
    zone = ZONE1;
    mockStore.clear();
    mockTracks = [];
  });

  it('opens on onboarding with no active track and builds no session (FR-001, AS1)', async () => {
    await render(<App />);
    expect(screen.getByTestId('track-go')).toBeTruthy();
    expect(screen.queryByTestId('card')).toBeNull();
    expect(saveSession).not.toHaveBeenCalled();
    expect(buildSession).not.toHaveBeenCalled();
  });

  it('builds today’s session from the picks on confirm and shows its first card (AS4)', async () => {
    await render(<App />);
    await fireEvent.press(screen.getByTestId('track-kubernetes'));
    await fireEvent.press(screen.getByTestId('continue'));
    await fireEvent.press(screen.getByTestId('goal-learn'));
    await fireEvent.press(screen.getByTestId('confirm'));

    expect(completeOnboarding).toHaveBeenCalledWith([{ track: 'kubernetes', goal: 'learn' }], expect.any(Date), ZONE1);
    expect(buildSession).toHaveBeenCalledWith(full, [{ track: 'kubernetes', goal: 'learn', position: 0 }], expect.any(Map), DAY1, ZONE1);
    expect(saveSession).toHaveBeenCalledWith(DAY1, DAY2_IDS, ZONE1);
    expect(screen.getByTestId('card')).toBeTruthy();
    expect(screen.getAllByTestId(/^dot-/)).toHaveLength(2);
  });

  it('opens onboarding when every active track is gone from the bundle (retired-track edge case)', async () => {
    mockTracks = [{ track: 'retired-track', goal: 'learn', position: 0 }];
    await render(<App />);
    expect(screen.getByTestId('track-go')).toBeTruthy();
    expect(saveSession).not.toHaveBeenCalled();
  });
});

describe('App profile menu (FR-012)', () => {
  beforeEach(() => {
    today = DAY1;
    zone = ZONE1;
  });

  const cases: [string, Partial<SessionRow>, string][] = [
    ['Session', {}, 'card'],
    ['Done', { doneAt: 5 }, 'seal'],
    ['NothingDue', { cardIds: [] }, 'nothing-due'],
  ];
  it.each(cases)('opens Profile then Tracks from the avatar on %s', async (_name, row, marker) => {
    mockStore.set(DAY1, { ...mockStore.get(DAY1)!, ...row });
    await render(<App />);
    expect(screen.getByTestId(marker)).toBeTruthy();

    await fireEvent.press(screen.getByTestId('avatar'));
    expect(screen.getByTestId('profile-tracks')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('profile-tracks'));
    expect(screen.getByTestId('active-go')).toBeTruthy();
  });

  it('leaves today’s built session unchanged after a goal change (FR-006)', async () => {
    await render(<App />);
    await fireEvent.press(screen.getByTestId('avatar'));
    await fireEvent.press(screen.getByTestId('profile-tracks'));
    await fireEvent.press(within(screen.getByTestId('active-go')).getByTestId('goal-polish'));
    expect(setGoal).toHaveBeenCalledWith('go', 'polish', expect.any(Date), ZONE1);

    await fireEvent.press(screen.getByTestId('tracks-back'));
    await fireEvent.press(screen.getByTestId('profile-back'));

    expect(screen.getByTestId('card')).toBeTruthy();
    expect(screen.getAllByTestId(/^dot-/)).toHaveLength(3);
    expect(saveSession).not.toHaveBeenCalled();
    expect(buildSession).not.toHaveBeenCalled();
    expect(mockStore.get(DAY1)).toEqual({ localDay: DAY1, cardIds: DAY1_IDS, createdAt: 1, doneAt: null });
  });
});

describe('App missing-card guard (retired-track edge case)', () => {
  beforeEach(() => {
    today = DAY1;
    zone = ZONE1;
  });

  it('skips a saved card that is no longer in the bundle and keeps the stored row', async () => {
    const saved = ['retired-L1-01-gone-q01', ...DAY1_IDS];
    mockStore.set(DAY1, { localDay: DAY1, cardIds: saved, createdAt: 1, doneAt: null });
    await render(<App />);
    expect(screen.getByTestId('card')).toBeTruthy();
    expect(screen.getAllByTestId(/^dot-/)).toHaveLength(3);
    expect(mockStore.get(DAY1)!.cardIds).toEqual(saved);
    expect(saveSession).not.toHaveBeenCalled();
  });

  it('shows nothing due when every saved card is gone from the bundle', async () => {
    mockStore.set(DAY1, { localDay: DAY1, cardIds: ['retired-L1-01-gone-q01'], createdAt: 1, doneAt: null });
    await render(<App />);
    expect(screen.getByTestId('nothing-due')).toBeTruthy();
    expect(screen.queryByTestId('card')).toBeNull();
  });
});
