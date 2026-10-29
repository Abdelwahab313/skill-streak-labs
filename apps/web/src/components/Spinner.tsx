import './spinner.css';

/**
 * The busy ring. With a `label` it announces itself as a status line; without one it is decoration
 * inside a busy Button, which carries `aria-busy`. Under reduced motion the ring stands still.
 */
export function Spinner({ label, testid }: { label?: string; testid?: string }) {
  if (!label) return <span className="spinner" aria-hidden="true" />;
  return (
    <span className="spinner-line t-caption" role="status" data-testid={testid}>
      <span className="spinner" aria-hidden="true" />
      {label}
    </span>
  );
}
