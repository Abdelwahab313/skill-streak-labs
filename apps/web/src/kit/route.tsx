// /kit (014 FR-020, FR-021, author decision 8): every component state in a Dark and a Light column,
// and every screen state at /kit/screen/:screen/:state. Compiled only when VITE_KIT=1; main.tsx
// mounts it before boot, so it needs no storage, content or account.
import type { Root } from 'react-dom/client';
import { RouterProvider, createBrowserRouter, useSearchParams } from 'react-router';
import type { KitEntry, KitScreen } from './types';
import './kit.css';

/** scripts/assert-no-kit.mjs fails a production build that contains this string. */
export const KIT_MARKER = 'ss-kit-7f3a';

const byName = (a: KitEntry, b: KitEntry) => a.name.localeCompare(b.name);

export const kitEntries: KitEntry[] = Object.values(
  import.meta.glob<{ kit: KitEntry }>('./entries/*.kit.tsx', { eager: true }),
)
  .map((m) => m.kit)
  .sort(byName);

export const kitScreens: KitScreen[] = Object.values(
  import.meta.glob<{ screen: KitScreen }>('./screens/*.states.tsx', { eager: true }),
)
  .map((m) => m.screen)
  .sort((a, b) => a.name.localeCompare(b.name));

export const screenPath = (screen: string, state: string) => `/kit/screen/${encodeURIComponent(screen)}/${encodeURIComponent(state)}`;

/** `/kit/screen/index.json`: every catalogued state, its URL, its FR-028 group and its scripted transitions. */
export function screenIndex() {
  return {
    screens: kitScreens.map((s) => ({
      name: s.name,
      group: s.group,
      states: s.states.map((st) => ({ label: st.label, path: screenPath(s.name, st.label), transitions: st.transitions ?? [] })),
    })),
  };
}

const APPEARANCES = ['dark', 'light'] as const;

function Components() {
  const [params] = useSearchParams();
  const width = params.get('w') === '360' ? 'phone' : 'web';
  return (
    <div className="kit" data-kit={KIT_MARKER} data-width={width}>
      {APPEARANCES.map((appearance) => (
        <section key={appearance} className="kit-frame" data-appearance={appearance} aria-label={appearance}>
          {kitEntries.map((entry) => (
            <article key={entry.name} className="kit-entry" data-kit-entry={entry.name}>
              <h2 className="t-label kit-name">{entry.name}</h2>
              <div className="kit-states">
                {entry.states.map((state) => (
                  <figure key={state.label} className="kit-state" data-kit-state={state.label}>
                    <figcaption className="t-caption kit-caption">{state.label}</figcaption>
                    <div className="kit-specimen">{state.render()}</div>
                  </figure>
                ))}
              </div>
            </article>
          ))}
        </section>
      ))}
    </div>
  );
}

/** One screen state as the app shows it: the real header and column on the page, no kit frame. */
function ScreenPage({ screen, state }: { screen: string; state: string }) {
  const found = kitScreens.find((s) => s.name === screen)?.states.find((s) => s.label === state);
  return found ? found.render() : <p className="t-body">{`${screenPath(screen, state)}: no such state`}</p>;
}

// A screen state brings its own memory router (the screen's links stay inside it), so it mounts
// outside the kit's browser router; `?appearance=` sets <html data-appearance> as appearance.js does.
export function mountKit(root: Root): void {
  const html = document.documentElement;
  html.dataset.kit = KIT_MARKER;
  if (location.pathname === '/kit/screen/index.json') {
    root.render(<pre data-kit-index="">{JSON.stringify(screenIndex(), null, 2)}</pre>);
    return;
  }
  const m = /^\/kit\/screen\/([^/]+)\/([^/]+)\/?$/.exec(location.pathname);
  if (m) {
    const appearance = new URLSearchParams(location.search).get('appearance');
    if (appearance === 'dark' || appearance === 'light' || appearance === 'system') html.dataset.appearance = appearance;
    root.render(<ScreenPage screen={decodeURIComponent(m[1]!)} state={decodeURIComponent(m[2]!)} />);
    return;
  }
  root.render(<RouterProvider router={createBrowserRouter([{ path: '/kit', element: <Components /> }])} />);
}
