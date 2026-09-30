// Tokens the local API accepts when it trusts helpers/jwks.mjs (SUPABASE_URL=http://localhost:9999).
import { createPrivateKey, randomUUID, sign } from 'node:crypto';
import { readFileSync } from 'node:fs';
import type { Page } from '@playwright/test';

const jwk = JSON.parse(readFileSync(new URL('./e2e-key.json', import.meta.url), 'utf8'));
const key = createPrivateKey({ key: jwk, format: 'jwk' });
export const ISSUER = `${process.env.E2E_SUPABASE ?? 'http://localhost:9999'}/auth/v1`;

const b64 = (v: object | Buffer) => (Buffer.isBuffer(v) ? v : Buffer.from(JSON.stringify(v))).toString('base64url');

export function token(sub: string = randomUUID(), email = 'e2e@example.com'): string {
  const now = Math.floor(Date.now() / 1000);
  const head = b64({ alg: 'ES256', typ: 'JWT', kid: jwk.kid });
  const body = b64({ sub, email, aud: 'authenticated', iss: ISSUER, iat: now, exp: now + 3600 });
  const sig = sign('sha256', Buffer.from(`${head}.${body}`), { key, dsaEncoding: 'ieee-p1363' });
  return `${head}.${body}.${b64(sig)}`;
}

/** Signs the page in (VITE_E2E builds read `localStorage.e2e_token`) before its scripts run. */
export async function signIn(page: Page, sub?: string): Promise<string> {
  const learner = sub ?? randomUUID();
  const t = token(learner);
  await page.addInitScript((v) => localStorage.setItem('e2e_token', v), t);
  return learner;
}
