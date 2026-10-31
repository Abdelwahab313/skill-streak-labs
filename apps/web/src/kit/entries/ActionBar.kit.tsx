import { t } from '../../app/copy';
import { ActionBar } from '../../components/ActionBar';
import { Button } from '../../components/Button';
import type { KitEntry } from '../types';

const noop = () => {};

export const kit: KitEntry = {
  name: 'ActionBar',
  states: [
    { label: 'Check disabled', render: () => <ActionBar contained primary={<Button testid="kit-check" variant="primary" block disabled label={t('action.check')} onClick={noop} />} /> },
    { label: 'Check', render: () => <ActionBar contained primary={<Button variant="primary" block label={t('action.check')} onClick={noop} />} /> },
    {
      label: 'Next · with Count mine as right',
      render: () => (
        <ActionBar contained secondary={<Button variant="secondary" block label={t('action.overrule')} onClick={noop} />} primary={<Button variant="primary" block label={t('action.next')} onClick={noop} />} />
      ),
    },
    {
      label: 'Next · with Undo',
      render: () => (
        <ActionBar contained secondary={<Button variant="quiet" label={t('action.undo')} onClick={noop} />} primary={<Button variant="primary" block label={t('action.next')} onClick={noop} />} />
      ),
    },
  ],
};
