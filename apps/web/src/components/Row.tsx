import type { ReactNode } from 'react';
import { useT } from '../app/copy';
import './row.css';

export interface RowProps {
  title: string;
  sub?: string;
  /** A value on the right, such as a time or an email. */
  value?: string;
  /** Shows the forward glyph; set when the row opens another screen. */
  chevron?: boolean;
  /** A leading mark, such as the privacy lock. */
  icon?: ReactNode;
  disabled?: boolean;
  onClick?: () => void;
  testid?: string;
}

/** One line of a RowGroup: a button when it does something, otherwise plain text. */
export function Row({ title, sub, value, chevron, icon, disabled, onClick, testid }: RowProps) {
  const t = useT();
  const body = (
    <>
      {icon && <span className="row-icon">{icon}</span>}
      <span className="row-text">
        <span className="t-row-title">{title}</span>
        {sub && <span className="t-caption ink-2">{sub}</span>}
      </span>
      {value && <span className="row-value t-option ink-2">{value}</span>}
      {chevron && (
        <span className="row-chevron t-heading ink-2" aria-hidden="true">
          {t('glyph.forward')}
        </span>
      )}
    </>
  );
  if (!onClick) {
    return (
      <div className="row" data-testid={testid} data-disabled={disabled || undefined}>
        {body}
      </div>
    );
  }
  return (
    <button type="button" className="row" data-testid={testid} disabled={disabled} onClick={onClick}>
      {body}
    </button>
  );
}

/** The panel rows sit in, with a hairline between rows. */
export function RowGroup({ children, testid }: { children: ReactNode; testid?: string }) {
  return (
    <div className="row-group" data-testid={testid}>
      {children}
    </div>
  );
}
