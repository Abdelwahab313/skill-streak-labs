import { t } from '../app/copy';
import { AgainIcon, CrossIcon, TickIcon } from './verdictIcons';
import './verdict.css';

/** pass: Right; fail: Not quite; overruled: Counted as right; selfFail: an honest "I didn't" (FR-034). */
export type VerdictKind = 'pass' | 'fail' | 'overruled' | 'selfFail';

export interface VerdictProps {
  kind: VerdictKind;
  /** The right option's letter, shown as "Answer B" on options cards. */
  answer?: string;
}

const WORD = { pass: 'verdict.pass', fail: 'verdict.fail', overruled: 'verdict.overruled', selfFail: 'verdict.selfFail' } as const;

/** The verdict line (014 FR-020): icon, the word with its mark, and the answer letter. */
export function Verdict({ kind, answer }: VerdictProps) {
  const graded = kind === 'pass' || kind === 'overruled' ? 'pass' : 'fail';
  return (
    <div className="vd" data-kind={kind}>
      <div className="vd-line">
        <span className="vd-icon">{kind === 'fail' ? <CrossIcon /> : kind === 'selfFail' ? <AgainIcon /> : <TickIcon />}</span>
        <p className="vd-word t-verdict" data-testid="verdict" data-verdict={graded}>
          <span className="vd-text">{t(WORD[kind])}</span>
          {kind === 'fail' && (
            <svg className="vd-squiggle" viewBox="0 0 120 8" preserveAspectRatio="none" aria-hidden="true">
              <path pathLength={1} d="M1 4c3.75-4 7.5-4 11.25 0s7.5 4 11.25 0 7.5-4 11.25 0 7.5 4 11.25 0 7.5-4 11.25 0 7.5 4 11.25 0 7.5-4 11.25 0 7.5 4 11.25 0 7.5-4 11.25 0 7.5 4 11.25 0 7.5-4 11.25 0" />
            </svg>
          )}
        </p>
        {answer && <span className="vd-answer t-code">{t('card.answer', { option: answer })}</span>}
      </div>
      {kind === 'selfFail' && <p className="vd-note t-explain">{t('card.selfFailNote')}</p>}
    </div>
  );
}
