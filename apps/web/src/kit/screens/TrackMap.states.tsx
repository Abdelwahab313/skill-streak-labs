// docs/design/states.md § TrackMap, over the bank's kubernetes track (packages/core/scripts/outline-fixture.ts).
import { Route, Routes } from 'react-router';
import type { Bundle, Goal } from 'core';
import { TrackMap } from '../../screens/TrackMap';
import type { KitScreen, ScreenState } from '../types';
import { KitApp, makePorts } from './harness';
import trackmap from './trackmap.json';

const BUNDLE = trackmap as unknown as Bundle;
const NO_CARDS: Bundle = { ...BUNDLE, lessons: [], cards: [] };
const NO_OUTLINE: Bundle = { ...BUNDLE, lessons: undefined, cards: BUNDLE.cards.map((c) => ({ ...c, difficulty: undefined })) };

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
      return (
        <KitApp
          bundle={bundle}
          ports={ports}
          path="/tracks/kubernetes"
          screen={
            <Routes>
              <Route path="/tracks/:slug" element={<TrackMap />} />
            </Routes>
          }
        />
      );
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
    state('no outline', { bundle: NO_OUTLINE }),
  ],
};
