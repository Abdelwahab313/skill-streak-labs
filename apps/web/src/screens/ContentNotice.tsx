import { useLayoutEffect, useRef, type ReactNode, type Ref, type RefObject } from 'react';
import { trackName, useT } from '../app/copy';
import type { ContentState } from '../boot/types';
import { useApp } from '../app/context';
import { BrandMark } from '../components/BrandMark';
import { Button } from '../components/Button';
import { Header } from '../components/Header';
import { Row, RowGroup } from '../components/Row';
import { Spinner } from '../components/Spinner';
import { StatusIcon, type StatusIconName } from '../components/StatusIcon';
import './notices.css';

/**
 * A screen with nothing to run on (board `5-web-only…` § Web only): the brand, an icon, one title, one
 * line and at most one action. Shown before the router exists, so it renders the shared header and
 * column itself, as Layout does (FR-028).
 */
export function StatusScreen(props: StatusProps) {
  return (
    <>
      <div data-anchor="header">
        <Header start={<BrandMark />} />
      </div>
      <div data-layout="column" data-column="card">
        <StatusMain {...props} />
      </div>
    </>
  );
}

interface StatusProps {
  testid: string;
  icon?: StatusIconName;
  title: string;
  sub?: string;
  mainRef?: Ref<HTMLElement>;
  children?: ReactNode;
}

function StatusMain({ testid, icon, title, sub, mainRef, children }: StatusProps) {
  return (
    <main ref={mainRef} tabIndex={-1} data-testid={testid} className="status-screen">
      {icon && <StatusIcon icon={icon} />}
      <div className="status-text">
        <h1 className="t-title" aria-live="polite">
          {title}
        </h1>
        {sub && <p className="t-body ink-2">{sub}</p>}
      </div>
      {children}
    </main>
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
  const main = useRef<HTMLElement>(null);
  // The button leaves the page while the content loads.
  const retry = () => {
    main.current?.focus({ preventScroll: true });
    onRetry();
  };
  if (content.state === 'loading') {
    return (
      <StatusScreen mainRef={main} testid="content-notice" title={t('content.loading', { tracks: tracks.map(trackName).join(', ') })}>
        <TrackStates tracks={tracks} ready={() => false} />
      </StatusScreen>
    );
  }
  const offline = content.state === 'offline_first_visit';
  return (
    <StatusScreen
      mainRef={main}
      testid="content-notice"
      icon={offline ? 'offline' : 'alert'}
      title={t(offline ? 'content.offlineFirst' : 'content.err')}
      sub={t(offline ? 'content.offlineFirstSub' : 'content.errSub')}
    >
      <div>
        <Button testid="content-retry" variant="primary" label={t('action.retry')} onClick={retry} />
      </div>
    </StatusScreen>
  );
}

/** Try again on a page that also retries by itself: when it leaves with focus on it, focus goes to `main`. */
function Retry({ main, onClick }: { main: RefObject<HTMLElement | null>; onClick(): void }) {
  const t = useT();
  const row = useRef<HTMLDivElement>(null);
  // Layout phase: the cleanup must run while the button is still in the page and has focus.
  useLayoutEffect(() => {
    const el = row.current;
    return () => {
      if (el?.contains(document.activeElement)) main.current?.focus({ preventScroll: true });
    };
  }, [main]);
  // A press moves it too: a browser may leave a clicked button without focus.
  const retry = () => {
    main.current?.focus({ preventScroll: true });
    onClick();
  };
  return (
    <div ref={row}>
      <Button testid="content-retry" variant="primary" label={t('action.retry')} onClick={retry} />
    </div>
  );
}

/** `/` while today cannot be built: the active tracks' cards are on their way, or none could be fetched. */
export function ContentLoading() {
  const t = useT();
  const { view, bundle, content, reloadContent } = useApp();
  const main = useRef<HTMLElement>(null);
  const tracks = view.effectiveTracks().map((a) => a.track);
  const ready = (track: string) => bundle.cards.some((c) => c.track === track);
  if (content.state !== 'loading' && content.pending.length > 0 && !tracks.some(ready)) {
    return (
      <StatusMain mainRef={main} testid="content-notice" icon="alert" title={t('content.err')} sub={t('content.errSub')}>
        <Retry main={main} onClick={() => void reloadContent()} />
      </StatusMain>
    );
  }
  return (
    <StatusMain mainRef={main} testid="content-loading" title={t('content.loading', { tracks: tracks.map(trackName).join(', ') })}>
      <TrackStates tracks={tracks} ready={ready} />
    </StatusMain>
  );
}
