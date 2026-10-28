import { AsyncLocalStorage } from 'node:async_hooks';
import { performance } from 'node:perf_hooks';

export interface Span {
  traceId: string;
  spanId: string;
  parentId?: string;
  name: string;
  start: number;
  end?: number;
  error?: string;
}

// A minimal in-memory stand-in for an OpenTelemetry TracerProvider + exporter.
export class Tracer {
  private readonly als = new AsyncLocalStorage<Span>();
  private seq = 0;
  readonly finished: Span[] = [];

  private id(prefix: string): string {
    this.seq++;
    return `${prefix}-${String(this.seq).padStart(4, '0')}`;
  }

  activeSpan(): Span | undefined {
    return this.als.getStore();
  }

  // Runs fn inside a child of the active span, or a new root span if there is none.
  async startActiveSpan<T>(name: string, fn: (span: Span) => Promise<T>): Promise<T> {
    const parent = this.als.getStore();
    const span: Span = {
      name,
      spanId: this.id('s'),
      traceId: parent?.traceId ?? this.id('t'),
      parentId: parent?.spanId,
      start: performance.now(),
    };
    try {
      return await this.als.run(span, () => fn(span));
    } catch (err) {
      span.error = String(err);
      throw err;
    } finally {
      span.end = performance.now();
      this.finished.push(span);
    }
  }

  byName(name: string): Span | undefined {
    return this.finished.find((s) => s.name === name);
  }
}

type Task = (signal: AbortSignal) => Promise<void>;

// Runs fire-and-forget work after the request has been answered, each task with its own timeout.
export class Dispatcher {
  private readonly queue: Array<{ name: string; task: Task }> = [];
  private readonly inFlight = new Set<Promise<void>>();
  private readonly timeoutMs: number;
  private readonly tickMs: number;
  private readonly timer: NodeJS.Timeout;

  constructor(timeoutMs: number, tickMs = 5) {
    this.timeoutMs = timeoutMs;
    this.tickMs = tickMs;
    this.timer = setInterval(() => this.drain(), tickMs);
    this.timer.unref();
  }

  go(name: string, task: Task): void {
    this.queue.push({ name, task });
  }

  private drain(): void {
    for (let item = this.queue.shift(); item; item = this.queue.shift()) {
      const { name, task } = item;
      const p: Promise<void> = task(AbortSignal.timeout(this.timeoutMs))
        .catch((err) => console.error(`background task ${name} failed:`, err))
        .finally(() => this.inFlight.delete(p));
      this.inFlight.add(p);
    }
  }

  // Resolves once the queue is empty and every started task has settled.
  async idle(): Promise<void> {
    while (this.queue.length > 0 || this.inFlight.size > 0) {
      await new Promise((r) => setTimeout(r, this.tickMs));
      await Promise.allSettled([...this.inFlight]);
    }
  }

  close(): void {
    clearInterval(this.timer);
  }
}
