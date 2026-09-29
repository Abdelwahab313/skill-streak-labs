// ClockPort for mobile (011 FR-004). The zone is re-read on every call: the learner may have
// changed it while the app was backgrounded (001 edge case "timezone change").
import type { ClockPort } from 'app';

export const clock: ClockPort = {
  now: () => new Date(),
  timeZone: () => Intl.DateTimeFormat().resolvedOptions().timeZone,
};
