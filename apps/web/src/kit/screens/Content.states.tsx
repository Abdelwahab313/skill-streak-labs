// docs/design/states.md § Content: no bundle to run on, drawn by App.tsx before the router; and a
// track whose bundle is still pending, on its Tracks row.
import { Tracks } from '../../screens/Tracks';
import type { ContentState } from '../../boot/types';
import type { KitScreen, ScreenState } from '../types';
import { BANK } from './fixtures';
import { KitApp, KitBoot, makePorts } from './harness';

function ports() {
  const p = makePorts();
  p.storage.completeOnboarding([
    { track: 'go', goal: 'refresh' },
    { track: 'linux', goal: 'learn' },
  ]);
  return p;
}

const boot = (label: string, state: ContentState['state']): ScreenState => ({
  label,
  render: () => <KitBoot ports={ports()} content={{ state, pending: [] }} />,
});

export const screen: KitScreen = {
  name: 'Content',
  group: null,
  outsideLayout: true,
  states: [
    boot('loading', 'loading'),
    boot('offline first visit', 'offline_first_visit'),
    boot('error', 'error'),
    {
      label: 'pending track',
      render: () => <KitApp bundle={BANK} ports={ports()} path="/profile/tracks" content={{ state: 'ready', pending: ['linux'] }} screen={<Tracks />} />,
    },
  ],
};
