import type { ReactNode } from 'react';
import './statusIcon.css';

export type StatusIconName = 'alert' | 'offline' | 'tabs';

const ICONS: Record<StatusIconName, ReactNode> = {
  alert: (
    <>
      <circle cx="12" cy="12" r="8" />
      <path d="M12 8v5M12 15.5v.5" />
    </>
  ),
  offline: <path d="M4 4l16 16M8.5 8.6A5 5 0 0 0 7 18h10.5M12.5 7.1A5 5 0 0 1 17 11a3.5 3.5 0 0 1 2.7 5.6" />,
  tabs: (
    <>
      <rect x="8" y="8" width="11" height="11" rx="2" />
      <path d="M5 15V7a2 2 0 0 1 2-2h8" />
    </>
  ),
};

/** The tile above a status screen's title; `alert` is drawn in pen. */
export function StatusIcon({ icon }: { icon: StatusIconName }) {
  return (
    <span className="status-icon" data-icon={icon} aria-hidden="true">
      <svg viewBox="0 0 24 24">{ICONS[icon]}</svg>
    </span>
  );
}
