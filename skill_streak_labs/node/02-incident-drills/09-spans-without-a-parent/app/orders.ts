import type { Dispatcher, Tracer } from './tracing.ts';

export interface Order {
  id: string;
  customerEmail: string;
  totalCents: number;
}

export interface Mailer {
  send(to: string, subject: string, signal: AbortSignal): Promise<void>;
}

export interface AuditLog {
  record(event: string, ref: string, signal: AbortSignal): Promise<void>;
}

export class OrderService {
  private readonly tracer: Tracer;
  private readonly bg: Dispatcher;
  private readonly mailer: Mailer;
  private readonly audit: AuditLog;
  private readonly orders = new Map<string, Order>();

  constructor(tracer: Tracer, bg: Dispatcher, mailer: Mailer, audit: AuditLog) {
    this.tracer = tracer;
    this.bg = bg;
    this.mailer = mailer;
    this.audit = audit;
  }

  async createOrder(o: Order): Promise<void> {
    await this.tracer.startActiveSpan('orders.create', async () => {
      if (!o.id || !(o.totalCents > 0)) throw new Error('invalid order');

      await this.tracer.startActiveSpan('db.insert_order', async () => {
        this.orders.set(o.id, o);
      });

      this.bg.go('email.order_confirmation', (signal) =>
        this.tracer.startActiveSpan('email.send', () =>
          this.mailer.send(o.customerEmail, `Your order ${o.id} is confirmed`, signal),
        ),
      );
      this.bg.go('audit.order_created', (signal) =>
        this.tracer.startActiveSpan('audit.write', () => this.audit.record('order.created', o.id, signal)),
      );
    });
  }
}
