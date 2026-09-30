export interface ButtonProps {
  label: string;
  onClick: () => void;
  /** The screen's one primary action: accent ring and accent label (001 FR-016). */
  primary?: boolean;
  disabled?: boolean;
  /** Full width, centred, the `button` type role; otherwise an in-loop action (`action` role). */
  block?: boolean;
  tone?: 'default' | 'pass' | 'fail';
  testid?: string;
  type?: 'button' | 'submit';
}

// The one button of the app: a hairline ring and a label in the skin's label font (`--font-label`).
// No fill, no shadow; the primary action uses the accent for ring and label; a disabled button keeps
// the hairline and mutes the label (011 FR-010). States are attributes so app.css owns every value.
export function Button({ label, onClick, primary, disabled, block, tone = 'default', testid, type = 'button' }: ButtonProps) {
  return (
    <button
      type={type}
      data-testid={testid}
      className={`btn ring ${block ? 't-button' : 'btn-action'}`}
      data-primary={primary || undefined}
      data-block={block || undefined}
      data-tone={tone === 'default' ? undefined : tone}
      disabled={disabled}
      onClick={onClick}
    >
      {label}
    </button>
  );
}
