import { ProgressLine } from '../../components/ProgressLine';
import type { KitEntry } from '../types';

export const kit: KitEntry = {
  name: 'ProgressLine',
  states: [
    { label: 'empty', render: () => <ProgressLine met={0} covered={118} /> },
    { label: 'one met', render: () => <ProgressLine met={1} covered={118} /> },
    { label: 'partly met', render: () => <ProgressLine met={23} covered={49} /> },
    { label: 'full', render: () => <ProgressLine met={49} covered={49} /> },
  ],
};
