import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router';
import { MAX_TRACKS, useOnboarding } from 'app';
import { trackName, useT } from '../app/copy';
import { useApp } from '../app/context';
import { Button } from '../components/Button';
import { Divided } from '../components/Divided';
import { CapMessage, TrackPick, TrackRow } from '../components/TrackRow';
import './onboarding.css';

const listFormat = new Intl.ListFormat('en', { style: 'long', type: 'conjunction' });

// A renderer of `useOnboarding` (011 FR-018): the flow owns picks, the cap, goals and confirm; the
// URL owns the step (`?step=goals`), so the browser's back button returns to the picks, kept.
export function Onboarding() {
  const { ports, bundle, reloadContent } = useApp();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [saving, setSaving] = useState(false);
  const [tapped, setTapped] = useState('');
  const t = useT();
  const flow = useOnboarding({
    ports,
    onConfirmed: () => {
      setSaving(true);
      void reloadContent().then(() => navigate('/', { replace: true }));
    },
  });
  const { picked, atCap, goals, step } = flow.state;
  const urlStep = params.get('step') === 'goals' ? 'goals' : 'tracks';

  // The URL leads: back/forward move the flow; a goals URL without picks returns to the tracks step.
  // Acts once per history entry: the redirect is asynchronous (the route has a loader).
  const { key } = useLocation();
  const handled = useRef<string | null>(null);
  const { next, back } = flow;
  useEffect(() => {
    if (urlStep === step || handled.current === key) return;
    handled.current = key;
    if (urlStep === 'tracks') back();
    else if (picked.length > 0) next();
    else navigate('/onboarding', { replace: true });
  }, [key, urlStep, step, picked.length, next, back, navigate]);

  if (step === 'tracks') {
    const refused = atCap && !picked.includes(tapped) ? tapped : null;
    return (
      <main className="onboarding" data-testid="screen-onboarding">
        <div className="intro">
          <p data-testid="step" className="t-label ink-2">
            {t('onboarding.step', { n: 1 })}
          </p>
          <h1 className="t-title">{t('onboarding.pick')}</h1>
          <p className="t-body ink-2">{t('onboarding.pickSub')}</p>
        </div>
        <div className="track-list onboarding-picks">
          {bundle.tracks.map((track) => (
            <TrackPick
              key={track}
              name={trackName(track)}
              picked={picked.includes(track)}
              refused={refused === track}
              testid={`track-${track}`}
              onToggle={() => {
                setTapped(track);
                flow.toggle(track);
              }}
            />
          ))}
        </div>
        <div className="onboarding-link">
          <Button variant="quiet" testid="onboarding-signin" label={t('onboarding.haveAccount')} onClick={() => navigate('/sign-in?from=/')} />
        </div>
        <Divided className="onboarding-foot" phoneOnly>
          {atCap && <CapMessage testid="cap" text={t('onboarding.cap', { n: MAX_TRACKS, track: trackName(tapped) })} />}
          <div className="onboarding-foot-row">
            <p data-testid="pick-count" className="t-caption ink-2">
              {picked.length === 0 ? t('onboarding.pickNone') : t('onboarding.picked', { n: picked.length, max: MAX_TRACKS })}
            </p>
            <Button testid="continue" label={t('action.continue')} variant="primary" disabled={picked.length === 0} onClick={() => navigate('?step=goals')} />
          </div>
        </Divided>
      </main>
    );
  }

  const waiting = picked.filter((track) => !goals[track]);
  return (
    <main className="onboarding" data-testid="screen-onboarding">
      <div className="onboarding-link">
        <Button variant="quiet" testid="back" label={`${t('glyph.back')} ${t('action.back')}`} onClick={() => navigate(-1)} />
      </div>
      <div className="intro">
        <p data-testid="step" className="t-label ink-2">
          {t('onboarding.step', { n: 2 })}
        </p>
        <h1 className="t-title">{t('onboarding.goals')}</h1>
        <p className="t-body ink-2">{t('onboarding.goalsSub')}</p>
      </div>
      <div className="rows">
        {picked.map((track) => (
          <TrackRow
            key={track}
            name={trackName(track)}
            goal={goals[track] ?? null}
            onGoal={(goal) => flow.setGoal(track, goal)}
            missing={!goals[track]}
            testid={`goals-${track}`}
          />
        ))}
      </div>
      <Divided className="onboarding-foot" phoneOnly>
        <div className="onboarding-foot-row">
          <p data-testid="goals-hint" className="t-caption ink-2">
            {waiting.length > 0 ? t('onboarding.goalMissing', { tracks: listFormat.format(waiting.map(trackName)) }) : t('onboarding.time')}
          </p>
          <Button testid="confirm" label={t('onboarding.start')} variant="primary" disabled={!flow.ready} busy={saving} onClick={flow.confirm} />
        </div>
      </Divided>
    </main>
  );
}
