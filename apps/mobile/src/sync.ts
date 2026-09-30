// Mobile's binding of the shared sync engine (packages/store/src/sync.ts): the platform reads it needs,
// and `onReachable` over expo-network. Deps are read late so tests can swap `fetch` and the modules.
import { AppState, Platform } from 'react-native';
import { addNetworkStateListener } from 'expo-network';
import { createSync } from 'store';
import app from '../app.json';
import { captureDayDone } from './analytics';
import * as auth from './auth';

const engine = createSync({
  fetch: (url, init) => fetch(url, init),
  get apiUrl() {
    return process.env.EXPO_PUBLIC_API_URL ?? '';
  },
  auth: { accessToken: () => auth.accessToken(), refresh: () => auth.refresh(), signOut: () => auth.signOut() },
  version: app.expo.version,
  platform: Platform.OS as 'ios' | 'android',
  isForeground: () => AppState.currentState === 'active',
  captureDayDone: (day) => captureDayDone(day),
  warn: (message, ...rest) => console.warn(message, ...rest),
});

export const { syncNow, getSyncStatus, stopSync, onSynced, putMe, restore, deleteData, deleteAccount } = engine;
export { ApiError, localReminder, noteTimeZone, type Me, type SyncStatus, type WireReminder, type WireStreak } from 'store';

/** Fires when the internet becomes reachable after being unreachable (011 NetworkPort). */
export function onReachable(listener: () => void): () => void {
  let reachable: boolean | undefined;
  const sub = addNetworkStateListener(({ isInternetReachable }) => {
    if (isInternetReachable && reachable === false) listener();
    reachable = isInternetReachable;
  });
  return () => sub.remove();
}
