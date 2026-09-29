// Sign-in (003 FR-001, FR-002) and what happens right after (003 plan.md "After sign-in").
// Errors are copy keys; the client renders them through its copy map.
import { useCallback, useState } from 'react';
import type { Me, Ports } from '../ports';
import { decideAfterSignIn, type AfterSignIn } from '../screens';

export type SignInError = 'signin.errSocial' | 'signin.errSend' | 'signin.errCode' | 'signin.errServer';

export interface SignInState {
  step: 'choose' | 'code';
  email: string;
  code: string;
  error: SignInError | null;
  busy: boolean;
}

export interface SignInFlow {
  state: SignInState;
  methods: Ports['auth']['methods'];
  setEmail(v: string): void;
  setCode(v: string): void;
  social(method: 'apple' | 'google'): Promise<void>;
  send(): Promise<void>;
  verify(): Promise<void>;
  otherEmail(): void;
}

export function useSignIn({ ports, onSignedIn }: { ports: Pick<Ports, 'auth'>; onSignedIn(): void | Promise<void> }): SignInFlow {
  const [state, setState] = useState<SignInState>({ step: 'choose', email: '', code: '', error: null, busy: false });

  /** Runs `work` once at a time; a throw sets `failure`. Returns false when it did not complete. */
  const attempt = useCallback(
    async (work: () => Promise<boolean | void>, failure: SignInError): Promise<boolean> => {
      if (state.busy) return false;
      setState((s) => ({ ...s, busy: true, error: null }));
      try {
        const result = await work();
        return result !== false;
      } catch {
        setState((s) => ({ ...s, error: failure }));
        return false;
      } finally {
        setState((s) => ({ ...s, busy: false }));
      }
    },
    [state.busy],
  );

  const social = useCallback(
    async (method: 'apple' | 'google') => {
      await attempt(async () => {
        const ok = method === 'apple' ? await ports.auth.signInWithApple() : await ports.auth.signInWithGoogle();
        if (!ok) return false;
        await onSignedIn();
      }, 'signin.errSocial');
    },
    [attempt, ports, onSignedIn],
  );

  const send = useCallback(async () => {
    const address = state.email.trim();
    if (!address) return;
    if (!(await attempt(() => ports.auth.sendEmailCode(address), 'signin.errSend'))) return;
    setState((s) => ({ ...s, email: address, step: 'code' }));
  }, [attempt, ports, state.email]);

  const verify = useCallback(async () => {
    const code = state.code.trim();
    if (!(await attempt(() => ports.auth.verifyEmailCode(state.email, code), 'signin.errCode'))) return;
    await attempt(async () => onSignedIn(), 'signin.errServer');
  }, [attempt, ports, state.email, state.code, onSignedIn]);

  return {
    state,
    methods: ports.auth.methods,
    setEmail: (email) => setState((s) => ({ ...s, email })),
    setCode: (code) => setState((s) => ({ ...s, code })),
    social,
    send,
    verify,
    otherEmail: () => setState((s) => ({ ...s, step: 'choose', code: '', error: null })),
  };
}

export interface AfterSignInResult {
  action: AfterSignIn;
  me: Me;
}

/**
 * After a provider sign-in: create or link the learner (`putMe`), record the link (005 FR-017),
 * then upload, restore, or hand back `keep_which` for the client to ask (003 FR-012). A failed
 * `putMe` signs out again, since every later sync would be refused.
 */
export function useAfterSignIn({ ports, reloadToday, sync }: { ports: Ports; reloadToday(): void; sync(): void }): { run(): Promise<AfterSignInResult> } {
  const run = useCallback(async (): Promise<AfterSignInResult> => {
    let me: Me;
    try {
      me = await ports.network.putMe();
    } catch (e) {
      await ports.auth.signOut().catch(() => {});
      throw e;
    }
    ports.analytics.captureInstallLinked(me.learner_id);
    const action = decideAfterSignIn(ports.storage.hasLocalData(), me, ports.storage.getKv('learner_id'));
    if (action === 'restore') {
      await ports.network.restore(me.learner_id);
      reloadToday();
    } else if (action === 'upload') {
      ports.storage.setKv('learner_id', me.learner_id);
      sync();
    }
    return { action, me };
  }, [ports, reloadToday, sync]);
  return { run };
}
