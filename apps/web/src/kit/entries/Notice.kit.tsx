import { t } from '../../app/copy';
import { Notice } from '../../components/Notice';
import type { KitEntry } from '../types';

const noop = () => {};

export const kit: KitEntry = {
  name: 'Notice',
  states: [
    { label: 'reload', render: () => <Notice text={t('notice.reload')} action={{ label: t('action.reload'), onClick: noop }} /> },
    { label: 'content pending', render: () => <Notice text={t('content.pending')} /> },
    { label: 'offline', render: () => <Notice text={t('content.offlineFirst')} sub={t('content.offlineFirstSub')} /> },
    { label: 'error', render: () => <Notice tone="error" text={t('content.err')} sub={t('content.errSub')} action={{ label: t('action.retry'), onClick: noop }} /> },
  ],
};
