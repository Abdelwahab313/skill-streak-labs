// What every screen reads from App (plan.md "Router and screens"): the ports, today's content, the
// shared app view and the account email. One provider, set in App.
import { createContext, useContext } from 'react';
import type { AppView, Ports } from 'app';
import type { Bundle, Verdict } from 'core';
import type { ContentState } from '../boot/types';

export interface Dots {
  verdicts: Array<Verdict | null>;
  current: number;
}

export interface AppCtx {
  ports: Ports;
  bundle: Bundle;
  content: ContentState;
  view: AppView;
  /** The signed-in account's email, or null when signed out. */
  email: string | null;
  /** Re-runs the content loader, e.g. after onboarding or a track added. */
  reloadContent(): Promise<void>;
  /** The session screen puts its progress in the header; null hides it. */
  dots: Dots | null;
  setDots(dots: Dots | null): void;
}

export const AppContext = createContext<AppCtx | null>(null);

export function useApp(): AppCtx {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp outside AppContext');
  return ctx;
}
