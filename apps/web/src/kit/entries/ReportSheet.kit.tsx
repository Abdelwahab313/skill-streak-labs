import { t } from '../../app/copy';
import { ReportSheet } from '../../components/ReportSheet';
import { Sheet } from '../../components/Sheet';
import type { KitEntry } from '../types';

const noop = () => {};
const never = () => new Promise<void>(() => {});
const note = 'Option C is also right on Postgres 17: the planner changed.';

export const kit: KitEntry = {
  name: 'ReportSheet',
  states: [
    { label: 'empty', render: () => <ReportSheet open contained onClose={noop} onSend={never} /> },
    { label: 'typing', render: () => <ReportSheet open contained onClose={noop} onSend={never} initial={{ note }} /> },
    { label: 'busy', render: () => <ReportSheet open contained onClose={noop} onSend={never} initial={{ note, phase: 'busy' }} /> },
    { label: 'sent', render: () => <ReportSheet open contained onClose={noop} onSend={never} initial={{ phase: 'sent' }} /> },
    { label: 'error', render: () => <ReportSheet open contained onClose={noop} onSend={never} initial={{ note, phase: 'error' }} /> },
    { label: 'sheet and scrim · plain', render: () => <Sheet open contained onClose={noop} title={t('brand.name')}><p className="t-body">{note}</p></Sheet> },
  ],
};
