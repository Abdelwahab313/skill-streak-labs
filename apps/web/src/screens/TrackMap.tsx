import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { MAX_TRACKS, useTrackMap } from 'app';
import type { Bundle, Goal } from 'core';
import { trackName, useT } from '../app/copy';
import { useApp } from '../app/context';
import { Button } from '../components/Button';
import { GoalChoice } from '../components/GoalChoice';
import { LevelSection } from '../components/LevelSection';
import { Notice } from '../components/Notice';
import { ProgressLine } from '../components/ProgressLine';
import { CapMessage } from '../components/TrackRow';
import './trackMap.css';

/** One track whole (016 US3, US5): its goal, XP and outline, and the goal pick that adds it. */
export function TrackMap() {
  const slug = useParams().slug!;
  // The flow fixes `slotOpen` per mount, so each track gets its own.
  return <TrackPage key={slug} slug={slug} />;
}

function TrackPage({ slug }: { slug: string }) {
  const { ports, bundle, reloadContent, trackBundle } = useApp();
  const navigate = useNavigate();
  const t = useT();
  // The track's own bundle, kept for the visit; null while it is on its way.
  const [fetched, setFetched] = useState<Bundle | 'offline' | null>(null);
  const [attempt, setAttempt] = useState(0);
  const outline = useRef<HTMLDivElement>(null);
  const held = bundle.cards.some((c) => c.track === slug);
  const source = held || !fetched || fetched === 'offline' ? bundle : { ...fetched, tracks: bundle.tracks };
  const { levels, goal, xp, active, atCap, slotOpen, pick } = useTrackMap({ bundle: source, slug, ports });

  const fetching = slotOpen && !held;
  useEffect(() => {
    if (!fetching) return;
    let left = false;
    void trackBundle(slug).then((result) => {
      if (left) return;
      if (result === 'gone') navigate('/tracks', { replace: true });
      else setFetched(result);
    });
    return () => {
      left = true;
    };
  }, [fetching, attempt, slug, trackBundle, navigate]);

  const retry = () => {
    setFetched(null);
    setAttempt((n) => n + 1);
  };
  // Only a press moves focus: the button leaves the page while the bundle loads.
  const onRetry = () => {
    outline.current?.focus({ preventScroll: true });
    retry();
  };
  const offline = fetching && fetched === 'offline';
  useEffect(() => (offline ? ports.network.onReachable(retry) : undefined), [offline, ports]);

  useLayoutEffect(() => {
    // Else the browser's Back scrolls the page to where it was left.
    history.scrollRestoration = 'manual';
    window.scrollTo(0, 0);
    return () => {
      history.scrollRestoration = 'auto';
    };
  }, []);

  const onGoal = (next: Goal) => {
    pick(next);
    if (goal === null) void reloadContent();
  };

  const amount = t('xp.amount', { n: xp.toLocaleString('en') });
  const waiting = levels.length === 0;
  // A level below the goal covers no cards, so it adds nothing here.
  const met = levels.reduce((n, l) => n + l.met, 0);
  const covered = levels.reduce((n, l) => n + l.covered, 0);
  return (
    <main data-testid="screen-track-map">
      <div className="screen-head">
        <Button variant="quiet" testid="map-back" label={`${t('glyph.back')} ${t('action.back')}`} onClick={() => navigate('/tracks')} />
      </div>
      <div className="intro">
        <h1 className="t-title">{trackName(slug)}</h1>
        <p data-testid="map-meta" className="t-body ink-2">
          {goal ? t('map.meta', { goal: t(`goal.${goal}`), xp: amount }) : amount}
        </p>
        <div data-testid="map-progress" className="map-progress t-code ink-2">
          {covered > 0 && (
            <>
              <p>{t('map.levelFigure', { met, covered })}</p>
              <ProgressLine met={met} covered={covered} />
            </>
          )}
        </div>
      </div>
      {slotOpen &&
        (goal === null && atCap ? (
          <div className="track-list">
            <CapMessage testid="map-cap" text={t('tracks.cap', { n: active, max: MAX_TRACKS })} />
            <div>
              <Button variant="quiet" testid="map-change-tracks" label={t('map.changeTracks')} onClick={() => navigate('/profile/tracks')} />
            </div>
          </div>
        ) : (
          <section className="track-list" data-testid="goal-slot">
            <h2 className="t-heading">{t(goal ? 'map.goalTitle' : 'map.addTitle')}</h2>
            <GoalChoice label={trackName(slug)} value={goal} onChange={onGoal} />
            <p data-testid="map-note" role="status" className="map-note t-caption ink-2">
              {t(goal ? 'map.added' : 'tracks.note')}
            </p>
          </section>
        ))}
      <div ref={outline} tabIndex={-1} className="map-outline" data-anchor="outline" data-waiting={waiting || undefined}>
        {waiting && !slotOpen && <p className="t-body ink-2">{t('content.pending')}</p>}
        {fetching && fetched === null && (
          <p role="status" className="t-body ink-2">
            {t('content.loading', { tracks: trackName(slug) })}
          </p>
        )}
        {offline && (
          <Notice
            testid="map-offline"
            text={t('map.offline')}
            sub={t('map.offlineSub')}
            action={{ label: t('action.retry'), onClick: onRetry, testid: 'map-retry' }}
          />
        )}
        {levels.map((level, i) => (
          <LevelSection key={level.level} level={level} last={i === levels.length - 1} />
        ))}
      </div>
    </main>
  );
}
