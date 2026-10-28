import { OrderService, type AuditLog, type Mailer } from './orders.ts';
import { Dispatcher, Tracer } from './tracing.ts';

export class FakeMailer implements Mailer {
  readonly sent: string[] = [];
  async send(to: string): Promise<void> {
    this.sent.push(to);
  }
}

export class FakeAudit implements AuditLog {
  readonly events: string[] = [];
  async record(event: string): Promise<void> {
    this.events.push(event);
  }
}

export function newFixture() {
  const tracer = new Tracer();
  const bg = new Dispatcher(5_000);
  const mailer = new FakeMailer();
  const audit = new FakeAudit();
  return { tracer, bg, mailer, audit, svc: new OrderService(tracer, bg, mailer, audit) };
}
