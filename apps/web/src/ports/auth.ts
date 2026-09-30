// The only module that imports supabase-js (ADR-0006; spec FR-014). Supabase is sign-in only;
// every data call goes to the Go API with the access token from here. Google and Apple use the
// full-page PKCE redirect: the route to return to is saved in `kv.oauth_return` first, and
// `/auth/callback` reads it back (FR-015).
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { AuthPort, StoragePort } from 'app';

type Provider = 'google' | 'apple';

// auth-js 2.117.2 defaults `flowType` to 'implicit' (GoTrueClient.js:21) and the other three to
// true; PKCE is pinned here because the callback route exchanges a code (plan.md Claims).
const OPTIONS = { auth: { flowType: 'pkce', detectSessionInUrl: true, persistSession: true, autoRefreshToken: true } } as const;

function check<T extends { error: Error | null }>(result: T): T {
  if (result.error) throw result.error;
  return result;
}

/** The port plus `refresh`, which the sync engine calls once on a 401 (as mobile's `auth.refresh`). */
export type WebAuth = AuthPort & { refresh(): Promise<boolean> };

/** e2e builds only (VITE_E2E): a fixed token the local API trusts through e2e/helpers/jwks.mjs. */
function e2eAuth(token: string): WebAuth {
  let current: string | null = token;
  return {
    methods: ['google', 'apple', 'email'],
    sendEmailCode: async () => {},
    verifyEmailCode: async () => {},
    signInWithApple: async () => true,
    signInWithGoogle: async () => true,
    signOut: async () => {
      current = null;
      localStorage.removeItem('e2e_token');
    },
    accessToken: async () => current,
    currentEmail: async () => (current ? 'e2e@example.com' : null),
    onAuthChange: () => () => {},
    refresh: async () => false,
  };
}

export function createAuth(storage: Pick<StoragePort, 'setKv'>): WebAuth {
  if (import.meta.env.VITE_E2E) {
    const token = localStorage.getItem('e2e_token');
    if (token) return e2eAuth(token);
  }
  let supabase: SupabaseClient | null = null;

  const configured = () => !!import.meta.env.VITE_SUPABASE_URL && !!import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

  // Created on first use so the app still starts, signed out, without Supabase config.
  function client(): SupabaseClient {
    if (!supabase) {
      if (!configured()) throw new Error('Supabase is not configured');
      supabase = createClient(import.meta.env.VITE_SUPABASE_URL, import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY, OPTIONS);
    }
    return supabase;
  }

  async function redirect(provider: Provider): Promise<boolean> {
    storage.setKv('oauth_return', `${location.pathname}${location.search}`);
    check(await client().auth.signInWithOAuth({ provider, options: { redirectTo: `${location.origin}/auth/callback` } }));
    // The browser is navigating to the provider; nothing resolves this on this page.
    return new Promise<boolean>(() => {});
  }

  return {
    methods: ['google', 'apple', 'email'],
    async sendEmailCode(email) {
      check(await client().auth.signInWithOtp({ email }));
    },
    async verifyEmailCode(email, code) {
      check(await client().auth.verifyOtp({ email, token: code, type: 'email' }));
    },
    signInWithApple: () => redirect('apple'),
    signInWithGoogle: () => redirect('google'),
    async signOut() {
      check(await client().auth.signOut());
    },
    async accessToken() {
      if (!configured()) return null;
      const { data } = await client().auth.getSession();
      return data.session?.access_token ?? null;
    },
    async currentEmail() {
      if (!configured()) return null;
      const { data } = await client().auth.getSession();
      return data.session?.user.email ?? null;
    },
    onAuthChange(listener) {
      if (!configured()) return () => {};
      const { data } = client().auth.onAuthStateChange((_event, session) => listener(session !== null));
      return () => data.subscription.unsubscribe();
    },
    async refresh() {
      if (!configured()) return false;
      const { data } = await client().auth.refreshSession();
      return data.session !== null;
    },
  };
}
