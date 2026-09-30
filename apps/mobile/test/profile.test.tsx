// 011 FR-013 (skin control), FR-020 (privacy row, 007 T018), US3 AS2 (words and label font change).
import { fireEvent, render, screen } from '@testing-library/react-native';
import { Linking } from 'react-native';
import { SkinContext } from 'app';
import type { Card } from 'core';
import { Button } from '../src/components/Button';
import { Reveal } from '../src/components/Reveal';
import { Profile } from '../src/screens/Profile';

const mockKv = new Map<string, string>();
let mockRecords: { day: string; status: 'done' | 'empty' }[] = [];
jest.mock('../src/db', () => ({
  dayRecords: jest.fn(() => mockRecords),
  getKv: jest.fn((k: string) => mockKv.get(k) ?? null),
  setKv: jest.fn((k: string, v: string) => void mockKv.set(k, v)),
}));
jest.mock('../src/clock', () => ({ clock: { now: () => new Date('2027-01-07T10:00:00Z'), timeZone: () => 'Europe/Berlin' } }));
jest.mock('../src/reminder', () => ({
  assertReminder: jest.fn(async () => {}),
  registerPush: jest.fn(async () => {}),
  reminderPermission: jest.fn(async () => 'granted'),
  requestReminderPermission: jest.fn(async () => 'granted'),
}));

import { act } from '@testing-library/react-native';
import * as reminder from '../src/reminder';

const R = reminder as jest.Mocked<typeof reminder>;
const profile = (skin: 'terminal' | 'plain' = 'terminal') => (
  <SkinContext.Provider value={skin}>
    <Profile onTracks={jest.fn()} onAccount={jest.fn()} email={null} skin={skin} onSkin={jest.fn()} onBack={jest.fn()} />
  </SkinContext.Provider>
);
const settle = () => act(async () => {});

beforeEach(() => {
  mockKv.clear();
  mockRecords = [];
  jest.clearAllMocks();
  R.reminderPermission.mockResolvedValue('granted');
  R.requestReminderPermission.mockResolvedValue('granted');
});

describe('Profile streak and reminder (004 FR-008, FR-010)', () => {
  it('shows the streak line and a Monday-first week row with a label per cell', async () => {
    // Thursday 2027-01-07: Mon done, Tue missed (freeze), Wed done, Thu today not done.
    mockRecords = [
      { day: '2027-01-04', status: 'done' },
      { day: '2027-01-06', status: 'done' },
    ];
    await render(profile());
    await settle();
    expect(screen.getByTestId('profile-uptime')).toHaveTextContent('uptime 2d | longest 2d | 0 restarts | maintenance windows: 0');
    expect([0, 1, 2, 3, 4, 5, 6].map((i) => screen.getByTestId(`week-${i}`).props.accessibilityLabel)).toEqual([
      'running', 'maintenance', 'running', 'pending', 'scheduled', 'scheduled', 'scheduled',
    ]);
  });

  it('says no streak yet in Plain with no days', async () => {
    await render(profile('plain'));
    await settle();
    expect(screen.getByTestId('profile-uptime')).toHaveTextContent(/^No streak yet \| Best 0 days/);
  });

  it('steps the time by 15 minutes, saves it for the next sync and re-asserts the schedule', async () => {
    await render(profile());
    await settle();
    expect(screen.getByTestId('reminder-time')).toHaveTextContent('19:00');
    await fireEvent.press(screen.getByTestId('reminder-later'));
    expect(screen.getByTestId('reminder-time')).toHaveTextContent('19:15');
    expect(mockKv.get('reminder_minute')).toBe('1155');
    expect(mockKv.get('reminder_dirty')).toBe('1');
    expect(R.assertReminder).toHaveBeenCalledTimes(1);
    await fireEvent.press(screen.getByTestId('reminder-earlier'));
    await fireEvent.press(screen.getByTestId('reminder-earlier'));
    expect(screen.getByTestId('reminder-time')).toHaveTextContent('18:45');
  });

  it('switches off and on without asking again once granted', async () => {
    await render(profile());
    await settle();
    await fireEvent.press(screen.getByTestId('reminder-toggle'));
    expect(mockKv.get('reminder_on')).toBe('0');
    expect(screen.getByTestId('reminder-toggle')).toHaveTextContent('off');
    expect(screen.queryByTestId('reminder-later')).toBeNull();
    await fireEvent.press(screen.getByTestId('reminder-toggle'));
    await settle();
    expect(mockKv.get('reminder_on')).toBe('1');
    expect(R.requestReminderPermission).not.toHaveBeenCalled();
  });

  it('asks for the permission only when the learner switches it on', async () => {
    R.reminderPermission.mockResolvedValue('undetermined');
    await render(profile());
    await settle();
    expect(R.requestReminderPermission).not.toHaveBeenCalled();
    expect(screen.getByTestId('reminder-toggle')).toHaveTextContent('off');
    await fireEvent.press(screen.getByTestId('reminder-toggle'));
    await settle();
    expect(R.requestReminderPermission).toHaveBeenCalledTimes(1);
    expect(R.registerPush).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('reminder-toggle')).toHaveTextContent('on');
  });

  it('when denied, says so and links to the system settings (SC-006 unit half)', async () => {
    R.reminderPermission.mockResolvedValue('denied');
    const open = jest.spyOn(Linking, 'openSettings').mockResolvedValue();
    await render(profile());
    await settle();
    expect(screen.getByTestId('reminder-denied')).toHaveTextContent('notifications are off in system settings');
    expect(screen.queryByTestId('reminder-time')).toBeNull();
    await fireEvent.press(screen.getByTestId('reminder-settings'));
    expect(open).toHaveBeenCalled();
    open.mockRestore();
  });
});

