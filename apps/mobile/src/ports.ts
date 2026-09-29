// The mobile implementation of the app package's ports (011 FR-004, FR-018). Each existing
// module already has the port's shape; this file only asserts it by type and adds the two
// facts the flows cannot know: which sign-in methods this platform offers, and where logs go.
import { Platform } from 'react-native';
import type { AnalyticsPort, AuthPort, NetworkPort, Ports, StoragePort } from 'app';
import * as analytics from './analytics';
import * as auth from './auth';
import { clock } from './clock';
import * as db from './db';
import { lifecycle } from './lifecycle';
import * as sync from './sync';

const storage: StoragePort = db;

// Apple guideline 4.8: Sign in with Apple is offered on iOS; it does not exist on Android.
const authPort: AuthPort = {
  ...auth,
  methods: Platform.OS === 'ios' ? ['apple', 'google', 'email'] : ['google', 'email'],
};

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
