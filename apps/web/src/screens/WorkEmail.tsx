import { useNavigate } from 'react-router';
import { useWorkEmail } from 'app';
import { asEnKey, useT } from '../app/copy';
import { useApp } from '../app/context';
import { returnRoute } from '../app/signIn';
import { Button } from '../components/Button';
import { Field } from '../components/Field';
import { RowGroup } from '../components/Row';
import './workEmail.css';

/**
 * 006 FR-009–FR-012 on board `4-signin…` § Work email: one field, save, skip. Only the domain leaves
 * this screen. From Account it shows the kept domain, and Back replaces Skip.
 */
export function WorkEmail({ fromAccount = false }: { fromAccount?: boolean }) {
  const { ports, email: account } = useApp();
  const navigate = useNavigate();
  const t = useT();
  const flow = useWorkEmail({
    ports,
    onDone: () => {
      if (fromAccount) return navigate('/profile/account', { replace: true });
      const to = returnRoute(ports.storage.getKv('oauth_return'));
      ports.storage.setKv('oauth_return', '');
      navigate(to, { replace: true });
    },
  });
  // The flow fills the field only from a work-domain account address, so a match is the prefill.
  const prefilled = !!account && flow.email === account;
  const kept = fromAccount ? flow.stored : null;
  return (
    <main className="work" data-testid="screen-workemail">
      <div className="intro">
        <h1 className="t-title">{t(fromAccount ? 'work.titleEdit' : 'work.title')}</h1>
        {!fromAccount && <p className="t-body ink-2">{t('work.reason')}</p>}
      </div>
      <form
        className="field-form"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          flow.save();
        }}
      >
        {kept && (
          <RowGroup testid="work-kept">
            <div className="row">
              <span className="row-text">
                <span className="t-label ink-2">{t('work.kept')}</span>
                <span className="t-code">{kept}</span>
              </span>
            </div>
          </RowGroup>
        )}
        <div className="work-field">
          <Field
            label={t(kept ? 'work.change' : 'work.label')}
            showLabel
            type="email"
            autoComplete="email"
            inputMode="email"
            placeholder={t('work.placeholder')}
            value={flow.email}
            onChange={flow.setEmail}
            error={flow.error ? t(asEnKey(flow.error)) : undefined}
            testid="work-email"
            errorTestid="work-error"
          />
          {prefilled && !flow.error && (
            <p data-testid="work-prefilled" className="t-caption ink-2">
              {t('work.prefilled')}
            </p>
          )}
        </div>
        <div className="work-actions">
          <Button testid="work-skip" label={t(fromAccount ? 'action.back' : 'work.skip')} block onClick={flow.skip} />
          <Button testid="work-save" type="submit" label={t('work.save')} variant="primary" block disabled={flow.email.trim() === ''} onClick={() => {}} />
        </div>
      </form>
    </main>
  );
}
