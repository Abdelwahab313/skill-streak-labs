import { useEffect, useState } from 'react';
import { t } from '../app/copy';
import { Button } from './Button';
import { Sheet } from './Sheet';
import './reportSheet.css';

export type ReportPhase = 'idle' | 'busy' | 'sent' | 'error';

export interface ReportSheetProps {
  open: boolean;
  onClose: () => void;
  /** Posts the report (card, bundle version and install come from the caller); rejects on failure. */
  onSend: (note: string) => Promise<void>;
  /** A starting note and phase, for /kit only. */
  initial?: { note?: string; phase?: ReportPhase };
  /** Sits in its parent instead of over the page, for /kit only. */
  contained?: boolean;
}

export const REPORT_NOTE_MAX = 1000;

/** Report a problem (014 FR-057): an optional note and Send; busy, then thanks, or an error to retry. */
export function ReportSheet({ open, onClose, onSend, initial, contained }: ReportSheetProps) {
  const [note, setNote] = useState(initial?.note ?? '');
  const [phase, setPhase] = useState<ReportPhase>(initial?.phase ?? 'idle');

  useEffect(() => {
    if (open) return;
    setNote('');
    setPhase('idle');
  }, [open]);

  const send = async () => {
    setPhase('busy');
    try {
      await onSend(note.trim());
      setPhase('sent');
    } catch {
      setPhase('error');
    }
  };

  return (
    <Sheet open={open} onClose={onClose} title={t('report.title')} contained={contained} testid="report-sheet">
      {phase === 'sent' ? (
        <p className="t-body" role="status">
          {t('report.sent')}
        </p>
      ) : (
        <div className="report-form">
          <textarea
            data-testid="report-note"
            className="report-note t-body"
            aria-label={t('report.title')}
            placeholder={t('report.placeholder')}
            maxLength={REPORT_NOTE_MAX}
            rows={4}
            value={note}
            readOnly={phase === 'busy'}
            onChange={(e) => setNote(e.target.value)}
          />
          {phase === 'error' && (
            <p className="report-err t-caption" role="alert">
              {t('report.err')}
            </p>
          )}
          <Button variant="primary" block busy={phase === 'busy'} testid="report-send" label={t('report.send')} onClick={send} />
        </div>
      )}
    </Sheet>
  );
}
