import { useCopy } from 'app';

export interface TypedInputProps {
  text: string;
  checked: boolean;
  onType: (text: string) => void;
  /** `Enter` in the field submits the form; Session maps it to Check (spec FR-004). */
  onSubmit: () => void;
}

export function TypedInput({ text, checked, onType, onSubmit }: TypedInputProps) {
  const { t } = useCopy();
  return (
    <form
      className="typed"
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit();
      }}
    >
      <input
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
        aria-label={t('field.answerPlaceholder')}
        className="field ring t-inline-code"
      />
    </form>
  );
}
