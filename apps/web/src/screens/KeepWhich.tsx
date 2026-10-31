import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import { useKeepWhich, type Kept, type Me, type Side } from 'app';
import { trackName, useT } from '../app/copy';
import { useApp } from '../app/context';
import { nextAfterSignIn, returnRoute } from '../app/signIn';
import { Button } from '../components/Button';
import { Notice } from '../components/Notice';
import './account.css';

const empty = (s: Side) => s.daysDone === 0 && s.activeTracks.length === 0;

const shortDate = (day: string) =>
  new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(Date.parse(`${day}T00:00:00Z`));

/** 003 FR-012, 014 FR-051: this browser and the account both hold progress; the learner keeps one. Survives a reload. */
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

  // With nothing on the account there is nothing to lose: this browser is kept (FR-051).
  const oneEmpty = empty(flow.account);
  const [picked, setPicked] = useState<Kept | null>(oneEmpty ? 'phone' : null);

  const side = (kept: Kept, label: string, s: Side) => (
    <button
      type="button"
      role="radio"
      aria-checked={picked === kept}
      data-testid={kept === 'phone' ? 'keep-phone' : 'keep-account'}
      className="keep-side"
      disabled={flow.busy || (oneEmpty && kept === 'account')}
      onClick={() => setPicked(kept)}
    >
      <span className="keep-side-head">
        <span className="t-row-title">{label}</span>
        <span className="keep-radio" aria-hidden="true" />
      </span>
      <span className="t-title">{t('keep.days', { n: s.daysDone, unit: t(s.daysDone === 1 ? 'keep.day' : 'keep.dayPlural') })}</span>
      <span className="t-caption ink-2">{s.activeTracks.length > 0 ? s.activeTracks.map(trackName).join(', ') : t('keep.noTracks')}</span>
      {s.lastDay && <span className="t-caption ink-2">{t('keep.lastUsed', { date: shortDate(s.lastDay) })}</span>}
    </button>
  );

  const label = flow.error ? t('action.retry') : oneEmpty ? t('action.continue') : picked === 'account' ? t('keep.confirmAccount') : t('keep.confirmBrowser');

  return (
    <main className="keep" data-testid="screen-keepwhich">
      <div className="intro">
        <h1 className="t-title">{t('keep.title')}</h1>
        {!oneEmpty && !flow.error && <p className="t-body ink-2">{t('keep.subWeb')}</p>}
      </div>
      {oneEmpty && <Notice testid="keep-one-empty" text={t('keep.oneEmptyWeb')} />}
      {flow.error && <Notice testid="keep-error" tone="error" text={t(flow.error)} />}
      <div className="keep-sides" role="radiogroup" aria-label={t('keep.title')}>
        {side('phone', t('keep.browser'), flow.phone)}
        {side('account', t('keep.account'), flow.account)}
      </div>
      <div className="keep-foot">
        <Button
          testid="keep-confirm"
          variant="primary"
          block
          label={flow.busy ? t('keep.busy') : label}
          busy={flow.busy}
          disabled={picked === null}
          onClick={() => picked && void flow.choose(picked)}
        />
      </div>
    </main>
  );
}
