// 006 FR-001, FR-004–FR-008, US3 AS2: the fake-door card on the Done screen, over a kv map and
// the three mocked record functions (account.test.tsx pattern).
import { fireEvent, render, screen } from '@testing-library/react-native';
import { SkinContext, readSkin, type Skin } from 'app';

const mockKv = new Map<string, string>();
let mockDaysDone = 3;
let mockRecords: { day: string; status: 'done' | 'empty' }[] = [];
jest.mock('../src/db', () => ({
  dayRecords: jest.fn(() => mockRecords),
  getReviews: jest.fn(() => []),
  getKv: jest.fn((key: string) => mockKv.get(key) ?? null),
  setKv: jest.fn((key: string, value: string) => void mockKv.set(key, value)),
  localSummary: jest.fn(() => ({ daysDone: mockDaysDone, activeTracks: ['go'] })),
  recordFakeDoorTap: jest.fn(),
  recordInvite: jest.fn(),
  recordWorkDomain: jest.fn(),
}));
jest.mock('../src/auth', () => ({ currentEmail: jest.fn(async () => null) }));

// See session.test.tsx: the libraries' own jest mocks, reduced motion on.
jest.mock('react-native-worklets', () => require('react-native-worklets/lib/module/mock'));
jest.mock('react-native-reanimated', () => ({
  ...require('react-native-reanimated/mock'),
  useReducedMotion: () => true,
}));

import * as db from '../src/db';
import { recordFakeDoorTap, recordInvite, recordWorkDomain } from '../src/db';
import { Done, NothingDue } from '../src/screens/Done';

const DAY = '2027-01-03';
const TZ = 'Europe/Berlin';

const done = (skin: Skin = readSkin(db)) => (
  <SkinContext.Provider value={skin}>
    <Done localDay={DAY} timeZone={TZ} />
  </SkinContext.Provider>
);

const noRecord = () => {
  expect(recordFakeDoorTap).not.toHaveBeenCalled();
  expect(recordInvite).not.toHaveBeenCalled();
  expect(recordWorkDomain).not.toHaveBeenCalled();
};

beforeEach(() => {
  jest.clearAllMocks();
  mockKv.clear();
  mockDaysDone = 3;
  mockRecords = [];
});

const days = (...list: string[]) => list.map((day) => ({ day, status: 'done' as const }));

describe('Done uptime line (004 FR-010, US1, US2)', () => {
  it('shows the streak, longest and freezes with dim pipes, and records the tick once', async () => {
    mockRecords = days('2027-01-01', '2027-01-02', '2027-01-03');
    await render(done());
    expect(screen.getByTestId('uptime-days')).toHaveTextContent('uptime 3d');
    expect(screen.getByTestId('uptime')).toHaveTextContent('uptime 3d | longest 3d | maintenance windows: 1');
    expect(mockKv.get('streak_ticked')).toBe(DAY);
  });

  it('says restarted when today starts a new run', async () => {
    mockRecords = days('2026-12-20', '2026-12-21', '2027-01-03');
    await render(done());
    expect(screen.getByTestId('uptime')).toHaveTextContent('uptime 1d | restarted | maintenance windows: 0');
  });

  it('says a maintenance window was earned on the 7th session', async () => {
    mockRecords = days('2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02', '2027-01-03');
    await render(done());
    expect(screen.getByTestId('uptime')).toHaveTextContent('uptime 7d | longest 7d | maintenance windows: 2 | maintenance window earned');
  });

  it('uses the server streak when it is live and uses the Plain words', async () => {
    mockRecords = days('2027-01-03');
    mockKv.set('streak_server', JSON.stringify({ days: 12, freezes: 0, longest: 30, last_done_day: DAY, extended_today: true }));
    await render(done('plain'));
    expect(screen.getByTestId('uptime')).toHaveTextContent('12-day streak | Best 30 days | Freezes: 0');
    expect(screen.getByTestId('uptime')).not.toHaveTextContent(/uptime|maintenance/);
  });
});

