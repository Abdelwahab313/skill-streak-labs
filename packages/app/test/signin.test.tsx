// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { useAfterSignIn, useSignIn } from '../src/flows/signin';
import { makePorts, type FakePorts } from './fakes';

function setup(ports: FakePorts = makePorts()) {
  const calls: string[] = [];
  const onSignedIn = async () => {
    calls.push('onSignedIn');
  };
  const hook = renderHook(() => useSignIn({ ports, onSignedIn }));
  return { ports, hook, calls };
}

describe('useSignIn (003 FR-001)', () => {
  it('offers the methods the client lists', () => {
    const ports = makePorts();
    ports.auth.methods = ['apple', 'google', 'email'];
    expect(setup(ports).hook.result.current.methods).toEqual(['apple', 'google', 'email']);
  });

  it('sends a code to the trimmed address and moves to the code step; an empty address is a no-op', async () => {
    const { ports, hook } = setup();
    await act(async () => hook.result.current.send());
    expect(ports.auth.calls).toEqual([]);
    act(() => hook.result.current.setEmail('  ada@example.com '));
    await act(async () => hook.result.current.send());
    expect(ports.auth.calls).toEqual(['sendEmailCode ada@example.com']);
    expect(hook.result.current.state).toMatchObject({ step: 'code', email: 'ada@example.com', error: null, busy: false });
  });

  it('verifies the code then runs onSignedIn; an error keeps the learner here with the copy key', async () => {
    const { ports, hook, calls } = setup();
    act(() => hook.result.current.setEmail('ada@example.com'));
    await act(async () => hook.result.current.send());
    act(() => hook.result.current.setCode(' 123456 '));
    ports.auth.fail.verifyEmailCode = () => {
      throw new Error('bad');
    };
    await act(async () => hook.result.current.verify());
    expect(hook.result.current.state.error).toBe('signin.errCode');
    expect(calls).toEqual([]);
    delete ports.auth.fail.verifyEmailCode;
    await act(async () => hook.result.current.verify());
    expect(ports.auth.calls).toContain('verifyEmailCode ada@example.com 123456');
    expect(calls).toEqual(['onSignedIn']);
    expect(hook.result.current.state.error).toBeNull();
  });

  it('reports a server failure after a good code', async () => {
    const ports = makePorts();
    const hook = renderHook(() =>
      useSignIn({
        ports,
        onSignedIn: async () => {
          throw new Error('putMe failed');
        },
      }),
    );
    act(() => hook.result.current.setEmail('ada@example.com'));
    await act(async () => hook.result.current.send());
    act(() => hook.result.current.setCode('123456'));
    await act(async () => hook.result.current.verify());
    expect(hook.result.current.state.error).toBe('signin.errServer');
  });

  it('social sign-in: cancel leaves no error, failure shows errSocial, success runs onSignedIn', async () => {
    const { ports, hook, calls } = setup();
    ports.auth.cancelSocial = true;
    await act(async () => hook.result.current.social('google'));
    expect(hook.result.current.state.error).toBeNull();
    expect(calls).toEqual([]);
    ports.auth.cancelSocial = false;
    ports.auth.fail.signInWithGoogle = () => {
      throw new Error('x');
    };
    await act(async () => hook.result.current.social('google'));
    expect(hook.result.current.state.error).toBe('signin.errSocial');
    delete ports.auth.fail.signInWithGoogle;
    await act(async () => hook.result.current.social('apple'));
    expect(ports.auth.calls).toContain('signInWithApple');
    expect(calls).toEqual(['onSignedIn']);
  });

  it('send failure shows errSend and stays on choose; otherEmail returns to choose', async () => {
    const { ports, hook } = setup();
    act(() => hook.result.current.setEmail('ada@example.com'));
    ports.auth.fail.sendEmailCode = () => {
      throw new Error('x');
    };
    await act(async () => hook.result.current.send());
    expect(hook.result.current.state).toMatchObject({ step: 'choose', error: 'signin.errSend' });
    delete ports.auth.fail.sendEmailCode;
    await act(async () => hook.result.current.send());
    expect(hook.result.current.state.step).toBe('code');
    act(() => hook.result.current.otherEmail());
    expect(hook.result.current.state).toMatchObject({ step: 'choose', code: '', error: null });
  });
});

describe('useAfterSignIn (003 plan "After sign-in")', () => {
  function setupAfter(ports = makePorts()) {
    const calls: string[] = [];
    const hook = renderHook(() =>
      useAfterSignIn({ ports, reloadToday: () => calls.push('reloadToday'), sync: () => calls.push('sync') }),
    );
    return { ports, hook, calls };
  }

  it('signs out and rethrows when putMe fails', async () => {
    const { ports, hook } = setupAfter();
    ports.network.fail.putMe = () => {
      throw new Error('502');
    };
    await expect(act(() => hook.result.current.run())).rejects.toThrow('502');
    expect(ports.auth.calls).toEqual(['signOut']);
  });

  it('links the install, then uploads into an empty account', async () => {
    const { ports, hook, calls } = setupAfter();
    let result;
    await act(async () => {
      result = await hook.result.current.run();
    });
    expect(result).toEqual({ action: 'upload', me: ports.network.me });
    expect(ports.analytics.calls).toEqual(['captureInstallLinked L1']);
    expect(ports.storage.getKv('learner_id')).toBe('L1');
    expect(calls).toEqual(['sync']);
  });

  it('restores onto an empty phone', async () => {
    const ports = makePorts();
    ports.network.me = { learner_id: 'L2', summary: { days_done: 4, active_tracks: ['go'] } };
    const { hook, calls } = setupAfter(ports);
    let result;
    await act(async () => {
      result = await hook.result.current.run();
    });
    expect(result).toMatchObject({ action: 'restore' });
    expect(ports.network.calls).toContain('restore L2');
    expect(calls).toEqual(['reloadToday']);
  });

  it('asks when both sides hold data', async () => {
    const ports = makePorts();
    ports.storage.completeOnboarding([{ track: 'go', goal: 'learn' }]);
    ports.network.me = { learner_id: 'L2', summary: { days_done: 4, active_tracks: ['go'] } };
    const { hook, calls } = setupAfter(ports);
    let result;
    await act(async () => {
      result = await hook.result.current.run();
    });
    expect(result).toMatchObject({ action: 'keep_which' });
    expect(calls).toEqual([]);
    expect(ports.storage.getKv('learner_id')).toBeNull();
  });
});
