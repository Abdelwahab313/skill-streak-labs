import { act, fireEvent, render, screen, within } from '@testing-library/react-native';
import { AppState, Linking } from 'react-native';
import type { Bundle } from 'core';
import type { Session as SessionRow } from '../src/db';

// An in-memory `session` table so the test can see what App reads and writes.
const mockStore = new Map<string, SessionRow>();
let mockTracks: { track: string; goal: string; position: number }[] = [];
const mockKv = new Map<string, string>();
const mockReviews = new Map<string, object[]>();

jest.mock('../src/db', () => ({
  dayRecords: jest.fn(() => []),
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
  getReviews: jest.fn((day: string) => mockReviews.get(day) ?? []),
  getKv: jest.fn((key: string) => mockKv.get(key) ?? null),
  setKv: jest.fn((key: string, value: string) => void mockKv.set(key, value)),
  hasLocalData: jest.fn(() => true),
  localSummary: jest.fn(() => ({ daysDone: 1, activeTracks: ['go'] })),
  markAllUnsynced: jest.fn(),
  pendingBatch: jest.fn(() => ({ reviews: [], sessions: [], track_events: [] })),
  unsyncedCount: jest.fn(() => 0),
  wipeLocal: jest.fn(() => {
    mockTracks = [];
    mockStore.clear();
  }),
  // 005
  pendingInstallBatch: jest.fn(() => ({ days: [], signals: [] })),
  markInstallSynced: jest.fn(),
  uncapturedDoneDays: jest.fn(() => []),
  markCaptured: jest.fn(),
  recordFakeDoorTap: jest.fn(),
  recordInvite: jest.fn(),
  recordWorkDomain: jest.fn(),
}));

jest.mock('../src/analytics', () => ({
  captureDayDone: jest.fn(),
  captureInstallLinked: jest.fn(),
  flushAnalytics: jest.fn(async () => {}),
  dropQueuedEvents: jest.fn(),
}));

jest.mock('../src/auth', () => ({
  methods: ['google', 'email'],
  accessToken: jest.fn(async () => null),
  currentEmail: jest.fn(async () => null),
  onAuthChange: jest.fn(() => () => {}),
  signOut: jest.fn(async () => {}),
  sendEmailCode: jest.fn(async () => {}),
  verifyEmailCode: jest.fn(async () => {}),
  signInWithApple: jest.fn(async () => true),
  signInWithGoogle: jest.fn(async () => true),
}));

// The real decision and timezone logic over the mocked db; network calls are stubs.
const mockSynced = new Set<() => void>();
jest.mock('../src/sync', () => ({
  ...jest.requireActual('../src/sync'),
  onSynced: jest.fn((l: () => void) => {
    mockSynced.add(l);
    return () => mockSynced.delete(l);
  }),
  syncNow: jest.fn(() => Promise.resolve()),
  getSyncStatus: jest.fn(() => 'ok'),
  putMe: jest.fn(),
  restore: jest.fn(async () => {}),
  deleteData: jest.fn(async () => {}),
  deleteAccount: jest.fn(async () => {}),
  // The store's noteTimeZone writes the store's kv; here kv is the mocked db's.
  noteTimeZone: jest.fn((zone: string, now: Date) => {
    if (mockKv.get('tz') === zone) return;
    mockKv.set('tz', zone);
    mockKv.set('tz_since', String(now.getTime()));
  }),
}));

jest.mock('../src/reminder', () => ({
  assertReminder: jest.fn(async () => {}),
  cancelAllReminders: jest.fn(async () => {}),
  registerPush: jest.fn(async () => {}),
  onReminderOpened: jest.fn(() => () => {}),
  reminderPermission: jest.fn(async () => 'undetermined'),
  requestReminderPermission: jest.fn(async () => 'granted'),
}));

let mockReachable: ((e: { isInternetReachable?: boolean }) => void) | null = null;
jest.mock('expo-network', () => ({
  addNetworkStateListener: jest.fn((listener: (e: { isInternetReachable?: boolean }) => void) => {
    mockReachable = listener;
    return { remove: jest.fn() };
  }),
}));