const typedCard: Card = {
  id: 'k8s-L2-03-q02',
  track: 'kubernetes',
  level: 'L2',
  lesson: 3,
  q: 2,
  format: 'cloze-config',
  input: 'typed',
  stem: [{ p: [{ t: 'stem' }] }],
  why: [{ p: [{ t: 'because' }] }],
  answer: { accepted: ['restartPolicy: Always'] },
};

const state = (testID: string) => screen.getByTestId(testID).props.accessibilityState;

describe('Profile', () => {
  it('shows the skin control with the current skin selected and reports a change', async () => {
    const onSkin = jest.fn();
    await render(<Profile onTracks={jest.fn()} onAccount={jest.fn()} email={null} skin="terminal" onSkin={onSkin} onBack={jest.fn()} />);
    expect(state('skin-terminal')).toEqual({ selected: true });
    expect(state('skin-plain')).toEqual({ selected: false });
    await fireEvent.press(screen.getByTestId('skin-plain'));
    expect(onSkin).toHaveBeenCalledWith('plain');
  });

  it('opens the privacy policy on the site (007 T018)', async () => {
    const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(true);
    await render(<Profile onTracks={jest.fn()} onAccount={jest.fn()} email={null} skin="terminal" onSkin={jest.fn()} onBack={jest.fn()} />);
    await fireEvent.press(screen.getByTestId('profile-privacy'));
    expect(open).toHaveBeenCalledWith('https://skillstreak.invalid/privacy');
    open.mockRestore();
  });

  it('keeps every row reachable and labels them from the copy map', async () => {
    const onTracks = jest.fn();
    const onAccount = jest.fn();
    await render(
      <SkinContext.Provider value="plain">
        <Profile onTracks={onTracks} onAccount={onAccount} email="ada@example.com" skin="plain" onSkin={jest.fn()} onBack={jest.fn()} />
      </SkinContext.Provider>,
    );
    expect(screen.getByText('Tracks')).toBeTruthy();
    expect(screen.getByText('Appearance')).toBeTruthy();
    expect(screen.getByText('ada@example.com')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('profile-tracks'));
    await fireEvent.press(screen.getByTestId('profile-account'));
    expect(onTracks).toHaveBeenCalledTimes(1);
    expect(onAccount).toHaveBeenCalledTimes(1);
  });
});

describe('the Plain skin (US3 AS2)', () => {
  it('relabels the verdict and switches the label font, nothing else', async () => {
    const first = await render(<Reveal card={typedCard} verdict="fail" response="x" />);
    expect(screen.getByTestId('verdict')).toHaveTextContent('fail');
    expect(screen.getByTestId('verdict')).toHaveStyle({ fontFamily: 'JetBrainsMono_600SemiBold' });
    await first.unmount();
    await render(
      <SkinContext.Provider value="plain">
        <Reveal card={typedCard} verdict="fail" response="x" />
        <Button testID="b" label="x" onPress={() => {}} />
      </SkinContext.Provider>,
    );
    expect(screen.getByTestId('verdict')).toHaveTextContent('incorrect');
    expect(screen.getByTestId('verdict')).toHaveStyle({ fontFamily: 'Inter_600SemiBold' });
    expect(screen.getByTestId('diff-correct')).toHaveTextContent('+ restartPolicy: Always');
    expect(screen.getByText('x')).toHaveStyle({ fontFamily: 'Inter_400Regular' });
  });
});
