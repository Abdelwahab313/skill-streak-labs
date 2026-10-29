import './segmentedControl.css';

export interface Segment<V extends string> {
  value: V;
  label: string;
}

export interface SegmentedControlProps<V extends string> {
  /** Names the group for screen readers. */
  label: string;
  options: readonly Segment<V>[];
  value: V;
  onChange: (value: V) => void;
  testid?: string;
}

/** A row of mutually exclusive choices (Appearance: System, Dark, Light). */
export function SegmentedControl<V extends string>({ label, options, value, onChange, testid }: SegmentedControlProps<V>) {
  return (
    <div className="segmented" role="radiogroup" aria-label={label} data-testid={testid}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={o.value === value}
          data-testid={testid ? `${testid}-${o.value}` : undefined}
          className="segment t-option"
          onClick={() => onChange(o.value)}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
