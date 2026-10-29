import './styles';
import { createRoot } from 'react-dom/client';
import { App } from './app/App';
import { boot, browserDeps } from './boot/boot';

// The e2e specs read the learner record through this handle; never in a production build without VITE_E2E.
if (import.meta.env.DEV || import.meta.env.VITE_E2E) (window as unknown as { __ss_debug: unknown }).__ss_debug = await import('store');

const root = createRoot(document.getElementById('root')!);
// /kit runs before boot, with no storage or content (014 FR-021); Vite folds the test to false
// without VITE_KIT, so the import and its chunk leave the production build.
if (import.meta.env.VITE_KIT === '1' && location.pathname.startsWith('/kit')) (await import('./kit/route')).mountKit(root);
else root.render(<App boot={await boot(await browserDeps())} />);
