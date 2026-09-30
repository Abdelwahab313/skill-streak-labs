export interface NoticeProps {
  text: string;
  /** `amber` for the update-required line (states.md); `muted` for the content and guard lines. */
  tone?: 'muted' | 'amber';
  action?: { label: string; onClick: () => void; testid?: string };
  testid?: string;
}

/** One plain line (spec FR-008), optionally with one action; `.fade` is the only transition allowed. */
export function Notice({ text, tone = 'muted', action, testid }: NoticeProps) {
  return (
    <p role="status" data-testid={testid} className="notice fade t-small" data-tone={tone}>
      {text}
      {action && (
        <>
          {' '}
          <button type="button" className="notice-action" data-testid={action.testid} onClick={action.onClick}>
            {action.label}
          </button>
        </>
      )}
    </p>
  );
}
