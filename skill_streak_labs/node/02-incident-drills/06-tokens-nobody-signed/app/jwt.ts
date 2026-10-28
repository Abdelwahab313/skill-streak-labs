import { createHmac, timingSafeEqual } from 'node:crypto';
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';

export class AuthError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'AuthError';
  }
}

export interface Claims {
  sub: string;
  role: string;
  iss: string;
  exp: number;
}

interface Header {
  alg: string;
  typ?: string;
}

const b64url = (buf: Buffer | string) => Buffer.from(buf).toString('base64url');

// Issues an HS256 token; used by the login service and by tests.
export function sign(key: Buffer, claims: Claims): string {
  const input = `${b64url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }))}.${b64url(JSON.stringify(claims))}`;
  const sig = createHmac('sha256', key).update(input).digest();
  return `${input}.${b64url(sig)}`;
}

function decodeJson<T>(segment: string): T {
  try {
    return JSON.parse(Buffer.from(segment, 'base64url').toString('utf8')) as T;
  } catch {
    throw new AuthError('malformed token');
  }
}

export class Verifier {
  private readonly key: Buffer;
  private readonly issuer: string;
  private readonly now: () => Date;

  constructor(key: Buffer, issuer: string, now: () => Date = () => new Date()) {
    this.key = key;
    this.issuer = issuer;
    this.now = now;
  }

  verify(token: string): Claims {
    const parts = token.split('.');
    if (parts.length !== 3) throw new AuthError('malformed token');
    const [h, p, s] = parts as [string, string, string];
    const header = decodeJson<Header>(h);
    this.checkSignature(header.alg, `${h}.${p}`, Buffer.from(s, 'base64url'));

    const claims = decodeJson<Claims>(p);
    if (claims.iss !== this.issuer) throw new AuthError('unexpected issuer');
    if (Math.floor(this.now().getTime() / 1000) >= claims.exp) throw new AuthError('token expired');
    return claims;
  }

  private checkSignature(alg: string, signingInput: string, sig: Buffer): void {
    switch (alg) {
      case 'HS256':
        return this.checkHmac('sha256', signingInput, sig);
      case 'HS512':
        return this.checkHmac('sha512', signingInput, sig);
    }
  }

  private checkHmac(hash: 'sha256' | 'sha512', signingInput: string, sig: Buffer): void {
    const expected = createHmac(hash, this.key).update(signingInput).digest();
    if (expected.length !== sig.length || !timingSafeEqual(expected, sig)) {
      throw new AuthError('bad signature');
    }
  }

  authenticate(req: IncomingMessage): Claims | undefined {
    const auth = req.headers.authorization ?? '';
    if (!auth.startsWith('Bearer ')) return undefined;
    try {
      return this.verify(auth.slice('Bearer '.length));
    } catch {
      return undefined;
    }
  }
}

function json(res: ServerResponse, status: number, body: unknown): void {
  res.writeHead(status, { 'content-type': 'application/json' }).end(JSON.stringify(body));
}

// Routes: GET /me for any user, POST /admin/users/:id/ban for admins.
export function routes(v: Verifier): Server {
  return createServer((req, res) => {
    const url = new URL(req.url ?? '/', 'http://localhost');
    const ban = /^\/admin\/users\/([^/]+)\/ban$/.exec(url.pathname);

    if (req.method === 'GET' && url.pathname === '/me') {
      const c = v.authenticate(req);
      if (!c) return json(res, 401, { error: 'unauthorized' });
      return json(res, 200, { sub: c.sub, role: c.role });
    }
    if (req.method === 'POST' && ban) {
      const c = v.authenticate(req);
      if (!c) return json(res, 401, { error: 'unauthorized' });
      if (c.role !== 'admin') return json(res, 403, { error: 'forbidden' });
      return json(res, 200, { banned: ban[1] });
    }
    return json(res, 404, { error: 'not found' });
  });
}
