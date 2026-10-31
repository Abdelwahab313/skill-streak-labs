// docs/design/states.md § Onboarding, over the committed bundle's tracks.
import { Onboarding } from '../../screens/Onboarding';
import type { KitScreen, KitStep, ScreenState } from '../types';
import { BANK } from './fixtures';
import { KitApp } from './harness';

const click = (selector: string): KitStep => ({ click: selector });
const pick = (...tracks: string[]) => tracks.map((t) => click(`[data-testid="track-${t}"]`));
const goal = (track: string, g: string) => click(`[data-testid="goals-${track}"] [data-testid="goal-${g}"]`);
const toGoals = [...pick('go', 'linux'), click('[data-testid="continue"]')];

const state = (label: string, steps: KitStep[]): ScreenState => ({
  label,
  render: () => <KitApp bundle={BANK} path="/onboarding" steps={steps} screen={<Onboarding />} />,
});

export const screen: KitScreen = {
  name: 'Onboarding',
  group: null,
  states: [
    state('pick · nothing picked', []),
    state('pick · two picked', pick('go', 'linux')),
    state('pick · fourth pick refused', pick('go', 'linux', 'postgres', 'rust')),
    state('goals · one still missing', [...toGoals, goal('go', 'refresh')]),
    state('goals · every pick has a goal', [...toGoals, goal('go', 'refresh'), goal('linux', 'learn')]),
  ],
};
