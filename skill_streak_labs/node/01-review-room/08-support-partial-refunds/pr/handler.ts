import type { IncomingMessage, ServerResponse } from 'node:http';

export class NotFoundError extends Error {
  constructor() {
    super('not found');
    this.name = 'NotFoundError';
  }
}

export interface Charge {
  id: string;
  merchantId: string;
  pspRef: string;
  currency: string;
  captured: number;
  refunded: number;
  status: 'authorized' | 'captured' | 'disputed' | 'refunded';
}

export interface Refund {
  id: string;
  chargeId: string;
  amount: number;
  status: 'succeeded' | 'failed';
  pspRef: string;
  createdAt: Date;
}

export interface Store {
  getCharge(id: string): Promise<Charge>;
  addRefunded(chargeId: string, amount: number): Promise<void>;
  saveRefund(r: Refund): Promise<void>;
}

export interface PSP {
  refund(chargeRef: string, amount: number): Promise<string>;
}

export interface Caller {
  agentId: string;
  merchantId: string;
  roles: string[];
}

const callers = new WeakMap<IncomingMessage, Caller>();

export function withCaller(req: IncomingMessage, caller: Caller): void {
  callers.set(req, caller);
}

interface RefundRequest {
  amount: number;
  currency: string;
  reason: string;
}

export interface HandlerDeps {
  store: Store;
  psp: PSP;
  newId: () => string;
  now: () => Date;
}

const route = /^\/charges\/([^/]+)\/refunds$/;

// refundHandler handles POST /charges/:id/refunds for the support tool.
export function refundHandler({ store, psp, newId, now }: HandlerDeps) {
  return async (req: IncomingMessage, res: ServerResponse): Promise<void> => {
    if (!callers.has(req)) return send(res, 401, 'unauthorized');

    const match = route.exec(new URL(req.url ?? '/', 'http://local').pathname);
    if (req.method !== 'POST' || !match) return send(res, 404, 'not found');

    let body: RefundRequest;
    try {
      body = JSON.parse(await readBody(req)) as RefundRequest;
    } catch {
      return send(res, 400, 'invalid json');
    }

    let ch: Charge;
    try {
      ch = await store.getCharge(decodeURIComponent(match[1]!));
    } catch (err) {
      if (err instanceof NotFoundError) return send(res, 404, 'charge not found');
      return send(res, 500, 'internal error');
    }

    if (body.amount > ch.captured - ch.refunded) {
      return send(res, 400, 'amount exceeds refundable balance');
    }

    const refund: Refund = { id: newId(), chargeId: ch.id, amount: body.amount, status: 'failed', pspRef: '', createdAt: now() };

    let pspRef: string;
    try {
      pspRef = await psp.refund(ch.pspRef, body.amount);
    } catch (err) {
      await store.saveRefund(refund).catch(() => {});
      return send(res, 502, `refund failed: ${(err as Error).message}`);
    }

    refund.status = 'succeeded';
    refund.pspRef = pspRef;
    try {
      await store.addRefunded(ch.id, body.amount);
      await store.saveRefund(refund);
    } catch {
      return send(res, 500, 'internal error');
    }

    res.statusCode = 201;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify(refund));
  };
}

async function readBody(req: IncomingMessage): Promise<string> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) chunks.push(chunk as Buffer);
  return Buffer.concat(chunks).toString('utf8');
}

function send(res: ServerResponse, status: number, msg: string): void {
  res.statusCode = status;
  res.end(msg);
}
