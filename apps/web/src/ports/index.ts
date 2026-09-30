// The web's Ports (packages/app/src/ports.ts), composed once after the store is open.
import type { Ports } from 'app';
import { storage } from '../storage/db';
import { createAnalytics } from './analytics';
import { createAuth } from './auth';
import { clock } from './clock';
import { lifecycle } from './lifecycle';
import { createNetwork } from './network';

export function createPorts(): Ports {
  const auth = createAuth(storage);
  const analytics = createAnalytics(storage);
  return {
    storage,
    auth,
    network: createNetwork({ auth, captureDayDone: (day) => analytics.captureDayDone(day) }),
    lifecycle,
    clock,
    analytics,
    log: (name, value) => {
      console.log(name, value);
      performance.mark(name);
    },
  };
}
