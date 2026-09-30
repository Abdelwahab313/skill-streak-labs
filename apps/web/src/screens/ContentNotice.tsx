import { useCopy } from 'app';
import type { ContentState } from '../boot/types';
import { useApp } from '../app/context';

/** Placeholder until T035: the content line with retry. */
export function ContentNotice({ content }: { content: ContentState; onRetry(): void }) {
  return (
    <main data-testid="content-notice">
      <h1>{content.state}</h1>
    </main>
  );
}

/** The loading line while the active tracks' bundles download (states.md "Content": loading). */
export function ContentLoading() {
  const { t } = useCopy();
  const { view } = useApp();
  return (
    <main data-testid="content-loading">
      <h1 className="t-small muted" aria-live="polite">
        {t('content.loading', { tracks: view.effectiveTracks().map((a) => a.track).join(', ') })}
      </h1>
    </main>
  );
}
