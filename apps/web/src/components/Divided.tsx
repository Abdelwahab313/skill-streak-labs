import type { ReactNode } from 'react';
import './divided.css';

export interface DividedProps {
  children: ReactNode;
  /** The screen's layout class (gap, padding). */
  className?: string;
  /** Draws the hairline; false for the first of a run. */
  rule?: boolean;
  /** Drops the hairline from the layout breakpoint up. */
  phoneOnly?: boolean;
  testid?: string;
}

/** A block with a hairline above it, the divider between a screen's groups. */
export function Divided({ children, className, rule = true, phoneOnly, testid }: DividedProps) {
  return (
    <div
      data-testid={testid}
      className={className ? `divided ${className}` : 'divided'}
      data-rule={rule || undefined}
      data-phone-only={phoneOnly || undefined}
    >
      {children}
    </div>
  );
}
