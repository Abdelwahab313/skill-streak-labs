import { useT } from '../app/copy';
import type { Block, Span } from 'core';
import { BLANK_MARKER, withBlanks, type BlankFill } from './Blank';
import { CodeWell, PlainCode } from './CodeWell';
import './blocks.css';

function Spans({ spans, blank }: { spans: Span[]; blank?: BlankFill }) {
  return spans.map((s, i) =>
    'c' in s ? <code key={i}>{blank ? withBlanks(s.c, blank, `c${i}`) : s.c}</code> : blank ? withBlanks(s.t, blank, `t${i}`) : s.t,
  );
}

const hasBlank = (spans: Span[]) => spans.some((s) => BLANK_MARKER.test('c' in s ? s.c : s.t));

export interface BlocksProps {
  blocks: Block[];
  muted?: boolean;
  /** `well` for a card's own code (header, reader, edge fades); `plain` inside a control. */
  code?: 'well' | 'plain';
  /** A typed card's blank, filled in place wherever the marker appears (FR-033). */
  blank?: BlankFill;
  /** `prompt` sets paragraphs in the prompt role: a card's stem (014 FR-020). */
  text?: 'body' | 'prompt';
}

/** Content blocks as DOM: `<p>`, code that never wraps, `<ul>`. */
export function Blocks({ blocks, muted, code = 'plain', blank, text = 'body' }: BlocksProps) {
  const t = useT();
  return (
    <div className="blocks" data-muted={muted || undefined}>
      {blocks.map((block, i) => {
        if ('p' in block) {
          if (blank && hasBlank(block.p)) {
            return (
              <div key={i} className="sentence-well">
                <span className="t-label sentence-well-label">{t('card.sentence')}</span>
                <p className="t-body sentence-well-text">
                  <Spans spans={block.p} blank={blank} />
                </p>
              </div>
            );
          }
          return (
            <p key={i} className={text === 'prompt' ? 't-prompt' : 't-body'}>
              <Spans spans={block.p} />
            </p>
          );
        }
        if ('code' in block) {
          return code === 'well' ? (
            <CodeWell key={i} code={block.code} lang={block.lang} blank={blank} />
          ) : (
            <PlainCode key={i} code={block.code} lang={block.lang} />
          );
        }
        return (
          <ul key={i}>
            {block.ul.map((item, j) => (
              <li key={j} className="t-body">
                <span className="bullet" aria-hidden="true">
                  {t('glyph.bullet')}
                </span>
                <span>
                  <Spans spans={item} />
                </span>
              </li>
            ))}
          </ul>
        );
      })}
    </div>
  );
}
