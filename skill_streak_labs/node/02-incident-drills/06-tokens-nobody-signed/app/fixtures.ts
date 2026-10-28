import type { AddressInfo } from 'node:net';
import { routes, Verifier, type Claims } from './jwt.ts';

export const testKey = Buffer.from('k3y-from-secrets-manager-0123456789abcdef');
export const fixedNow = new Date(Date.UTC(2026, 9, 27, 9, 12, 0));

export function claims(role: string): Claims {
  return { sub: 'usr_42', role, iss: 'auth.skillstreak.test', exp: fixedNow.getTime() / 1000 + 3600 };
}

// Sends one request to a fresh server and returns the status code.
export async function call(method: string, path: string, token?: string): Promise<number> {
  const srv = routes(new Verifier(testKey, 'auth.skillstreak.test', () => fixedNow));
  await new Promise<void>((resolve) => srv.listen(0, resolve));
  try {
    const { port } = srv.address() as AddressInfo;
    const headers: Record<string, string> = token ? { authorization: `Bearer ${token}` } : {};
    const res = await fetch(`http://127.0.0.1:${port}${path}`, { method, headers });
    await res.arrayBuffer();
    return res.status;
  } finally {
    srv.close();
  }
}
