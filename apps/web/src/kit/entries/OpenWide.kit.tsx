import { columnsOf } from '../../components/CodeWell';
import { OpenWide } from '../../components/OpenWide';
import type { KitEntry } from '../types';
import { IOSTAT } from './CodeWell.kit';

const noop = () => {};

export const kit: KitEntry = {
  name: 'OpenWide',
  states: [
    {
      label: 'open · iostat at the code-wide size (shown in place)',
      render: () => <OpenWide contained code={IOSTAT} label="" columns={columnsOf(IOSTAT)} onClose={noop} />,
    },
  ],
};
