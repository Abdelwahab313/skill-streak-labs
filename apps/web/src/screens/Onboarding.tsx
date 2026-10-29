import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router';
import { MAX_TRACKS, useOnboarding } from 'app';
import { useT } from '../app/copy';
import { useApp } from '../app/context';
import { Button } from '../components/Button';
import { GoalChoice } from '../components/GoalChoice';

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
    return (
      <main className="onboarding" data-testid="screen-onboarding">
        <div className="heading-row">
          <h1 className="t-title">{t('onboarding.pick')}</h1>
          <span data-testid="pick-count" className="t-meta muted">
            {picked.length} / {MAX_TRACKS}
          </span>
        </div>
        <div className="track-list">
          {bundle.tracks.map((track) => {
            const on = picked.includes(track);
            return (
              <button
                key={track}
                type="button"
                role="checkbox"
                aria-checked={on}
                data-testid={`track-${track}`}
                className="track ring t-row"
                onClick={() => {
                  setTapped(track);
                  flow.toggle(track);
                }}
              >
                <span>{track}</span>
                {on && <span className="t-meta">{picked.indexOf(track) + 1}</span>}
              </button>
            );
          })}
        </div>
        {atCap && (
          <p data-testid="cap" role="status" className="t-small amber">
            {t('onboarding.cap', { n: MAX_TRACKS, track: tapped })}
          </p>
        )}
        <Button testid="continue" label={t('action.continue')} variant="primary" block disabled={picked.length === 0} onClick={() => navigate('?step=goals')} />
        <button type="button" data-testid="onboarding-signin" className="link t-meta muted" onClick={() => navigate('/sign-in?from=/')}>
          {t('onboarding.haveAccount')}
        </button>
      </main>
    );
  }

  return (
    <main className="onboarding" data-testid="screen-onboarding">
      <h1 className="t-title">{t('onboarding.goals')}</h1>
      {picked.map((track) => (
        <section key={track} data-testid={`goals-${track}`} className="goal-block">
          <h2 className="t-row">{track}</h2>
          <GoalChoice label={track} value={goals[track] ?? null} onChange={(goal) => flow.setGoal(track, goal)} />
        </section>
      ))}
      <Button testid="confirm" label={t('action.startSession')} variant="primary" block disabled={!flow.ready || saving} onClick={flow.confirm} />
      <button type="button" data-testid="back" className="link t-meta muted" onClick={() => navigate(-1)}>
        {t('glyph.back')} {t('action.back')}
      </button>
    </main>
  );
}
