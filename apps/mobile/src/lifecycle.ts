// LifecyclePort for mobile (011 FR-004): foreground events from React Native's AppState.
import { AppState } from 'react-native';
import type { LifecyclePort } from 'app';

export const lifecycle: LifecyclePort = {
  onForeground(listener) {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') listener();
    });
    return () => sub.remove();
  },
};
