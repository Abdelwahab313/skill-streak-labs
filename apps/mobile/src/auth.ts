// The only module that imports supabase-js (ADR-0006): Supabase is used for sign-in only;
// every data call goes to the Go API with the access token from here.
import 'react-native-url-polyfill/auto';
import { AppState, Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import * as AppleAuthentication from 'expo-apple-authentication';
import { GoogleSignin } from '@react-native-google-signin/google-signin';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

// FR-004: the session lives only in the platform's secure storage.
const storage = {
  getItem: (key: string) => SecureStore.getItemAsync(key),
  setItem: (key: string, value: string) => SecureStore.setItemAsync(key, value),
  removeItem: (key: string) => SecureStore.deleteItemAsync(key),
};

/** Sign-in methods this platform offers, in display order (Apple guideline 4.8: Apple wherever Google is, on iOS). */
export const methods: ('apple' | 'google' | 'email')[] = Platform.OS === 'ios' ? ['apple', 'google', 'email'] : ['google', 'email'];

let supabase: SupabaseClient | null = null;

// Created on first use so the app still starts, signed out, in a build without Supabase config.
function client(): SupabaseClient {
  if (supabase) return supabase;
  const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
  const key = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) throw new Error('Supabase is not configured');
  supabase = createClient(url, key, {
    auth: { storage, autoRefreshToken: true, persistSession: true, detectSessionInUrl: false },
  });
  const auth = supabase.auth;
  if (AppState.currentState === 'active') auth.startAutoRefresh();
  AppState.addEventListener('change', (state) => (state === 'active' ? auth.startAutoRefresh() : auth.stopAutoRefresh()));
  return supabase;
}

function configured(): boolean {
  return !!process.env.EXPO_PUBLIC_SUPABASE_URL && !!process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
}

function check<T extends { error: Error | null }>(result: T): T {
  if (result.error) throw result.error;
  return result;
}

export async function sendEmailCode(email: string): Promise<void> {
  check(await client().auth.signInWithOtp({ email }));
}

export async function verifyEmailCode(email: string, code: string): Promise<void> {
  check(await client().auth.verifyOtp({ email, token: code, type: 'email' }));
}

/** iOS only. False when the learner cancels. */
export async function signInWithApple(): Promise<boolean> {
  if (Platform.OS !== 'ios') throw new Error('Sign in with Apple is iOS only');
  let token: string | null;
  try {
    const credential = await AppleAuthentication.signInAsync({
      requestedScopes: [AppleAuthentication.AppleAuthenticationScope.FULL_NAME, AppleAuthentication.AppleAuthenticationScope.EMAIL],
    });
    token = credential.identityToken;
  } catch (e) {
    if ((e as { code?: string }).code === 'ERR_REQUEST_CANCELED') return false;
    throw e;
  }
  if (!token) throw new Error('Apple returned no identity token');
  check(await client().auth.signInWithIdToken({ provider: 'apple', token }));
  return true;
}

/** False when the learner cancels. */
export async function signInWithGoogle(): Promise<boolean> {
  GoogleSignin.configure({ webClientId: process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID });
  await GoogleSignin.hasPlayServices();
  const response = await GoogleSignin.signIn();
  if (response.type !== 'success') return false;
  if (!response.data.idToken) throw new Error('Google returned no ID token');
  check(await client().auth.signInWithIdToken({ provider: 'google', token: response.data.idToken }));
  return true;
}

export async function signOut(): Promise<void> {
  check(await client().auth.signOut());
}

/** The current access token, or null when signed out. */
export async function accessToken(): Promise<string | null> {
  if (!configured()) return null;
  const { data } = await client().auth.getSession();
  return data.session?.access_token ?? null;
}

/** Forces a token refresh; true when a session came back. */
export async function refresh(): Promise<boolean> {
  if (!configured()) return false;
  const { data } = await client().auth.refreshSession();
  return data.session !== null;
}

export async function currentEmail(): Promise<string | null> {
  if (!configured()) return null;
  const { data } = await client().auth.getSession();
  return data.session?.user.email ?? null;
}

/** Calls `listener` with the signed-in state on every auth change; returns the unsubscribe. */
export function onAuthChange(listener: (signedIn: boolean) => void): () => void {
  if (!configured()) return () => {};
  const { data } = client().auth.onAuthStateChange((_event, session) => listener(session !== null));
  return () => data.subscription.unsubscribe();
}
