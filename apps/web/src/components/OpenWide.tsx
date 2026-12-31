import { useLayoutEffect, useRef } from 'react';
import { useT } from '../app/copy';
import './openWide.css';

export interface OpenWideProps {
  code: string;
  /** The well's label: the language, or the column count for wide output. */
  label: string;
  columns: number;
  onClose: () => void;
  /** Opens in place instead of over the page, for /kit only. */
  contained?: boolean;
}

/** The full-screen code reader (014 FR-036): a modal dialog at the `code-wide` role, both axes scroll. */
export function OpenWide({ code, label, columns, onClose, contained }: OpenWideProps) {
  const t = useT();
  const ref = useRef<HTMLDialogElement>(null);

  // Layout phase: the cleanup must close the dialog while it is still in the page, or focus is not returned.
  useLayoutEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (!contained && typeof dialog.showModal === 'function') dialog.showModal();
    else dialog.setAttribute('open', '');
    return () => {
      if (typeof dialog.close === 'function' && dialog.open) dialog.close();
      // A mouse press in the reader leaves the selection there, and a refocused field then drops keys. Focusing it again takes the selection back.
      const field = document.activeElement;
      if (field instanceof HTMLInputElement) {
        field.blur();
        field.focus({ preventScroll: true });
      }
    };
  }, [contained]);

  return (
    <dialog
      ref={ref}
      className="open-wide"
      data-contained={contained || undefined}
      data-testid="open-wide"
      aria-label={label || t('action.openWide')}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          e.preventDefault();
          onClose();
        }
      }}
    >
      <div className="open-wide-head">
        <button type="button" className="open-wide-close t-button" data-testid="open-wide-close" onClick={onClose}>
          <svg className="code-icon" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
          {t('action.close')}
        </button>
        <span className="t-label open-wide-label">{label}</span>
        <span className="t-label open-wide-columns">{t('card.codeColumns', { n: columns })}</span>
      </div>
      <pre className="open-wide-body t-code-wide" tabIndex={0}>
        <code>{code}</code>
      </pre>
      <p className="open-wide-hint t-caption">{t('card.wideHint')}</p>
    </dialog>
  );
}
