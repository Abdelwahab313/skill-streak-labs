// The home-screen widget record (008 data-model.md): one JSON document the app writes and the
// native widget renders. Outside flows/ because it takes the copy map (011 FR-014).
import { localDay, nextLocalMidnight } from 'core';
import { fill, type CopyMap, type LabelFont } from './copy';
import type { Session } from './ports';

export type WidgetState = 'due' | 'done' | 'nothing' | 'none';

export interface WidgetInput {
  hasTracks: boolean;
  session: Session | null;
  answeredIds: ReadonlySet<string>;
  doneDay: string | null;
  now: Date;
  timeZone: string;
  streak?: number | null;
}

export interface WidgetRecord {
  v: 1;
  local_day: string;
  next_day_at: number;
  written_at: number;
  state: WidgetState;
  remaining: number;
  total: number;
  title: string;
  line: string;
  pending_line: string;
  label_font: LabelFont;
  streak?: number;
  streak_line?: string;
}

/** Skin-free state and counts, in pickDayScreen's order. Throws if the session is not for today. */
export function widgetState(i: WidgetInput): { state: WidgetState; remaining: number; total: number } {
  const none = { state: 'none' as const, remaining: 0, total: 0 };
  if (!i.hasTracks || i.session === null) return none;
  const today = localDay(i.now, i.timeZone);
  if (i.session.localDay !== today) throw new Error(`widget: session ${i.session.localDay} is not today ${today}`);
  const total = i.session.cardIds.length;
  if (total === 0) return { state: 'nothing', remaining: 0, total: 0 };
  if (i.session.doneAt !== null || i.doneDay === i.session.localDay) return { state: 'done', remaining: 0, total };
  const remaining = i.session.cardIds.filter((id) => !i.answeredIds.has(id)).length;
  return { state: 'due', remaining, total };
}

export function widgetRecord(i: WidgetInput, copy: CopyMap, labelFont: LabelFont): WidgetRecord {
  const { state, remaining, total } = widgetState(i);
  const line =
    state === 'due'
      ? fill(copy[remaining === 1 ? 'widget.dueOne' : 'widget.due'], { n: remaining })
      : copy[state === 'done' ? 'widget.done' : state === 'nothing' ? 'widget.nothing' : 'widget.none'];
  const record: WidgetRecord = {
    v: 1,
    local_day: i.session?.localDay ?? localDay(i.now, i.timeZone),
    next_day_at: nextLocalMidnight(i.now, i.timeZone).getTime(),
    written_at: i.now.getTime(),
    state,
    remaining,
    total,
    title: copy['widget.title'],
    line,
    pending_line: copy['widget.pending'],
    label_font: labelFont,
  };
  if (i.streak != null && i.streak >= 1) {
    record.streak = i.streak;
    record.streak_line = fill(copy['widget.streak'], { n: i.streak });
  }
  return record;
}
