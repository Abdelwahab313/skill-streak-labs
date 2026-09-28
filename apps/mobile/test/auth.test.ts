const mockAuth = {
  signInWithOtp: jest.fn(async () => ({ data: {}, error: null })),
  verifyOtp: jest.fn(async () => ({ data: {}, error: null })),
  signInWithIdToken: jest.fn(async () => ({ data: {}, error: null })),
  signOut: jest.fn(async () => ({ error: null })),
  getSession: jest.fn(async () => ({ data: { session: null }, error: null })),
  refreshSession: jest.fn(async () => ({ data: { session: null }, error: null })),
  onAuthStateChange: jest.fn(() => ({ data: { subscription: { unsubscribe: jest.fn() } } })),
  startAutoRefresh: jest.fn(),
  stopAutoRefresh: jest.fn(),
};
const mockCreateClient = jest.fn((..._args: unknown[]) => ({ auth: mockAuth }));
jest.mock('@supabase/supabase-js', () => ({ createClient: (...a: unknown[]) => mockCreateClient(...a) }));

const mockStore = new Map<string, string>();
jest.mock('expo-secure-store', () => ({
  getItemAsync: jest.fn(async (k: string) => mockStore.get(k) ?? null),
  setItemAsync: jest.fn(async (k: string, v: string) => void mockStore.set(k, v)),
  deleteItemAsync: jest.fn(async (k: string) => void mockStore.delete(k)),
}));

jest.mock('expo-apple-authentication', () => ({
  signInAsync: jest.fn(async () => ({ identityToken: 'apple-id-token' })),
  AppleAuthenticationScope: { FULL_NAME: 0, EMAIL: 1 },
}));

jest.mock('@react-native-google-signin/google-signin', () => ({
  GoogleSignin: {
    configure: jest.fn(),
    hasPlayServices: jest.fn(async () => true),
    signIn: jest.fn(async () => ({ type: 'success', data: { idToken: 'google-id-token' } })),
  },
}));

import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { GoogleSignin } from '@react-native-google-signin/google-signin';
import {
  accessToken,
  currentEmail,
  refresh,
  sendEmailCode,
  signInWithApple,
  signInWithGoogle,
  signOut,
  verifyEmailCode,
} from '../src/auth';

type Storage = { getItem(k: string): Promise<string | null>; setItem(k: string, v: string): Promise<void>; removeItem(k: string): Promise<void> };

beforeAll(() => {
  process.env.EXPO_PUBLIC_SUPABASE_URL = 'https://ref.supabase.co';
  process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_test';
  process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID = 'web-client-id';
});

beforeEach(() => jest.clearAllMocks());

describe('auth', () => {
  it('creates one client whose session storage is SecureStore only (FR-004)', async () => {
    await accessToken();
    await accessToken();
    expect(mockCreateClient).toHaveBeenCalledTimes(1);
    const [url, key, opts] = mockCreateClient.mock.calls[0] as [string, string, { auth: Record<string, unknown> }];
    expect(url).toBe('https://ref.supabase.co');
    expect(key).toBe('sb_publishable_test');
    expect(opts.auth).toMatchObject({ autoRefreshToken: true, persistSession: true, detectSessionInUrl: false });

    const storage = opts.auth.storage as Storage;
    await storage.setItem('sb-ref-auth-token', '{"access_token":"t"}');
    expect(SecureStore.setItemAsync).toHaveBeenCalledWith('sb-ref-auth-token', '{"access_token":"t"}');
    expect(await storage.getItem('sb-ref-auth-token')).toBe('{"access_token":"t"}');
    expect(SecureStore.getItemAsync).toHaveBeenCalledWith('sb-ref-auth-token');
    await storage.removeItem('sb-ref-auth-token');
    expect(SecureStore.deleteItemAsync).toHaveBeenCalledWith('sb-ref-auth-token');
  });

  it('sends an email code and verifies it with type email', async () => {
    await sendEmailCode('a@example.com');
    expect(mockAuth.signInWithOtp).toHaveBeenCalledWith({ email: 'a@example.com' });
    await verifyEmailCode('a@example.com', '123456');
    expect(mockAuth.verifyOtp).toHaveBeenCalledWith({ email: 'a@example.com', token: '123456', type: 'email' });
  });

  it('throws the Supabase error of a failed code check', async () => {
    mockAuth.verifyOtp.mockResolvedValueOnce({ data: {}, error: new Error('Token has expired or is invalid') } as never);
    await expect(verifyEmailCode('a@example.com', '000000')).rejects.toThrow('Token has expired or is invalid');
  });

  it('hands the Apple identity token to signInWithIdToken as provider apple', async () => {
    expect(await signInWithApple()).toBe(true);
    expect(mockAuth.signInWithIdToken).toHaveBeenCalledWith({ provider: 'apple', token: 'apple-id-token' });
  });

  it('refuses Apple sign-in off iOS', async () => {
    jest.replaceProperty(Platform, 'OS', 'android');
    await expect(signInWithApple()).rejects.toThrow();
    expect(mockAuth.signInWithIdToken).not.toHaveBeenCalled();
    jest.restoreAllMocks();
  });

  it('hands the Google ID token to signInWithIdToken as provider google', async () => {
    expect(await signInWithGoogle()).toBe(true);
    expect(GoogleSignin.configure).toHaveBeenCalledWith({ webClientId: 'web-client-id' });
    expect(mockAuth.signInWithIdToken).toHaveBeenCalledWith({ provider: 'google', token: 'google-id-token' });
  });

  it('returns false and signs nothing in when Google sign-in is cancelled', async () => {
    (GoogleSignin.signIn as jest.Mock).mockResolvedValueOnce({ type: 'cancelled', data: null });
    expect(await signInWithGoogle()).toBe(false);
    expect(mockAuth.signInWithIdToken).not.toHaveBeenCalled();
  });

  it('reads the access token and email from the stored session', async () => {
    expect(await accessToken()).toBeNull();
    mockAuth.getSession.mockResolvedValue({ data: { session: { access_token: 'tok', user: { email: 'a@example.com' } } }, error: null } as never);
    expect(await accessToken()).toBe('tok');
    expect(await currentEmail()).toBe('a@example.com');
  });

  it('refresh reports whether a new session came back', async () => {
    expect(await refresh()).toBe(false);
    mockAuth.refreshSession.mockResolvedValueOnce({ data: { session: { access_token: 'new' } }, error: null } as never);
    expect(await refresh()).toBe(true);
  });

  it('signs out through supabase', async () => {
    await signOut();
    expect(mockAuth.signOut).toHaveBeenCalled();
  });
});
