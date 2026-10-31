import { t } from '../../app/copy';
import { Button, type ButtonVariant } from '../../components/Button';
import type { KitEntry, KitState } from '../types';

const noop = () => {};
const LABEL: Record<ButtonVariant, string> = {
  primary: t('action.check'),
  secondary: t('action.fail'),
  destructive: t('action.deleteEverything'),
  quiet: t('action.notNow'),
};

const states = (variant: ButtonVariant): KitState[] => [
  { label: `${variant} · rest`, render: () => <Button variant={variant} block={variant !== 'quiet'} label={LABEL[variant]} onClick={noop} /> },
  { label: `${variant} · pressed`, render: () => <Button variant={variant} block={variant !== 'quiet'} pressed label={LABEL[variant]} onClick={noop} /> },
  { label: `${variant} · busy`, render: () => <Button variant={variant} block={variant !== 'quiet'} busy label={t('keep.busy')} onClick={noop} /> },
  { label: `${variant} · disabled`, render: () => <Button variant={variant} block={variant !== 'quiet'} disabled label={LABEL[variant]} onClick={noop} /> },
];

export const kit: KitEntry = {
  name: 'Button',
  states: [
    ...states('primary'),
    ...states('secondary'),
    ...states('destructive'),
    ...states('quiet'),
    { label: 'quiet · pen', render: () => <Button variant="quiet" tone="pen" label={t('action.deleteAccount')} onClick={noop} /> },
    { label: 'quiet · pen · disabled', render: () => <Button variant="quiet" tone="pen" disabled label={t('action.deleteAccount')} onClick={noop} /> },
  ],
};
