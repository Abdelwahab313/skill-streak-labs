// /kit (014 FR-020, FR-021, author decision 8): every component state in a Dark and a Light column,
// and every screen state at /kit/screen/:screen/:state. Compiled only when VITE_KIT=1; main.tsx
// mounts it before boot, so it needs no storage, content or account.
import type { Root } from 'react-dom/client';
import { RouterProvider, createBrowserRouter, useParams, useSearchParams } from 'react-router';
import type { KitEntry } from './types';
import './kit.css';

/** scripts/assert-no-kit.mjs fails a production build that contains this string. */
export const KIT_MARKER = 'ss-kit-7f3a';

const byName = (a: KitEntry, b: KitEntry) => a.name.localeCompare(b.name);

export const kitEntries: KitEntry[] = Object.values(
  import.meta.glob<{ kit: KitEntry }>('./entries/*.kit.tsx', { eager: true }),
)
  .map((m) => m.kit)
  .sort(byName);

export const kitScreens: KitEntry[] = Object.values(
  import.meta.glob<{ screen: KitEntry }>('./screens/*.states.tsx', { eager: true }),
)
  .map((m) => m.screen)
  .sort(byName);

const APPEARANCES = ['dark', 'light'] as const;

function Components() {
  const [params] = useSearchParams();
  const width = params.get('w') === '360' ? 'phone' : 'web';
  return (
    <main className="kit" data-kit={KIT_MARKER} data-width={width}>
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
    </main>
  );
}

function Screen() {
  const { screen, state } = useParams();
  const [params] = useSearchParams();
  const found = kitScreens.find((s) => s.name === screen)?.states.find((s) => s.label === state);
  return (
    <div className="kit-screen" data-kit={KIT_MARKER} data-appearance={params.get('appearance') ?? 'system'}>
      {found ? found.render() : <p className="t-body">{`/kit/screen/${screen}/${state}: no such state`}</p>}
    </div>
  );
}

export function mountKit(root: Root): void {
  const router = createBrowserRouter([
    { path: '/kit', element: <Components /> },
    { path: '/kit/screen/:screen/:state', element: <Screen /> },
  ]);
  root.render(<RouterProvider router={router} />);
}
