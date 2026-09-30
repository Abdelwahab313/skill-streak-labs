// The work-email step (006 spec FR-009–FR-012): the domain rule, the free-mail check, a reducer
// and the hook. The email string never leaves this module except as its domain (FR-011).
import domains from 'free-email-domains';
import { useCallback, useEffect, useReducer } from 'react';
import type { CopyKey } from '../copy';
import type { AuthPort, StoragePort } from '../ports';
import { isValidEmail, normalizeEmail } from './email';

const FREE = new Set<string>(domains);

/** The trimmed, lower-cased part after `@` of a valid email, else null. */
export function domainOf(email: string): string | null {
  const normalized = normalizeEmail(email);
  return isValidEmail(normalized) ? normalized.slice(normalized.indexOf('@') + 1) : null;
}

export function isFreeMail(domain: string): boolean {
  return FREE.has(domain.toLowerCase());
}

/** True until `kv.work_email_asked` is `1` (FR-009). The client checks it where the after-sign-in path ends. */
export function workEmailDue(storage: Pick<StoragePort, 'getKv'>): boolean {
  return storage.getKv('work_email_asked') !== '1';
}

export interface WorkEmailState {
  email: string;
  error: CopyKey | null;
  stored: string | null;
}

export type WorkEmailEvent =
  | { type: 'setEmail'; text: string }
  | { type: 'invalid'; key: CopyKey }
  | { type: 'saved'; domain: string };

export function reduceWorkEmail(state: WorkEmailState, event: WorkEmailEvent): WorkEmailState {
  switch (event.type) {
    case 'setEmail':
      return { ...state, email: event.text };
    case 'invalid':
      return { ...state, error: event.key };
    case 'saved':
      return { ...state, stored: event.domain, error: null };
  }
}

export interface WorkEmailFlow {
  email: string;
  error: CopyKey | null;
  stored: string | null;
  setEmail(text: string): void;
  /** Records `work_domain`, stores `kv.work_domain`, marks asked, calls `onDone` (FR-011). */
  save(): void;
  /** Marks asked, calls `onDone`; records nothing (FR-009). */
  skip(): void;
}

export function useWorkEmail({
  ports,
  onDone,
}: {
  ports: { storage: StoragePort; auth: Pick<AuthPort, 'currentEmail'> };
  onDone(): void;
}): WorkEmailFlow {
  const { storage, auth } = ports;
  const [state, dispatch] = useReducer(reduceWorkEmail, null, () => ({ email: '', error: null, stored: storage.getKv('work_domain') }));

  // Prefill from the account only when its domain is a work one (FR-010).
  useEffect(() => {
    let live = true;
    auth.currentEmail().then(
      (email) => {
        const d = email ? domainOf(email) : null;
        if (live && email && d && !isFreeMail(d)) dispatch({ type: 'setEmail', text: email });
      },
      () => {},
    );
    return () => {
      live = false;
    };
  }, [auth]);

  const save = useCallback(() => {
    const d = domainOf(state.email);
    if (d === null) return dispatch({ type: 'invalid', key: 'field.errEmail' });
    if (isFreeMail(d)) return dispatch({ type: 'invalid', key: 'work.errFree' });
    storage.recordWorkDomain(d);
    storage.setKv('work_domain', d);
    storage.setKv('work_email_asked', '1');
    dispatch({ type: 'saved', domain: d });
    onDone();
  }, [storage, state.email, onDone]);

  const skip = useCallback(() => {
    storage.setKv('work_email_asked', '1');
    onDone();
  }, [storage, onDone]);

  return {
    email: state.email,
    error: state.error,
    stored: state.stored,
    setEmail: (text) => dispatch({ type: 'setEmail', text }),
    save,
    skip,
  };
}
