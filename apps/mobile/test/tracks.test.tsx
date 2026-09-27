import { fireEvent, render, screen, within } from '@testing-library/react-native';
import type { Bundle } from 'core';

let mockTracks: { track: string; goal: string; position: number }[] = [];

jest.mock('../src/db', () => ({
  getActiveTracks: jest.fn(() => mockTracks),
  setGoal: jest.fn((track: string, goal: string) => {
    mockTracks = mockTracks.map((t) => (t.track === track ? { ...t, goal } : t));
  }),
  addTrack: jest.fn((track: string, goal: string) => {
    mockTracks = [...mockTracks, { track, goal, position: mockTracks.length }];
  }),
  removeTrack: jest.fn((track: string) => {
    mockTracks = mockTracks.filter((t) => t.track !== track);
  }),
}));

import { addTrack, removeTrack, setGoal } from '../src/db';
import { Tracks } from '../src/screens/Tracks';

const bundle = require('../assets/content.json') as Bundle;

async function setup(tracks: typeof mockTracks) {
  mockTracks = tracks;
  await render(<Tracks bundleTracks={bundle.tracks} onBack={jest.fn()} />);
}

const selected = (node: ReturnType<typeof screen.getByTestId>) => node.props.accessibilityState;

beforeEach(() => jest.clearAllMocks());

describe('Tracks', () => {
  it('changes a goal to another one with setGoal (US2 AS1)', async () => {
    await setup([{ track: 'go', goal: 'refresh', position: 0 }]);
    const go = within(screen.getByTestId('active-go'));
    expect(selected(go.getByTestId('goal-refresh'))).toEqual({ selected: true });
    await fireEvent.press(go.getByTestId('goal-polish'));
    expect(setGoal).toHaveBeenCalledWith('go', 'polish', expect.any(Date), expect.any(String));
    expect(selected(within(screen.getByTestId('active-go')).getByTestId('goal-polish'))).toEqual({ selected: true });
  });

  it('refuses to remove the only active track (US3 AS4)', async () => {
    await setup([{ track: 'go', goal: 'refresh', position: 0 }]);
    expect(screen.getByTestId('remove-go').props.accessibilityState).toEqual({ disabled: true });
    await fireEvent.press(screen.getByTestId('remove-go'));
    expect(removeTrack).not.toHaveBeenCalled();
  });

  it('removes a track when more than one is active (US3 AS3)', async () => {
    await setup([
      { track: 'go', goal: 'refresh', position: 0 },
      { track: 'rust', goal: 'learn', position: 1 },
    ]);
    await fireEvent.press(screen.getByTestId('remove-rust'));
    expect(removeTrack).toHaveBeenCalledWith('rust', expect.any(Date), expect.any(String));
    expect(screen.queryByTestId('active-rust')).toBeNull();
  });

  it('refuses to add at the cap and says so (US3 AS2)', async () => {
    await setup([
      { track: 'go', goal: 'refresh', position: 0 },
      { track: 'rust', goal: 'learn', position: 1 },
      { track: 'linux', goal: 'polish', position: 2 },
    ]);
    expect(screen.getByTestId('tracks-cap')).toHaveTextContent('3 / 3 active — remove one to add another');
    expect(screen.queryAllByTestId(/^add-/)).toHaveLength(0);
    expect(addTrack).not.toHaveBeenCalled();
  });

  it('adds a track only after a goal is chosen (US3 AS1)', async () => {
    await setup([
      { track: 'go', goal: 'refresh', position: 0 },
      { track: 'rust', goal: 'learn', position: 1 },
    ]);
    expect(screen.queryByTestId('add-go')).toBeNull();
    await fireEvent.press(screen.getByTestId('add-postgres'));
    expect(addTrack).not.toHaveBeenCalled();
    const picker = within(screen.getByTestId('add-goal-postgres'));
    expect(selected(picker.getByTestId('goal-learn'))).toEqual({ selected: false });
    await fireEvent.press(picker.getByTestId('goal-learn'));
    expect(addTrack).toHaveBeenCalledWith('postgres', 'learn', expect.any(Date), expect.any(String));
    expect(screen.getByTestId('active-postgres')).toBeTruthy();
    expect(screen.getByTestId('tracks-cap')).toBeTruthy();
  });

  it('says changes apply from tomorrow', async () => {
    await setup([{ track: 'go', goal: 'refresh', position: 0 }]);
    expect(screen.getByTestId('tracks-note')).toHaveTextContent("changes apply from tomorrow's session");
  });
});
