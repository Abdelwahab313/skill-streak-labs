import type { AddressInfo } from 'node:net';
import { Repo, routes } from './profile.ts';

export function fixture(): Repo {
  const repo = new Repo();
  repo.save({ id: 'usr_1', name: 'Ada', email: 'ada@example.com', avatar_url: '', role: 'user', email_verified: true, created_at: '2026-01-02T00:00:00Z' });
  repo.save({ id: 'usr_2', name: 'Grace', email: 'grace@example.com', avatar_url: '', role: 'user', email_verified: true, created_at: '2026-01-03T00:00:00Z' });
  return repo;
}

// Sends one PATCH /users/me to a fresh server over the repo and returns the status code.
export async function patch(repo: Repo, token: string | undefined, body: string): Promise<number> {
  const srv = routes(repo, new Map([['tok_ada', 'usr_1'], ['tok_grace', 'usr_2']]));
  await new Promise<void>((resolve) => srv.listen(0, resolve));
  try {
    const { port } = srv.address() as AddressInfo;
    const headers: Record<string, string> = { 'content-type': 'application/json' };
    if (token) headers.authorization = `Bearer ${token}`;
    const res = await fetch(`http://127.0.0.1:${port}/users/me`, { method: 'PATCH', headers, body });
    await res.arrayBuffer();
    return res.status;
  } finally {
    srv.close();
  }
}
