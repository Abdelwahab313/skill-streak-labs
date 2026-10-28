// Provided types and errors: do not edit.

// Delivers one notification to one device token (APNs/FCM stand-in).
// Throws InvalidTokenError for a permanently dead token; any other error is transient.
export interface Provider {
  send(token: string, n: Notification, signal: AbortSignal): Promise<void>;
}

export interface Clock {
  now(): number; // epoch ms
  sleep(ms: number, signal?: AbortSignal): Promise<void>;
}

export interface Notification {
  id: string;
  userId: string;
  category: string;
  body: string;
  createdAt: number; // epoch ms
  ttlMs?: number; // undefined or 0 = never expires
}

export interface Config {
  concurrency?: number; // max in-flight provider calls per send call; default 1
  maxAttempts?: number; // provider attempts per device; default 1
  baseBackoffMs?: number; // delay before retry k (1-based) is in [base*2^(k-1), 1.5*base*2^(k-1)]
}

// Outcome counts, one per device token.
export interface Report {
  delivered: number;
  failed: number; // permanent error or attempts exhausted
  skipped: number; // opted out, cancelled, no longer owned by that user, or not finished when the send was aborted
  expired: number; // TTL passed before delivery
}

export class NotifyError extends Error {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = new.target.name;
  }
}

export class InvalidArgumentError extends NotifyError {
  constructor(what: string) { super(`notify: invalid argument: ${what}`); }
}
export class UnknownTokenError extends NotifyError {
  constructor(token: string) { super(`notify: unknown token ${token}`); }
}
export class InvalidTokenError extends NotifyError {
  constructor(reason: string) { super(`notify: provider rejected token permanently: ${reason}`); }
}

// Thrown by send/sendToUsers when the notification was cancelled; carries the partial report.
export class CancelledError extends NotifyError {
  readonly report: Report;
  constructor(report: Report) {
    super('notify: notification cancelled');
    this.report = report;
  }
}

// Thrown by send/sendToUsers when the caller's AbortSignal fired; cause = signal.reason.
export class AbortedError extends NotifyError {
  readonly report: Report;
  constructor(report: Report, cause: unknown) {
    super('notify: send aborted', { cause });
    this.report = report;
  }
}

export const emptyReport = (): Report => ({ delivered: 0, failed: 0, skipped: 0, expired: 0 });
