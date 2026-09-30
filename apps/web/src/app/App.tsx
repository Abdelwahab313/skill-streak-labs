// The web client (ADR-0012): the app package owns what happens inside a screen and which day screen
// is due; this file owns content, the account email, the skin and the router.
import { useCallback, useEffect, useMemo, useState } from 'react';
import { RouterProvider, createBrowserRouter } from 'react-router';
import { SkinContext, useAppView, useSkin, type Ports } from 'app';
import type { Bundle } from 'core';
import type { BootResult, Booted, ContentState } from '../boot/types';
import './app.css';
import { ContentNotice } from '../screens/ContentNotice';
import { Guard } from '../screens/Guard';
import { AppContext, type Dots } from './context';
import { routes, setGuards } from './router';

export function App({ boot }: { boot: BootResult }) {
  if (boot.guard) return <Guard guard={boot.guard} />;
  return <BootedApp boot={boot} />;
}

function BootedApp({ boot }: { boot: Booted }) {
  const { ports } = boot;
  const { skin, setSkin } = useSkin(ports.storage);
  const [content, setContent] = useState<{ bundle: Bundle | null; content: ContentState }>({ bundle: boot.bundle, content: boot.content });

  useEffect(() => {
    document.documentElement.dataset.skin = skin;
  }, [skin]);

  const reloadContent = useCallback(async () => {
    setContent((c) => ({ ...c, content: { ...c.content, state: 'loading' } }));
    setContent(await boot.loadContent());
  }, [boot]);

  return (
    <SkinContext.Provider value={skin}>
      {content.bundle ? (
        <Ready ports={ports} bundle={content.bundle} content={content.content} skin={skin} setSkin={setSkin} reloadContent={reloadContent} />
      ) : (
        <ContentNotice content={content.content} onRetry={reloadContent} />
      )}
    </SkinContext.Provider>
  );
}

interface ReadyProps {
  ports: Ports;
  bundle: Bundle;
  content: ContentState;
  skin: ReturnType<typeof useSkin>['skin'];
  setSkin: ReturnType<typeof useSkin>['setSkin'];
  reloadContent(): Promise<void>;
}

function Ready({ ports, bundle, content, skin, setSkin, reloadContent }: ReadyProps) {
  const view = useAppView({ bundle, ports });
  const [email, setEmail] = useState<string | null>(null);
  const [dots, setDots] = useState<Dots | null>(null);

  useEffect(() => {
    const read = () => ports.auth.currentEmail().then(setEmail, () => setEmail(null));
    read();
    return ports.auth.onAuthChange(read);
  }, [ports]);

  setGuards({
    storage: ports.storage,
    tracks: () => bundle.tracks,
    signedIn: async () => (await ports.auth.accessToken().catch(() => null)) !== null,
  });
  const router = useMemo(() => createBrowserRouter(routes), []);

  const ctx = { ports, bundle, content, view, email, skin, setSkin, reloadContent, dots, setDots };
  return (
    <AppContext.Provider value={ctx}>
      <RouterProvider router={router} />
    </AppContext.Provider>
  );
}