// The clock: `localDay` is what App asks for the calendar day, so the test moves the day by
// changing what it returns. `buildSession` is fixed so the new day's card list is known.
jest.mock('core', () => ({
  ...jest.requireActual('core'),
  localDay: jest.fn(),
  buildSession: jest.fn(),
}));

jest.mock('expo-font', () => ({ useFonts: () => [true, null] }));

let mockUpdateId: string | null = null;
jest.mock('expo-updates', () => ({
  get updateId() {
    return mockUpdateId;
  },
}));

// See session.test.tsx: the libraries' own jest mocks, reduced motion on.
jest.mock('react-native-worklets', () => require('react-native-worklets/lib/module/mock'));
jest.mock('react-native-reanimated', () => ({
  ...require('react-native-reanimated/mock'),
  useReducedMotion: () => true,
}));

import { buildSession, localDay } from 'core';
import { captureInstallLinked } from '../src/analytics';
import { completeOnboarding, getSession, hasLocalData, recordWorkDomain, saveSession, setGoal, setKv } from '../src/db';
import { accessToken, currentEmail, signOut } from '../src/auth';
import { assertReminder, cancelAllReminders, registerPush, requestReminderPermission } from '../src/reminder';
import { getSyncStatus, putMe, restore, syncNow } from '../src/sync';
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
  (currentEmail as jest.Mock).mockResolvedValue(null);
  mockTracks = [{ track: 'go', goal: 'refresh', position: 0 }];
  mockKv.clear();
  mockReviews.clear();
  mockStore.clear();
  mockStore.set(DAY1, { localDay: DAY1, cardIds: DAY1_IDS, createdAt: 1, doneAt: null });
  (getSession as jest.Mock).mockClear();
  (saveSession as jest.Mock).mockClear();
  (buildSession as jest.Mock).mockClear();
  (localDay as jest.Mock).mockClear();
});

