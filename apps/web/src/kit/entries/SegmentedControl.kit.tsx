import { t } from '../../app/copy';
import { SegmentedControl } from '../../components/SegmentedControl';
import type { KitEntry } from '../types';

const OPTIONS = [
  { value: 'system', label: t('profile.appearanceSystem') },
  { value: 'dark', label: t('profile.appearanceDark') },
  { value: 'light', label: t('profile.appearanceLight') },
] as const;

export const kit: KitEntry = {
  name: 'Segmented control',
  states: OPTIONS.map((o) => ({
    label: `${o.value} selected`,
    render: () => <SegmentedControl label={t('profile.appearance')} options={OPTIONS} value={o.value} onChange={() => {}} />,
  })),
};
