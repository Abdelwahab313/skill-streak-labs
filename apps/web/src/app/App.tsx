// The web client (ADR-0012): the app package owns what happens inside a screen and which day screen
// is due; this file owns content, the account email and the router.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { RouterProvider, createBrowserRouter } from 'react-router';
import { useAppView, type Ports } from 'app';
import type { Bundle } from 'core';
import type { BootResult, Booted, ContentState, Sizes } from '../boot/types';
import './app.css';
import { ContentNotice } from '../screens/ContentNotice';
import { useAppearance } from './appearance';
import { Guard } from '../screens/Guard';
import { AppContext, type AppCtx, type Dots } from './context';
import { routes, setGuards } from './router';

export function App({ boot }: { boot: BootResult }) {
  if (boot.guard) return <Guard guard={boot.guard} />;
  return <BootedApp boot={boot} />;
}

function BootedApp({ boot }: { boot: Booted }) {
  const { ports } = boot;
  useAppearance(ports.storage);
  const [content, setContent] = useState<{ bundle: Bundle | null; content: ContentState; sizes: Sizes }>({ bundle: boot.bundle, content: boot.content, sizes: boot.sizes });

  const reloadContent = useCallback(async () => {
    setContent((c) => ({ ...c, content: { ...c.content, state: 'loading' } }));
    setContent(await boot.loadContent());
  }, [boot]);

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

function Ready({ ports, bundle, content, sizes, reloadContent, trackBundle }: ReadyProps) {
  const view = useAppView({ bundle, ports });
  const [email, setEmail] = useState<string | null>(null);
  const [dots, setDots] = useState<Dots | null>(null);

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
