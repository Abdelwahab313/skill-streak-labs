// Provided types and errors: do not edit.

export type Status = 'created' | 'authorized' | 'captured' | 'refunded' | 'voided' | 'failed';

export interface Payment {
  id: string;
  merchantId: string;
  amount: number; // minor units
  currency: string;
  captured: number;
  refunded: number;
  status: Status;
  chargeId: string; // PSP charge, set once captured through charge()
}

export interface PSPCharge {
  merchantId: string;
  idempotencyKey: string;
  amount: number;
  currency: string;
}

// The external card processor. charge() throws DeclinedError for a definitive
// decline; any other error means the outcome is unknown (the card may or may
// not have been charged). lookup() returns the charge ID made for that key, or null.
export interface PSP {
  charge(req: PSPCharge): Promise<string>;
  lookup(merchantId: string, idempotencyKey: string): Promise<string | null>;
}

export interface ChargeRequest {
  merchantId: string;
  idempotencyKey: string;
  amount: number;
  currency: string;
}

export interface ChargeResponse {
  paymentId: string;
  chargeId: string;
  status: Status;
  amount: number;
}

export type EventType =
  | 'payment.authorized' | 'payment.captured' | 'payment.refunded' | 'payment.voided' | 'payment.failed';

// An outbox row. seq is a global, strictly increasing commit order.
export interface PaymentEvent {
  id: string;
  paymentId: string;
  type: EventType;
  seq: number;
}

export interface Config {
  // Runs inside every state-change commit with the payment as it would be
  // after the commit, before anything is applied. Throwing aborts the commit:
  // no state change, no event.
  commitHook?: (next: Payment) => void;
}

export class PaymentError extends Error {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = new.target.name;
  }
}

export class InvalidArgumentError extends PaymentError {
  constructor(what: string) { super(`payments: invalid argument: ${what}`); }
}
export class InvalidAmountError extends PaymentError {
  constructor() { super('payments: amount must be a positive integer'); }
}
export class NotFoundError extends PaymentError {
  constructor(id: string) { super(`payments: payment ${id} not found`); }
}
export class InvalidTransitionError extends PaymentError {
  constructor(from: Status, action: string) { super(`payments: cannot ${action} a ${from} payment`); }
}
export class RefundExceedsCaptureError extends PaymentError {
  constructor() { super('payments: refund exceeds captured amount'); }
}
export class IdempotencyMismatchError extends PaymentError {
  constructor() { super('payments: idempotency key reused with a different request'); }
}

// Thrown by the PSP for a definitive decline. When the processor rethrows it
// from charge(), `response` holds the (replayable) failed-payment response.
export class DeclinedError extends PaymentError {
  readonly response: ChargeResponse | undefined;
  constructor(reason: string, response?: ChargeResponse) {
    super(`payments: card declined: ${reason}`);
    this.response = response;
  }
}

// The card may or may not have been charged; a retry with the same key must find out.
export class OutcomeUnknownError extends PaymentError {
  constructor(cause: unknown) { super('payments: charge outcome unknown', { cause }); }
}

// Thrown by relay() when publish fails; `sent` events were published and marked first.
export class RelayError extends PaymentError {
  readonly sent: number;
  constructor(sent: number, cause: unknown) {
    super(`payments: relay stopped after ${sent} events`, { cause });
    this.sent = sent;
  }
}
