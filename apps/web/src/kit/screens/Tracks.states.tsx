// docs/design/states.md § Tracks, over the committed bundle's tracks.
import type { Goal } from 'core';
import { Tracks } from '../../screens/Tracks';
import type { KitScreen, KitStep, ScreenState } from '../types';
import { BANK } from './fixtures';
import { KitApp, makePorts } from './harness';

const click = (testid: string): KitStep => ({ click: `[data-testid="${testid}"]` });

const PICKS: { track: string; goal: Goal }[] = [
  { track: 'go', goal: 'refresh' },
  { track: 'linux', goal: 'learn' },
  { track: 'postgres', goal: 'polish' },
];

function state(label: string, active: number, steps: KitStep[] = []): ScreenState {
  return {
    label,
    render: () => {
      const ports = makePorts();
      ports.storage.completeOnboarding(PICKS.slice(0, active));
      return <KitApp bundle={BANK} ports={ports} path="/profile/tracks" steps={steps} screen={<Tracks />} />;
    },
  };
}

export const screen: KitScreen = {
  name: 'Tracks',
  group: 'list',
  states: [
    state('two active · add open', 2, [click('add-rust')]),
    state('one active', 1),
    state('three active · cap', 3),
    state('removed', 3, [click('remove-postgres')]),
  ],
};
