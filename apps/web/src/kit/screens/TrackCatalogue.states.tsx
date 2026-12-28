// docs/design/states.md § TrackCatalogue, over a manifest of 12 tracks (sizes as in the committed bundle).
import type { Goal } from 'core';
import type { Sizes } from '../../boot/types';
import { TrackCatalogue } from '../../screens/TrackCatalogue';
import type { KitScreen, ScreenState } from '../types';
import { APPENDIX } from './fixtures';
import { KitApp, makePorts } from './harness';

const SIZES = {
  'agentic-engineering': 344, 'ai-fundamentals': 342, algorithms: 354, 'aws-cloud': 356, 'data-intensive': 335, go: 336,
  kubernetes: 354, linux: 596, nestjs: 354, postgres: 354, rust: 342, 'system-design': 350,
};
const BUNDLE = { ...APPENDIX, tracks: Object.keys(SIZES) };

const PICKS: { track: string; goal: Goal }[] = [
  { track: 'go', goal: 'refresh' },
  { track: 'linux', goal: 'learn' },
];

function state(label: string, { removed, sizes = SIZES }: { removed?: string; sizes?: Sizes } = {}): ScreenState {
  return {
    label,
    render: () => {
      const ports = makePorts();
      const { storage } = ports;
      storage.completeOnboarding(removed ? [...PICKS, { track: removed, goal: 'polish' }] : PICKS);
      if (removed) storage.removeTrack(removed);
      storage.setKv('xp_floor', JSON.stringify({ upTo: 0, byTrack: { go: 1907, linux: 88, ...(removed && { [removed]: 412 }) } }));
      return <KitApp bundle={BUNDLE} ports={ports} sizes={sizes} path="/tracks" screen={<TrackCatalogue />} />;
    },
  };
}

export const screen: KitScreen = {
  name: 'TrackCatalogue',
  group: 'list',
  states: [state('two active'), state('removed track with XP', { removed: 'postgres' }), state('offline', { sizes: null })],
};
