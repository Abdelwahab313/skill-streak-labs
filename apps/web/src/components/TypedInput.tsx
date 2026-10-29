import { useId } from 'react';
import { useT } from '../app/copy';
import type { BlankFill } from './Blank';
import './field.css';
import './typedInput.css';

export interface TypedInputProps {
  text: string;
  checked: boolean;
  onType: (text: string) => void;
  /** `Enter` in the field submits the form; Session maps it to Check (spec FR-004). */
  onSubmit: () => void;
  /** After Check: right (or counted as right) or wrong; colours the field's edge. */
  verdict?: 'pass' | 'fail';
  /** Holds the focused edge, for /kit only. */
  focused?: boolean;
}

/** What the card's blank shows for this answer: filled while typing, then its verdict (FR-033). */
export function blankFill(text: string, checked: boolean, verdict?: 'pass' | 'fail'): BlankFill {
  if (!checked || !verdict) return { text, state: 'filled' };
  return { text, state: verdict === 'pass' ? 'right' : 'wrong' };
}

/**
 * The real answer field of a typed card (014 FR-033): labelled, keyboard and screen-reader
 * native. The blank inside the code or sentence mirrors it and is hidden from assistive tech.
 */
export function TypedInput({ text, checked, onType, onSubmit, verdict, focused }: TypedInputProps) {
  const t = useT();
  const id = useId();
  const state = checked && verdict ? (verdict === 'pass' ? 'right' : 'wrong') : undefined;
  return (
    <form
      className="field typed-input"
      data-state={state}
      data-focused={focused || undefined}
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit();
      }}
    >
      <label htmlFor={id} className="t-label field-label">
        {t('field.answerLabel')}
      </label>
      <input
        id={id}
        data-testid="typed"
        type="text"
        value={text}
        onChange={(e) => onType(e.target.value)}
        readOnly={checked}
        autoComplete="off"
        autoCapitalize="off"
        autoCorrect="off"
        spellCheck={false}
        placeholder={t('field.answerPlaceholder')}
        className="field-input typed-input-field"
      />
    </form>
  );
}
