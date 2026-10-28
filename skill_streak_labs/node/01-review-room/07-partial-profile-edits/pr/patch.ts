import type { IncomingMessage, ServerResponse } from 'node:http';

export class NotFoundError extends Error {
  constructor() {
    super('user not found');
    this.name = 'NotFoundError';
  }
}

export class DuplicateEmailError extends Error {
  constructor() {
    super('email already in use');
    this.name = 'DuplicateEmailError';
  }
}

export interface User {
  id: number;
  name: string;
  email: string;
  emailVerified: boolean;
  avatarUrl: string | null;
  role: 'member' | 'moderator' | 'admin';
  createdAt: string;
}

export interface Repo {
  get(id: number): Promise<User>;
  save(u: User): Promise<void>;
}

const callers = new WeakMap<IncomingMessage, number>();

// withCaller is called by the auth middleware after the session token is verified.
export function withCaller(req: IncomingMessage, userId: number): void {
  callers.set(req, userId);
}

export function callerFrom(req: IncomingMessage): number | undefined {
  return callers.get(req);
}

const route = /^\/users\/([^/]+)$/;

// patchUserHandler handles PATCH /users/:id: only the fields present in the body change.
export function patchUserHandler(repo: Repo) {
  return async (req: IncomingMessage, res: ServerResponse): Promise<void> => {
    if (callerFrom(req) === undefined) {
      send(res, 401, 'unauthorized');
      return;
    }
    const match = route.exec(new URL(req.url ?? '/', 'http://local').pathname);
    const id = Number(match?.[1]);
    if (!Number.isSafeInteger(id)) {
      send(res, 400, 'bad id');
      return;
    }

    let user: User;
    try {
      user = await repo.get(id);
    } catch (err) {
      if (err instanceof NotFoundError) send(res, 404, 'not found');
      else send(res, 500, 'internal error');
      return;
    }

    let changes: Partial<User>;
    try {
      changes = JSON.parse(await readBody(req)) as Partial<User>;
    } catch {
      send(res, 400, 'invalid json');
      return;
    }

    const updated: User = { ...user, ...changes };
    try {
      await repo.save(updated);
    } catch {
      send(res, 500, 'internal error');
      return;
    }

    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify(updated));
  };
}

async function readBody(req: IncomingMessage): Promise<string> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) chunks.push(chunk as Buffer);
  return Buffer.concat(chunks).toString('utf8');
}

function send(res: ServerResponse, status: number, msg: string): void {
  res.statusCode = status;
  res.end(msg);
}
