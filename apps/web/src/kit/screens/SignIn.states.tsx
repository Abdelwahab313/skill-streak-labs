// docs/design/states.md § SignIn: the email code only (FR-050). Failures are scripted on the fake ports.
import { SignIn } from '../../screens/SignIn';
import type { KitScreen, KitStep, ScreenState } from '../types';
import { APPENDIX, learnerPorts } from './fixtures';
import { KitApp, type FakePorts } from './harness';

const id = (testid: string) => `[data-testid="${testid}"]`;
const click = (testid: string): KitStep => ({ click: id(testid) });
const fill = (testid: string, text: string): KitStep => ({ fill: [id(testid), text] });

const fails = () => {
  throw new Error('kit');
};
const never = () => new Promise<never>(() => {});

const send = [fill('signin-email', 'ada@example.com'), click('signin-send')];
const verify = [...send, fill('signin-code', '123456'), click('signin-verify')];

function state(label: string, steps: KitStep[] = [], script: (p: FakePorts) => void = () => {}): ScreenState {
  return {
    label,
    render: () => {
      const ports = learnerPorts();
      script(ports);
      return <KitApp bundle={APPENDIX} ports={ports} path="/sign-in" column="form" steps={steps} screen={<SignIn />} />;
    },
  };
}

export const screen: KitScreen = {
  name: 'SignIn',
  group: 'form',
  states: [
    state('email'),
    state('code sent', send),
    state('error · code not sent', [...send, { wait: '[aria-invalid="true"]' }], (p) => (p.auth.fail.sendEmailCode = fails)),
    state('error · wrong code', [...verify, { wait: '[aria-invalid="true"]' }], (p) => (p.auth.fail.verifyEmailCode = fails)),
    state('error · server down', [...verify, { wait: id('signin-error') }], (p) => (p.network.fail.putMe = fails)),
    state('busy', verify, (p) => (p.auth.verifyEmailCode = never)),
  ],
};
