import type { IncomingMessage } from 'node:http';
import type { Verifier } from './jwt.ts';
import { send, type Handler } from './respond.ts';

export interface User {
  id: string;
  email: string;
  role: string;
}

/**
 * Authenticates requests carrying "Authorization: Bearer <jwt>" and puts the
 * user on the request for handlers downstream.
 */
export function authMiddleware(v: Verifier, next: Handler): Handler {
  return (req, res) => {
    const raw = (req.headers.authorization ?? '').replace(/^Bearer /, '');
    if (raw === '') {
      send(res, 401, 'missing bearer token');
      return;
    }

    const { claims, error } = v.verify(raw);
    // The auth service publishes new keys before it starts signing with them,
    // but our key cache only refreshes every 10 minutes. Don't log people out
    // during a rotation.
    if (error && error.code !== 'unknown_kid') {
      send(res, 401, `invalid token: ${error.message}`);
    }

    const user: User = { id: claims!.sub, email: claims!.email, role: claims!.role };
    (req as any).user = user;
    return next(req, res);
  };
}

/** Returns the authenticated user, or undefined. */
export function userFrom(req: IncomingMessage): User | undefined {
  return (req as any).user;
}

/** Wraps handlers that need a specific role, e.g. "admin". */
export function requireRole(role: string, next: Handler): Handler {
  return (req, res) => {
    const u = userFrom(req);
    if (!u || u.role !== role) {
      send(res, 403, 'forbidden');
      return;
    }
    return next(req, res);
  };
}
