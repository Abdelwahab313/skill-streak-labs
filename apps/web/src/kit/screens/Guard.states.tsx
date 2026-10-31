// docs/design/states.md § Guard: storage cannot open, drawn by App.tsx in place of the app.
import type { KitScreen } from '../types';
import { KitBoot } from './harness';

export const screen: KitScreen = {
  name: 'Guard',
  group: null,
  outsideLayout: true,
  states: [
    { label: 'browser', render: () => <KitBoot guard="browser" /> },
    { label: 'other tab', render: () => <KitBoot guard="otherTab" /> },
    { label: 'headers', render: () => <KitBoot guard="headers" /> },
  ],
};
