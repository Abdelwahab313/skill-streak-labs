import { t } from '../../app/copy';
import { CapMessage, TrackPick, TrackRow } from '../../components/TrackRow';
import type { KitEntry } from '../types';

const noop = () => {};

export const kit: KitEntry = {
  name: 'TrackRow',
  states: [
    { label: 'goal Refresh, with Remove', render: () => <TrackRow name="Go" goal="refresh" onGoal={noop} onRemove={noop} /> },
    { label: 'goal Polish, with Remove', render: () => <TrackRow name="Postgres" goal="polish" onGoal={noop} onRemove={noop} /> },
    { label: 'only track, Remove disabled', render: () => <TrackRow name="Go" goal="learn" onGoal={noop} onRemove={noop} lastOne /> },
    { label: 'onboarding, no goal yet', render: () => <TrackRow name="Kubernetes" goal={null} onGoal={noop} /> },
    { label: 'onboarding, goal missing', render: () => <TrackRow name="Postgres" goal={null} onGoal={noop} missing /> },
    { label: 'pick, not picked', render: () => <TrackPick name="Agentic engineering" picked={false} onToggle={noop} /> },
    { label: 'pick, picked', render: () => <TrackPick name="Kubernetes" picked onToggle={noop} /> },
    { label: 'pick, fourth refused', render: () => <TrackPick name="Linux" picked={false} refused onToggle={noop} /> },
    {
      label: 'pick, fourth refused, reduced motion',
      render: () => (
        <div data-reduced-motion>
          <TrackPick name="Linux" picked={false} refused onToggle={noop} />
        </div>
      ),
    },
    { label: 'cap message, onboarding', render: () => <CapMessage text={t('onboarding.cap', { n: 3, track: 'Linux' })} /> },
    { label: 'cap message, tracks', render: () => <CapMessage text={t('tracks.cap', { n: 3, max: 3 })} /> },
  ],
};
