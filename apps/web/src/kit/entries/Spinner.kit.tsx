import { t } from '../../app/copy';
import { Spinner } from '../../components/Spinner';
import type { KitEntry } from '../types';

export const kit: KitEntry = {
  name: 'Spinner',
  states: [
    { label: 'busy', render: () => <Spinner label={t('account.deleting')} /> },
    {
      label: 'reduced motion',
      render: () => (
        <div data-reduced-motion>
          <Spinner label={t('account.deleting')} />
        </div>
      ),
    },
  ],
};
