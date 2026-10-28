export interface User {
  id: string;
  email: string;
  tz: string; // IANA name, e.g. "Asia/Riyadh"
}

export interface ActivityEvent {
  userId: string;
  kind: string;
  at: Date; // stored as timestamptz
}

export class Store {
  private readonly events: ActivityEvent[] = [];

  add(e: ActivityEvent): void {
    this.events.push(e);
  }

  // Mirrors: WHERE user_id = $1 AND at >= $2 AND at < $3 ORDER BY at
  eventsBetween(userId: string, start: Date, end: Date): ActivityEvent[] {
    return this.events
      .filter((e) => e.userId === userId && e.at >= start && e.at < end)
      .sort((a, b) => a.at.getTime() - b.at.getTime());
  }
}

const DAY_MS = 24 * 60 * 60 * 1000;

function localDate(now: Date, timeZone: string): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
}

// Half-open [start, end) range of the previous calendar day in timeZone.
export function yesterdayWindow(now: Date, timeZone: string): { start: Date; end: Date } {
  const end = new Date(localDate(now, timeZone));
  const start = new Date(end.getTime() - DAY_MS);
  return { start, end };
}

export interface Summary {
  userId: string;
  date: string;
  total: number;
  byKind: Record<string, number>;
}

export class SummaryService {
  private readonly store: Store;
  private readonly now: () => Date;

  constructor(store: Store, now: () => Date = () => new Date()) {
    this.store = store;
    this.now = now;
  }

  buildSummary(u: User): Summary {
    let window: { start: Date; end: Date };
    try {
      window = yesterdayWindow(this.now(), u.tz);
    } catch (err) {
      throw new Error(`user ${u.id}: invalid tz ${JSON.stringify(u.tz)}`, { cause: err });
    }
    const events = this.store.eventsBetween(u.id, window.start, window.end);
    const byKind: Record<string, number> = {};
    for (const e of events) byKind[e.kind] = (byKind[e.kind] ?? 0) + 1;
    return {
      userId: u.id,
      date: window.start.toISOString().slice(0, 10),
      total: events.length,
      byKind,
    };
  }

  // Triggered by cron at 02:00 UTC for every user.
  async runDaily(users: readonly User[], send: (u: User, s: Summary) => Promise<void>): Promise<Error[]> {
    const errors: Error[] = [];
    for (const u of users) {
      try {
        await send(u, this.buildSummary(u));
      } catch (err) {
        errors.push(err instanceof Error ? err : new Error(String(err)));
      }
    }
    return errors;
  }
}
