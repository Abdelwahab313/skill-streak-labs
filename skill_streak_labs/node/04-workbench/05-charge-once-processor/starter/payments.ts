import type { ChargeRequest, ChargeResponse, Config, Payment, PaymentEvent, PSP } from './types.ts';

const notImplemented = () => new Error('not implemented');

// Implement this class.
export class PaymentProcessor {
  constructor(psp: PSP, config: Config = {}) {
    void psp; void config;
  }

  // Stage 1
  async create(merchantId: string, amount: number, currency: string): Promise<Payment> { throw notImplemented(); }
  async get(id: string): Promise<Payment> { throw notImplemented(); }
  async authorize(id: string): Promise<Payment> { throw notImplemented(); } // created → authorized
  async capture(id: string): Promise<Payment> { throw notImplemented(); } // authorized → captured
  async void(id: string): Promise<Payment> { throw notImplemented(); } // authorized → voided
  async fail(id: string): Promise<Payment> { throw notImplemented(); } // created → failed
  async refund(id: string, amount: number): Promise<Payment> { throw notImplemented(); }

  // Stage 2 + 3
  async charge(req: ChargeRequest): Promise<ChargeResponse> { throw notImplemented(); }

  // Stage 4
  pending(): PaymentEvent[] { throw notImplemented(); }
  async relay(publish: (e: PaymentEvent) => Promise<void>): Promise<number> { throw notImplemented(); }
}
