import { Outlet } from 'react-router';
import { useT } from './copy';
import { Avatar } from '../components/Avatar';
import { Notice } from '../components/Notice';
import { VerdictDots } from '../components/VerdictDots';
import { useApp } from './context';

/** The bar every screen shares (FR-003 `<header>`): the session's dots on `/`, the avatar everywhere. */
export function Layout() {
  const { dots, view } = useApp();
  const t = useT();
  return (
    <>
      <header className="bar">
        {dots ? <VerdictDots verdicts={dots.verdicts} current={dots.current} /> : <span />}
        <Avatar />
      </header>
      <Outlet />
      {view.updateRequired && (
        <Notice testid="update-required" tone="amber" text={t('notice.reload')} action={{ label: t('action.reload'), onClick: () => location.reload(), testid: 'reload' }} />
      )}
    </>
  );
}
