import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';

// Row shape as `pg` returns it from the users table.
export interface UserRow {
  id: string;
  name: string;
  email: string;
  avatar_url: string;
  role: 'user' | 'admin';
  email_verified: boolean;
  created_at: string;
}

const COLUMNS = new Set(['id', 'name', 'email', 'avatar_url', 'role', 'email_verified', 'created_at']);

export class Repo {
  private readonly rows = new Map<string, UserRow>();

  get(id: string): UserRow | undefined {
    const row = this.rows.get(id);
    return row && { ...row };
  }

  // Mirrors the generic upsert helper:
  //   INSERT INTO users (<keys>) VALUES (...) ON CONFLICT (id) DO UPDATE SET <key> = EXCLUDED.<key>, ...
  // Keys are lower-cased into a column map, the way Postgres folds unquoted identifiers; when two keys fold
  // to the same column the later one wins, and unknown columns are skipped.
  save(row: Record<string, unknown>): void {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(row)) {
      const col = k.toLowerCase();
      if (COLUMNS.has(col)) out[col] = v;
    }
    const id = out.id as string;
    this.rows.set(id, { ...this.rows.get(id), ...out } as UserRow);
  }
}

// Opaque bearer token -> user id.
export type Sessions = Map<string, string>;

function send(res: ServerResponse, status: number, body: unknown): void {
  res.writeHead(status, { 'content-type': 'application/json' }).end(JSON.stringify(body));
}

async function readJson(req: IncomingMessage, limit = 8 * 1024): Promise<unknown> {
  let size = 0;
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    size += (chunk as Buffer).length;
    if (size > limit) throw new Error('body too large');
    chunks.push(chunk as Buffer);
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}

function validate(u: UserRow): string | undefined {
  if (typeof u.name !== 'string' || u.name.trim() === '' || u.name.length > 100) return 'name must be 1-100 characters';
  if (typeof u.email !== 'string' || !u.email.includes('@') || u.email.length > 254) return 'email is invalid';
  if (u.avatar_url && !String(u.avatar_url).startsWith('https://')) return 'avatar_url must be https';
  return undefined;
}

export function routes(repo: Repo, sessions: Sessions): Server {
  return createServer(async (req, res) => {
    const token = (req.headers.authorization ?? '').replace(/^Bearer /, '');
    const uid = sessions.get(token);
    if (!uid) return send(res, 401, { error: 'unauthorized' });

    const url = new URL(req.url ?? '/', 'http://localhost');
    if (url.pathname !== '/users/me') return send(res, 404, { error: 'not found' });

    const current = repo.get(uid);
    if (!current) return send(res, 404, { error: 'not found' });

    if (req.method === 'GET') return send(res, 200, current);
    if (req.method !== 'PATCH') return send(res, 405, { error: 'method not allowed' });

    // Partial update: fields absent from the body keep their current value.
    let body: unknown;
    try {
      body = await readJson(req);
    } catch {
      return send(res, 400, { error: 'invalid json' });
    }
    if (body === null || typeof body !== 'object' || Array.isArray(body)) {
      return send(res, 400, { error: 'invalid json' });
    }
    if ('role' in body) return send(res, 403, { error: 'role cannot be changed here' });

    const next = { ...current, ...(body as Partial<UserRow>) };
    const problem = validate(next);
    if (problem) return send(res, 422, { error: problem });
    if (next.email !== current.email) next.email_verified = false;

    repo.save(next);
    return send(res, 200, repo.get(next.id));
  });
}
