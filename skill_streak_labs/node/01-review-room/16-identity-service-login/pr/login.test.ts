import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { NotFoundError, type IdentityClient, type IdentityUser } from './identity.ts';
import { LoginService, type PasswordChecker, type Sessions } from './login.ts';

class FakeIdentity implements IdentityClient {
  users = new Map<string, IdentityUser>();
  async lookupByEmail(email: string): Promise<IdentityUser> {
    const u = this.users.get(email);
    if (!u) throw new NotFoundError();
    return u;
  }
}

const plainPw: PasswordChecker = { compare: async (hash, password) => hash === `hash:${password}` };

class FakeSessions implements Sessions {
  created: string[] = [];
  async create(userId: string): Promise<string> {
    this.created.push(userId);
    return `tok-${userId}`;
  }
}

function newSvc() {
  const id = new FakeIdentity();
  id.users.set('ana@example.com', {
    id: '8c1f6a8e-0b7e-4c1e-9d55-3f1d2a7b9e10',
    email: 'ana@example.com',
    password_hash: 'hash:s3cret',
    status: 'active',
    email_verified: true,
  });
  const sessions = new FakeSessions();
  return { svc: new LoginService(id, plainPw, sessions), sessions };
}

async function post(svc: LoginService, body: string): Promise<number> {
  const server = createServer(svc.handle);
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  const { port } = server.address() as AddressInfo;
  try {
    const res = await fetch(`http://127.0.0.1:${port}/login`, { method: 'POST', body });
    await res.text();
    return res.status;
  } finally {
    server.closeAllConnections();
    server.close();
  }
}

test('login success', async () => {
  const { svc, sessions } = newSvc();
  assert.equal(await post(svc, '{"email":"ana@example.com","password":"s3cret"}'), 200);
  assert.equal(sessions.created.length, 1);
});

test('wrong password', async () => {
  const { svc } = newSvc();
  assert.equal(await post(svc, '{"email":"ana@example.com","password":"nope"}'), 401);
});

test('lockout after five failures', async () => {
  const { svc } = newSvc();
  for (let i = 0; i < 5; i++) await post(svc, '{"email":"ana@example.com","password":"nope"}');
  assert.equal(await post(svc, '{"email":"ana@example.com","password":"s3cret"}'), 423);
});
