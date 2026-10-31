import { t, trackName } from '../../app/copy';
import { ChoiceCard } from '../../components/ChoiceCard';
import type { KitEntry } from '../types';

const noop = () => {};
const lines = (
  <>
    <span className="t-title">{t('keep.days', { n: 12, unit: t('keep.dayPlural') })}</span>
    <span className="t-caption ink-2">{['go', 'linux'].map(trackName).join(', ')}</span>
  </>
);

export const kit: KitEntry = {
  name: 'ChoiceCard',
  states: [
    { label: 'rest', render: () => <ChoiceCard title={t('keep.browser')} checked={false} onClick={noop}>{lines}</ChoiceCard> },
    { label: 'checked', render: () => <ChoiceCard title={t('keep.browser')} checked onClick={noop}>{lines}</ChoiceCard> },
    {
      label: 'disabled · empty',
      render: () => (
        <ChoiceCard title={t('keep.account')} checked={false} disabled onClick={noop}>
          <span className="t-caption ink-2">{t('keep.noTracks')}</span>
        </ChoiceCard>
      ),
    },
  ],
};
