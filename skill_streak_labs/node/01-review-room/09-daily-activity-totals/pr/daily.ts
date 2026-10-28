import type { IncomingMessage, ServerResponse } from 'node:http';

export interface ActivityEvent {
  id: number;
  userId: number;
  type: string;
  ip: string;
  userAgent: string;
  payload: unknown;
  createdAt: Date;
}

export interface Store {
  countSessions(userId: number, from: Date, to: Date): Promise<number>;
  countByType(userId: number, from: Date, to: Date): Promise<Record<string, number>>;
  recentEvents(userId: number, from: Date, to: Date, limit: number): Promise<ActivityEvent[]>;
}

export interface DailySummary {
  userId: number;
  from: Date;
  to: Date;
  sessions: number;
  totalEvents: number;
  eventsByType: Record<string, number>;
  recent: ActivityEvent[];
}

const DAY_MS = 24 * 60 * 60 * 1000;
const route = /^\/metrics\/users\/([^/]+)\/daily$/;

// dailyHandler handles GET /metrics/users/:id/daily for the customer dashboard.
export function dailyHandler(store: Store, now: () => Date = () => new Date()) {
  return async (req: IncomingMessage, res: ServerResponse): Promise<void> => {
    const match = route.exec(new URL(req.url ?? '/', 'http://local').pathname);
    const userId = Number(match?.[1]);
    if (!Number.isSafeInteger(userId)) {
      res.statusCode = 400;
      res.end('bad user id');
      return;
    }

    const to = now();
    const from = new Date(to.getTime() - DAY_MS);

    let summary: DailySummary;
    try {
      const sessions = await store.countSessions(userId, from, to);
      const eventsByType = await store.countByType(userId, from, to);
      const recent = await store.recentEvents(userId, from, to, 50);
      const totalEvents = Object.values(eventsByType).reduce((a, b) => a + b, 0);
      summary = { userId, from, to, sessions, totalEvents, eventsByType, recent };
    } catch {
      res.statusCode = 500;
      res.end('internal error');
      return;
    }

    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify(summary));
  };
}
