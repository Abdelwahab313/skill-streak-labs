// The B ↔ C contract (plan.md "apps/web layout"): what `boot()` hands the app.
import type { Me, Ports } from 'app';
import type { Bundle } from 'core';

/** Why the store could not open (spec edge cases "Headers missing", "Browser without OPFS", "Two tabs"). */
export type GuardResult = 'headers' | 'browser' | 'otherTab';

/** The content loader's state (data-model.md "Boot algorithm"; states.md "Content"). */
export interface ContentState {
  state: 'ready' | 'loading' | 'offline_first_visit' | 'error';
  /** Active tracks whose bundle is not cached yet; retried at the next foreground or `online` event. */
  pending: string[];
}

/** Cards per track slug, from the manifest; null when no manifest came. */
export type Sizes = Record<string, number> | null;

export interface Booted {
  guard?: undefined;
  ports: Ports;
  /** Null while `content.state` is not `ready` and nothing is cached. */
  bundle: Bundle | null;
  content: ContentState;
  sizes: Sizes;
  /** `apps/web/package.json` version, sent as `X-App-Version` (spec FR-013). */
  version: string;
  /** The parsed `kv.keep_which_pending`, when the learner still has to choose (spec Decision 7). */
  keepWhich: Me | null;
  /** Re-runs the content loader: after onboarding, a track added, a foreground or `online` event. */
  loadContent(): Promise<{ bundle: Bundle | null; content: ContentState; sizes: Sizes }>;
  /** One track's bundle at the current version; `stale` when the bank has moved on. */
  loadTrack(slug: string): Promise<Bundle | 'offline' | 'gone' | 'stale'>;
}

export type BootResult = { guard: GuardResult } | Booted;
