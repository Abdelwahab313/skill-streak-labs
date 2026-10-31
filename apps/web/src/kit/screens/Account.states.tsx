// docs/design/states.md § Account, signed in as EMAIL. Failures and waits are scripted on the fake ports.
import { Account } from '../../screens/Account';
import type { KitScreen, KitStep, ScreenState } from '../types';
import { APPENDIX, learnerPorts } from './fixtures';
import { KitApp, type FakePorts } from './harness';

const click = (testid: string): KitStep => ({ click: `[data-testid="${testid}"]` });
const EMAIL = 'ada@example.com';

const fails = () => {
  throw new Error('kit');
};
const never = () => new Promise<never>(() => {});
const askDelete = [click('delete-account')];
const deleteNow = [...askDelete, click('delete-account-confirm')];

function state(label: string, steps: KitStep[] = [], script: (p: FakePorts) => void = () => {}): ScreenState {
  return {
    label,
    render: () => {
      const ports = learnerPorts();
      ports.auth.token = 'tok';
      ports.auth.email = EMAIL;
      script(ports);
      return <KitApp bundle={APPENDIX} ports={ports} path="/profile/account" column="form" email={EMAIL} steps={steps} screen={<Account />} />;
    },
  };
}

export const screen: KitScreen = {
  name: 'Account',
  group: 'form',
  states: [
    state('signed in'),
    state('work email set', [], (p) => p.storage.setKv('work_domain', 'acme.dev')),
    state('sign out while offline', [click('sign-out')], (p) => (p.storage.unsynced = 3)),
    // The web says "offline" only in the sign-out sheet (Account.tsx), here with one change waiting.
    state('offline', [click('sign-out')], (p) => (p.storage.unsynced = 1)),
    state('delete · confirm', askDelete),
    state('deleting', deleteNow, (p) => (p.network.deleteAccount = never)),
    state('error · sign-out', [click('sign-out')], (p) => (p.auth.fail.signOut = fails)),
    state('error · delete', deleteNow, (p) => (p.network.fail.deleteAccount = fails)),
  ],
};
