import { useEffect, useId, useLayoutEffect, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { t } from '../app/copy';
import { Button } from './Button';
import { playOut } from './leaving';
import './sheet.css';

export interface SheetProps {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  /** Sits in its parent instead of over the page, for /kit only. */
  contained?: boolean;
  testid?: string;
}

const FIELD = 'textarea, input';
const FOCUSABLE = 'button:not([disabled]), [href], [tabindex]:not([tabindex="-1"])';

/**
 * A modal sheet over a scrim (014 FR-020, FR-037 sheet-in and sheet-out): a bottom sheet on a phone, centred on the web. Escape, the
 * scrim and Close call `onClose`; focus moves in on open and back to where it was on close.
 */
export function Sheet({ open, onClose, title, children, contained, testid }: SheetProps) {
  const titleId = useId();
  const panel = useRef<HTMLDivElement>(null);
  const root = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  close.current = onClose;

  useEffect(() => {
    if (!open) return;
    const before = document.activeElement as HTMLElement | null;
    const first = panel.current?.querySelector<HTMLElement>(FIELD) ?? panel.current?.querySelector<HTMLElement>(FOCUSABLE);
    if (!contained) first?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close.current();
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      if (!contained) before?.focus?.();
    };
  }, [open, contained]);

  // sheet-out: by this cleanup React has taken the sheet out of the page, whole; a copy of it plays the
  // exit while focus is already back and the page answers (FR-037).
  useLayoutEffect(() => {
    const node = root.current;
    if (!open || contained || !node) return;
    const parent = node.parentNode;
    return () => {
      if (parent) playOut(node, parent);
    };
  }, [open, contained]);

  if (!open) return null;
  const sheet = (
    <div ref={root} className="sheet-root" data-contained={contained || undefined}>
      <div className="sheet-scrim" data-testid="sheet-scrim" aria-hidden="true" onClick={onClose} />
      <div ref={panel} role="dialog" aria-modal="true" aria-labelledby={titleId} data-testid={testid} className="sheet">
        <div className="sheet-head">
          <h2 id={titleId} className="t-heading">
            {title}
          </h2>
          <Button variant="quiet" testid="sheet-close" label={t('action.close')} onClick={onClose} />
        </div>
        {children}
      </div>
    </div>
  );
  // Into body: a transformed ancestor (an animating panel) would trap a fixed sheet under the action bar.
  return contained ? sheet : createPortal(sheet, document.body);
}
