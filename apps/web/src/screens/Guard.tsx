import { useT } from '../app/copy';
import type { GuardResult } from '../boot/types';
import { Button } from '../components/Button';
import { StatusScreen } from './ContentNotice';

/**
 * Storage cannot start (spec FR-012 edge cases; board `5-web-only…` § Web only): a title and one line.
 * A stale deploy reloads; another tab's lock is retried by reloading, since a page whose open failed
 * cannot reopen the pool in place.
 */
export function Guard({ guard }: { guard: GuardResult }) {
  const t = useT();
  return (
    <StatusScreen testid="guard" icon={guard === 'otherTab' ? 'tabs' : 'alert'} title={t(`guard.${guard}`)} sub={t(`guard.${guard}Sub`)}>
      {guard === 'otherTab' && (
        <div>
          <Button testid="guard-retry" label={t('guard.useHere')} onClick={() => location.reload()} />
        </div>
      )}
      {guard === 'headers' && (
        <div>
          <Button testid="guard-reload" variant="primary" label={t('action.reload')} onClick={() => location.reload()} />
        </div>
      )}
    </StatusScreen>
  );
}
