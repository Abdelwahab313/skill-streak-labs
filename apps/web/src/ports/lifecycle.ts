// LifecyclePort on the web (spec FR-019): `visibilitychange` to visible and window `focus`,
// which often fire together, collapsed to one call per 500 ms.
import type { LifecyclePort } from 'app';

const DEBOUNCE_MS = 500;

export const lifecycle: LifecyclePort = {
  onForeground(listener) {
    let last = -Infinity;
    const fire = () => {
      const now = Date.now();
      if (now - last < DEBOUNCE_MS) return;
      last = now;
      listener();
    };
    const onVisibility = () => {
      if (document.visibilityState === 'visible') fire();
    };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('focus', fire);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('focus', fire);
    };
  },
};
