import { useEffect, useRef, useState } from 'react';
import { useT } from '../app/copy';
import { withBlanks, type BlankFill } from './Blank';
import { OpenWide } from './OpenWide';
import './codeWell.css';

export interface CodeWellProps {
  code: string;
  lang: string;
  /** Fills the card's blank in place as the learner types (FR-033). */
  blank?: BlankFill;
}

/** The longest line, in characters: the width the well needs without wrapping. */
export const columnsOf = (code: string) => Math.max(0, ...code.split('\n').map((line) => [...line.replace(/\t/g, '    ')].length));

/**
 * A code block that never wraps (014 FR-036): it scrolls sideways, fades the edge that has more,
 * labels wide output with its column count, and opens full screen in `OpenWide`.
 * Two sentinels at the track's edges drive the fades through an IntersectionObserver.
 */
export function CodeWell({ code, lang, blank }: CodeWellProps) {
  const t = useT();
  const scroller = useRef<HTMLDivElement>(null);
  const start = useRef<HTMLSpanElement>(null);
  const end = useRef<HTMLSpanElement>(null);
  const [edges, setEdges] = useState({ start: true, end: true });
  const [wide, setWide] = useState(false);
  const columns = columnsOf(code);

  useEffect(() => {
    const root = scroller.current;
    if (!root || !start.current || !end.current || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      (entries) => {
        setEdges((prev) => {
          const next = { ...prev };
          for (const entry of entries) next[entry.target === start.current ? 'start' : 'end'] = entry.isIntersecting;
          return next.start === prev.start && next.end === prev.end ? prev : next;
        });
      },
      { root, threshold: 1 },
    );
    observer.observe(start.current);
    observer.observe(end.current);
    return () => observer.disconnect();
  }, []);

  const overflow = !edges.start || !edges.end;
  const label = overflow && lang === '' ? t('card.codeColumns', { n: columns }) : lang;

  return (
    <div className="code-well" data-testid="code-well" data-overflow={overflow || undefined}>
      <div className="code-well-head">
        <span className="t-label code-well-label" data-testid="code-well-label">
          {label}
        </span>
        <button
          type="button"
          className="code-well-open t-caption"
          data-testid="open-wide-button"
          // A mouse press leaves focus where it was, so after the reader closes Enter still means Check or Next.
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => setWide(true)}
        >
          <svg className="code-icon" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5" />
          </svg>
          {t('action.openWide')}
        </button>
      </div>
      <div className="code-well-body" data-fade-start={!edges.start || undefined} data-fade-end={!edges.end || undefined}>
        <div ref={scroller} className="code-well-scroll" tabIndex={0} data-lang={lang}>
          <div className="code-well-track">
            <span ref={start} className="code-well-sentinel" data-edge="start" />
            <pre className="t-code">
              <code>{blank ? withBlanks(code, blank, 'code') : code}</code>
            </pre>
            <span ref={end} className="code-well-sentinel" data-edge="end" />
          </div>
        </div>
      </div>
      {wide && <OpenWide code={code} label={lang} columns={columns} onClose={() => setWide(false)} />}
    </div>
  );
}

/** A code block inside a control (an option, a step): no header, no reader, still never wraps. */
export function PlainCode({ code, lang }: { code: string; lang: string }) {
  return (
    <pre className="code-plain t-code" data-lang={lang}>
      <code>{code}</code>
    </pre>
  );
}
