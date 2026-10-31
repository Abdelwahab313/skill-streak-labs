import { useNavigate, useSearchParams } from 'react-router';
import { useSignIn } from 'app';
import { useT } from '../app/copy';
import { useApp } from '../app/context';
import { useFinishSignIn } from '../app/signIn';
import { Button } from '../components/Button';
import { Field } from '../components/Field';
import { Notice } from '../components/Notice';
import './account.css';

/** Account sign-in (003 FR-001), a renderer of `useSignIn`: the email code only (014 FR-050). */
export function SignIn() {
  const { ports } = useApp();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const from = params.get('from') ?? '/';
  const finish = useFinishSignIn();
  const flow = useSignIn({ ports, onSignedIn: () => finish(from) });
  const t = useT();
  const { state } = flow;
  const fieldError = state.error && state.error !== 'signin.errServer' ? t(state.error) : undefined;
  return (
    <main className="signin" data-testid="screen-signin">
      <div className="screen-top">
        <Button variant="quiet" testid="signin-not-now" label={t('action.notNow')} onClick={() => navigate(from)} />
      </div>
      {state.step === 'choose' ? (
        <>
          <div className="intro">
            <h1 className="t-title">{t('signin.title')}</h1>
            <p className="t-body ink-2">{t('signin.subWeb')}</p>
          </div>
          <form
            className="field-form"
            noValidate
            onSubmit={(e) => {
              e.preventDefault();
              void flow.send();
            }}
          >
            <Field
              testid="signin-email"
              errorTestid="signin-error"
              label={t('signin.emailLabel')}
              showLabel
              type="email"
              autoComplete="email"
              inputMode="email"
              placeholder={t('field.emailPlaceholder')}
              value={state.email}
              onChange={flow.setEmail}
              error={fieldError}
            />
            <Button
              testid="signin-send"
              type="submit"
              variant="primary"
              block
              label={t('action.sendCode')}
              disabled={!state.email.trim()}
              busy={state.busy}
              onClick={() => {}}
            />
          </form>
        </>
      ) : (
        <>
          <div className="intro">
            <h1 className="t-title">{t('signin.codeTitle')}</h1>
            <p className="t-body ink-2">{t('signin.codeSent', { email: state.email })}</p>
          </div>
          {state.error === 'signin.errServer' && <Notice testid="signin-error" tone="error" text={t(state.error)} />}
          <form
            className="field-form"
            noValidate
            onSubmit={(e) => {
              e.preventDefault();
              void flow.verify();
            }}
          >
            <Field
              testid="signin-code"
              errorTestid="signin-error"
              label={t('signin.codePlaceholder')}
              inputMode="numeric"
              autoComplete="one-time-code"
              placeholder={t('signin.codePlaceholder')}
              value={state.code}
              onChange={flow.setCode}
              error={fieldError}
            />
            <Button
              testid="signin-verify"
              type="submit"
              variant="primary"
              block
              label={t('action.signIn')}
              disabled={!state.code.trim()}
              busy={state.busy}
              onClick={() => {}}
            />
          </form>
          <div className="screen-links">
            <Button variant="quiet" testid="signin-resend" label={t('action.resend')} disabled={state.busy} onClick={() => void flow.send()} />
            <Button variant="quiet" testid="signin-change-email" label={t('signin.otherEmail')} disabled={state.busy} onClick={flow.otherEmail} />
          </div>
        </>
      )}
    </main>
  );
}
