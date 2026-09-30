import { useCopy } from 'app';
import type { Block, Span } from 'core';

function Spans({ spans }: { spans: Span[] }) {
  return spans.map((s, i) => ('c' in s ? <code key={i}>{s.c}</code> : s.t));
}

/** Content blocks as DOM: `<p>`, `<pre><code>` (horizontal overflow, never wrapped), `<ul>`. */
export function Blocks({ blocks, muted }: { blocks: Block[]; muted?: boolean }) {
  const { t } = useCopy();
  return (
    <div className="blocks" data-muted={muted || undefined}>
      {blocks.map((block, i) => {
        if ('p' in block) {
          return (
            <p key={i} className="t-body">
              <Spans spans={block.p} />
            </p>
          );
        }
        if ('code' in block) {
          return (
            <pre key={i} className="ring code-block" data-lang={block.lang}>
              <code className="t-code">{block.code}</code>
            </pre>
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
