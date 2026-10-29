import { useT } from '../app/copy';
import type { GuardResult } from '../boot/types';
import { Button } from '../components/Button';

/** Storage cannot start (spec FR-012 edge cases): one sentence; another tab can be closed, then retried. */
export function Guard({ guard }: { guard: GuardResult }) {
  const t = useT();
  return (
    <main data-testid="guard" className="notice-screen">
      <h1 className="t-body">{t(`guard.${guard}`)}</h1>
      {/* A page whose open failed cannot reopen the pool in place, so retry reloads it. */}
      {guard === 'otherTab' && <Button testid="guard-retry" label={t('action.retry')} block onClick={() => location.reload()} />}
    </main>
  );
}
