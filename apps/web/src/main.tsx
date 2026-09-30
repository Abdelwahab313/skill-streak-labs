import './styles';
import { createRoot } from 'react-dom/client';
import { App } from './app/App';
import { boot, browserDeps } from './boot/boot';

const root = createRoot(document.getElementById('root')!);
root.render(<App boot={await boot(await browserDeps())} />);
