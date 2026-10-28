import type { Clock, Config, Notification, Provider, Report } from './types.ts';

const notImplemented = () => new Error('not implemented');

export interface SendOptions {
  signal?: AbortSignal;
}

// Implement this class.
export class NotificationService {
  constructor(provider: Provider, clock: Clock, config: Config = {}) {
    void provider; void clock; void config;
  }

  // Stage 1
  registerDevice(userId: string, token: string): void { throw notImplemented(); }
  unregisterDevice(token: string): void { throw notImplemented(); }
  devices(userId: string): string[] { throw notImplemented(); }
  async send(n: Notification, opts: SendOptions = {}): Promise<Report> { throw notImplemented(); }
  async sendToUsers(userIds: string[], n: Notification, opts: SendOptions = {}): Promise<Report> {
    throw notImplemented();
  }

  // Stage 2
  setPreference(userId: string, category: string, enabled: boolean): void { throw notImplemented(); }
  cancel(notificationId: string): void { throw notImplemented(); }
}
