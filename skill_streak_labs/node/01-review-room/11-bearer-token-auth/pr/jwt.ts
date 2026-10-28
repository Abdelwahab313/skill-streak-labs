import { createHmac, timingSafeEqual, verify as rsaVerify } from 'node:crypto';

interface Header {
  alg: string;
  kid: string;
  typ?: string;
}

/** Claims mirrors the payload the auth service puts in access tokens. */
export interface Claims {
  sub: string;
  email: string;
  role: string;
  iss: string;
  aud: string;
  exp: number;
  iat: number;
}

export type TokenErrorCode = 'malformed' | 'signature' | 'unknown_kid' | 'expired' | 'unsupported_alg';

export class TokenError extends Error {
  readonly code: TokenErrorCode;

  constructor(code: TokenErrorCode, message: string) {
    super(message);
    this.code = code;
  }
}

/** KeySet holds the PEM-encoded public keys published by the auth service, by kid. */
export type KeySet = Record<string, string>;

export interface VerifyResult {
  claims: Claims | null;
  error: TokenError | null;
}

const malformed = (): VerifyResult => ({ claims: null, error: new TokenError('malformed', 'malformed token') });

export class Verifier {
  keys: KeySet;
  now: () => number;

  constructor(keys: KeySet, now: () => number = Date.now) {
    this.keys = keys;
    this.now = now;
  }

  /**
   * Parses the token and checks signature and expiry. Claims are returned
   * alongside the error so callers can log who the token claimed to be.
   */
  verify(token: string): VerifyResult {
    const parts = token.split('.');
    if (parts.length !== 3) return malformed();

    let header: Header;
    let claims: Claims;
    try {
      header = decodeSegment<Header>(parts[0]);
      claims = decodeSegment<Claims>(parts[1]);
    } catch {
      return malformed();
    }
    const sig = Buffer.from(parts[2], 'base64url');

    const sigErr = this.checkSignature(header, `${parts[0]}.${parts[1]}`, sig);
    if (sigErr) return { claims, error: sigErr };

    if (Math.floor(this.now() / 1000) > claims.exp) {
      return { claims, error: new TokenError('expired', 'token expired') };
    }
    return { claims, error: null };
  }

  private checkSignature(h: Header, signingInput: string, sig: Buffer): TokenError | null {
    const keyPem = this.keys[h.kid];
    if (keyPem === undefined) return new TokenError('unknown_kid', 'unknown key id');

    switch (h.alg) {
      case 'RS256': {
        const ok = rsaVerify('sha256', Buffer.from(signingInput), keyPem, sig);
        return ok ? null : new TokenError('signature', 'signature mismatch');
      }
      case 'HS256': {
        const mac = createHmac('sha256', keyPem).update(signingInput).digest();
        const ok = mac.length === sig.length && timingSafeEqual(mac, sig);
        return ok ? null : new TokenError('signature', 'signature mismatch');
      }
    }
    return new TokenError('unsupported_alg', `unsupported alg ${h.alg}`);
  }
}

function decodeSegment<T>(seg: string): T {
  return JSON.parse(Buffer.from(seg, 'base64url').toString('utf8')) as T;
}
