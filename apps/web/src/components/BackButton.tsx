import { useT } from '../app/copy';
import './backButton.css';

/** The back glyph at the top of a screen that has no header action. */
export function BackButton({ onClick, testid }: { onClick: () => void; testid?: string }) {
  const t = useT();
  return (
    <button type="button" data-testid={testid} className="back-button t-heading" aria-label={t('action.back')} onClick={onClick}>
      {t('glyph.back')}
    </button>
  );
}
