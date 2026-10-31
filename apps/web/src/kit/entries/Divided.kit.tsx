import { t } from '../../app/copy';
import { Divided } from '../../components/Divided';
import type { KitEntry } from '../types';

export const kit: KitEntry = {
  name: 'Divided',
  states: [
    { label: 'rule', render: () => <Divided><p className="t-body">{t('done.nothingSub')}</p></Divided> },
    { label: 'rule · phone only', render: () => <Divided phoneOnly><p className="t-body">{t('done.nothingSub')}</p></Divided> },
  ],
};
