export interface Job {
  name: string;
  run(signal: AbortSignal): Promise<void>;
}

export class PoolStoppedError extends Error {
  constructor() {
    super('pool stopped');
    this.name = 'PoolStoppedError';
  }
}

// Stands in for the Redis list the jobs live in; shared by every pool the service builds.
export class JobQueue {
  private readonly items: Job[] = [];
  push(job: Job): void {
    this.items.push(job);
  }
  shift(): Job | undefined {
    return this.items.shift();
  }
  get length(): number {
    return this.items.length;
  }
}

export interface Scheduler {
  setInterval(fn: () => void, ms: number): NodeJS.Timeout;
  clearInterval(handle: NodeJS.Timeout): void;
}

const realScheduler: Scheduler = {
  setInterval: (fn, ms) => setInterval(fn, ms),
  clearInterval: (h) => clearInterval(h),
};

export interface PoolOptions {
  pollMs?: number;
  onError?: (job: Job, err: unknown) => void;
  scheduler?: Scheduler;
}

export class Pool {
  private readonly size: number;
  private readonly queue: JobQueue;
  private readonly pollMs: number;
  private readonly onError: (job: Job, err: unknown) => void;
  private readonly scheduler: Scheduler;
  private readonly controller = new AbortController();
  private readonly timers: NodeJS.Timeout[] = [];
  private stopped = false;

  constructor(size: number, queue: JobQueue, opts: PoolOptions = {}) {
    this.size = size;
    this.queue = queue;
    this.pollMs = opts.pollMs ?? 50;
    this.onError = opts.onError ?? ((job, err) => console.error(`job failed: ${job.name}:`, err));
    this.scheduler = opts.scheduler ?? realScheduler;
  }

  start(): void {
    const signal = this.controller.signal;
    for (let i = 0; i < this.size; i++) {
      const worker = { busy: false };
      this.timers.push(this.scheduler.setInterval(() => void this.poll(worker, signal), this.pollMs));
    }
  }

  private async poll(worker: { busy: boolean }, signal: AbortSignal): Promise<void> {
    if (worker.busy) return;
    const job = this.queue.shift();
    if (!job) return;
    worker.busy = true;
    try {
      await job.run(signal);
    } catch (err) {
      this.onError(job, err);
    } finally {
      worker.busy = false;
    }
  }

  submit(job: Job): void {
    if (this.stopped) throw new PoolStoppedError();
    this.queue.push(job);
  }

  // Cancels running jobs and refuses new ones.
  async stop(): Promise<void> {
    if (this.stopped) return;
    this.stopped = true;
    this.controller.abort();
  }
}

export interface Config {
  workers: number;
  pollMs?: number;
}

// Owns the pool and rebuilds it when config is hot-reloaded (SIGHUP).
export class JobService {
  readonly queue = new JobQueue();
  private readonly opts: PoolOptions;
  private pool: Pool;

  constructor(cfg: Config, opts: PoolOptions = {}) {
    this.opts = opts;
    this.pool = this.build(cfg);
  }

  private build(cfg: Config): Pool {
    const pool = new Pool(cfg.workers, this.queue, { ...this.opts, pollMs: cfg.pollMs ?? this.opts.pollMs });
    pool.start();
    return pool;
  }

  async reload(cfg: Config): Promise<void> {
    await this.pool.stop();
    this.pool = this.build(cfg);
  }

  submit(job: Job): void {
    this.pool.submit(job);
  }

  async shutdown(): Promise<void> {
    await this.pool.stop();
  }
}
