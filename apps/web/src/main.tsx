import './styles';
import { copyFor, DEFAULT_SKIN } from 'app';
import { createRoot } from 'react-dom/client';
import { boot, browserDeps } from './boot/boot';

const root = createRoot(document.getElementById('root')!);
const result = await boot(await browserDeps());
// Until src/app lands (T027), the page shows the guard sentence or a marker that boot finished.
root.render(<p>{'guard' in result && result.guard ? copyFor(DEFAULT_SKIN)[`guard.${result.guard}`] : 'ok'}</p>);
