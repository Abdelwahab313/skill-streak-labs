// docs/design/states.md § NothingDue: today built with no card due.
import { NothingDue } from '../../screens/Done';
import type { KitScreen } from '../types';
import { APPENDIX } from './fixtures';
import { KIT_DAY, KitApp, makePorts } from './harness';

export const screen: KitScreen = {
  name: 'NothingDue',
  group: 'day',
  states: [
    {
      label: 'nothing due',
      render: () => {
        const ports = makePorts();
        for (const d of ['2026-09-24', '2026-09-25', '2026-09-26'])
          ports.storage.sessions.set(d, { localDay: d, cardIds: ['x'], createdAt: 0, doneAt: 1, timeZone: 'Europe/Berlin' });
        ports.storage.sessions.set(KIT_DAY, { localDay: KIT_DAY, cardIds: [], createdAt: 0, doneAt: null, timeZone: 'Europe/Berlin' });
        return <KitApp bundle={APPENDIX} ports={ports} screen={<NothingDue localDay={KIT_DAY} timeZone="Europe/Berlin" />} />;
      },
    },
  ],
};