describe('App reminder wiring (004 FR-005, FR-008)', () => {
  it('asserts the reminder and registers push at open, after a session is done, and never asks the permission', async () => {
    (assertReminder as jest.Mock).mockClear();
    (registerPush as jest.Mock).mockClear();
    (requestReminderPermission as jest.Mock).mockClear();
    mockTracks = [];
    await render(<App />);
    expect(assertReminder).toHaveBeenCalledTimes(1);
    expect(registerPush).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('track-go')).toBeTruthy(); // onboarding
    expect(requestReminderPermission).not.toHaveBeenCalled();
  });

  it('re-asserts the reminder after every sync, so a day done on another install drops today (004 FR-006, FR-009)', async () => {
    mockTracks = [];
    await render(<App />);
    (assertReminder as jest.Mock).mockClear();
    mockSynced.forEach((l) => l());
    expect(assertReminder).toHaveBeenCalledTimes(1);
  });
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
    await fireEvent.press(screen.getByTestId('check'));
    expect(screen.getByTestId('verdict')).toBeTruthy();
    await foreground('background');
    expect(saveSession).not.toHaveBeenCalled();

    // The learner day turns (04:00) while backgrounded.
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
    await fireEvent.press(screen.getByTestId('check'));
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

  it.each([
    [null, 'embedded'],
    ['3f2a9c1e-77b0-4d2e-9a51-0c6f1b2d4e8a', '3f2a9c1e'],
  ])('shows the version and update id %s on Profile (009 T014)', async (id, shown) => {
    mockUpdateId = id;
    await render(<App />);
    await fireEvent.press(screen.getByTestId('avatar'));
    expect(screen.getByTestId('profile-version')).toHaveTextContent(`v1.0.0 · ${shown}`);
    mockUpdateId = null;
  });

  // 008 FR-004: the widget's tap opens skillstreak://today.
  it('opens the day screen from skillstreak://today, cold and from Profile (008 US3)', async () => {
    let onUrl: ((e: { url: string }) => void) | null = null;
    jest.mocked(Linking.getInitialURL).mockResolvedValueOnce('skillstreak://today');
    jest.mocked(Linking.addEventListener).mockImplementationOnce(((_: string, h: (e: { url: string }) => void) => {
      onUrl = h;
      return { remove: () => {} };
    }) as never);
    await render(<App />);
    expect(screen.getByTestId('card')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('avatar'));
    expect(screen.getByTestId('profile-tracks')).toBeTruthy();
    await act(async () => onUrl!({ url: 'skillstreak://today' }));
    expect(screen.getByTestId('card')).toBeTruthy();
    expect(screen.queryByTestId('profile-tracks')).toBeNull();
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

describe('sign-in prompt and sync (FR-002, FR-003, FR-013, FR-014)', () => {
  const review = (cardId: string) => ({ cardId, verdict: 'pass', overruled: false, answeredAt: 2_000, msTaken: 1_000 });
  /** Every card of `day` already answered, so Session hands off to Done on mount: the session becomes done. */
  const answeredDay = (day: string, ids: string[]) => {
    mockStore.set(day, { localDay: day, cardIds: ids, createdAt: 1, doneAt: null });
    mockReviews.set(day, ids.map(review));
  };

  beforeEach(() => {
    today = DAY1;
    zone = ZONE1;
    (accessToken as jest.Mock).mockResolvedValue(null);
    (syncNow as jest.Mock).mockClear();
    (syncNow as jest.Mock).mockImplementation(() => Promise.resolve());
    (captureInstallLinked as jest.Mock).mockClear();
  });

  it('prompts after the first session done, and not now returns to Done', async () => {
    answeredDay(DAY1, DAY1_IDS);
    await render(<App />);
    expect(await screen.findByTestId('signin-not-now')).toBeTruthy();
    expect(mockKv.get('signin_prompt_day')).toBe(DAY1);

    await fireEvent.press(screen.getByTestId('signin-not-now'));
    expect(screen.getByTestId('seal')).toBeTruthy();
  });

  it('does not prompt again the same day', async () => {
    mockKv.set('signin_prompt_day', DAY1);
    answeredDay(DAY1, DAY1_IDS);
    await render(<App />);
    await act(async () => {});
    expect(screen.queryByTestId('signin-not-now')).toBeNull();
    expect(screen.getByTestId('seal')).toBeTruthy();
  });

  it('prompts again the next day', async () => {
    mockKv.set('signin_prompt_day', DAY1);
    today = DAY2;
    answeredDay(DAY2, DAY2_IDS);
    await render(<App />);
    expect(await screen.findByTestId('signin-not-now')).toBeTruthy();
    expect(mockKv.get('signin_prompt_day')).toBe(DAY2);
  });

  it('does not prompt a signed-in learner', async () => {
    (accessToken as jest.Mock).mockResolvedValue('token');
    answeredDay(DAY1, DAY1_IDS);
    await render(<App />);
    await act(async () => {});
    expect(screen.queryByTestId('signin-not-now')).toBeNull();
    expect(screen.getByTestId('seal')).toBeTruthy();
  });

  it('never prompts during onboarding', async () => {
    mockTracks = [];
    await render(<App />);
    await act(async () => {});
    expect(screen.queryByTestId('signin-not-now')).toBeNull();
    await fireEvent.press(screen.getByTestId('track-kubernetes'));
    await fireEvent.press(screen.getByTestId('continue'));
    await fireEvent.press(screen.getByTestId('goal-learn'));
    await fireEvent.press(screen.getByTestId('confirm'));
    await act(async () => {});
    expect(screen.queryByTestId('signin-not-now')).toBeNull();
    expect(screen.getByTestId('card')).toBeTruthy();
  });

  it('answers while a sync never finishes (FR-003)', async () => {
    (syncNow as jest.Mock).mockImplementation(() => new Promise(() => {}));
    await render(<App />);
    expect(syncNow).toHaveBeenCalled();
    await fireEvent.press(screen.getByTestId('option-A'));
    await fireEvent.press(screen.getByTestId('check'));
    expect(screen.getByTestId('verdict')).toBeTruthy();
  });

  it('re-asserts the reminder when the day is done, as at open (004 FR-005)', async () => {
    answeredDay(DAY1, DAY1_IDS);
    (assertReminder as jest.Mock).mockClear();
    await render(<App />);
    await screen.findByTestId('signin-not-now');
    expect(assertReminder).toHaveBeenCalledTimes(2);
    expect(requestReminderPermission).not.toHaveBeenCalled();
  });

  it('syncs at open, on foreground, when the internet comes back, and on done (FR-014)', async () => {
    answeredDay(DAY1, DAY1_IDS);
    await render(<App />);
    await screen.findByTestId('signin-not-now');
    const atOpenAndDone = (syncNow as jest.Mock).mock.calls.length;
    expect(atOpenAndDone).toBe(2);

    await foreground('active');
    expect(syncNow).toHaveBeenCalledTimes(3);

    await act(async () => mockReachable!({ isInternetReachable: false }));
    await act(async () => mockReachable!({ isInternetReachable: true }));
    expect(syncNow).toHaveBeenCalledTimes(4);
  });

  it('records a new zone in kv on foreground (FR-013)', async () => {
    await render(<App />);
    expect(mockKv.get('tz')).toBe(ZONE1);
    zone = ZONE2;
    await foreground('active');
    expect(mockKv.get('tz')).toBe(ZONE2);
    expect(Number(mockKv.get('tz_since'))).toBeGreaterThan(0);
  });

  it('shows the update notice when the API refuses this version', async () => {
    (getSyncStatus as jest.Mock).mockReturnValueOnce('update_required');
    await render(<App />);
    expect(await screen.findByTestId('update-required')).toBeTruthy();
  });

  it('after sign-in links the install and uploads when the account is empty', async () => {
    answeredDay(DAY1, DAY1_IDS);
    (putMe as jest.Mock).mockResolvedValue({ learner_id: 'learner-1', summary: { days_done: 0, active_tracks: [] } });
    await render(<App />);
    await screen.findByTestId('signin-google');
    (syncNow as jest.Mock).mockClear();
    (accessToken as jest.Mock).mockResolvedValue('token');
    await fireEvent.press(screen.getByTestId('signin-google'));
    expect(putMe).toHaveBeenCalled();
    expect(mockKv.get('learner_id')).toBe('learner-1');
    expect(syncNow).toHaveBeenCalled();
    // 006 FR-009: the first sign-in on the install ends on the work-email step.
    await fireEvent.press(screen.getByTestId('work-skip'));
    expect(screen.getByTestId('seal')).toBeTruthy();
  });

  it('captures install_linked once with the learner id from PUT /v1/me after a successful sign-in (005 FR-017)', async () => {
    answeredDay(DAY1, DAY1_IDS);
    (putMe as jest.Mock).mockResolvedValue({ learner_id: 'learner-9', summary: { days_done: 0, active_tracks: [] } });
    await render(<App />);
    await screen.findByTestId('signin-google');
    expect(captureInstallLinked).not.toHaveBeenCalled();
    (accessToken as jest.Mock).mockResolvedValue('token');
    await fireEvent.press(screen.getByTestId('signin-google'));
    expect(captureInstallLinked).toHaveBeenCalledTimes(1);
    expect(captureInstallLinked).toHaveBeenCalledWith('learner-9');
  });

  it('after sign-in on an empty phone restores the account', async () => {
    answeredDay(DAY1, DAY1_IDS);
    (hasLocalData as jest.Mock).mockReturnValueOnce(false);
    (putMe as jest.Mock).mockResolvedValue({ learner_id: 'learner-2', summary: { days_done: 4, active_tracks: ['go'] } });
    await render(<App />);
    await screen.findByTestId('signin-google');
    await fireEvent.press(screen.getByTestId('signin-google'));
    expect(restore).toHaveBeenCalledWith('learner-2');
  });

  it('signs out again and stays on SignIn when PUT /v1/me fails', async () => {
    answeredDay(DAY1, DAY1_IDS);
    (putMe as jest.Mock).mockRejectedValue(new Error('offline'));
    await render(<App />);
    await screen.findByTestId('signin-google');
    await fireEvent.press(screen.getByTestId('signin-google'));
    expect(signOut).toHaveBeenCalled();
    expect(screen.getByTestId('signin-error')).toBeTruthy();
    expect(captureInstallLinked).not.toHaveBeenCalled();
  });
});

describe('account row and avatar (FR-002 "any time from the profile menu")', () => {
  beforeEach(() => {
    today = DAY1;
    zone = ZONE1;
    (currentEmail as jest.Mock).mockResolvedValue(null);
  });

  it('opens SignIn from the account row when signed out, and not now returns to the profile', async () => {
    await render(<App />);
    expect(screen.getByTestId('avatar-glyph')).toHaveTextContent('~');
    await fireEvent.press(screen.getByTestId('avatar'));
    expect(screen.getByTestId('profile-account')).toHaveTextContent(/sign in to back up your progress/);
    await fireEvent.press(screen.getByTestId('profile-account'));
    expect(screen.getByTestId('signin-google')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('signin-not-now'));
    expect(screen.getByTestId('profile-tracks')).toBeTruthy();
  });

  it('shows the account email in the row and its first letter on the avatar when signed in', async () => {
    (currentEmail as jest.Mock).mockResolvedValue('ada@example.com');
    await render(<App />);
    await act(async () => {});
    expect(screen.getByTestId('avatar-glyph')).toHaveTextContent('A');
    await fireEvent.press(screen.getByTestId('avatar'));
    expect(screen.getByTestId('profile-account')).toHaveTextContent(/ada@example\.com/);
  });
});

describe('skin and privacy rows (011 FR-013, FR-020)', () => {
  beforeEach(() => {
    today = DAY1;
    zone = ZONE1;
  });

  it('switching to Plain persists under kv.skin and relabels every later screen, changing nothing else (US3 AS2)', async () => {
    await render(<App />);
    await fireEvent.press(screen.getByTestId('option-A'));
    await fireEvent.press(screen.getByTestId('check'));
    expect(screen.getByTestId('verdict')).toHaveTextContent('fail');
    await fireEvent.press(screen.getByTestId('avatar'));
    await fireEvent.press(screen.getByTestId('skin-plain'));
    expect(mockKv.get('skin')).toBe('plain');
    expect(screen.getByTestId('skin-plain').props.accessibilityState).toEqual({ selected: true });
    await fireEvent.press(screen.getByTestId('profile-back'));
    // Profile replaced Session, so it remounts from the stored reviews (none in this mock): the same
    // day, the same three dots, no new session; answering now reads in the Plain vocabulary.
    expect(screen.getAllByTestId(/^dot-/)).toHaveLength(3);
    expect(saveSession).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByTestId('option-A'));
    await fireEvent.press(screen.getByTestId('check'));
    expect(screen.getByTestId('verdict')).toHaveTextContent('incorrect');
    expect(screen.getByTestId('next')).toHaveTextContent('Next');
  });

  it('starts on the stored skin', async () => {
    mockKv.set('skin', 'plain');
    await render(<App />);
    await fireEvent.press(screen.getByTestId('avatar'));
    expect(screen.getByTestId('skin-plain').props.accessibilityState).toEqual({ selected: true });
    expect(screen.getByText('Appearance')).toBeTruthy();
  });

  it('the privacy row opens the site policy (007 T018)', async () => {
    const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(true);
    await render(<App />);
    await fireEvent.press(screen.getByTestId('avatar'));
    await fireEvent.press(screen.getByTestId('profile-privacy'));
    expect(open).toHaveBeenCalledWith('https://skillstreak.invalid/privacy');
    open.mockRestore();
  });
});

describe('restore from onboarding (US3 AS1)', () => {
  beforeEach(() => {
    today = DAY1;
    zone = ZONE1;
    mockTracks = [];
    mockStore.clear();
  });

  it('signs in from onboarding and a restore leads to today’s session, not onboarding', async () => {
    (hasLocalData as jest.Mock).mockReturnValueOnce(false);
    (putMe as jest.Mock).mockResolvedValue({ learner_id: 'learner-3', summary: { days_done: 5, active_tracks: ['go'] } });
    (restore as jest.Mock).mockImplementation(async () => {
      mockTracks = [{ track: 'go', goal: 'refresh', position: 0 }];
    });
    await render(<App />);
    await fireEvent.press(screen.getByTestId('onboarding-signin'));
    expect(screen.getByTestId('signin-google')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('signin-google'));
    expect(restore).toHaveBeenCalledWith('learner-3');
    expect(screen.queryByTestId('track-go')).toBeNull();
    // 006 edge "Restore on a fresh install": the work-email step comes first.
    await fireEvent.press(screen.getByTestId('work-skip'));
    expect(screen.getByTestId('card')).toBeTruthy();
  });

  it('not now from onboarding returns to onboarding', async () => {
    await render(<App />);
    await fireEvent.press(screen.getByTestId('onboarding-signin'));
    await fireEvent.press(screen.getByTestId('signin-not-now'));
    expect(screen.getByTestId('track-go')).toBeTruthy();
  });
});

describe('KeepWhich after sign-in (FR-012)', () => {
  beforeEach(() => {
    today = DAY1;
    zone = ZONE1;
    (accessToken as jest.Mock).mockResolvedValue(null);
    (syncNow as jest.Mock).mockClear();
    (restore as jest.Mock).mockReset();
    (restore as jest.Mock).mockResolvedValue(undefined);
  });

  it('a skillstreak://today link does not interrupt the choice (008 FR-004)', async () => {
    let onUrl: ((e: { url: string }) => void) | null = null;
    jest.mocked(Linking.addEventListener).mockImplementationOnce(((_: string, h: (e: { url: string }) => void) => {
      onUrl = h;
      return { remove: () => {} };
    }) as never);
    mockKv.set('learner_id', 'someone-else');
    (putMe as jest.Mock).mockResolvedValue({ learner_id: 'learner-4', summary: { days_done: 9, active_tracks: ['go'] } });
    await render(<App />);
    await fireEvent.press(screen.getByTestId('avatar'));
    await fireEvent.press(screen.getByTestId('profile-account'));
    await fireEvent.press(screen.getByTestId('signin-google'));
    expect(screen.getByTestId('keep-phone')).toBeTruthy();
    await act(async () => onUrl!({ url: 'skillstreak://today' }));
    expect(screen.getByTestId('keep-phone')).toBeTruthy();
  });

  it('asks when both sides have data and uploads nothing until the learner picks', async () => {
    mockKv.set('learner_id', 'someone-else');
    (putMe as jest.Mock).mockResolvedValue({ learner_id: 'learner-4', summary: { days_done: 9, active_tracks: ['go'] } });
    await render(<App />);
    await fireEvent.press(screen.getByTestId('avatar'));
    await fireEvent.press(screen.getByTestId('profile-account'));
    (syncNow as jest.Mock).mockClear();
    await fireEvent.press(screen.getByTestId('signin-google'));
    expect(screen.getByTestId('keep-phone')).toBeTruthy();

    await foreground('active');
    expect(syncNow).not.toHaveBeenCalled();
    expect(mockKv.get('learner_id')).toBe('someone-else');

    await fireEvent.press(screen.getByTestId('keep-account'));
    expect(restore).toHaveBeenCalledWith('learner-4');
    // 006 edge "Keep-which after sign-in": the work-email step waits for the choice.
    await fireEvent.press(screen.getByTestId('work-skip'));
    expect(screen.getByTestId('profile-tracks')).toBeTruthy();
  });
});

describe('work email after sign-in (006 FR-009–FR-011, SC-007)', () => {
  const review = (cardId: string) => ({ cardId, verdict: 'pass', overruled: false, answeredAt: 2_000, msTaken: 1_000 });
  const answeredDay = (day: string, ids: string[]) => {
    mockStore.set(day, { localDay: day, cardIds: ids, createdAt: 1, doneAt: null });
    mockReviews.set(day, ids.map(review));
  };
  const CONSOLE = ['log', 'info', 'warn', 'error', 'debug'] as const;

  beforeEach(() => {
    today = DAY1;
    zone = ZONE1;
    (accessToken as jest.Mock).mockResolvedValue(null);
    (putMe as jest.Mock).mockResolvedValue({ learner_id: 'learner-1', summary: { days_done: 0, active_tracks: [] } });
    (recordWorkDomain as jest.Mock).mockClear();
    (setKv as jest.Mock).mockClear();
    for (const m of CONSOLE) if (!jest.isMockFunction(console[m])) jest.spyOn(console, m).mockImplementation(() => {});
  });

  it('shows the screen once after the first sign-in; skip marks the install asked and returns to Done (AS1, AS6)', async () => {
    answeredDay(DAY1, DAY1_IDS);
    await render(<App />);
    await screen.findByTestId('signin-google');
    (accessToken as jest.Mock).mockResolvedValue('token');
    await fireEvent.press(screen.getByTestId('signin-google'));
    expect(screen.getByTestId('work-email')).toBeTruthy();
    expect(screen.queryByTestId('seal')).toBeNull();
    await fireEvent.press(screen.getByTestId('work-skip'));
    expect(mockKv.get('work_email_asked')).toBe('1');
    expect(recordWorkDomain).not.toHaveBeenCalled();
    expect(screen.getByTestId('seal')).toBeTruthy();
  });

  it('prefills the account email, saves the domain only, and leaks no email into kv or the console (AS2, AS4, FR-011)', async () => {
    (currentEmail as jest.Mock).mockResolvedValue('me@acme.example');
    answeredDay(DAY1, DAY1_IDS);
    await render(<App />);
    await screen.findByTestId('signin-google');
    await fireEvent.press(screen.getByTestId('signin-google'));
    const field = await screen.findByTestId('work-email');
    await act(async () => {});
    expect(field.props.value).toBe('me@acme.example');
    await fireEvent.press(screen.getByTestId('work-save'));
    expect(recordWorkDomain).toHaveBeenCalledTimes(1);
    expect(recordWorkDomain).toHaveBeenCalledWith('acme.example');
    expect(mockKv.get('work_domain')).toBe('acme.example');
    expect(mockKv.get('work_email_asked')).toBe('1');
    const seen = [...(setKv as jest.Mock).mock.calls.flat(), ...CONSOLE.flatMap((m) => (console[m] as jest.Mock).mock.calls.flat())];
    expect(seen.filter((v) => typeof v === 'string' && v.includes('@'))).toEqual([]);
    expect(screen.getByTestId('seal')).toBeTruthy();
  });

  it('refuses a free-mail address and records nothing (AS5)', async () => {
    answeredDay(DAY1, DAY1_IDS);
    await render(<App />);
    await screen.findByTestId('signin-google');
    await fireEvent.press(screen.getByTestId('signin-google'));
    await fireEvent.changeText(screen.getByTestId('work-email'), 'me@gmail.com');
    await fireEvent.press(screen.getByTestId('work-save'));
    expect(screen.getByTestId('work-error')).toHaveTextContent(/personal address/);
    expect(recordWorkDomain).not.toHaveBeenCalled();
    expect(screen.getByTestId('work-email')).toBeTruthy();
  });

  it('a second sign-in shows nothing (AS7)', async () => {
    mockKv.set('work_email_asked', '1');
    answeredDay(DAY1, DAY1_IDS);
    await render(<App />);
    await screen.findByTestId('signin-google');
    await fireEvent.press(screen.getByTestId('signin-google'));
    expect(screen.queryByTestId('work-email')).toBeNull();
    expect(screen.getByTestId('seal')).toBeTruthy();
  });

  it('never mounts without a sign-in: onboarding, three done days and a remount (SC-007, AS9)', async () => {
    mockTracks = [];
    mockStore.clear();
    const first = await render(<App />);
    expect(screen.queryByTestId('work-email')).toBeNull();
    await fireEvent.press(screen.getByTestId('track-kubernetes'));
    await fireEvent.press(screen.getByTestId('continue'));
    await fireEvent.press(screen.getByTestId('goal-learn'));
    await fireEvent.press(screen.getByTestId('confirm'));
    expect(screen.getByTestId('card')).toBeTruthy();
    expect(screen.queryByTestId('work-email')).toBeNull();
    await first.unmount();

    for (const [day, ids] of [[DAY1, DAY1_IDS], [DAY2, DAY2_IDS], ['2026-09-29', DAY1_IDS]] as const) {
      today = day;
      answeredDay(day, [...ids]);
      const view = await render(<App />);
      await fireEvent.press(await screen.findByTestId('signin-not-now'));
      expect(screen.getByTestId('seal')).toBeTruthy();
      expect(screen.queryByTestId('work-email')).toBeNull();
      await view.unmount();
    }
    await render(<App />);
    await act(async () => {});
    expect(screen.queryByTestId('work-email')).toBeNull();
    expect(mockKv.get('work_email_asked')).toBeUndefined();
  });

  it('a sign-in from onboarding with an empty account returns to onboarding without the screen (FR-009)', async () => {
    mockTracks = [];
    mockStore.clear();
    (hasLocalData as jest.Mock).mockReturnValue(false);
    await render(<App />);
    await fireEvent.press(screen.getByTestId('onboarding-signin'));
    await fireEvent.press(screen.getByTestId('signin-google'));
    expect(screen.queryByTestId('work-email')).toBeNull();
    expect(screen.getByTestId('track-go')).toBeTruthy();
    expect(mockKv.get('work_email_asked')).toBeUndefined();
    (hasLocalData as jest.Mock).mockReturnValue(true);
  });
});

describe('Account from the profile (US4)', () => {
  beforeEach(() => {
    today = DAY1;
    zone = ZONE1;
    (currentEmail as jest.Mock).mockResolvedValue('ada@example.com');
  });

  it('opens Account when signed in; sign-out returns to the profile signed out', async () => {
    await render(<App />);
    await act(async () => {});
    await fireEvent.press(screen.getByTestId('avatar'));
    await fireEvent.press(screen.getByTestId('profile-account'));
    expect(screen.getByTestId('account-email')).toHaveTextContent('ada@example.com');
    await fireEvent.press(screen.getByTestId('sign-out'));
    expect(signOut).toHaveBeenCalled();
    expect(screen.getByTestId('profile-account')).toHaveTextContent(/sign in to back up your progress/);
  });

  it('delete returns to onboarding', async () => {
    await render(<App />);
    await act(async () => {});
    await fireEvent.press(screen.getByTestId('avatar'));
    await fireEvent.press(screen.getByTestId('profile-account'));
    await fireEvent.press(screen.getByTestId('delete-account'));
    await fireEvent.press(screen.getByTestId('delete-account-confirm'));
    expect(screen.getByTestId('track-go')).toBeTruthy();
    expect(cancelAllReminders).toHaveBeenCalledTimes(1); // 004 FR-014
  });

  it('the work-email row opens the step with back, and a second save writes another record and returns to Account (006 FR-012, AS8)', async () => {
    mockKv.set('work_email_asked', '1');
    mockKv.set('work_domain', 'acme.example');
    (recordWorkDomain as jest.Mock).mockClear();
    await render(<App />);
    await act(async () => {});
    await fireEvent.press(screen.getByTestId('avatar'));
    await fireEvent.press(screen.getByTestId('profile-account'));
    expect(screen.getByTestId('account-work')).toHaveTextContent(/acme\.example$/);
    await fireEvent.press(screen.getByTestId('account-work'));
    expect(screen.getByTestId('work-skip')).toHaveTextContent('back');
    await fireEvent.press(screen.getByTestId('work-skip'));
    expect(screen.getByTestId('account-work')).toBeTruthy();
    expect(recordWorkDomain).not.toHaveBeenCalled();

    await fireEvent.press(screen.getByTestId('account-work'));
    await fireEvent.changeText(screen.getByTestId('work-email'), 'x@newco.example');
    await fireEvent.press(screen.getByTestId('work-save'));
    expect(recordWorkDomain).toHaveBeenCalledTimes(1);
    expect(recordWorkDomain).toHaveBeenCalledWith('newco.example');
    expect(screen.getByTestId('account-work')).toHaveTextContent(/newco\.example$/);
  });
});
