import type { ActivityEvent, Store } from './daily.ts';

// MemStore mirrors the SQL queries against the events table.
export class MemStore implements Store {
  readonly events: ActivityEvent[];

  constructor(events: ActivityEvent[] = []) {
    this.events = events;
  }

  private window(userId: number, from: Date, to: Date): ActivityEvent[] {
    return this.events.filter((e) => e.userId === userId && e.createdAt >= from && e.createdAt < to);
  }

  async countSessions(userId: number, from: Date, to: Date): Promise<number> {
    return this.window(userId, from, to).filter((e) => e.type === 'session_start').length;
  }

  async countByType(userId: number, from: Date, to: Date): Promise<Record<string, number>> {
    const out: Record<string, number> = {};
    for (const e of this.window(userId, from, to)) out[e.type] = (out[e.type] ?? 0) + 1;
    return out;
  }

  async recentEvents(userId: number, from: Date, to: Date, limit: number): Promise<ActivityEvent[]> {
    return this.window(userId, from, to)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
      .slice(0, limit);
  }
}
