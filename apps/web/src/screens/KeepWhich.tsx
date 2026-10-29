import { useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router';
import { useKeepWhich, type Me } from 'app';
import { useT } from '../app/copy';
import { useApp } from '../app/context';
import { nextAfterSignIn, returnRoute } from '../app/signIn';

/** 003 FR-012: this browser and the account both hold progress; the learner keeps one. Survives a reload (spec Decision 7). */
export function KeepWhich() {
  const { ports, view, reloadContent } = useApp();
  const navigate = useNavigate();
  const t = useT();
  const me = useMemo(() => JSON.parse(ports.storage.getKv('keep_which_pending')!) as Me, [ports]);

  // Nothing is uploaded to the account while the learner chooses.
  const { pauseSync } = view;
  useEffect(() => {
    pauseSync(true);
    return () => pauseSync(false);
  }, [pauseSync]);

  const flow = useKeepWhich({
    me,
    ports,
    onDone: async (kept) => {
      ports.storage.setKv('keep_which_pending', '');
      // The account's tracks may need bundles this browser has not fetched; App rebuilds today after.
      if (kept === 'account') await reloadContent();
      navigate(nextAfterSignIn(ports.storage, returnRoute(ports.storage.getKv('oauth_return'))), { replace: true });
    },
  });

  const side = (label: string, s: { daysDone: number; activeTracks: string[] }) => (
    <>
      <span className="t-button">{label}</span>
      <span className="t-row">{t('keep.days', { n: s.daysDone, unit: t(s.daysDone === 1 ? 'keep.day' : 'keep.dayPlural') })}</span>
      <span className="t-meaning muted">{s.activeTracks.length > 0 ? s.activeTracks.join(', ') : t('keep.noTracks')}</span>
    </>
  );

  return (
    <main className="keep" data-testid="screen-keepwhich">
      <div className="intro">
        <h1 className="t-display">{t('keep.title')}</h1>
        <p className="t-meaning muted">{t('keep.subWeb')}</p>
      </div>
      <button type="button" data-testid="keep-phone" className="row ring" disabled={flow.busy} onClick={() => void flow.choose('phone')}>
        {side(t('keep.browser'), flow.phone)}
      </button>
      <button type="button" data-testid="keep-account" className="row ring" disabled={flow.busy} onClick={() => void flow.choose('account')}>
        {side(t('keep.account'), flow.account)}
      </button>
      {flow.error && (
        <p data-testid="keep-error" role="alert" className="t-small error">
          {t(flow.error)}
        </p>
      )}
    </main>
  );
}
