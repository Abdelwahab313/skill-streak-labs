import type { ContentState } from '../boot/types';

/** Placeholder until T035: the content line with retry. */
export function ContentNotice({ content }: { content: ContentState; onRetry(): void }) {
  return (
    <main data-testid="content-notice">
      <h1>{content.state}</h1>
    </main>
  );
}
