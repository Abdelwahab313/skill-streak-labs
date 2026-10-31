import { BackButton } from '../../components/BackButton';
import type { KitEntry } from '../types';

export const kit: KitEntry = {
  name: 'BackButton',
  states: [{ label: 'rest', render: () => <BackButton onClick={() => {}} /> }],
};
