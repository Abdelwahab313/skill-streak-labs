import type { AddressInfo } from 'node:net';
import { newServer } from './charges.ts';

const apiKeys = new Map([
  ['sk_acme', 'tn_acme'],
  ['sk_globex', 'tn_globex'],
]);

export interface Reply {
  status: number;
  replayed: boolean;
  location: string | null;
  text: string;
  json: Record<string, unknown>;
}

// Starts a server on an ephemeral port; call close() when done.
export async function startServer() {
  const { server, api } = newServer(apiKeys, () => Date.UTC(2026, 9, 27, 12));
  await new Promise<void>((resolve) => server.listen(0, resolve));
  const { port } = server.address() as AddressInfo;

  async function post(apiKey: string, idemKey: string | undefined, body: string): Promise<Reply> {
    const headers: Record<string, string> = { 'content-type': 'application/json', 'x-api-key': apiKey };
    if (idemKey) headers['idempotency-key'] = idemKey;
    const res = await fetch(`http://127.0.0.1:${port}/charges`, { method: 'POST', headers, body });
    const text = await res.text();
    let json: Record<string, unknown> = {};
    try {
      json = JSON.parse(text);
    } catch {}
    return { status: res.status, replayed: res.headers.get('idempotent-replayed') === 'true', location: res.headers.get('location'), text, json };
  }

  return { api, post, close: () => new Promise<void>((resolve) => server.close(() => resolve())) };
}
