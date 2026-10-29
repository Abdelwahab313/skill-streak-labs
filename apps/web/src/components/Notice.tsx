import { Button } from './Button';
import './notice.css';

export interface NoticeProps {
  text: string;
  /** A second, quieter line. */
  sub?: string;
  /** `plain` for reload, content pending and offline; `error` for a failed load. */
  tone?: 'plain' | 'error';
  action?: { label: string; onClick: () => void; testid?: string };
  testid?: string;
}

/** One status panel with an optional action. */
export function Notice({ text, sub, tone = 'plain', action, testid }: NoticeProps) {
  return (
    <div role="status" data-testid={testid} className="notice" data-tone={tone}>
      <div className="notice-text">
        <p className="t-body">{text}</p>
        {sub && <p className="t-caption notice-sub">{sub}</p>}
      </div>
      {action && <Button variant="quiet" testid={action.testid} label={action.label} onClick={action.onClick} />}
    </div>
  );
}
