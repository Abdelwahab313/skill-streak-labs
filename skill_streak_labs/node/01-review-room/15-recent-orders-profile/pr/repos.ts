// Existing repositories (unchanged by the PR), shown so the reviewer can see
// what each call costs. `Db` is the subset of pg.Pool we use.

export interface Db {
  query<R>(text: string, params: unknown[]): Promise<{ rows: R[] }>;
}

export interface Order {
  id: number;
  user_id: number;
  status: string;
  total_cents: number;
  currency: string;
  shipping_address: string;
  gift_message: string;
  created_at: Date;
}

export interface LineItem {
  id: number;
  order_id: number;
  product_id: number;
  quantity: number;
  unit_price_cents: number;
}

export interface Product {
  id: number;
  name: string;
  description: string; // HTML, typically 5-20 KB
  thumbnail_url: string;
  image_urls: string[];
  specs_json: string; // typically 2-10 KB
  brand: string;
}

export interface OrderRepo {
  listByUser(userId: number): Promise<Order[]>;
}

export interface LineItemRepo {
  listByOrder(orderId: number): Promise<LineItem[]>;
}

export interface ProductRepo {
  get(id: number): Promise<Product>;
}

export class PgOrders implements OrderRepo {
  private readonly db: Db;
  constructor(db: Db) {
    this.db = db;
  }
  async listByUser(userId: number): Promise<Order[]> {
    const { rows } = await this.db.query<Order>('SELECT * FROM orders WHERE user_id = $1', [userId]);
    return rows;
  }
}

export class PgLineItems implements LineItemRepo {
  private readonly db: Db;
  constructor(db: Db) {
    this.db = db;
  }
  async listByOrder(orderId: number): Promise<LineItem[]> {
    const { rows } = await this.db.query<LineItem>('SELECT * FROM line_items WHERE order_id = $1', [orderId]);
    return rows;
  }
}

export class PgProducts implements ProductRepo {
  private readonly db: Db;
  constructor(db: Db) {
    this.db = db;
  }
  async get(id: number): Promise<Product> {
    const { rows } = await this.db.query<Product>('SELECT * FROM products WHERE id = $1', [id]);
    if (rows.length === 0) throw new Error(`product ${id} not found`);
    return rows[0];
  }
}
