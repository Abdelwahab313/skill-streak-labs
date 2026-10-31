import { useState } from 'react';
import { useNavigate } from 'react-router';
import { MAX_TRACKS, useTracks } from 'app';
import { trackName, useT } from '../app/copy';
import { useApp } from '../app/context';
import { Button } from '../components/Button';
import { Divided } from '../components/Divided';
import { GoalChoice } from '../components/GoalChoice';
import { CapMessage, TrackRow } from '../components/TrackRow';
import './tracks.css';

/** Track settings (002 FR-005, 014 FR-053; board § Tracks), a renderer of `useTracks`; today's built session is left alone. */
export function Tracks() {
  const { ports, bundle, content, reloadContent } = useApp();
  const navigate = useNavigate();
  const t = useT();
  const flow = useTracks({ bundleTracks: bundle.tracks, ports });
  const { active, inactive, adding, atCap, lastOne } = flow;
  // `tracks.kept` stays for the rest of the visit once a track is removed (plan.md "Tracks").
  const [removed, setRemoved] = useState(false);
  return (
    <main className="tracks" data-testid="screen-tracks">
      <div className="screen-head">
        <Button variant="quiet" testid="tracks-back" label={`${t('glyph.back')} ${t('action.back')}`} onClick={() => navigate('/profile')} />
      </div>
      <div className="heading-row">
        <h1 className="t-title">{t('tracks.title')}</h1>
        <span data-testid="active-count" className="t-caption ink-2">
          {active.length} / {MAX_TRACKS}
        </span>
      </div>
      <section className="track-list" aria-labelledby="tracks-active">
        <h2 id="tracks-active" className="t-label ink-2">
          {t('tracks.active')}
        </h2>
        {active.map(({ track, goal }) => (
          <div key={track} className="track-list">
            <TrackRow
              name={trackName(track)}
              goal={goal}
              onGoal={(g) => flow.changeGoal(track, g)}
              onRemove={() => {
                flow.remove(track);
                setRemoved(true);
              }}
              lastOne={lastOne}
              testid={`active-${track}`}
              removeTestid={`remove-${track}`}
            />
            {content.pending.includes(track) && (
              <p data-testid={`pending-${track}`} className="t-caption ink-2">
                {t('content.pending')}
              </p>
            )}
          </div>
        ))}
        <p data-testid="tracks-note" className="t-caption ink-2">
          {t('tracks.note')}
        </p>
        {removed && (
          <p data-testid="tracks-kept" role="status" className="t-caption ink-2">
            {t('tracks.kept')}
          </p>
        )}
      </section>
      <section className="track-list" aria-labelledby="tracks-add">
        <h2 id="tracks-add" className="t-label ink-2">
          {t('tracks.add')}
        </h2>
        {atCap ? (
          <CapMessage testid="tracks-cap" text={t('tracks.cap', { n: active.length, max: MAX_TRACKS })} />
        ) : (
          <div className="row-group">
            {inactive.map((track, i) => (
              <Divided key={track} rule={i > 0}>
                <button type="button" data-testid={`add-${track}`} className="row" aria-expanded={adding === track} onClick={() => flow.toggleAdding(track)}>
                  <span className="row-text t-row-title">{trackName(track)}</span>
                  <span className="row-chevron t-heading ink-2" aria-hidden="true">
                    {adding === track ? t('glyph.collapse') : t('glyph.add')}
                  </span>
                </button>
                {adding === track && (
                  <div data-testid={`add-goal-${track}`} className="tracks-add-goal">
                    <GoalChoice
                      label={trackName(track)}
                      value={null}
                      onChange={(g) => {
                        flow.add(track, g);
                        // Fetches the added track's bundle; offline it stays pending until the next foreground.
                        void reloadContent();
                      }}
                    />
                  </div>
                )}
              </Divided>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
