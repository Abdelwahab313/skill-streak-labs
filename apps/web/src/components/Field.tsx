import { useId, type HTMLInputTypeAttribute } from 'react';
import './field.css';

export interface FieldProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  /** Show the label above the input; otherwise it is read by screen readers only. */
  showLabel?: boolean;
  placeholder?: string;
  type?: HTMLInputTypeAttribute;
  autoComplete?: string;
  inputMode?: 'text' | 'email' | 'numeric';
  /** The error line under the input; also marks the input invalid. */
  error?: string;
  disabled?: boolean;
  /** Holds the focused edge, for /kit only. */
  focused?: boolean;
  testid?: string;
  /** Test id on the error line. */
  errorTestid?: string;
}

export function Field({ label, value, onChange, showLabel, placeholder, type = 'text', autoComplete, inputMode, error, disabled, focused, testid, errorTestid }: FieldProps) {
  const id = useId();
  const errorId = `${id}-error`;
  return (
    <div className="field" data-invalid={error ? true : undefined} data-focused={focused || undefined}>
      <label htmlFor={id} className={showLabel ? 't-label field-label' : 'visually-hidden'}>
        {label}
      </label>
      <input
        id={id}
        data-testid={testid}
        className="field-input t-body"
        type={type}
        value={value}
        placeholder={placeholder}
        autoComplete={autoComplete}
        inputMode={inputMode}
        disabled={disabled}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : undefined}
        onChange={(e) => onChange(e.target.value)}
      />
      {error && (
        <p id={errorId} data-testid={errorTestid} className="field-error t-caption">
          <svg className="field-error-icon" viewBox="0 0 16 16" aria-hidden="true">
            <circle cx="8" cy="8" r="6.5" />
            <path d="M8 4.5v4.25M8 11v.5" />
          </svg>
          {error}
        </p>
      )}
    </div>
  );
}
