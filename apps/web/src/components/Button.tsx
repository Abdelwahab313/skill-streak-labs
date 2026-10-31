import { Spinner } from './Spinner';
import './button.css';

export type ButtonVariant = 'primary' | 'secondary' | 'destructive' | 'quiet';

export interface ButtonProps {
  label: string;
  onClick: () => void;
  /** primary: ink fill, the screen's one main action; secondary: outline; destructive: pen fill; quiet: text only. */
  variant?: ButtonVariant;
  /** `pen` draws a quiet button in pen, for an action that destroys data (Delete account). */
  tone?: 'pen';
  disabled?: boolean;
  /** Shows the ring before the label, sets `aria-busy` and stops clicks until the work ends. */
  busy?: boolean;
  /** Full width of its column. */
  block?: boolean;
  /** Holds the pressed look, for /kit only; a real press uses `:active`. */
  pressed?: boolean;
  testid?: string;
  type?: 'button' | 'submit';
}

export function Button({ label, onClick, variant = 'secondary', tone, disabled, busy, block, pressed, testid, type = 'button' }: ButtonProps) {
  return (
    <button
      type={type}
      data-testid={testid}
      className="btn t-button"
      data-variant={variant}
      data-tone={tone}
      data-block={block || undefined}
      data-pressed={pressed || undefined}
      aria-busy={busy || undefined}
      disabled={disabled || busy}
      onClick={onClick}
    >
      {busy && <Spinner />}
      <span>{label}</span>
    </button>
  );
}
