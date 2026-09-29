// The mobile implementation of the app package's ports (011 FR-004, FR-018). Each existing
// module already has the port's shape; this file only asserts it by type and adds the two
// fact the flows cannot know: where measurement logs go.
import type { AnalyticsPort, AuthPort, NetworkPort, Ports, StoragePort } from 'app';
import * as analytics from './analytics';
import * as auth from './auth';
import { clock } from './clock';
import * as db from './db';
import { lifecycle } from './lifecycle';
import * as sync from './sync';

const storage: StoragePort = db;
const authPort: AuthPort = auth;
const network: NetworkPort = sync;
const analyticsPort: AnalyticsPort = analytics;

export const ports: Ports = {
  storage,
  auth: authPort,
  network,
  lifecycle,
  clock,
  analytics: analyticsPort,
  // 001 SC-003 `verdict_ms` and 002 SC-001 `first_card_ms` are read from `adb logcat`.
  log: (name, value) => console.log(name, value),
};
