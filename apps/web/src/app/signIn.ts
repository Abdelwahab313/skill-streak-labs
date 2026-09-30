// What happens after any sign-in on the web (003 plan.md "After sign-in"; data-model.md "Router
// state"): link the install, then keep-which, the work-email step, or the route the learner came from.
import { useCallback } from 'react';
import { useNavigate } from 'react-router';
import { signInPromptDue, useAfterSignIn, workEmailDue, type Ports } from 'app';
import { useApp } from './context';

/** `kv.oauth_return` holds the page that started a redirect sign-in; for `/sign-in` that is its `from`. */
export function returnRoute(saved: string | null): string {
  if (!saved) return '/';
  const url = new URL(saved, 'http://local');
  if (url.pathname === '/sign-in') return url.searchParams.get('from') ?? '/';
  return url.pathname + url.search;
}

/** Where a finished sign-in (or keep-which) goes next; clears `kv.oauth_return` when it is the end. */
export function nextAfterSignIn(storage: Ports['storage'], to: string): string {
  if (workEmailDue(storage) && storage.hasLocalData()) {
    storage.setKv('oauth_return', to);
    return '/work-email';
  }
  storage.setKv('oauth_return', '');
  return to;
}

// A restore brings tracks whose bundles this browser may not hold yet, so today is not rebuilt at once:
// the content loader runs, and App rebuilds today when the new bundle arrives.
const NOT_YET = () => {};

export function useFinishSignIn(): (to: string) => Promise<void> {
  const { ports, view, reloadContent } = useApp();
  const navigate = useNavigate();
  const after = useAfterSignIn({ ports, reloadToday: NOT_YET, sync: view.sync });
  return useCallback(
    async (to: string) => {
      const { action, me } = await after.run();
      if (action === 'restore') await reloadContent();
      if (action === 'keep_which') {
        ports.storage.setKv('keep_which_pending', JSON.stringify(me));
        ports.storage.setKv('oauth_return', to);
        navigate('/sign-in/keep-which', { replace: true });
        return;
      }
      navigate(nextAfterSignIn(ports.storage, to), { replace: true });
    },
    [after, ports, navigate, reloadContent],
  );
}

/** 003 FR-002: after a daily session is done, a signed-out learner is asked once per local day. */
export async function promptSignIn(ports: Pick<Ports, 'auth' | 'storage'>, day: string): Promise<boolean> {
  const signedIn = (await ports.auth.accessToken().catch(() => null)) !== null;
  if (!signInPromptDue({ signedIn, promptDay: ports.storage.getKv('signin_prompt_day'), day })) return false;
  ports.storage.setKv('signin_prompt_day', day);
  return true;
}
