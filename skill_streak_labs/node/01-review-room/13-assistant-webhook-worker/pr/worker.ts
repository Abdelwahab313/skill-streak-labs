import { setTimeout as sleep } from 'node:timers/promises';
import type { WebhookEvent } from './webhook.ts';

/**
 * Processes a single webhook event.
 */
export type EventHandler = (event: WebhookEvent) => Promise<void>;

/**
 * Error thrown when an event could not be processed after all retries.
 */
export class WebhookProcessingError extends Error {
  readonly eventId: string;

  constructor(eventId: string, cause: unknown) {
    super(`failed to process event ${eventId}`, { cause });
    this.eventId = eventId;
  }
}

/**
 * Processes webhook events concurrently with automatic retries.
 */
export class WorkerPool {
  private readonly queue: WebhookEvent[] = [];
  private readonly waiting: Array<() => void> = [];
  private readonly maxQueueSize = 1000;
  private readonly maxRetries = 5;
  private readonly retryDelayMs = 1000;
  private stopped = false;
  private readonly handler: EventHandler;
  private readonly workers: number;

  /**
   * Creates a new WorkerPool.
   */
  constructor(workers: number, handler: EventHandler) {
    this.workers = workers;
    this.handler = handler;
  }

  /**
   * Launches the worker loops.
   */
  start(): void {
    for (let i = 0; i < this.workers; i++) {
      void this.worker(i);
    }
  }

  /**
   * Adds an event to the queue. If the queue is full, the event is
   * re-submitted shortly so the HTTP handler never blocks.
   */
  submit(event: WebhookEvent): void {
    if (this.queue.length >= this.maxQueueSize) {
      setTimeout(() => this.submit(event), 50);
      return;
    }
    this.queue.push(event);
    this.waiting.shift()?.();
  }

  /**
   * Stops all workers.
   */
  stop(): void {
    this.stopped = true;
    for (const wake of this.waiting.splice(0)) wake();
  }

  /**
   * Processes events from the queue.
   */
  private async worker(id: number): Promise<void> {
    while (!this.stopped) {
      const event = this.queue.shift();
      if (!event) {
        await new Promise<void>((resolve) => this.waiting.push(resolve));
        continue;
      }
      await this.processWithRetry(id, event);
    }
  }

  /**
   * Processes an event, retrying on failure.
   */
  private async processWithRetry(workerId: number, event: WebhookEvent): Promise<void> {
    let lastError: unknown;
    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      try {
        await this.handler(event);
        console.log(`worker ${workerId}: processed event ${event.id} (${event.type})`);
        return;
      } catch (err) {
        lastError = err;
        console.error(`worker ${workerId}: error processing event ${event.id}, attempt ${attempt + 1}:`, err);
        await sleep(this.retryDelayMs);
      }
    }
    throw new WebhookProcessingError(event.id, lastError);
  }
}
