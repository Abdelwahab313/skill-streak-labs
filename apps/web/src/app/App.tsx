// The web client (ADR-0012): the app package owns what happens inside a screen and which day screen
// is due; this file owns content, the account email and the router.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { RouterProvider, createBrowserRouter } from 'react-router';
import { settleHeld, useAppView, type Ports } from 'app';
import type { Bundle } from 'core';
import type { BootResult, Booted, ContentState, Sizes } from '../boot/types';
import './app.css';
import { ContentNotice } from '../screens/ContentNotice';
import { useAppearance } from './appearance';
import { Guard } from '../screens/Guard';
import { AppContext, type AppCtx, type Dots } from './context';
import { TRACK_MAP } from './features';
import { routes, setGuards } from './router';

type Loaded = Awaited<ReturnType<Booted['loadContent']>>;

export function App({ boot }: { boot: BootResult }) {
  if (boot.guard) return <Guard guard={boot.guard} />;
  return <BootedApp boot={boot} />;
}

function BootedApp({ boot }: { boot: Booted }) {
  const { ports } = boot;
  useAppearance(ports.storage);
  // The slugs of the last manifest, null when none came: what `settleHeld` calls listed (016 AC-45).
  const listed = useRef<string[] | null>(null);
  const heldIds = () => new Set(ports.storage.heldXp().map((h) => h.id));
  // The answers held before that load began: only these may its bundles settle.
  const known = useRef(new Set<number>());
  const settle = useCallback(
    (bundle: Bundle | null, ids: Set<number>) => {
      if (TRACK_MAP) settleHeld({ storage: ports.storage, listed: listed.current, known: ids, bundleOf: () => bundle });
    },
    [ports],
  );
  const settled = useCallback(
    (loaded: Loaded, ids: Set<number>): Loaded => {
      listed.current = loaded.sizes && Object.keys(loaded.sizes);
      known.current = ids;
      settle(loaded.bundle, ids);
      return loaded;
    },
    [settle],
  );
  const [content, setContent] = useState(() => settled({ bundle: boot.bundle, content: boot.content, sizes: boot.sizes }, heldIds()));

  const reloadContent = useCallback(async () => {
    setContent((c) => ({ ...c, content: { ...c.content, state: 'loading' } }));
    const ids = heldIds();
    const loaded = await boot.loadContent();
    setContent(settled(loaded, ids));
    void settleOthers();
  }, [boot, settled]);

  const trackBundle = useCallback<AppCtx['trackBundle']>(
    async (slug) => {
      const first = await boot.loadTrack(slug);
      if (first !== 'stale') return first;
      await reloadContent();
      const second = await boot.loadTrack(slug);
      return second === 'stale' ? 'offline' : second;
    },
    [boot, reloadContent],
  );

  // After a load, the held answers of tracks that are not active, one track at a time. `trackBundle`
  // reloads the content on a 410, so a load that ends during a pass must start no second one.
  const passing = useRef(false);
  async function settleOthers() {
    if (!TRACK_MAP || passing.current) return;
    const { storage } = ports;
    const tried = new Set<string>();
    const next = () => {
      const active = storage.getActiveTracks().map((t) => t.track);
      return storage.heldXp().find(({ id, track }) => known.current.has(id) && listed.current?.includes(track) && !active.includes(track) && !tried.has(track))?.track;
    };
    passing.current = true;
    try {
      for (let slug = next(); slug !== undefined; slug = next()) {
        tried.add(slug);
        const ids = known.current;
        const bundle = await trackBundle(slug);
        if (typeof bundle !== 'string') settle(bundle, ids);
      }
    } finally {
      passing.current = false;
    }
  }
  useEffect(() => {
    void settleOthers();
  }, [boot]);

  return (
    <>
      {content.bundle ? (
        <Ready ports={ports} bundle={content.bundle} content={content.content} sizes={content.sizes} reloadContent={reloadContent} trackBundle={trackBundle} />
      ) : (
        <ContentNotice content={content.content} tracks={ports.storage.getActiveTracks().map((a) => a.track)} onRetry={reloadContent} />
      )}
    </>
  );
}

interface ReadyProps {
  ports: Ports;
  bundle: Bundle;
  content: ContentState;
  sizes: Sizes;
  reloadContent(): Promise<void>;
  trackBundle: AppCtx['trackBundle'];
}

function Ready({ ports, bundle: incoming, content, sizes, reloadContent, trackBundle }: ReadyProps) {
  const [email, setEmail] = useState<string | null>(null);
  const [dots, setDots] = useState<Dots | null>(null);
  // A new bundle waits while a session is on screen, which is exactly when `dots` is set (012 edge cases).
  const shown = useRef(incoming);
  if (dots === null) shown.current = incoming;
  const bundle = shown.current;
  const view = useAppView({ bundle, ports });

  useEffect(() => {
    const read = () => ports.auth.currentEmail().then(setEmail, () => setEmail(null));
    read();
    return ports.auth.onAuthChange(read);
  }, [ports]);

  // Today's session is built from the bundle, so a new bundle (after onboarding or a track added)
  // rebuilds it; an existing day's session is only reloaded (useAppView.loadDay keeps stored rows).
  const { reloadToday } = view;
  const firstBundle = useRef(bundle);
  useEffect(() => {
    if (bundle !== firstBundle.current) reloadToday();
  }, [bundle, reloadToday]);

  // A track whose bundle could not be fetched is retried at the next foreground or `online` event.
  const pending = content.pending.length > 0;
  useEffect(() => {
    if (!pending) return;
    const retry = () => void reloadContent();
    const offForeground = ports.lifecycle.onForeground(retry);
    const offOnline = ports.network.onReachable(retry);
    return () => {
      offForeground();
      offOnline();
    };
  }, [pending, ports, reloadContent]);

  // Held answers wait for a load too, also when every active track is cached.
  useEffect(() => {
    if (!TRACK_MAP || pending) return;
    return ports.network.onReachable(() => {
      if (ports.storage.heldXp().length > 0) void reloadContent();
    });
  }, [pending, ports, reloadContent]);

  setGuards({
    storage: ports.storage,
    tracks: () => bundle.tracks,
    signedIn: async () => (await ports.auth.accessToken().catch(() => null)) !== null,
  });
  const router = useMemo(() => createBrowserRouter(routes), []);

  const ctx = { ports, bundle, content, sizes, view, email, reloadContent, trackBundle, dots, setDots };
  return (
    <AppContext.Provider value={ctx}>
      <RouterProvider router={router} />
    </AppContext.Provider>
  );
}
