import { StatusIcon } from '../../components/StatusIcon';
import type { KitEntry } from '../types';

export const kit: KitEntry = {
  name: 'StatusIcon',
  states: [
    { label: 'alert', render: () => <StatusIcon icon="alert" /> },
    { label: 'offline', render: () => <StatusIcon icon="offline" /> },
    { label: 'tabs', render: () => <StatusIcon icon="tabs" /> },
  ],
};
