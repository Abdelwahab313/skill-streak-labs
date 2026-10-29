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
