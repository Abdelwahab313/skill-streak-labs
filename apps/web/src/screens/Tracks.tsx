import { useNavigate } from 'react-router';
import { MAX_TRACKS, useTracks } from 'app';
import { useT } from '../app/copy';
import { useApp } from '../app/context';
import { GoalChoice } from '../components/GoalChoice';

/** Track settings (002 FR-005), a renderer of `useTracks`; today's built session is left alone (002 FR-006). */
export function Tracks() {
  const { ports, bundle, content, reloadContent } = useApp();
  const navigate = useNavigate();
  const t = useT();
  const flow = useTracks({ bundleTracks: bundle.tracks, ports });
  const { active, inactive, adding, atCap, lastOne } = flow;
  return (
    <main className="tracks" data-testid="screen-tracks">
      <div className="screen-head">
        <button type="button" data-testid="tracks-back" className="back ring t-glyph" aria-label={t('action.back')} onClick={() => navigate('/profile')}>
          {t('glyph.back')}
        </button>
        <h1 className="t-title">{t('tracks.title')}</h1>
        <span data-testid="active-count" className="t-meta muted">
          {active.length} / {MAX_TRACKS}
        </span>
      </div>
      {active.map(({ track, goal }) => (
        <section key={track} data-testid={`active-${track}`} className="goal-block">
          <div className="heading-row">
            <h2 className="t-row">{track}</h2>
            <button type="button" data-testid={`remove-${track}`} className="link t-meta" disabled={lastOne} onClick={() => flow.remove(track)}>
              {t('action.remove')}
            </button>
          </div>
          {content.pending.includes(track) && (
            <p data-testid={`pending-${track}`} className="t-small muted">
              {t('content.pending')}
            </p>
          )}
          <GoalChoice label={track} value={goal} onChange={(g) => flow.changeGoal(track, g)} />
        </section>
      ))}
      <h2 className="t-label muted">{t('tracks.add')}</h2>
      {atCap ? (
        <p data-testid="tracks-cap" className="t-small muted">
          {t('tracks.cap', { n: active.length, max: MAX_TRACKS })}
        </p>
      ) : (
        inactive.map((track) => (
          <div key={track} className="goal-block">
            <button type="button" data-testid={`add-${track}`} className="track ring t-row" aria-expanded={adding === track} onClick={() => flow.toggleAdding(track)}>
              <span>{track}</span>
              <span className="t-glyph">{adding === track ? t('glyph.collapse') : t('glyph.add')}</span>
            </button>
            {adding === track && (
              <div data-testid={`add-goal-${track}`}>
                <GoalChoice
                  label={track}
                  value={null}
                  onChange={(g) => {
                    flow.add(track, g);
                    // Fetches the added track's bundle; offline it stays pending until the next foreground.
                    void reloadContent();
                  }}
                />
              </div>
            )}
          </div>
        ))
      )}
      <p data-testid="tracks-note" className="t-small muted">
        {t('tracks.note')}
      </p>
    </main>
  );
}
