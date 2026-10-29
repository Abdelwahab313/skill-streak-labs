import { t } from '../../app/copy';
import { Row, RowGroup } from '../../components/Row';
import type { KitEntry } from '../types';

const noop = () => {};
const lock = (
  <svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
    <rect x="3.5" y="7" width="9" height="6.5" rx="1.5" />
    <path d="M5.5 7V5a2.5 2.5 0 0 1 5 0v2" />
  </svg>
);

export const kit: KitEntry = {
  name: 'Row',
  states: [
    {
      label: 'with sub, in a group',
      render: () => (
        <RowGroup>
          <Row title="Go" sub={t('goal.refresh')} />
          <Row title={t('profile.tracksSub')} chevron onClick={noop} />
        </RowGroup>
      ),
    },
    {
      label: 'with value',
      render: () => (
        <RowGroup>
          <Row title={t('account.signedInAs')} value="ana@example.com" />
        </RowGroup>
      ),
    },
    {
      label: 'with icon and chevron',
      render: () => (
        <RowGroup>
          <Row icon={lock} title={t('profile.privacy')} sub={t('profile.privacySub')} chevron onClick={noop} />
        </RowGroup>
      ),
    },
    {
      label: 'disabled',
      render: () => (
        <RowGroup>
          <Row title={t('profile.privacy')} sub={t('profile.privacySub')} chevron disabled onClick={noop} />
        </RowGroup>
      ),
    },
  ],
};
