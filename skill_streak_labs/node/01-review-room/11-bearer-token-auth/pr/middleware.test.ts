import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { generateKeyPairSync, sign as rsaSign } from 'node:crypto';
import { Verifier, type Claims } from './jwt.ts';
import { authMiddleware, requireRole, userFrom, type User } from './middleware.ts';
import { send, type Handler } from './respond.ts';

function newKey() {
  return generateKeyPairSync('rsa', {
    modulusLength: 2048,
    publicKeyEncoding: { type: 'spki', format: 'pem' },
    privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
  });
}

const b64 = (v: unknown) => Buffer.from(JSON.stringify(v)).toString('base64url');

function signToken(privateKey: string, kid: string, c: Partial<Claims>): string {
  const input = `${b64({ alg: 'RS256', kid, typ: 'JWT' })}.${b64(c)}`;
  const sig = rsaSign('sha256', Buffer.from(input), privateKey);
  return `${input}.${sig.toString('base64url')}`;
}

async function call(h: Handler, token: string): Promise<number> {
  const server = createServer(h);
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  const { port } = server.address() as AddressInfo;
  try {
    const res = await fetch(`http://127.0.0.1:${port}/me`, {
      headers: token ? { authorization: `Bearer ${token}` } : {},
    });
    await res.text();
    return res.status;
  } finally {
    server.closeAllConnections();
    server.close();
  }
}

async function serve(v: Verifier, token: string): Promise<{ status: number; user?: User }> {
  let user: User | undefined;
  const status = await call(
    authMiddleware(v, (req, res) => {
      user = userFrom(req);
      send(res, 200, 'ok');
    }),
    token,
  );
  return { status, user };
}

const inOneHour = () => Math.floor(Date.now() / 1000) + 3600;

test('valid token attaches user', async () => {
  const { publicKey, privateKey } = newKey();
  const v = new Verifier({ k1: publicKey });
  const tok = signToken(privateKey, 'k1', { sub: 'u_42', email: 'a@example.com', role: 'member', exp: inOneHour() });

  const { status, user } = await serve(v, tok);
  assert.equal(status, 200);
  assert.equal(user?.id, 'u_42');
});

test('missing token is 401', async () => {
  const { publicKey } = newKey();
  const { status } = await serve(new Verifier({ k1: publicKey }), '');
  assert.equal(status, 401);
});

test('expired token is 401', async () => {
  const { publicKey, privateKey } = newKey();
  const v = new Verifier({ k1: publicKey });
  const tok = signToken(privateKey, 'k1', { sub: 'u_42', exp: Math.floor(Date.now() / 1000) - 60 });

  const { status } = await serve(v, tok);
  assert.equal(status, 401);
});

test('requireRole rejects anonymous', async () => {
  const status = await call(requireRole('admin', () => {}), '');
  assert.equal(status, 403);
});
