import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { useCopy } from 'app';
import { useApp } from '../app/context';
import { returnRoute, useFinishSignIn } from '../app/signIn';
import { Button } from '../components/Button';

/** `/auth/callback`: supabase-js exchanges the code on load; then the after-sign-in path runs once. */
export function AuthCallback() {
  const { ports } = useApp();
  const navigate = useNavigate();
  const finish = useFinishSignIn();
  const { t } = useCopy();
  const [failed, setFailed] = useState(false);
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    void (async () => {
      const to = returnRoute(ports.storage.getKv('oauth_return'));
      try {
        if ((await ports.auth.accessToken()) === null) throw new Error('no session');
        await finish(to);
      } catch {
        setFailed(true);
      }
    })();
  }, [ports, finish]);

  return (
    <main className="signin" data-testid="screen-authcallback">
      <h1 className="t-small muted" aria-live="polite">
        {failed ? t('signin.errSocial') : t('signin.callback')}
      </h1>
      {failed && <Button testid="callback-retry" label={t('action.signIn')} block onClick={() => navigate('/sign-in?from=/', { replace: true })} />}
    </main>
  );
}
