// docs/design/states.md § UpdateNotice: the reload notice the layout shows above a day screen.
import { Session } from '../../screens/Session';
import type { KitScreen } from '../types';
import { APPENDIX, CARD, sessionWith } from './fixtures';
import { KitApp } from './harness';

export const screen: KitScreen = {
  name: 'UpdateNotice',
  group: 'day',
  states: [
    {
      label: 'reload',
      render: () => (
        <KitApp bundle={APPENDIX} steps={[{ notice: true }]} screen={<Session bundle={APPENDIX} session={sessionWith(CARD.mcq)} onDone={() => {}} />} />
      ),
    },
  ],
};
