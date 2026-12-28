// The screen-state catalogue's host (plan.md `/kit`): fake ports, the real Layout and the real
// screen in a memory router, then the state's scripted steps before the first paint.
import { useCallback, useEffect, useLayoutEffect, useMemo, useState, type ReactNode } from 'react';
import { RouterProvider, createMemoryRouter } from 'react-router';
import { useAppView } from 'app';
import type { Bundle } from 'core';
import { makePorts, type FakePorts } from '../../../../../packages/app/test/fakes';
import { App } from '../../app/App';
import { AppContext, type AppCtx, type Dots } from '../../app/context';
import { Layout, type RouteHandle } from '../../app/Layout';
import type { BootResult, ContentState, GuardResult, Sizes } from '../../boot/types';
import type { KitStep } from '../types';

export { makePorts, type FakePorts };

/** The window event the reviewer raises to show the update notice (the `notice` step does it directly). */
export const NOTICE_EVENT = 'kit:notice';

/** 2026-09-27 10:00 UTC, a Sunday; noon in Europe/Berlin, so the learner day is the calendar day. */
export const KIT_DAY = '2026-09-27';

/** `<html data-kit-ready>`: `true` once every step ran, `false` before, `error: …` when one never could. */
const setReady = (value: string) => {
  document.documentElement.dataset.kitReady = value;
};

const MAX_TRIES = 400;

function target(selector: string): HTMLElement | null {
  const el = document.querySelector<HTMLElement>(selector);
  if (!el || (el as HTMLButtonElement).disabled) return null;
  return el;
}

function apply(step: KitStep, onNotice: () => void): boolean {
  if ('click' in step) {
    const el = target(step.click);
    el?.click();
    return el !== null;
  }
  if ('fill' in step) {
    const el = target(step.fill[0]) as HTMLInputElement | null;
    if (!el) return false;
    const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
    Object.getOwnPropertyDescriptor(proto, 'value')!.set!.call(el, step.fill[1]);
    el.dispatchEvent(new Event('input', { bubbles: true }));
    return true;
  }
  if ('press' in step) {
    window.dispatchEvent(new KeyboardEvent('keydown', { key: step.press, bubbles: true }));
    return true;
  }
  if ('wait' in step) return document.querySelector(step.wait) !== null;
  onNotice();
  return true;
}

/** Runs one step per commit, in a layout effect, so a state reached at once is on screen at the first paint. */
function Drive({ steps, onNotice }: { steps: KitStep[]; onNotice: () => void }) {
  const [i, setI] = useState(0);
  useLayoutEffect(() => {
    if (i >= steps.length) {
      setReady('true');
      return;
    }
    let tries = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const run = () => {
      if (apply(steps[i]!, onNotice)) setI(i + 1);
      else if (++tries >= MAX_TRIES) setReady(`error: step ${i + 1} ${JSON.stringify(steps[i])}`);
      else timer = setTimeout(run, 0);
    };
    run();
    return () => clearTimeout(timer);
  }, [i, steps, onNotice]);
  return null;
}

export interface KitAppProps {
  bundle: Bundle;
  /** The screen as its route renders it. */
  screen: ReactNode;
  ports?: FakePorts;
  /** The route the screen sits at, for screens that read the URL. */
  path?: string;
  column?: RouteHandle['column'];
  email?: string | null;
  content?: ContentState;
  sizes?: Sizes;
  trackBundle?: AppCtx['trackBundle'];
  steps?: KitStep[];
}

const READY: ContentState = { state: 'ready', pending: [] };
const noTrack: AppCtx['trackBundle'] = async () => 'offline';

export function KitApp({ bundle, screen, ports: given, path = '/', column = 'card', email = null, content = READY, sizes = null, trackBundle = noTrack, steps = [] }: KitAppProps) {
  const [ports] = useState(() => given ?? makePorts());
  const [router] = useState(() =>
    createMemoryRouter([{ element: <Layout />, children: [{ path: '*', element: screen, handle: { column } satisfies RouteHandle }] }], {
      initialEntries: [path],
    }),
  );
  const view = useAppView({ bundle, ports });
  const [dots, setDots] = useState<Dots | null>(null);
  const [notice, setNotice] = useState(false);
  useState(() => setReady('false'));

  const showNotice = useCallback(() => setNotice(true), []);
  useEffect(() => {
    window.addEventListener(NOTICE_EVENT, showNotice);
    return () => window.removeEventListener(NOTICE_EVENT, showNotice);
  }, [showNotice]);

  const ctx = useMemo<AppCtx>(
    () => ({
      ports,
      bundle,
      content,
      sizes,
      view: { ...view, updateRequired: notice },
      email,
      reloadContent: async () => {},
      trackBundle,
      dots,
      setDots,
    }),
    [ports, bundle, content, sizes, view, notice, email, trackBundle, dots],
  );
  return (
    <AppContext.Provider value={ctx}>
      <RouterProvider router={router} />
      <Drive steps={steps} onNotice={showNotice} />
    </AppContext.Provider>
  );
}

const noop = () => {};

/** A screen App.tsx draws before the router: the guard, or the content notice when no bundle is cached. */
export function KitBoot({ guard, content, ports }: { guard?: GuardResult; content?: ContentState; ports?: FakePorts }) {
  const [boot] = useState<BootResult>(() => {
    if (guard) return { guard };
    const state = content ?? READY;
    const p = ports ?? makePorts();
    // App reconciles appearance from kv, so the fake kv carries the kit page's ?appearance=.
    const appearance = document.documentElement.dataset.appearance;
    if (appearance) p.storage.setKv('appearance', appearance);
    return {
      ports: p,
      bundle: null,
      content: state,
      sizes: null,
      version: '0.0.0',
      keepWhich: null,
      loadContent: async () => ({ bundle: null, content: state, sizes: null }),
      loadTrack: async () => 'offline',
    };
  });
  useState(() => setReady('false'));
  return (
    <>
      <App boot={boot} />
      <Drive steps={[]} onNotice={noop} />
    </>
  );
}
