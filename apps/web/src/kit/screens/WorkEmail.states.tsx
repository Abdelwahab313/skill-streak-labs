// docs/design/states.md § WorkEmail (FR-052): the step on the first Done after sign-in, and from Account.
import { WorkEmail } from '../../screens/WorkEmail';
import type { KitScreen, KitStep, ScreenState } from '../types';
import { APPENDIX, learnerPorts } from './fixtures';
import { KitApp } from './harness';

const id = (testid: string) => `[data-testid="${testid}"]`;
const click = (testid: string): KitStep => ({ click: id(testid) });
const fill = (testid: string, text: string): KitStep => ({ fill: [id(testid), text] });

const FREE = 'ada@gmail.com';
const WORK = 'ada@acme.dev';

function state(label: string, { email = FREE, steps = [], fromAccount = false }: { email?: string; steps?: KitStep[]; fromAccount?: boolean }): ScreenState {
  return {
    label,
    render: () => {
      const ports = learnerPorts();
      ports.auth.token = 'tok';
      ports.auth.email = email;
      if (fromAccount) ports.storage.setKv('work_domain', 'acme.dev');
      return (
        <KitApp
          bundle={APPENDIX}
          ports={ports}
          path={fromAccount ? '/profile/account/work-email' : '/work-email'}
          column="form"
          email={email}
          steps={steps}
          screen={<WorkEmail fromAccount={fromAccount} />}
        />
      );
    },
  };
}

export const screen: KitScreen = {
  name: 'WorkEmail',
  group: 'form',
  states: [
    state('empty', {}),
    // The prefill arrives once the account address resolves.
    state('prefilled', { email: WORK, steps: [{ wait: id('work-prefilled') }] }),
    state('malformed', { steps: [fill('work-email', 'ada@'), click('work-save')] }),
    state('free-mail refused', { steps: [fill('work-email', FREE), click('work-save')] }),
    state('from Account', { email: WORK, fromAccount: true }),
  ],
};
