// docs/design/states.md § Profile. A three-day streak ending on KIT_DAY unless the state is a new learner.
import { Profile } from '../../screens/Profile';
import type { Appearance } from '../../app/appearance';
import type { KitScreen, ScreenState } from '../types';
import { APPENDIX, learnerPorts } from './fixtures';
import { KIT_DAY, KitApp, type FakePorts } from './harness';

const EMAIL = 'ada@example.com';
const STREAK = ['2026-09-25', '2026-09-26', KIT_DAY];

function state(label: string, { appearance, email = null, days = STREAK, xp }: { appearance?: Appearance; email?: string | null; days?: string[]; xp?: (ports: FakePorts) => void }): ScreenState {
  return {
    label,
    render: () => {
      const ports = learnerPorts(days);
      xp?.(ports);
      if (appearance) ports.storage.setKv('appearance', appearance);
      if (email) {
        ports.auth.token = 'tok';
        ports.auth.email = email;
      }
      return <KitApp bundle={APPENDIX} ports={ports} path="/profile" email={email} screen={<Profile />} />;
    },
  };
}

/** Every Appendix A card answered right, then Linux removed: its XP stays in the total only. */
function answeredThenRemoved({ storage, clock }: FakePorts) {
  for (const { id, track } of APPENDIX.cards)
    storage.answer({
      cardId: id, track, localDay: KIT_DAY, timeZone: 'Europe/Berlin', now: clock.now(), verdict: 'pass', selfGraded: false, msTaken: 1, bundleVersion: APPENDIX.version, difficulty: 3,
    });
  storage.removeTrack('linux');
}

export const screen: KitScreen = {
  name: 'Profile',
  group: 'list',
  states: [
    state('signed out · System', {}),
    state('signed in · Dark', { appearance: 'dark', email: EMAIL }),
    state('Light', { appearance: 'light' }),
    state('new learner', { days: [] }),
    state('XP · removed track', { xp: answeredThenRemoved }),
  ],
};
