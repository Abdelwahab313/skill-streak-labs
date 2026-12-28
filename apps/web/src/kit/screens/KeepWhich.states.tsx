// docs/design/states.md § KeepWhich (FR-051): this browser against the account the learner signed in to.
import type { Me } from 'app';
import { KeepWhich } from '../../screens/KeepWhich';
import type { KitScreen, KitStep, ScreenState } from '../types';
import { APPENDIX, learnerPorts } from './fixtures';
import { KIT_DAY, KitApp, type FakePorts } from './harness';

const click = (testid: string): KitStep => ({ click: `[data-testid="${testid}"]` });

const ACCOUNT: Me = { learner_id: 'L1', summary: { days_done: 12, active_tracks: ['go', 'linux'], last_day: '2026-09-20' } };
const EMPTY: Me = { learner_id: 'L1', summary: { days_done: 0, active_tracks: [], last_day: null } };

const fails = () => {
  throw new Error('kit');
};
const never = () => new Promise<never>(() => {});
const keepBrowser = [click('keep-phone'), click('keep-confirm')];

function state(label: string, me: Me, steps: KitStep[] = [], script: (p: FakePorts) => void = () => {}): ScreenState {
  return {
    label,
    render: () => {
      const ports = learnerPorts(['2026-09-25', '2026-09-26', KIT_DAY]);
      ports.storage.reviews.push({
        id: 1, cardId: APPENDIX.cards[0]!.id, localDay: KIT_DAY, answeredAt: ports.clock.now().getTime(), verdict: 'pass',
        overruled: false, selfGraded: false, msTaken: 9_000, cardBefore: null, xp: 2,
      });
      ports.storage.setKv('keep_which_pending', JSON.stringify(me));
      ports.auth.token = 'tok';
      script(ports);
      return <KitApp bundle={APPENDIX} ports={ports} path="/sign-in/keep-which" column="form" steps={steps} screen={<KeepWhich />} />;
    },
  };
}

export const screen: KitScreen = {
  name: 'KeepWhich',
  group: 'form',
  states: [
    state('both sides', ACCOUNT),
    state('one side empty', EMPTY),
    state('error', ACCOUNT, [...keepBrowser, { wait: '[data-testid="keep-error"]' }], (p) => (p.network.fail.deleteData = fails)),
    state('busy', ACCOUNT, keepBrowser, (p) => (p.network.deleteData = never)),
  ],
};
