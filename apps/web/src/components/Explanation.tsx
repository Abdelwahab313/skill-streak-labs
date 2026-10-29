import { useId, useLayoutEffect, useRef, useState } from 'react';
import type { Block, Card } from 'core';
import { t } from '../app/copy';
import { Blocks } from './Blocks';
import { ReportSheet } from './ReportSheet';
import { FlagIcon } from './verdictIcons';
import { whyNotFor } from './whyNot';
import './explanation.css';

export interface ExplanationProps {
  card: Card;
  /** The learner's option on an options card; a wrong pick puts its "Why not" first (FR-030). */
  pick?: string | null;
  /** Start open, for /kit and for screens that restore it. */
  defaultOpen?: boolean;
  /** Sends a problem report for this card; without it the footer shows no Report a problem. */
  onSendReport?: (note: string) => Promise<void>;
}

/** True while the clamped Why hides text; re-measured when its box resizes. */
function useClipped(open: boolean) {
  const ref = useRef<HTMLDivElement>(null);
  const [clipped, setClipped] = useState(false);
  useLayoutEffect(() => {
    const box = ref.current?.firstElementChild;
    if (open || !box) return;
    const measure = () => setClipped(box.scrollHeight > box.clientHeight + 1);
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(measure);
    ro.observe(box);
    return () => ro.disconnect();
  }, [open]);
  return { ref, clipped };
}

function Section({ title, blocks }: { title: string; blocks?: Block[] }) {
  if (!blocks || blocks.length === 0) return null;
  return (
    <section className="expl-section">
      <h2 className="t-label expl-title">{title}</h2>
      <Blocks blocks={blocks} />
    </section>
  );
}

/**
 * The explanation inside the verdict block (014 FR-030, FR-031): a wrong pick's "Why not" first, Why
 * clamped to three lines, and Full explanation for the rest; the open view ends with the footer.
 */
export function Explanation({ card, pick, defaultOpen = false, onSendReport }: ExplanationProps) {
  const [open, setOpen] = useState(defaultOpen);
  const [reporting, setReporting] = useState(false);
  const moreId = useId();
  const split = whyNotFor(card, card.input === 'options' ? pick : null);
  const handle = card.handle ?? [];
  const deeper = card.deeper ?? [];
  const why = useClipped(open);
  const extra = split.items.length > 0 || split.rest.length > 0 || handle.length > 0 || deeper.length > 0;
  const hasMore = extra || why.clipped || open;

  return (
    <div className="expl t-explain">
      {!open && split.mine && (
        <section className="expl-mine">
          <h2 className="t-label expl-mine-title">{t('section.whyNotMine', { option: split.mine.letter })}</h2>
          <Blocks blocks={[{ p: split.mine.spans }]} />
        </section>
      )}
      <section className="expl-section">
        <h2 className="t-label expl-title">{t('section.why')}</h2>
        <div ref={why.ref} className="expl-why" data-testid="explain-why" data-clamped={!open || undefined}>
          <Blocks blocks={card.why} />
        </div>
      </section>
      {open && (
        <div id={moreId} className="expl-more">
          {split.items.length > 0 ? (
            <section className="expl-section">
              <h2 className="t-label expl-title">{t('section.whyNot')}</h2>
              <ul className="expl-items">
                {split.items.map((item) => {
                  const mine = item.letter === split.mine?.letter;
                  return (
                    <li key={item.letter} className="expl-item" data-letter={item.letter} data-pick={mine || undefined}>
                      <span className="expl-badge t-label">{item.letter}</span>
                      <div className="expl-item-body">
                        <Blocks blocks={[{ p: item.spans }]} />
                        {mine && <span className="expl-pick t-label">{t('card.yourPick')}</span>}
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>
          ) : (
            <Section title={t('section.whyNot')} blocks={split.rest} />
          )}
          <Section title={t('section.handle')} blocks={handle} />
          <Section title={t(card.deeperKind === 'probe' ? 'section.probe' : 'section.deeper')} blocks={deeper} />
        </div>
      )}
      {hasMore && (
        <button
          type="button"
          className="expl-toggle t-button"
          data-testid="explain-toggle"
          aria-expanded={open}
          aria-controls={open ? moreId : undefined}
          onClick={() => setOpen(!open)}
        >
          <span>{t(open ? 'action.lessExplain' : 'action.moreExplain')}</span>
          <span aria-hidden="true">{t(open ? 'glyph.collapse' : 'glyph.add')}</span>
        </button>
      )}
      {open && (
        <div className="expl-foot">
          <p className="t-caption expl-human">{t('card.human')}</p>
          {onSendReport && (
            <button type="button" className="expl-report t-caption" data-testid="report" onClick={() => setReporting(true)}>
              <FlagIcon />
              <span>{t('action.report')}</span>
            </button>
          )}
        </div>
      )}
      {onSendReport && <ReportSheet open={reporting} onClose={() => setReporting(false)} onSend={onSendReport} />}
    </div>
  );
}
