import type { OutlineLesson } from 'core';
import { useT } from '../app/copy';
import './lessonRow.css';

export interface LessonRowProps {
  lesson: OutlineLesson;
  /** The outline's last row, which the layout reviewer watches for movement. */
  last?: boolean;
}

/** One lesson of a track's outline: plain text, not a control (016 AC-17). */
export function LessonRow({ lesson, last }: LessonRowProps) {
  const t = useT();
  const { level, lesson: n, title, cards, covered, met } = lesson;
  return (
    <li className="lesson-row" data-testid={`lesson-${level}-${n}`} data-anchor={last ? 'outline-end' : undefined}>
      <span className="lesson-title t-option">{title ?? t('map.lessonNo', { level, n })}</span>
      <span className="lesson-figure t-code ink-2">
        {covered > 0 ? (
          <>
            <span aria-hidden="true">{t('map.figure', { met, covered })}</span>
            <span className="visually-hidden">{t('map.levelFigure', { met, covered })}</span>
          </>
        ) : (
          t(cards === 1 ? 'cards.countOne' : 'cards.count', { n: cards })
        )}
      </span>
    </li>
  );
}
