import { useCopy } from 'app';
import type { GuardResult } from '../boot/types';

/** Placeholder until T035: one sentence per guard result. */
export function Guard({ guard }: { guard: GuardResult }) {
  const { t } = useCopy();
  return (
    <main data-testid="guard">
      <h1 className="t-body">{t(`guard.${guard}`)}</h1>
    </main>
  );
}
