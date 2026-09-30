import './styles';
import { createRoot } from 'react-dom/client';
import { App } from './app/App';
import { boot, browserDeps } from './boot/boot';

// The e2e specs read the learner record through this handle; never in a production build without VITE_E2E.
if (import.meta.env.DEV || import.meta.env.VITE_E2E) (window as unknown as { __ss_debug: unknown }).__ss_debug = await import('store');

const root = createRoot(document.getElementById('root')!);
root.render(<App boot={await boot(await browserDeps())} />);
