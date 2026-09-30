import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createClient } from '@supabase/supabase-js';
import { createAuth } from '../../src/ports/auth';

const unsubscribe = vi.fn();
const auth = {
  signInWithOAuth: vi.fn(async () => ({ data: { provider: 'google', url: 'https://x' }, error: null })),
  signInWithOtp: vi.fn(async () => ({ data: {}, error: null })),
  verifyOtp: vi.fn(async () => ({ data: {}, error: null })),
  signOut: vi.fn(async () => ({ error: null })),
  getSession: vi.fn(async () => ({ data: { session: { access_token: 'tok', user: { email: 'a@b.c' } } }, error: null })),
  refreshSession: vi.fn(async () => ({ data: { session: null }, error: null })),
  onAuthStateChange: vi.fn(() => ({ data: { subscription: { unsubscribe } } })),
};

vi.mock('@supabase/supabase-js', () => ({ createClient: vi.fn(() => ({ auth })) }));

const kv = new Map<string, string>();
const storage = { setKv: (k: string, v: string) => void kv.set(k, v) };

beforeEach(() => {
  kv.clear();
  vi.stubEnv('VITE_SUPABASE_URL', 'https://dev.supabase.test');
  vi.stubEnv('VITE_SUPABASE_PUBLISHABLE_KEY', 'sb_publishable_test');
  window.history.replaceState(null, '', '/profile?x=1');
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.clearAllMocks();
});

describe('auth port (FR-014, FR-015)', () => {
  it('offers google, apple and email in that order', () => {
    expect(createAuth(storage).methods).toEqual(['google', 'apple', 'email']);
  });

  it('pins the browser client options explicitly', () => {
    void createAuth(storage).accessToken();
    expect(createClient).toHaveBeenCalledWith('https://dev.supabase.test', 'sb_publishable_test', {
      auth: { flowType: 'pkce', detectSessionInUrl: true, persistSession: true, autoRefreshToken: true },
    });
  });

  it('signInWithGoogle saves the route and redirects through supabase with the callback URL', () => {
    void createAuth(storage).signInWithGoogle();
    expect(kv.get('oauth_return')).toBe('/profile?x=1');
    expect(auth.signInWithOAuth).toHaveBeenCalledWith({
      provider: 'google',
      options: { redirectTo: `${location.origin}/auth/callback` },
    });
  });

  it('signInWithApple does the same for apple', () => {
    void createAuth(storage).signInWithApple();
    expect(kv.get('oauth_return')).toBe('/profile?x=1');
    expect(auth.signInWithOAuth).toHaveBeenCalledWith({
      provider: 'apple',
      options: { redirectTo: `${location.origin}/auth/callback` },
    });
  });

  it('email code goes through signInWithOtp and verifyOtp with type email', async () => {
    const port = createAuth(storage);
    await port.sendEmailCode('a@b.c');
    expect(auth.signInWithOtp).toHaveBeenCalledWith({ email: 'a@b.c' });
    await port.verifyEmailCode('a@b.c', '123456');
    expect(auth.verifyOtp).toHaveBeenCalledWith({ email: 'a@b.c', token: '123456', type: 'email' });
  });

  it('reads the token and the email from the session', async () => {
    const port = createAuth(storage);
    expect(await port.accessToken()).toBe('tok');
    expect(await port.currentEmail()).toBe('a@b.c');
  });

  it('is signed out when VITE_SUPABASE_URL is unset', async () => {
    vi.stubEnv('VITE_SUPABASE_URL', '');
    const port = createAuth(storage);
    expect(await port.accessToken()).toBeNull();
    expect(await port.currentEmail()).toBeNull();
    expect(port.onAuthChange(() => {})).toBeTypeOf('function');
    expect(createClient).not.toHaveBeenCalled();
  });

  it('onAuthChange reports the signed-in state and unsubscribes', () => {
    const listener = vi.fn();
    const off = createAuth(storage).onAuthChange(listener);
    const cb = (auth.onAuthStateChange.mock.calls[0] as unknown[])[0] as (e: string, s: unknown) => void;
    cb('SIGNED_IN', { access_token: 'tok' });
    cb('SIGNED_OUT', null);
    expect(listener.mock.calls).toEqual([[true], [false]]);
    off();
    expect(unsubscribe).toHaveBeenCalledTimes(1);
  });

  it('refresh reports whether a session came back', async () => {
    const port = createAuth(storage);
    expect(await port.refresh()).toBe(false);
    auth.refreshSession.mockResolvedValueOnce({ data: { session: { access_token: 't2' } }, error: null } as never);
    expect(await port.refresh()).toBe(true);
  });

  it('surfaces a supabase error', async () => {
    auth.signInWithOtp.mockResolvedValueOnce({ data: {}, error: new Error('rate limit') } as never);
    await expect(createAuth(storage).sendEmailCode('a@b.c')).rejects.toThrow('rate limit');
  });
});
