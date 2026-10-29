import { useNavigate } from 'react-router';
import { useAccount } from 'app';
import { useT } from '../app/copy';
import { useApp } from '../app/context';
import { Button } from '../components/Button';

/** Sign out (local data kept) or delete the account (003 FR-006, US4), a renderer of `useAccount`. */
export function Account() {
  const { ports, email, view } = useApp();
  const navigate = useNavigate();
  const t = useT();
  const flow = useAccount({
    ports,
    onSignedOut: () => navigate('/profile', { replace: true }),
    // A deleted account leaves a fresh install: `/` redirects to onboarding.
    onDeleted: () => {
      view.clear();
      navigate('/', { replace: true });
    },
  });
  const { unsynced, confirmDelete, error } = flow;
  return (
    <main className="account" data-testid="screen-account">
      <div className="screen-head">
        <button type="button" data-testid="account-back" className="back ring t-glyph" aria-label={t('action.back')} onClick={() => navigate('/profile')}>
          {t('glyph.back')}
        </button>
        <h1 className="t-title">{t('account.title')}</h1>
      </div>
      <div className="row ring">
        <span className="t-meaning muted">{t('account.signedInAs')}</span>
        <span data-testid="account-email" className="t-row">
          {email}
        </span>
      </div>
      <button type="button" data-testid="account-work" className="row ring" onClick={() => navigate('/profile/account/work-email')}>
        <span className="t-meaning muted">{t('account.work')}</span>
        <span className="t-row">{ports.storage.getKv('work_domain') ?? t('account.workNone')}</span>
      </button>
      {unsynced === null ? (
        <Button testid="sign-out" label={t('action.signOut')} block disabled={flow.busy} onClick={() => void flow.signOut()} />
      ) : (
        <>
          <p data-testid="unsynced" className="t-small amber">
            {t('account.unsyncedWeb', { n: unsynced, unit: t(unsynced === 1 ? 'account.changeIs' : 'account.changesAre') })}
          </p>
          <Button testid="sign-out-anyway" label={t('action.signOutAnyway')} block disabled={flow.busy} onClick={() => void flow.signOutAnyway()} />
        </>
      )}
      {confirmDelete ? (
        <div className="danger">
          <p className="t-small amber">{t('account.deleteWarnWeb')}</p>
          <Button testid="delete-account-confirm" label={t('action.deleteEverything')} variant="destructive" block disabled={flow.busy} onClick={() => void flow.deleteForGood()} />
          <button type="button" data-testid="delete-account-cancel" className="link t-meta muted" onClick={flow.cancelDelete}>
            {t('action.keepAccount')}
          </button>
        </div>
      ) : (
        <button type="button" data-testid="delete-account" className="link t-meta error" onClick={flow.askDelete}>
          {t('action.deleteAccount')}
        </button>
      )}
      {error && (
        <p data-testid="account-error" role="alert" className="t-small error">
          {t(error === 'account.errDelete' ? 'account.errDeleteWeb' : error)}
        </p>
      )}
    </main>
  );
}
