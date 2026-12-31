import { useLayoutEffect, useState } from 'react';
import { useNavigate } from 'react-router';
import { trackName, useT } from '../app/copy';
import { useApp } from '../app/context';
import { Button } from '../components/Button';
import { Notice } from '../components/Notice';
import { Row, RowGroup } from '../components/Row';

/** The track catalogue (016 US4): every listed track with its size, XP and, when active, its goal. */
export function TrackCatalogue() {
  const app = useApp();
  const { ports, bundle } = app;
  // Held for the visit: a reload must not drop the notice and move the rows.
  const [sizes] = useState(app.sizes);
  const navigate = useNavigate();
  const t = useT();
  const goals = new Map(ports.storage.getActiveTracks().map((a) => [a.track, a.goal]));
  const { byTrack } = ports.storage.xpShown();
  useLayoutEffect(() => {
    // Else the browser's Back scrolls the page to where it was left.
    history.scrollRestoration = 'manual';
    window.scrollTo(0, 0);
    return () => {
      history.scrollRestoration = 'auto';
    };
  }, []);

  const line = (slug: string) => {
    const xp = t('xp.amount', { n: (byTrack[slug] ?? 0).toLocaleString('en') });
    const n = sizes?.[slug];
    if (n === undefined) return xp;
    return t('catalogue.line', { cards: n === 1 ? t('cards.countOne') : t('cards.count', { n: n.toLocaleString('en') }), xp });
  };

  return (
    <main data-testid="screen-track-catalogue">
      <div className="screen-head">
        <Button variant="quiet" testid="catalogue-back" label={`${t('glyph.back')} ${t('action.back')}`} onClick={() => navigate('/profile')} />
      </div>
      <h1 className="t-title">{t('catalogue.title')}</h1>
      {sizes === null && <Notice testid="catalogue-offline" text={t('catalogue.offline')} />}
      <RowGroup>
        {bundle.tracks.map((slug) => {
          const goal = goals.get(slug);
          return (
            <Row
              key={slug}
              testid={`catalogue-${slug}`}
              title={trackName(slug)}
              sub={line(slug)}
              value={goal && t(`goal.${goal}`)}
              chevron
              onClick={() => navigate(`/tracks/${slug}`)}
            />
          );
        })}
      </RowGroup>
    </main>
  );
}
