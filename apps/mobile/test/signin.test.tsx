import { fireEvent, render, screen } from '@testing-library/react-native';
import { Platform } from 'react-native';

jest.mock('../src/auth', () => ({
  methods: ['google', 'email'],
  sendEmailCode: jest.fn(async () => {}),
  verifyEmailCode: jest.fn(async () => {}),
  signInWithApple: jest.fn(async () => true),
  signInWithGoogle: jest.fn(async () => true),
}));

import * as auth from '../src/auth';
import { sendEmailCode, signInWithApple, signInWithGoogle, verifyEmailCode } from '../src/auth';
import { SignIn } from '../src/screens/SignIn';

// 011: the platform's methods come from the auth port, not from Platform.OS inside the screen.
const setMethods = (m: string[]) => {
  (auth as { methods: string[] }).methods = m;
};
const originalOS = Platform.OS;

async function setup() {
  const onSignedIn = jest.fn();
  const onDismiss = jest.fn();
  await render(<SignIn onSignedIn={onSignedIn} onDismiss={onDismiss} />);
  return { onSignedIn, onDismiss };
}

beforeEach(() => {
  jest.clearAllMocks();
  setMethods(['google', 'email']);
});
afterEach(() => {
  Platform.OS = originalOS;
});

describe('SignIn (FR-001)', () => {
  it('shows no Apple button on Android', async () => {
    Platform.OS = 'android';
    setMethods(['google', 'email']);
    await setup();
    expect(screen.queryByTestId('signin-apple')).toBeNull();
    expect(screen.getByTestId('signin-google')).toBeTruthy();
    expect(screen.getByTestId('signin-email')).toBeTruthy();
  });

  it('shows the Apple button on iOS and signs in with it', async () => {
    Platform.OS = 'ios';
    setMethods(['apple', 'google', 'email']);
    const { onSignedIn } = await setup();
    await fireEvent.press(screen.getByTestId('signin-apple'));
    expect(signInWithApple).toHaveBeenCalledTimes(1);
    expect(onSignedIn).toHaveBeenCalledTimes(1);
  });

  it('signs in with Google and stays put when the learner cancels', async () => {
    const { onSignedIn } = await setup();
    (signInWithGoogle as jest.Mock).mockResolvedValueOnce(false);
    await fireEvent.press(screen.getByTestId('signin-google'));
    expect(onSignedIn).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByTestId('signin-google'));
    expect(onSignedIn).toHaveBeenCalledTimes(1);
  });

  it('sends an email code, then verifies the code', async () => {
    const { onSignedIn } = await setup();
    await fireEvent.changeText(screen.getByTestId('signin-email'), ' ada@example.com ');
    await fireEvent.press(screen.getByTestId('signin-send'));
    expect(sendEmailCode).toHaveBeenCalledWith('ada@example.com');

    await fireEvent.changeText(screen.getByTestId('signin-code'), '123456');
    await fireEvent.press(screen.getByTestId('signin-verify'));
    expect(verifyEmailCode).toHaveBeenCalledWith('ada@example.com', '123456');
    expect(onSignedIn).toHaveBeenCalledTimes(1);
  });

  it('shows an error on a failed code and stays on the code step', async () => {
    const { onSignedIn } = await setup();
    await fireEvent.changeText(screen.getByTestId('signin-email'), 'ada@example.com');
    await fireEvent.press(screen.getByTestId('signin-send'));
    (verifyEmailCode as jest.Mock).mockRejectedValueOnce(new Error('Token has expired or is invalid'));

    await fireEvent.changeText(screen.getByTestId('signin-code'), '000000');
    await fireEvent.press(screen.getByTestId('signin-verify'));
    expect(onSignedIn).not.toHaveBeenCalled();
    expect(screen.getByTestId('signin-error')).toBeTruthy();
    expect(screen.getByTestId('signin-code')).toBeTruthy();
  });

  it('calls onDismiss on not now', async () => {
    const { onDismiss } = await setup();
    await fireEvent.press(screen.getByTestId('signin-not-now'));
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });
});
