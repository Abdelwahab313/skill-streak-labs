/** The subset of pg.Pool we use. */
export interface Db {
  query<R>(text: string, params: unknown[]): Promise<{ rows: R[] }>;
}

export interface OrderRow {
  id: number;
  account_id: number;
  number: string;
  status: number; // 0 pending, 1 paid, 2 shipped, 3 cancelled, 4 refunded
  amount_cents: number;
  currency: string;
  customer_email: string;
  notes: string | null;
  shipped_at: Date | null;
  created_at: Date;
}

export interface Store {
  listOrders(accountId: number, offset: number, limit: number): Promise<OrderRow[]>;
}

const LIST_ORDERS_SQL = `
SELECT id, account_id, number, status, amount_cents, currency, customer_email, notes, shipped_at, created_at
FROM orders
WHERE account_id = $1
ORDER BY created_at DESC
OFFSET $2 LIMIT $3`;

export class PgStore implements Store {
  private readonly db: Db;

  constructor(db: Db) {
    this.db = db;
  }

  async listOrders(accountId: number, offset: number, limit: number): Promise<OrderRow[]> {
    const { rows } = await this.db.query<OrderRow>(LIST_ORDERS_SQL, [accountId, offset, limit]);
    return rows;
  }
}
