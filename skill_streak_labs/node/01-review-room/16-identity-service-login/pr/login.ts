import type { IncomingMessage, ServerResponse } from 'node:http';
import { NotFoundError, type IdentityClient } from './identity.ts';

export interface PasswordChecker {
  compare(hash: string, password: string): Promise<boolean>;
}

export interface Sessions {
  create(userId: string): Promise<string>;
}

interface LoginRequest {
  email: string;
  password: string;
}

export class LoginService {
  private readonly identity: IdentityClient;
  private readonly pw: PasswordChecker;
  private readonly sessions: Sessions;
  private readonly maxFailures = 5;
  private readonly failures = new Map<string, number>();

  constructor(identity: IdentityClient, pw: PasswordChecker, sessions: Sessions) {
    this.identity = identity;
    this.pw = pw;
    this.sessions = sessions;
  }

  /** Handles POST /login. */
  handle = async (req: IncomingMessage, res: ServerResponse): Promise<void> => {
    let body: LoginRequest;
    try {
      body = JSON.parse(await readBody(req));
    } catch {
      return send(res, 400, { error: 'bad request' });
    }
    if (this.locked(body.email)) {
      return send(res, 423, { error: 'account temporarily locked' });
    }

    let user;
    try {
      user = await this.identity.lookupByEmail(body.email);
    } catch (err) {
      if (err instanceof NotFoundError) {
        return send(res, 404, { error: 'no account with that email' });
      }
      this.recordFailure(body.email);
      return send(res, 401, { error: 'invalid email or password' });
    }

    if (!(await this.pw.compare(user.password_hash, body.password))) {
      this.recordFailure(body.email);
      return send(res, 401, { error: 'invalid email or password' });
    }
    this.failures.delete(body.email);

    try {
      const token = await this.sessions.create(user.id);
      send(res, 200, { token });
    } catch {
      send(res, 500, { error: 'internal error' });
    }
  };

  private locked(email: string): boolean {
    return (this.failures.get(email) ?? 0) >= this.maxFailures;
  }

  private recordFailure(email: string): void {
    this.failures.set(email, (this.failures.get(email) ?? 0) + 1);
  }
}

async function readBody(req: IncomingMessage): Promise<string> {
  const chunks: Buffer[] = [];
  for await (const c of req) chunks.push(c as Buffer);
  return Buffer.concat(chunks).toString('utf8');
}

function send(res: ServerResponse, status: number, body: unknown): void {
  res.writeHead(status, { 'content-type': 'application/json' });
  res.end(JSON.stringify(body));
}
