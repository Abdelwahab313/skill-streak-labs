import type { Store } from './store.ts';
import type { Clock, Config, Job, Lease } from './types.ts';

const notImplemented = () => new Error('not implemented');

// Implement this class. Durability = all state lives in `store`: opening a new
// JobQueue on the same store (a restart) must see every job and state change.
export class JobQueue {
  static async open(store: Store, clock: Clock, config: Config = {}): Promise<JobQueue> {
    void store; void clock; void config;
    throw notImplemented();
  }

  // Stage 1
  async enqueue(payload: string): Promise<string> { throw notImplemented(); }
  // Claims the oldest eligible job; resolves null when nothing is eligible.
  async dequeue(workerId: string): Promise<Lease | null> { throw notImplemented(); }
  async ack(lease: Lease): Promise<void> { throw notImplemented(); }
  async get(id: string): Promise<Job> { throw notImplemented(); }

  // Stage 2
  async fail(lease: Lease, reason: string): Promise<void> { throw notImplemented(); }

  // Stage 3
  async heartbeat(lease: Lease): Promise<void> { throw notImplemented(); }

  // Stage 4
  async enqueueWithKey(key: string, payload: string): Promise<{ id: string; created: boolean }> {
    throw notImplemented();
  }
  async deadLetters(): Promise<Job[]> { throw notImplemented(); }
  async requeue(id: string): Promise<void> { throw notImplemented(); }
}
