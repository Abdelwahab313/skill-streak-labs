import { createServer, type Server } from 'node:http';

const DEFAULT_PAGE_SIZE = 20;
const MAX_PAGE_SIZE = 100;

export interface Order {
  id: string;
  customerId: string;
  totalCents: number;
  createdAt: Date;
}

export interface Page {
  items: Order[];
  page: number;
  pageSize: number;
  nextPage?: number;
}

export class Store {
  private orders: Order[] = [];

  insert(o: Order): void {
    this.orders.push(o);
  }

  // Mirrors:
  //   SELECT * FROM orders WHERE customer_id = $1
  //   ORDER BY created_at DESC, id DESC LIMIT $2 OFFSET $3
  list(customerId: string, limit: number, offset: number): Order[] {
    const rows = this.orders
      .filter((o) => o.customerId === customerId)
      .sort((a, b) => {
        const dt = b.createdAt.getTime() - a.createdAt.getTime();
        if (dt !== 0) return dt;
        return a.id < b.id ? 1 : a.id > b.id ? -1 : 0;
      });
    return rows.slice(offset, offset + limit);
  }
}

export class OrderService {
  private readonly store: Store;

  constructor(store: Store) {
    this.store = store;
  }

  listOrders(customerId: string, page: number, size: number): Page {
    if (!Number.isInteger(page) || page < 1) page = 1;
    if (!Number.isInteger(size) || size <= 0) size = DEFAULT_PAGE_SIZE;
    if (size > MAX_PAGE_SIZE) size = MAX_PAGE_SIZE;
    const offset = (page - 1) * size;

    const rows = this.store.list(customerId, size + 1, offset);
    const result: Page = { items: rows, page, pageSize: size };
    if (rows.length > size) {
      result.nextPage = page + 1;
    }
    return result;
  }

  // GET /orders?page=N&page_size=M for the customer in X-Customer-ID.
  server(): Server {
    return createServer((req, res) => {
      if (req.method !== 'GET') {
        res.writeHead(405).end('method not allowed');
        return;
      }
      const customerId = req.headers['x-customer-id'];
      if (typeof customerId !== 'string' || customerId === '') {
        res.writeHead(401).end('unauthenticated');
        return;
      }
      const url = new URL(req.url ?? '/', 'http://localhost');
      const page = Number.parseInt(url.searchParams.get('page') ?? '', 10);
      const size = Number.parseInt(url.searchParams.get('page_size') ?? '', 10);
      const body = this.listOrders(customerId, page, size);
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(
        JSON.stringify({
          items: body.items.map((o) => ({
            id: o.id,
            customer_id: o.customerId,
            total_cents: o.totalCents,
            created_at: o.createdAt.toISOString(),
          })),
          page: body.page,
          page_size: body.pageSize,
          next_page: body.nextPage,
        }),
      );
    });
  }
}
