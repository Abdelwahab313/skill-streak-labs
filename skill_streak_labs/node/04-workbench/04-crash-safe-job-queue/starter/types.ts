// Provided types and errors: do not edit.

export interface Clock {
  now(): number; // epoch ms
}

export type State = 'ready' | 'in_progress' | 'done' | 'dead';

export interface Job {
  id: string;
  payload: string;
  state: State;
  attempts: number; // times the job has been claimed
  runAt: number; // epoch ms; not claimable before this
  owner: string;
  leaseUntil: number; // epoch ms
  token: number; // fencing token: increases on every claim
  idempotencyKey: string;
  lastError: string;
  seq: number; // enqueue order
}

// What a worker holds while it owns a job.
export interface Lease {
  jobId: string;
  owner: string;
  token: number;
  payload: string;
  attempt: number;
}

export interface Config {
  leaseMs?: number; // default 30_000
  baseBackoffMs?: number; // default 0 (retry immediately); delay after failure n is in [d, 1.5d], d = min(base*2^(n-1), maxBackoffMs)
  maxBackoffMs?: number; // 0 or undefined = no cap
  maxAttempts?: number; // 0 or undefined = unlimited
}

export class QueueError extends Error {
  constructor(message: string) {
    super(message);
    this.name = new.target.name;
  }
}

export class NotFoundError extends QueueError {
  constructor(id: string) { super(`jobq: job ${id} not found`); }
}
export class LeaseLostError extends QueueError {
  constructor(id: string) { super(`jobq: lease on ${id} lost`); }
}
export class InvalidArgumentError extends QueueError {
  constructor(what: string) { super(`jobq: invalid argument: ${what}`); }
}
export class NotDeadError extends QueueError {
  constructor(id: string) { super(`jobq: job ${id} is not dead-lettered`); }
}
