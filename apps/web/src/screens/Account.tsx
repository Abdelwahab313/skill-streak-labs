import { useState } from 'react';
import { useNavigate } from 'react-router';
import { useAccount } from 'app';
import { useT } from '../app/copy';
import { useApp } from '../app/context';
import { Button } from '../components/Button';
import { Notice } from '../components/Notice';
import { Row, RowGroup } from '../components/Row';
import { Sheet } from '../components/Sheet';
import './account.css';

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
  // "Stay signed in" closes the unsynced sheet; the flow keeps its count until the next sign-out try.
  const [stayed, setStayed] = useState(false);
  const unsyncedOpen = unsynced !== null && !stayed;
  const errorNotice = error && (
    <Notice testid="account-error" tone="error" text={t(error === 'account.errDelete' ? 'account.errDeleteWeb' : error)} />
  );
  return (
    <main className="account" data-testid="screen-account">
      <div className="screen-top" data-start>
        <button type="button" data-testid="account-back" className="screen-back t-heading" aria-label={t('action.back')} onClick={() => navigate('/profile')}>
          {t('glyph.back')}
        </button>
      </div>
      <h1 className="t-title">{t('account.title')}</h1>
      <RowGroup>
        <div className="row">
          <span className="row-text">
            <span className="t-label ink-2">{t('account.signedInAs')}</span>
            <span data-testid="account-email" className="t-body">
              {email}
            </span>
          </span>
        </div>
        <Row
          testid="account-work"
          title={t('account.work')}
          value={ports.storage.getKv('work_domain') ?? t('account.workNone')}
          chevron
          onClick={() => navigate('/profile/account/work-email')}
        />
      </RowGroup>
      <div className="account-signout">
        <Button
          testid="sign-out"
          label={t('action.signOut')}
          block
          busy={flow.busy && unsynced === null && !confirmDelete}
          disabled={flow.busy}
          onClick={() => {
            setStayed(false);
            void flow.signOut();
          }}
        />
        <p className="t-caption ink-2">{t('account.signOutNoteWeb')}</p>
      </div>
      {!confirmDelete && !unsyncedOpen && errorNotice}
      <div className="account-delete">
        <Button variant="quiet" testid="delete-account" label={t('action.deleteAccount')} disabled={flow.busy} onClick={flow.askDelete} />
      </div>
      <Sheet testid="unsynced-sheet" open={unsyncedOpen} onClose={() => setStayed(true)} title={t('account.offline')}>
        <p data-testid="unsynced" className="t-body ink-2">
          {unsynced !== null && t('account.unsyncedWeb', { n: unsynced, unit: t(unsynced === 1 ? 'account.changeIs' : 'account.changesAre') })}
        </p>
        {errorNotice}
        <div className="sheet-actions">
          <Button testid="stay-signed-in" variant="primary" block label={t('action.staySignedIn')} disabled={flow.busy} onClick={() => setStayed(true)} />
          <Button testid="sign-out-anyway" block label={t('action.signOutAnyway')} busy={flow.busy} onClick={() => void flow.signOutAnyway()} />
        </div>
      </Sheet>
      <Sheet testid="delete-sheet" open={confirmDelete} onClose={flow.cancelDelete} title={t('account.deleteTitle')}>
        <p className="t-body ink-2">{t('account.deleteWarnWeb')}</p>
        {errorNotice}
        <div className="sheet-actions">
          <Button
            testid="delete-account-confirm"
            variant="destructive"
            block
            label={flow.busy ? t('account.deleting') : t('action.deleteEverything')}
            busy={flow.busy}
            onClick={() => void flow.deleteForGood()}
          />
          <Button testid="delete-account-cancel" block label={t('action.keepAccount')} disabled={flow.busy} onClick={flow.cancelDelete} />
        </div>
      </Sheet>
    </main>
  );
}
