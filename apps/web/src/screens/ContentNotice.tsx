import { useCopy } from 'app';
import type { ContentState } from '../boot/types';
import { useApp } from '../app/context';
import { Button } from '../components/Button';

/** No bundle to run on (states.md "Content"): first visit offline, the server unreachable, or loading. */
export function ContentNotice({ content, tracks, onRetry }: { content: ContentState; tracks: string[]; onRetry(): void }) {
  const { t } = useCopy();
  if (content.state === 'loading') {
    return (
      <main data-testid="content-notice" className="notice-screen">
        <h1 className="t-small muted" aria-live="polite">
          {t('content.loading', { tracks: tracks.join(', ') })}
        </h1>
      </main>
    );
  }
  return (
    <main data-testid="content-notice" className="notice-screen">
      <h1 className="t-body">{t(content.state === 'offline_first_visit' ? 'content.offlineFirst' : 'content.err')}</h1>
      <Button testid="content-retry" label={t('action.retry')} block onClick={onRetry} />
    </main>
  );
}

/** The loading line while the active tracks' bundles download and today is not built yet. */
export function ContentLoading() {
  const { t } = useCopy();
  const { view } = useApp();
  return (
    <main data-testid="content-loading" className="notice-screen">
      <h1 className="t-small muted" aria-live="polite">
        {t('content.loading', { tracks: view.effectiveTracks().map((a) => a.track).join(', ') })}
      </h1>
    </main>
  );
}
