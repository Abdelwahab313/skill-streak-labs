import type { DoorsFlow } from 'app';
import { DoorCard } from '../../components/DoorCard';
import type { KitEntry } from '../types';

const noop = () => {};
const flow = (over: Partial<DoorsFlow>): DoorsFlow => ({
  door: 'pro',
  phase: 'offer',
  email: '',
  error: null,
  sentTo: null,
  tap: noop,
  setEmail: noop,
  sendInvite: noop,
  hide: noop,
  ...over,
});

export const kit: KitEntry = {
  name: 'DoorCard',
  states: [
    { label: 'offer, Pro', render: () => <DoorCard flow={flow({})} /> },
    { label: 'offer, team', render: () => <DoorCard flow={flow({ door: 'team' })} /> },
    { label: 'invite empty', render: () => <DoorCard flow={flow({ phase: 'invite' })} /> },
    { label: 'invite prefilled', render: () => <DoorCard flow={flow({ phase: 'invite', email: 'lena.park@acme.io' })} /> },
    {
      label: 'invite error',
      render: () => <DoorCard flow={flow({ phase: 'invite', email: 'lena.park@', error: 'field.errEmail' })} />,
    },
    { label: 'sent', render: () => <DoorCard flow={flow({ phase: 'sent', sentTo: 'lena.park@acme.io' })} /> },
  ],
};
