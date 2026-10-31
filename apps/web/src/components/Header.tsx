import type { ReactNode } from 'react';
import './header.css';

export interface HeaderProps {
  /** Leading slot: the brand mark, a back or close button. */
  start?: ReactNode;
  /** Middle slot: the session's progress segments. */
  center?: ReactNode;
  /** Trailing slot: the avatar or the progress count. */
  end?: ReactNode;
}

/** The bar on top of every screen; same height on every screen so nothing below it moves. */
export function Header({ start, center, end }: HeaderProps) {
  return (
    <header className="header">
      <div className="header-start">{start}</div>
      {center && <div className="header-center">{center}</div>}
      <div className="header-end">{end}</div>
    </header>
  );
}

export interface HeaderCloseProps {
  label: string;
  onClick: () => void;
  testid?: string;
}

/** The ✕ in the leading slot while a session is on screen (014 FR-041): leaving keeps every answer. */
export function HeaderClose({ label, onClick, testid }: HeaderCloseProps) {
  return (
    <button type="button" className="header-close" aria-label={label} data-testid={testid} onClick={onClick}>
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M6 6l12 12M18 6L6 18" />
      </svg>
    </button>
  );
}
