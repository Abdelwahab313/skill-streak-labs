import { readFileSync } from 'node:fs';
import { createServer, type Server } from 'node:http';

export interface Rule {
  field: string;
  required?: boolean;
  maxLen?: number;
  pattern?: string;
}

export interface FieldError {
  field: string;
  reason: string;
}

export const DEFAULT_RULES: readonly Rule[] = [
  { field: 'email', required: true, maxLen: 254, pattern: '^[A-Za-z0-9._%+\\-]+@[A-Za-z0-9.\\-]+\\.[A-Za-z]{2,}$' },
  { field: 'phone', maxLen: 20, pattern: '^\\+?[1-9][0-9]{7,14}$' },
  { field: 'postcode', maxLen: 10, pattern: '^[A-Za-z0-9][A-Za-z0-9 \\-]{2,9}$' },
  { field: 'country', required: true, maxLen: 2, pattern: '^[A-Z]{2}$' },
  { field: 'name', required: true, maxLen: 100 },
];

// Disposable email domains. Product refreshes the list with each deploy.
export interface DomainSource {
  list(): readonly string[];
}

export class FileDomainSource implements DomainSource {
  private readonly path: string;
  constructor(path: string) {
    this.path = path;
  }
  list(): readonly string[] {
    return readFileSync(this.path, 'utf8').split('\n').filter(Boolean);
  }
}

export class MemoryDomainSource implements DomainSource {
  private readonly domains: readonly string[];
  constructor(domains: readonly string[]) {
    this.domains = domains;
  }
  list(): readonly string[] {
    return this.domains;
  }
}

export class Validator {
  private readonly rules: readonly Rule[];
  private readonly disposable: DomainSource;
  private readonly stats = { validated: 0, rejected: 0 };

  constructor(rules: readonly Rule[], disposable: DomainSource) {
    this.rules = rules;
    this.disposable = disposable;
  }

  validate(payload: Record<string, unknown>): FieldError[] {
    const errors: FieldError[] = [];
    const blocked = new Set(this.disposable.list().map((d) => d.trim().toLowerCase()));

    for (const r of this.rules) {
      const raw = payload[r.field];
      const val = typeof raw === 'string' ? raw : '';
      if (val === '') {
        if (r.required) errors.push({ field: r.field, reason: 'required' });
        continue;
      }
      if (r.maxLen !== undefined && val.length > r.maxLen) {
        errors.push({ field: r.field, reason: 'too long' });
        continue;
      }
      if (r.pattern !== undefined && !new RegExp(r.pattern).test(val)) {
        errors.push({ field: r.field, reason: 'invalid format' });
        continue;
      }
      if (r.field === 'email') {
        const domain = val.slice(val.lastIndexOf('@') + 1).toLowerCase();
        if (blocked.has(domain)) errors.push({ field: r.field, reason: 'disposable domain' });
      }
    }

    this.stats.validated++;
    if (errors.length > 0) this.stats.rejected++;
    return errors;
  }

  getStats(): { validated: number; rejected: number } {
    return { ...this.stats };
  }

  // POST /validate with a flat JSON object of string fields.
  server(): Server {
    return createServer((req, res) => {
      if (req.method !== 'POST') {
        res.writeHead(405).end('method not allowed');
        return;
      }
      const chunks: Buffer[] = [];
      let size = 0;
      req.on('data', (c: Buffer) => {
        size += c.length;
        if (size > 16 * 1024) {
          res.writeHead(413).end('payload too large');
          req.destroy();
          return;
        }
        chunks.push(c);
      });
      req.on('end', () => {
        if (res.writableEnded) return;
        let payload: unknown;
        try {
          payload = JSON.parse(Buffer.concat(chunks).toString('utf8'));
        } catch {
          res.writeHead(400).end('invalid json');
          return;
        }
        if (payload === null || typeof payload !== 'object' || Array.isArray(payload)) {
          res.writeHead(400).end('invalid json');
          return;
        }
        const errors = this.validate(payload as Record<string, unknown>);
        res.writeHead(errors.length > 0 ? 422 : 200, { 'content-type': 'application/json' });
        res.end(JSON.stringify(errors.length > 0 ? { valid: false, errors } : { valid: true }));
      });
    });
  }
}
