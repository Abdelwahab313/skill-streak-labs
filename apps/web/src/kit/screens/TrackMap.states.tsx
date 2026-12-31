// docs/design/states.md § TrackMap, over the bank's kubernetes track (packages/core/scripts/outline-fixture.ts).
import { Route, Routes } from 'react-router';
import type { Bundle, Goal } from 'core';
import { TrackMap } from '../../screens/TrackMap';
import type { AppCtx } from '../../app/context';
import type { KitScreen, KitStep, KitTransition, ScreenState } from '../types';
import { KitApp, makePorts } from './harness';
import trackmap from './trackmap.json';

const BUNDLE = trackmap as unknown as Bundle;
const NO_CARDS: Bundle = { ...BUNDLE, lessons: [], cards: [] };
const LISTED: Bundle = { ...NO_CARDS, tracks: ['go', 'kubernetes', 'linux', 'postgres'] };
const NO_OUTLINE: Bundle = { ...BUNDLE, lessons: undefined, cards: BUNDLE.cards.map((c) => ({ ...c, difficulty: undefined })) };

const PAGE = (
  <Routes>
    <Route path="/tracks/:slug" element={<TrackMap />} />
  </Routes>
);

function state(label: string, { goal = 'refresh', met = true, bundle = BUNDLE }: { goal?: Goal; met?: boolean; bundle?: Bundle } = {}): ScreenState {
  return {
    label,
    render: () => {
      const ports = makePorts();
      const { storage } = ports;
      storage.completeOnboarding([{ track: 'kubernetes', goal }]);
      if (met) {
        for (const c of BUNDLE.cards) if (c.q % 3 === 0) storage.cardStates.set(c.id, { due: 0, fsrs: '{}' });
        storage.setKv('xp_floor', JSON.stringify({ upTo: 0, byTrack: { kubernetes: 1907 } }));
      }
      return <KitApp bundle={bundle} ports={ports} path="/tracks/kubernetes" screen={PAGE} />;
    },
  };
}

const OTHERS: { track: string; goal: Goal }[] = [
  { track: 'go', goal: 'refresh' },
  { track: 'linux', goal: 'learn' },
  { track: 'postgres', goal: 'polish' },
];
const ADD: KitStep = { click: '[data-testid="goal-refresh"]' };
const FILLED: KitStep = { wait: '[data-anchor="outline-end"]' };

interface UnAdded {
  others?: number;
  trackBundle?: AppCtx['trackBundle'];
  steps?: KitStep[];
  transitions?: KitTransition[];
}

function unAdded(label: string, { others = 2, trackBundle = async () => BUNDLE, steps = [FILLED], transitions }: UnAdded = {}): ScreenState {
  return {
    label,
    transitions,
    render: () => {
      const ports = makePorts();
      ports.storage.completeOnboarding(OTHERS.slice(0, others));
      return <KitApp bundle={LISTED} ports={ports} path="/tracks/kubernetes" trackBundle={trackBundle} steps={steps} screen={PAGE} />;
    },
  };
}

export const screen: KitScreen = {
  name: 'TrackMap',
  group: 'list',
  states: [
    state('active · Refresh'),
    state('active · Learn', { goal: 'learn' }),
    state('active · nothing met', { met: false }),
    state('active · cards on their way', { bundle: NO_CARDS }),
    unAdded('un-added · goal choice', { transitions: [{ name: 'add track', steps: [ADD] }] }),
    unAdded('just added', { steps: [FILLED, ADD] }),
    unAdded('un-added · cap', { others: 3 }),
    unAdded('un-added · loading', { trackBundle: () => new Promise(() => {}), steps: [] }),
    unAdded('un-added · offline', { trackBundle: async () => 'offline', steps: [{ wait: '[data-testid="map-offline"]' }] }),
    state('no outline', { bundle: NO_OUTLINE }),
  ],
};
