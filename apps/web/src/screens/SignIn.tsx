import { useNavigate, useSearchParams } from 'react-router';
import { useSignIn } from 'app';
import { useT } from '../app/copy';
import { useApp } from '../app/context';
import { useFinishSignIn } from '../app/signIn';
import { Button } from '../components/Button';

/** Account sign-in (003 FR-001), a renderer of `useSignIn`; Google and Apple leave the page and return to `/auth/callback`. */
export function SignIn() {
  const { ports } = useApp();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const from = params.get('from') ?? '/';
  const finish = useFinishSignIn();
  const flow = useSignIn({ ports, onSignedIn: () => finish(from) });
  const t = useT();
  const { state, methods } = flow;
  return (
    <main className="signin" data-testid="screen-signin">
      <div className="intro">
        <h1 className="t-display">{t('signin.title')}</h1>
        <p className="t-meaning muted">{t('signin.subWeb')}</p>
      </div>
      {state.step === 'choose' ? (
        <>
          {methods.includes('google') && <Button testid="signin-google" label={t('signin.google')} block onClick={() => void flow.social('google')} />}
          {methods.includes('apple') && <Button testid="signin-apple" label={t('signin.apple')} block onClick={() => void flow.social('apple')} />}
          {methods.includes('email') && (
            <form
              className="field-form"
        noValidate
              onSubmit={(e) => {
                e.preventDefault();
                void flow.send();
              }}
            >
              <label htmlFor="signin-email" className="t-small muted">
                {t('signin.orEmail')}
              </label>
              <input
                id="signin-email"
                data-testid="signin-email"
                className="field ring t-body"
                type="email"
                autoComplete="email"
                spellCheck={false}
                placeholder={t('field.emailPlaceholder')}
                value={state.email}
                onChange={(e) => flow.setEmail(e.target.value)}
              />
              <Button testid="signin-send" type="submit" label={t('action.sendCode')} variant="primary" block onClick={() => {}} />
            </form>
          )}
        </>
      ) : (
        <form
          className="field-form"
        noValidate
          onSubmit={(e) => {
            e.preventDefault();
            void flow.verify();
          }}
        >
          <label htmlFor="signin-code" className="t-meaning muted">
            {t('signin.codeSent', { email: state.email })}
          </label>
          <input
            id="signin-code"
            data-testid="signin-code"
            className="field ring t-body"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            placeholder={t('signin.codePlaceholder')}
            value={state.code}
            onChange={(e) => flow.setCode(e.target.value)}
          />
          <Button testid="signin-verify" type="submit" label={t('action.signIn')} variant="primary" block onClick={() => {}} />
          <button type="button" data-testid="signin-change-email" className="link t-meta muted" onClick={flow.otherEmail}>
            {t('signin.otherEmail')}
          </button>
        </form>
      )}
      {state.error && (
        <p data-testid="signin-error" role="alert" className="t-small error">
          {t(state.error)}
        </p>
      )}
      <button type="button" data-testid="signin-not-now" className="link t-meta muted" onClick={() => navigate(from)}>
        {t('action.notNow')}
      </button>
    </main>
  );
}
