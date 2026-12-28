import type { OutlineLevel } from 'core';
import { useT } from '../app/copy';
import { LessonRow } from './LessonRow';
import { ProgressLine } from './ProgressLine';
import './levelSection.css';

export interface LevelSectionProps {
  level: OutlineLevel;
  /** The outline's last level. */
  last?: boolean;
}

const domainName = (slug: string) => {
  const words = slug.replace(/-/g, ' ');
  return words.charAt(0).toUpperCase() + words.slice(1);
};

/** One level of a track's outline: its head, its progress and its lessons by domain. */
export function LevelSection({ level: { level, below, covered, met, domains }, last }: LevelSectionProps) {
  const t = useT();
  const lastLesson = last ? domains.at(-1)?.lessons.at(-1) : undefined;
  return (
    <section className="level" data-testid={`level-${level}`}>
      <div className="level-top">
        <div className="level-head">
          <span className={below ? 't-label ink-3' : 't-label'}>{level}</span>
          <h2 className="level-name t-heading">{t(`level.${level}`)}</h2>
          {(below || covered > 0) && (
            <span className="level-figure t-code ink-2">{below ? t('map.belowGoal') : t('map.levelFigure', { met, covered })}</span>
          )}
        </div>
        <div className="level-line">{!below && covered > 0 && <ProgressLine met={met} covered={covered} />}</div>
      </div>
      <div className="level-panel">
        {domains.map(({ domain, lessons }) => (
          <div key={domain} className="level-domain">
            {domain && <h3 className="level-domain-name t-label ink-2">{domainName(domain)}</h3>}
            <ul>
              {lessons.map((l) => (
                <LessonRow key={l.lesson} lesson={l} last={l === lastLesson} />
              ))}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}
