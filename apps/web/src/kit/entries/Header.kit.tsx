import type { ReactNode } from 'react';
import { AppContext, type AppCtx } from '../../app/context';
import { Avatar } from '../../components/Avatar';
import { BrandMark } from '../../components/BrandMark';
import { Header, HeaderClose } from '../../components/Header';
import { ProgressSegments } from '../../components/ProgressSegments';
import { t } from '../../app/copy';
import type { KitEntry } from '../types';

// Avatar reads only `email` from the app context.
const as = (email: string | null, ui: ReactNode) => <AppContext.Provider value={{ email } as AppCtx}>{ui}</AppContext.Provider>;

export const kit: KitEntry = {
  name: 'Header with avatar',
  states: [
    { label: 'signed out', render: () => as(null, <Header start={<BrandMark />} end={<Avatar />} />) },
    { label: 'signed in', render: () => as('ana@example.com', <Header start={<BrandMark />} end={<Avatar />} />) },
    {
      label: 'in a session',
      render: () =>
        as(
          null,
          <Header
            start={<HeaderClose label={t('action.close')} onClick={() => {}} />}
            center={<ProgressSegments current={3} total={12} />}
            end={<Avatar />}
          />,
        ),
    },
  ],
};
