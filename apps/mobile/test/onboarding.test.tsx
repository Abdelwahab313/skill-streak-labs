import { fireEvent, render, screen } from '@testing-library/react-native';
import type { Bundle } from 'core';
import { Onboarding } from '../src/screens/Onboarding';

jest.mock('../src/db', () => ({}));

const bundle = require('../assets/content.json') as Bundle;

async function setup() {
  const onConfirm = jest.fn();
  await render(<Onboarding tracks={bundle.tracks} onConfirm={onConfirm} />);
  return onConfirm;
}

const selected = (testID: string) => screen.getByTestId(testID).props.accessibilityState;

describe('Onboarding', () => {
  it('lists exactly the bundle tracks (FR-002)', async () => {
    await setup();
    expect(bundle.tracks).toHaveLength(12);
    expect(screen.getAllByTestId(/^track-/).map((n) => n.props.testID)).toEqual(bundle.tracks.map((t) => `track-${t}`));
  });

  it('refuses a 4th pick and keeps the counter at 3 / 3 (FR-004)', async () => {
    await setup();
    for (const t of ['go', 'rust', 'linux', 'postgres']) await fireEvent.press(screen.getByTestId(`track-${t}`));
    expect(screen.getByTestId('pick-count')).toHaveTextContent('3 / 3');
    expect(selected('track-postgres')).toEqual({ checked: false });
    expect(screen.getByTestId('cap')).toHaveTextContent('max 3 tracks');
  });

  it('disables continue with no pick', async () => {
    await setup();
    expect(selected('continue')).toEqual({ disabled: true });
  });

  it('preselects no goal and disables confirm until every pick has one (FR-003)', async () => {
    const onConfirm = await setup();
    await fireEvent.press(screen.getByTestId('track-go'));
    await fireEvent.press(screen.getByTestId('track-kubernetes'));
    await fireEvent.press(screen.getByTestId('continue'));

    for (const g of ['learn', 'refresh', 'polish']) {
      for (const node of screen.getAllByTestId(`goal-${g}`)) expect(node.props.accessibilityState).toEqual({ selected: false });
    }
    expect(selected('confirm')).toEqual({ disabled: true });

    await fireEvent.press(screen.getAllByTestId('goal-polish')[0]!);
    expect(selected('confirm')).toEqual({ disabled: true });
    await fireEvent.press(screen.getByTestId('confirm'));
    expect(onConfirm).not.toHaveBeenCalled();

    await fireEvent.press(screen.getAllByTestId('goal-learn')[1]!);
    expect(selected('confirm')).toEqual({ disabled: false });
  });

  it('confirms the picks in pick order (FR-008)', async () => {
    const onConfirm = await setup();
    await fireEvent.press(screen.getByTestId('track-rust'));
    await fireEvent.press(screen.getByTestId('track-go'));
    await fireEvent.press(screen.getByTestId('continue'));
    await fireEvent.press(screen.getAllByTestId('goal-learn')[0]!);
    await fireEvent.press(screen.getAllByTestId('goal-refresh')[1]!);
    await fireEvent.press(screen.getByTestId('confirm'));
    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(onConfirm).toHaveBeenCalledWith([
      { track: 'rust', goal: 'learn' },
      { track: 'go', goal: 'refresh' },
    ]);
  });
});

describe('Onboarding sign-in link (US3 AS1)', () => {
  it('opens sign-in from step 1', async () => {
    const onSignIn = jest.fn();
    await render(<Onboarding tracks={bundle.tracks} onConfirm={jest.fn()} onSignIn={onSignIn} />);
    await fireEvent.press(screen.getByTestId('onboarding-signin'));
    expect(onSignIn).toHaveBeenCalledTimes(1);
  });
});
