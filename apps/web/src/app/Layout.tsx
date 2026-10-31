import { Outlet, useMatches, useNavigate } from 'react-router';
import { useT } from './copy';
import { Avatar } from '../components/Avatar';
import { BrandMark } from '../components/BrandMark';
import { Header, HeaderClose } from '../components/Header';
import { Notice } from '../components/Notice';
import { ProgressSegments } from '../components/ProgressSegments';
import { useApp } from './context';

/** A route's content column (FR-028): the card column unless the route says `form`. */
export interface RouteHandle {
  column?: 'card' | 'form';
}

/** The header every screen shares and the column its content sits in (FR-022, FR-028). */
export function Layout() {
  const { dots, view } = useApp();
  const t = useT();
  const navigate = useNavigate();
  const handle = useMatches().at(-1)?.handle as RouteHandle | undefined;
  return (
    <>
      <div data-anchor="header">
        <Header
          start={
            // Every answer is stored on Check, so closing only leaves; `/` resumes at the first unanswered card.
            dots ? <HeaderClose testid="session-close" label={t('action.close')} onClick={() => navigate('/profile')} /> : <BrandMark />
          }
          center={dots ? <ProgressSegments testid="progress" current={dots.current + 1} total={dots.verdicts.length} /> : undefined}
          end={<Avatar />}
        />
      </div>
      <div data-layout="column" data-column={handle?.column ?? 'card'}>
        <Outlet />
      </div>
      {view.updateRequired && (
        <Notice testid="update-required" text={t('notice.reload')} action={{ label: t('action.reload'), onClick: () => location.reload(), testid: 'reload' }} />
      )}
    </>
  );
}
