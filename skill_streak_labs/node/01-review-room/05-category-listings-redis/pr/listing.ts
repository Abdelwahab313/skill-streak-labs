import type { IncomingMessage, ServerResponse } from 'node:http';

export class CacheMissError extends Error {
  constructor() {
    super('cache miss');
    this.name = 'CacheMissError';
  }
}

export interface Product {
  id: string;
  name: string;
  priceCents: number;
  currency: string;
  inStock: boolean;
  imageUrl: string;
}

export interface Cache {
  get(key: string): Promise<string>;
  set(key: string, value: string, ttlMs: number): Promise<void>;
}

export interface Repo {
  listByCategory(categoryId: string, page: number, sort: string, currency: string): Promise<Product[]>;
}

export interface Logger {
  error(msg: string, fields: Record<string, unknown>): void;
  warn(msg: string, fields: Record<string, unknown>): void;
}

const route = /^\/categories\/([^/]+)\/products$/;

// listingHandler handles GET /categories/:id/products?page=N&sort=price_asc|newest.
export function listingHandler(cache: Cache, repo: Repo, log: Logger) {
  return async (req: IncomingMessage, res: ServerResponse): Promise<void> => {
    const url = new URL(req.url ?? '/', 'http://local');
    const match = req.method === 'GET' ? route.exec(url.pathname) : null;
    if (!match) {
      res.statusCode = 404;
      res.end();
      return;
    }
    const categoryId = decodeURIComponent(match[1]!);
    const page = Math.max(1, Number.parseInt(url.searchParams.get('page') ?? '', 10) || 1);
    const sort = url.searchParams.get('sort') ?? '';
    const currency = String(req.headers['x-currency'] ?? '');

    const key = `category:${categoryId}`;

    try {
      const cached = await cache.get(key);
      writeJSON(res, cached);
      return;
    } catch (err) {
      if (!(err instanceof CacheMissError)) {
        res.statusCode = 500;
        res.end('cache error');
        return;
      }
    }

    let products: Product[];
    try {
      products = await repo.listByCategory(categoryId, page, sort, currency);
    } catch (err) {
      log.error('list products', { categoryId, err });
      products = [];
    }

    const body = JSON.stringify(products);
    try {
      await cache.set(key, body, 0);
    } catch (err) {
      log.warn('cache set', { key, err });
    }
    writeJSON(res, body);
  };
}

function writeJSON(res: ServerResponse, body: string): void {
  res.setHeader('Content-Type', 'application/json');
  res.end(body);
}
