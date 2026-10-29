import { useNavigate } from 'react-router';
import { useWorkEmail } from 'app';
import { asEnKey, useT } from '../app/copy';
import { useApp } from '../app/context';
import { returnRoute } from '../app/signIn';
import { Button } from '../components/Button';

/** 006 FR-009–FR-012: one field, save, skip. Only the domain leaves this screen. */
export function WorkEmail({ fromAccount = false }: { fromAccount?: boolean }) {
  const { ports } = useApp();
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
  return (
    <main className="work" data-testid="screen-workemail">
      <div className="intro">
        <h1 className="t-display">{t('work.title')}</h1>
        <p className="t-meaning muted">{t('work.reason')}</p>
      </div>
      <form
        className="field-form"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          flow.save();
        }}
      >
        <input
          data-testid="work-email"
          aria-label={t('work.title')}
          className="field ring t-body"
          type="email"
          autoComplete="email"
          spellCheck={false}
          placeholder={t('work.placeholder')}
          value={flow.email}
          onChange={(e) => flow.setEmail(e.target.value)}
        />
        <Button testid="work-save" type="submit" label={t('work.save')} variant="primary" block onClick={() => {}} />
        <Button testid="work-skip" label={t(fromAccount ? 'action.back' : 'work.skip')} block onClick={flow.skip} />
        {flow.error && (
          <p data-testid="work-error" role="alert" className="t-small error">
            {t(asEnKey(flow.error))}
          </p>
        )}
      </form>
    </main>
  );
}
