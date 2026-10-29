import { useT } from '../app/copy';
import './brandMark.css';

/** The tally glyph on a highlighter square, then the wordmark; `glyphOnly` drops the word. */
export function BrandMark({ glyphOnly }: { glyphOnly?: boolean }) {
  const t = useT();
  return (
    <span className="brand" role={glyphOnly ? 'img' : undefined} aria-label={glyphOnly ? t('brand.name') : undefined}>
      <svg className="brand-glyph" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M7 6v12M10.5 6v12M14 6v12M17.5 6v12M5 15.5 19.5 8.5" />
      </svg>
      {!glyphOnly && <span className="brand-word">{t('brand.name')}</span>}
    </span>
  );
}
