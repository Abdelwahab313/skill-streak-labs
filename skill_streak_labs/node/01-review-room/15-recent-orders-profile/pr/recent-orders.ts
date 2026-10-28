import type { IncomingMessage, ServerResponse } from 'node:http';
import type { LineItem, LineItemRepo, Order, OrderRepo, Product, ProductRepo } from './repos.ts';

const RECENT_ORDERS_LIMIT = 10;

const userIds = new WeakMap<IncomingMessage, number>();

/** Called by the auth middleware once the session is resolved. */
export function withUserId(req: IncomingMessage, id: number): void {
  userIds.set(req, id);
}

export interface RecentItem extends LineItem {
  product: Product;
}

export interface RecentOrder extends Order {
  items: RecentItem[];
}

export class RecentOrdersHandler {
  private readonly orders: OrderRepo;
  private readonly lineItems: LineItemRepo;
  private readonly products: ProductRepo;

  constructor(orders: OrderRepo, lineItems: LineItemRepo, products: ProductRepo) {
    this.orders = orders;
    this.lineItems = lineItems;
    this.products = products;
  }

  /** Serves GET /me/recent-orders for the profile page card. */
  handle = async (req: IncomingMessage, res: ServerResponse): Promise<void> => {
    const uid = userIds.get(req);
    if (uid === undefined) {
      return send(res, 401, { error: 'unauthorized' });
    }

    try {
      const orders = await this.orders.listByUser(uid);
      orders.sort((a, b) => b.created_at.getTime() - a.created_at.getTime());
      const recent = orders.slice(0, RECENT_ORDERS_LIMIT);

      const resp: RecentOrder[] = [];
      for (const o of recent) {
        const items = await this.lineItems.listByOrder(o.id);
        const ro: RecentOrder = { ...o, items: [] };
        for (const li of items) {
          const product = await this.products.get(li.product_id);
          ro.items.push({ ...li, product });
        }
        resp.push(ro);
      }

      send(res, 200, resp);
    } catch {
      send(res, 500, { error: 'internal error' });
    }
  };
}

function send(res: ServerResponse, status: number, body: unknown): void {
  res.writeHead(status, { 'content-type': 'application/json' });
  res.end(JSON.stringify(body));
}
