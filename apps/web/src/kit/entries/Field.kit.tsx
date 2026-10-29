import { t } from '../../app/copy';
import { Field } from '../../components/Field';
import type { KitEntry } from '../types';

const noop = () => {};
const email = { label: t('signin.emailLabel'), type: 'email', placeholder: t('field.emailPlaceholder'), onChange: noop } as const;

export const kit: KitEntry = {
  name: 'Field',
  states: [
    { label: 'placeholder', render: () => <Field {...email} value="" /> },
    { label: 'typing', render: () => <Field {...email} value="ana@exam" /> },
    { label: 'focused', render: () => <Field {...email} focused value="ana@example.com" /> },
    { label: 'error with message', render: () => <Field {...email} value="ana@" error={t('field.errEmail')} /> },
    { label: 'disabled', render: () => <Field {...email} disabled value="ana@example.com" /> },
    { label: 'label shown', render: () => <Field {...email} showLabel value="" /> },
  ],
};
