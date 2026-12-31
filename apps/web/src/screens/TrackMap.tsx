import { useLayoutEffect } from 'react';
import { useNavigate, useParams } from 'react-router';
import { useTrackMap } from 'app';
import { trackName, useT } from '../app/copy';
import { useApp } from '../app/context';
import { Button } from '../components/Button';
import { LevelSection } from '../components/LevelSection';
import './trackMap.css';

/** One track whole (016 US3): its goal, XP and outline. */
export function TrackMap() {
  const slug = useParams().slug!;
  // The flow fixes `slotOpen` per mount, so each track gets its own.
  return <TrackPage key={slug} slug={slug} />;
}

function TrackPage({ slug }: { slug: string }) {
  const { ports, bundle } = useApp();
  const navigate = useNavigate();
  const t = useT();
  const { levels, goal, xp } = useTrackMap({ bundle, slug, ports });
  useLayoutEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  const amount = t('xp.amount', { n: xp.toLocaleString('en') });
  const waiting = levels.length === 0;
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
      </div>
      <div className="map-outline" data-anchor="outline" data-waiting={waiting || undefined}>
        {waiting && goal && <p className="t-body ink-2">{t('content.pending')}</p>}
        {levels.map((level, i) => (
          <LevelSection key={level.level} level={level} last={i === levels.length - 1} />
        ))}
      </div>
    </main>
  );
}
