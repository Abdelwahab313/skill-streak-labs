import type { ReactNode } from 'react';
import { trackName, useT } from '../app/copy';
import type { ContentState } from '../boot/types';
import { useApp } from '../app/context';
import { BrandMark } from '../components/BrandMark';
import { Button } from '../components/Button';
import { Header } from '../components/Header';
import { Row, RowGroup } from '../components/Row';
import { Spinner } from '../components/Spinner';
import './notices.css';

export type StatusIcon = 'alert' | 'offline' | 'tabs';

const ICONS: Record<StatusIcon, ReactNode> = {
  alert: (
    <>
      <circle cx="12" cy="12" r="8" />
      <path d="M12 8v5M12 15.5v.5" />
    </>
  ),
  offline: <path d="M4 4l16 16M8.5 8.6A5 5 0 0 0 7 18h10.5M12.5 7.1A5 5 0 0 1 17 11a3.5 3.5 0 0 1 2.7 5.6" />,
  tabs: (
    <>
      <rect x="8" y="8" width="11" height="11" rx="2" />
      <path d="M5 15V7a2 2 0 0 1 2-2h8" />
    </>
  ),
};

/**
 * A screen with nothing to run on (board `5-web-only…` § Web only): the brand, an icon, one title, one
 * line and at most one action. Shown before the router exists, so it renders the shared header and
 * column itself, as Layout does (FR-028).
 */
export function StatusScreen({ testid, icon, title, sub, children }: { testid: string; icon?: StatusIcon; title: string; sub?: string; children?: ReactNode }) {
  return (
    <>
      <div data-anchor="header">
        <Header start={<BrandMark />} />
      </div>
      <div data-layout="column" data-column="card">
        <main data-testid={testid} className="status-screen">
          {icon && (
            <span className="status-icon" data-icon={icon} aria-hidden="true">
              <svg viewBox="0 0 24 24">{ICONS[icon]}</svg>
            </span>
          )}
          <div className="status-text">
            <h1 className="t-title">{title}</h1>
            {sub && <p className="t-body ink-2">{sub}</p>}
          </div>
          {children}
        </main>
      </div>
    </>
  );
}

/** Each active track's download state; a track whose cards are in the bundle is ready. */
function TrackStates({ tracks, ready }: { tracks: string[]; ready: (track: string) => boolean }) {
  const t = useT();
  return (
    <div className="status-tracks">
      <RowGroup testid="content-tracks">
        {tracks.map((track) => (
          <Row
            key={track}
            testid={`content-track-${track}`}
            title={trackName(track)}
            value={ready(track) ? t('content.ready') : undefined}
            icon={ready(track) ? undefined : <Spinner />}
            sub={ready(track) ? undefined : t('content.pending')}
          />
        ))}
      </RowGroup>
      <p className="t-caption ink-2">{t('content.onceNote')}</p>
    </div>
  );
}

/** No bundle to run on (states.md "Content"): first visit offline, the server unreachable, or loading. */
export function ContentNotice({ content, tracks, onRetry }: { content: ContentState; tracks: string[]; onRetry(): void }) {
  const t = useT();
  if (content.state === 'loading') {
    return (
      <StatusScreen testid="content-notice" title={t('content.loading', { tracks: tracks.map(trackName).join(', ') })}>
        <TrackStates tracks={tracks} ready={() => false} />
      </StatusScreen>
    );
  }
  const offline = content.state === 'offline_first_visit';
  return (
    <StatusScreen
      testid="content-notice"
      icon={offline ? 'offline' : 'alert'}
      title={t(offline ? 'content.offlineFirst' : 'content.err')}
      sub={t(offline ? 'content.offlineFirstSub' : 'content.errSub')}
    >
      <div>
        <Button testid="content-retry" variant="primary" label={t('action.retry')} onClick={onRetry} />
      </div>
    </StatusScreen>
  );
}

/** The loading screen while the active tracks' bundles download and today is not built yet. */
export function ContentLoading() {
  const t = useT();
  const { view, bundle } = useApp();
  const tracks = view.effectiveTracks().map((a) => a.track);
  return (
    <main data-testid="content-loading" className="status-screen">
      <div className="status-text">
        <h1 className="t-title" aria-live="polite">
          {t('content.loading', { tracks: tracks.map(trackName).join(', ') })}
        </h1>
      </div>
      <TrackStates tracks={tracks} ready={(track) => bundle.tracks.includes(track)} />
    </main>
  );
}