describe('Done door card (006)', () => {
  it('shows no door before the third done day (FR-002)', async () => {
    mockDaysDone = 2;
    await render(done());
    expect(screen.getByTestId('seal')).toBeTruthy();
    expect(screen.queryByTestId('door-pro')).toBeNull();
    expect(screen.queryByTestId('door-team')).toBeNull();
  });

  it('shows the Pro card on the third done day: words only, one button, a hide link (FR-004)', async () => {
    await render(done());
    const card = screen.getByTestId('door-pro');
    expect(card).toHaveTextContent(/^pro/);
    expect(card).toHaveTextContent(/more than 3 tracks at once, full run history, review forecast/);
    expect(screen.getByTestId('door-more')).toHaveTextContent('tell me more');
    expect(screen.getByTestId('door-hide')).toHaveTextContent('hide these');
    expect(card).not.toHaveTextContent(/[$€%]/);
    expect(card).not.toHaveTextContent(/[0-24-9]/);
    expect(screen.queryByTestId('door-email')).toBeNull();
    noRecord();
  });

  it('records one tap across five presses and opens the invite panel (FR-005, FR-006)', async () => {
    await render(done());
    // Five taps land on the same button before the panel replaces it.
    const more = screen.getByTestId('door-more');
    for (let i = 0; i < 5; i++) await fireEvent.press(more);
    expect(recordFakeDoorTap).toHaveBeenCalledTimes(1);
    expect(recordFakeDoorTap).toHaveBeenCalledWith('pro');
    expect(screen.getByTestId('door-pro')).toHaveTextContent(/coming soon — want an invite\?/);
    expect(screen.getByTestId('door-email')).toBeTruthy();
    expect(screen.getByTestId('door-invite')).toHaveTextContent('invite me');
    expect(recordInvite).not.toHaveBeenCalled();
  });

  it('sends one invite, shows the sent line, and a fresh render the same day holds no card (FR-006, FR-007)', async () => {
    const view = await render(done());
    await fireEvent.press(screen.getByTestId('door-more'));
    await fireEvent.changeText(screen.getByTestId('door-email'), ' A@B.Example ');
    await fireEvent.press(screen.getByTestId('door-invite'));
    expect(recordInvite).toHaveBeenCalledTimes(1);
    expect(recordInvite).toHaveBeenCalledWith('pro', 'a@b.example');
    expect(screen.getByTestId('door-sent')).toHaveTextContent(/^queued — we'll write to a@b\.example$/);
    expect(screen.queryByTestId('door-invite')).toBeNull();
    expect(screen.queryByTestId('door-more')).toBeNull();
    await view.unmount();
    await render(done());
    expect(screen.getByTestId('seal')).toBeTruthy();
    expect(screen.queryByTestId('door-pro')).toBeNull();
    expect(screen.queryByTestId('door-team')).toBeNull();
  });

  it('refuses an invalid email with one line and records nothing (FR-006)', async () => {
    await render(done());
    await fireEvent.press(screen.getByTestId('door-more'));
    await fireEvent.changeText(screen.getByTestId('door-email'), 'nope');
    await fireEvent.press(screen.getByTestId('door-invite'));
    expect(screen.getByTestId('door-error')).toHaveTextContent("that's not an email");
    expect(recordInvite).not.toHaveBeenCalled();
    expect(screen.getByTestId('door-invite')).toBeTruthy();
  });

  it('hide removes the card at once and records nothing (FR-008)', async () => {
    await render(done());
    await fireEvent.press(screen.getByTestId('door-hide'));
    expect(screen.queryByTestId('door-pro')).toBeNull();
    expect(mockKv.get('doors_hidden')).toBe('1');
    expect(screen.getByTestId('seal')).toBeTruthy();
    noRecord();
  });

  it('never renders a card on NothingDue (FR-001)', async () => {
    await render(
      <SkinContext.Provider value="terminal">
        <NothingDue timeZone={TZ} />
      </SkinContext.Provider>,
    );
    expect(screen.getByTestId('nothing-due')).toBeTruthy();
    expect(screen.queryByTestId('door-pro')).toBeNull();
    expect(screen.queryByTestId('door-team')).toBeNull();
    expect(screen.queryByTestId('door-more')).toBeNull();
  });

  it('renders the Plain strings under kv.skin = plain and keeps the typed email and the records across a switch (US3 AS2)', async () => {
    mockKv.set('skin', 'plain');
    const view = await render(done());
    const card = screen.getByTestId('door-pro');
    expect(card).toHaveTextContent(/^Pro/);
    expect(card).toHaveTextContent(/More than 3 tracks at once, full history, a review forecast/);
    expect(screen.getByTestId('door-more')).toHaveTextContent('Tell me more');
    expect(screen.getByTestId('door-hide')).toHaveTextContent("Don't show these again");
    await fireEvent.press(screen.getByTestId('door-more'));
    expect(card).toHaveTextContent(/Coming soon — want an invite\?/);
    await fireEvent.changeText(screen.getByTestId('door-email'), 'a@b.example');

    await view.rerender(done('terminal'));
    expect(screen.getByTestId('door-pro')).toHaveTextContent(/coming soon — want an invite\?/);
    expect(screen.getByTestId('door-email').props.value).toBe('a@b.example');
    expect(screen.getByTestId('door-invite')).toHaveTextContent('invite me');
    expect(recordFakeDoorTap).toHaveBeenCalledTimes(1);
    expect(recordInvite).not.toHaveBeenCalled();
  });
});
