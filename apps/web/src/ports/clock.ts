// ClockPort on the web (spec FR-019), as apps/mobile/src/clock.ts: the zone is re-read on every
// call because the learner may have changed it while the tab was in the background.
import type { ClockPort } from 'app';

export const clock: ClockPort = {
  now: () => new Date(),
  timeZone: () => Intl.DateTimeFormat().resolvedOptions().timeZone,
};
