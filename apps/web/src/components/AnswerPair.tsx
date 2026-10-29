import { useT } from '../app/copy';
import './answerPair.css';

/** A typed card's answer next to the accepted one, side by side after Check (014 FR-032). */
export function AnswerPair({ typed, accepted }: { typed: string; accepted: string }) {
  const t = useT();
  return (
    <dl className="answer-pair" data-testid="answer-pair">
      <div className="answer-pair-cell">
        <dt className="t-label answer-pair-label">{t('card.youTyped')}</dt>
        <dd className="answer-pair-value" data-kind="typed">
          {typed}
        </dd>
      </div>
      <div className="answer-pair-cell">
        <dt className="t-label answer-pair-label">{t('card.accepted')}</dt>
        <dd className="answer-pair-value" data-kind="accepted">
          {accepted}
        </dd>
      </div>
    </dl>
  );
}
