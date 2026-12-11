// Hand-written from apps/web/src/components/*.tsx at main@16fc8d5: same class names, data attributes and states,
// with the copy passed in as props instead of read from docs/design/copy/en.json.
const React = window.React;

export const cx = (...a) => a.filter(Boolean).join(' ');
const LINE = { fill: 'none', stroke: 'currentColor', strokeWidth: 2.4, strokeLinecap: 'round', strokeLinejoin: 'round' };
export const TickIcon = () => <svg viewBox="0 0 24 24" aria-hidden="true" {...LINE}><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>;
export const CrossIcon = () => <svg viewBox="0 0 24 24" aria-hidden="true" {...LINE}><path d="M7 7l10 10M17 7L7 17" /></svg>;
export const AgainIcon = () => <svg viewBox="0 0 24 24" aria-hidden="true" {...LINE}><path d="M18.5 12a6.5 6.5 0 1 1-2-4.7" /><path d="M17 3.5v4h-4" /></svg>;

export function BrandMark({ glyphOnly, name = 'SkillStreak' }) {
  return (
    <span className="brand" role={glyphOnly ? 'img' : undefined} aria-label={glyphOnly ? name : undefined}>
      <svg className="brand-glyph" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 6v12M10.5 6v12M14 6v12M17.5 6v12M5 15.5 19.5 8.5" /></svg>
      {!glyphOnly && <span className="brand-word">{name}</span>}
    </span>
  );
}

export function Spinner({ label }) {
  if (!label) return <span className="spinner" aria-hidden="true" />;
  return <span className="spinner-line t-caption" role="status"><span className="spinner" aria-hidden="true" />{label}</span>;
}

export function Button({ label, children, onClick, variant = 'secondary', tone, disabled, busy, block, pressed, kbd, type = 'button', ...rest }) {
  return (
    <button type={type} className="btn t-button" data-variant={variant} data-tone={tone} data-block={block || undefined}
      data-pressed={pressed || undefined} aria-busy={busy || undefined} disabled={disabled || busy} onClick={onClick} {...rest}>
      {busy && <Spinner />}
      <span>{label ?? children}</span>
      {kbd && <kbd className="kbd t-label" aria-hidden="true">{kbd}</kbd>}
    </button>
  );
}

// states: idle, selected (before Check); correct, wrong, dimmed (after); missed is new: a right option the learner left unpicked on a pick-several card.
export function Option({ letter, children, state = 'idle', picked, multi, tag, onSelect, pressed }) {
  const checked = state === 'correct' || state === 'wrong' || state === 'dimmed' || state === 'missed';
  const auto = state === 'correct' ? (picked ? 'Your pick · Answer' : 'Answer') : state === 'wrong' ? 'Your pick' : state === 'missed' ? 'Also right, not picked' : null;
  const label = tag ?? auto;
  return (
    <button type="button" role={multi ? 'checkbox' : 'radio'} aria-checked={!!picked} data-state={state} data-multi={multi || undefined}
      data-pressed={pressed || undefined} className="opt" disabled={checked} onClick={onSelect}>
      <span className="opt-badge t-label" aria-hidden={state === 'correct' || state === 'wrong' || undefined}>
        {state === 'correct' ? <TickIcon /> : state === 'wrong' ? <CrossIcon /> : letter}
      </span>
      {(state === 'correct' || state === 'wrong') && <span className="visually-hidden">{letter}</span>}
      <span className="opt-body t-option">
        <span className="blocks"><span>{children}</span></span>
        {label && <span className="opt-tag t-label">{label}</span>}
      </span>
    </button>
  );
}

// options: [{ letter, body, right }]. value: a letter, or an array of letters when multi. checked: Check was pressed.
// The badge letter, or the row's number as in the web client today, picks that row while the list or anything in it has focus.
export function OptionList({ options = [], value, onChange, multi, checked, label = 'Options' }) {
  const picked = l => multi ? (value || []).includes(l) : value === l;
  const pick = l => { if (checked || !onChange) return; onChange(multi ? (picked(l) ? value.filter(x => x !== l) : [...(value || []), l]) : l); };
  const stateOf = o => {
    const p = picked(o.letter);
    if (!checked) return p ? 'selected' : 'idle';
    if (o.right) return p || !multi ? 'correct' : 'missed';
    return p ? 'wrong' : 'dimmed';
  };
  const onKey = e => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const o = options.find(x => x.letter.toLowerCase() === e.key.toLowerCase()) || (/^[1-9]$/.test(e.key) ? options[+e.key - 1] : undefined);
    if (o) { e.preventDefault(); pick(o.letter); }
  };
  return (
    <div className="opt-group">
      {multi && <p className="opt-hint t-caption"><span>Pick every one that applies</span><span className="t-label">{(value || []).length} picked</span></p>}
      <div className="opt-list" role={multi ? 'group' : 'radiogroup'} aria-label={label} onKeyDown={onKey}>
        {options.map(o => <Option key={o.letter} letter={o.letter} multi={multi} picked={picked(o.letter)} state={stateOf(o)} onSelect={() => pick(o.letter)}>{o.body}</Option>)}
      </div>
    </div>
  );
}

const WORD = { pass: 'Right', fail: 'Not quite', overruled: 'Counted as right', selfFail: 'Coming back sooner', partial: 'Partly right' };
// partial and earned are new. partial is drawn in ink: it is neither earned nor a miss.
export function Verdict({ kind = 'pass', word, answer, earned, note }) {
  return (
    <div className="vd" data-kind={kind}>
      <div className="vd-line">
        <span className="vd-icon">{kind === 'fail' ? <CrossIcon /> : kind === 'selfFail' || kind === 'partial' ? <AgainIcon /> : <TickIcon />}</span>
        <p className="vd-word t-verdict">
          <span className="vd-text">{word ?? WORD[kind]}</span>
          {kind === 'fail' && (
            <svg className="vd-squiggle" viewBox="0 0 120 8" preserveAspectRatio="none" aria-hidden="true">
              <path pathLength={1} d="M1 4c3.75-4 7.5-4 11.25 0s7.5 4 11.25 0 7.5-4 11.25 0 7.5 4 11.25 0 7.5-4 11.25 0 7.5 4 11.25 0 7.5-4 11.25 0 7.5 4 11.25 0 7.5-4 11.25 0 7.5 4 11.25 0 7.5-4 11.25 0" />
            </svg>
          )}
        </p>
        {(answer || earned != null) && (
          <span className="vd-answer t-code">
            {answer && <span>Answer {answer}</span>}
            {earned != null && <span className="vd-earned">+{earned} XP</span>}
          </span>
        )}
      </div>
      {note && <p className="vd-note t-explain">{note}</p>}
    </div>
  );
}

const CELL = { done: 'Done', freeze: 'Covered by a freeze', missed: 'Missed', empty: 'Nothing was due', today: 'Today, not done yet', future: 'Coming up', none: 'Before you started' };
export function WeekCell({ cell = 'future', seal }) {
  return (
    <span role="img" aria-label={CELL[cell]} data-cell={cell} className={seal ? 'week-cell anim-seal' : 'week-cell'}>
      {cell === 'done' && <svg className={seal ? 'week-mark anim-tick' : 'week-mark'} viewBox="0 0 20 20" aria-hidden="true"><path d="M5 10.5l3.2 3.2L15 7" pathLength={1} /></svg>}
      {cell === 'missed' && <svg className="week-mark" viewBox="0 0 20 20" aria-hidden="true"><path d="M5 12l10-3" /></svg>}
      {cell === 'empty' && <svg className="week-mark" viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="1.5" /></svg>}
    </span>
  );
}
const WEEKDAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
export function WeekRow({ week = [], sealAt }) {
  return (
    <ol className="week-row" aria-label="This week">
      {week.map((cell, i) => (
        <li key={i} className="week-day"><span className="t-label ink-2" aria-hidden="true">{WEEKDAYS[i]}</span><WeekCell cell={cell} seal={sealAt === i} /></li>
      ))}
    </ol>
  );
}

export function ProgressSegments({ current = 1, total = 12 }) {
  const label = `${current} / ${total}`;
  return (
    <div className="progress">
      <div className="progress-track" role="progressbar" aria-valuemin={1} aria-valuemax={total} aria-valuenow={current} aria-valuetext={label}>
        {Array.from({ length: total }, (_, i) => <span key={i} className="progress-segment" data-state={i + 1 < current ? 'done' : i + 1 === current ? 'current' : undefined} />)}
      </div>
      <span className="progress-count t-label" aria-hidden="true">{label}</span>
    </div>
  );
}

function useEdgeFades() {
  const ref = React.useRef(null);
  const [fade, setFade] = React.useState({ start: false, end: false });
  const measure = React.useCallback(() => {
    const el = ref.current; if (!el) return;
    const start = el.scrollLeft > 1, end = el.scrollLeft + el.clientWidth < el.scrollWidth - 1;
    setFade(f => (f.start === start && f.end === end ? f : { start, end }));
  }, []);
  React.useEffect(() => { measure(); window.addEventListener('resize', measure); return () => window.removeEventListener('resize', measure); }, [measure]);
  return [ref, fade, measure];
}

// numbered and marks are new: line numbers in ink-3, and a highlighter wash on the lines a prompt or option points at.
// The typed-answer blank inside code or a sentence: empty, filled as the learner types, then right or wrong.
export function Blank({ marker = '____', fill }) {
  const text = fill?.text ?? '';
  const state = text === '' && (!fill || fill.state === 'filled') ? 'empty' : (fill?.state ?? 'empty');
  return <span className="blank" data-state={state} aria-hidden="true">{state === 'empty' ? marker : text}</span>;
}
export function withBlanks(text, fill, key = 'b') {
  const parts = String(text).split(/(_{4,})/);
  if (parts.length === 1) return text;
  return parts.map((part, i) => (i % 2 === 1 ? <Blank key={`${key}-${i}`} marker={part} fill={fill} /> : part));
}

export function CodeWell({ label, code = '', numbered, marks = [], action, fill }) {
  const [ref, fade, measure] = useEdgeFades();
  const lines = code.replace(/\n$/, '').split('\n');
  return (
    <div className="code-well" data-numbered={numbered || undefined}>
      {(label || action) && <div className="code-well-head"><span className="code-well-label t-label">{label}</span>{action}</div>}
      <div className="code-well-body" data-fade-start={fade.start || undefined} data-fade-end={fade.end || undefined}>
        <div className="code-well-scroll" ref={ref} onScroll={measure} tabIndex={0} role="region" aria-label={label || 'Code'}>
          <div className="code-well-track">
            <pre className="t-code">
              {numbered || marks.length
                ? lines.map((l, i) => <span key={i} className="code-line" data-mark={marks.includes(i + 1) || undefined}>{numbered && <span className="code-no" aria-hidden="true">{i + 1}</span>}{withBlanks(l || ' ', fill, i)}{'\n'}</span>)
                : withBlanks(code, fill)}
            </pre>
          </div>
        </div>
      </div>
    </div>
  );
}

export function StreakNumber({ days = 0, highlight = true, seal, unit }) {
  return (
    <p className="streak-number">
      <span className={cx('t-display streak-figure', seal && highlight && 'anim-seal')} data-highlight={highlight || undefined}>{days}</span>
      <span className="t-body ink-2">{unit ?? (days === 1 ? 'day in a row' : 'days in a row')}</span>
    </p>
  );
}

export function SegmentedControl({ label, options = [], value, onChange }) {
  return (
    <div className="segmented" role="radiogroup" aria-label={label}>
      {options.map(o => <button key={o.value} type="button" role="radio" aria-checked={o.value === value} className="segment t-option" onClick={() => onChange && onChange(o.value)}>{o.label}</button>)}
    </div>
  );
}

export function Field({ label, error, hint, id, focused, ...rest }) {
  const auto = React.useId(); const fid = id || auto;
  return (
    <div className="field" data-invalid={error ? true : undefined} data-focused={focused || undefined}>
      {label && <label className="field-label t-caption" htmlFor={fid}>{label}</label>}
      <input id={fid} className="field-input t-body" aria-invalid={error ? true : undefined} aria-describedby={error || hint ? fid + '-msg' : undefined} {...rest} />
      {error ? (
        <p id={fid + '-msg'} className="field-error t-caption"><svg className="field-error-icon" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6.5" /><path d="M8 4.5v4M8 11v.5" /></svg>{error}</p>
      ) : hint ? <p id={fid + '-msg'} className="t-caption ink-2">{hint}</p> : null}
    </div>
  );
}

export function Row({ title, sub, value, chevron, icon, disabled, onClick }) {
  const body = (
    <>
      {icon && <span className="row-icon">{icon}</span>}
      <span className="row-text"><span className="t-row-title">{title}</span>{sub && <span className="t-caption ink-2">{sub}</span>}</span>
      {value && <span className="row-value t-option ink-2">{value}</span>}
      {chevron && <span className="row-chevron t-heading ink-2" aria-hidden="true">›</span>}
    </>
  );
  if (!onClick) return <div className="row" data-disabled={disabled || undefined}>{body}</div>;
  return <button type="button" className="row" disabled={disabled} onClick={onClick}>{body}</button>;
}
export function RowGroup({ children }) { return <div className="row-group">{children}</div>; }

export function CardMeta({ track, format, isNew, level }) {
  return (
    <ul className="card-meta t-label">
      <li className="card-meta-track">{track}</li>
      <li className="card-meta-kind"><span>{format}</span><span>{isNew ? 'New' : 'Review'}</span></li>
      {level && <li className="card-meta-level"><span className="tag t-label" data-tone="quiet">{level}</span></li>}
    </ul>
  );
}

export function Notice({ text, sub, tone = 'plain', action }) {
  return (
    <div role="status" className="notice" data-tone={tone}>
      <div className="notice-text"><p className="t-body">{text}</p>{sub && <p className="t-caption notice-sub">{sub}</p>}</div>
      {action && <Button variant="quiet" label={action.label} onClick={action.onClick} />}
    </div>
  );
}

const GOALS = [['learn', 'Learn', 'New to me'], ['refresh', 'Refresh', 'Knew it, it faded'], ['polish', 'Polish', 'Use it daily']];
export function GoalChoice({ value, onChange, label = 'Goal' }) {
  return (
    <div role="radiogroup" aria-label={label} className="goal-choice">
      {GOALS.map(([goal, name, meaning]) => (
        <button key={goal} type="button" role="radio" aria-checked={value === goal} className="goal-option" onClick={() => onChange && onChange(goal)}>
          <span className="t-button">{name}</span><span className="t-caption goal-meaning">{meaning}</span>
        </button>
      ))}
    </div>
  );
}

const STATUS = {
  alert: <><circle cx="12" cy="12" r="8" /><path d="M12 8v5M12 15.5v.5" /></>,
  offline: <path d="M4 4l16 16M8.5 8.6A5 5 0 0 0 7 18h10.5M12.5 7.1A5 5 0 0 1 17 11a3.5 3.5 0 0 1 2.7 5.6" />,
  tabs: <><rect x="8" y="8" width="11" height="11" rx="2" /><path d="M5 15V7a2 2 0 0 1 2-2h8" /></>,
};
export function StatusIcon({ icon = 'alert' }) {
  return <span className="status-icon" data-icon={icon} aria-hidden="true"><svg viewBox="0 0 24 24">{STATUS[icon]}</svg></span>;
}

// With a name it shows initials (new, for the standing); without one, the source's person glyph.
export function Avatar({ name, signedIn, onClick, size }) {
  const initials = name ? name.split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]).join('').toUpperCase() : null;
  const Tag = onClick ? 'button' : 'span';
  return (
    <Tag type={onClick ? 'button' : undefined} className="avatar t-label" data-signed-in={signedIn || undefined} data-size={size} onClick={onClick}
      role={onClick ? undefined : 'img'} aria-label={name || (signedIn ? 'Account' : 'Sign in')}>
      {initials ?? <svg className="avatar-person" viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="7" r="3.2" /><path d="M3.5 17a6.5 6.5 0 0 1 13 0" /></svg>}
    </Tag>
  );
}

// why: the short reason, clamped to three lines until opened. whyNot: [{ letter, body, mine }]. sections: [{ title, body }] (Remember it by, Go deeper, Test yourself).
export function Explanation({ why, whyNot = [], sections = [], defaultOpen, human = 'Written and checked by people', onReport }) {
  const [open, setOpen] = React.useState(!!defaultOpen);
  const mine = whyNot.find(w => w.mine);
  const more = whyNot.filter(w => !w.mine).length > 0 || sections.length > 0;
  return (
    <div className="expl t-explain">
      {mine && (
        <div className="expl-mine"><p className="expl-mine-title t-label">Why not {mine.letter}, your pick</p><div className="blocks">{mine.body}</div></div>
      )}
      <div className="expl-section expl-why" data-clamped={!open && more ? true : undefined}><p className="expl-title t-label">Why</p><div className="blocks">{why}</div></div>
      {open && (
        <div className="expl-more">
          {whyNot.length > 0 && (
            <div className="expl-section"><p className="expl-title t-label">Why not the others</p>
              <div className="expl-items">
                {whyNot.map(w => (
                  <div key={w.letter} className="expl-item" data-pick={w.mine || undefined}>
                    <span className="expl-badge t-label">{w.letter}</span>
                    <div className="expl-item-body">{w.mine && <span className="expl-pick t-label">Your pick</span>}<div className="blocks">{w.body}</div></div>
                  </div>
                ))}
              </div>
            </div>
          )}
          {sections.map(s => <div key={s.title} className="expl-section"><p className="expl-title t-label">{s.title}</p><div className="blocks">{s.body}</div></div>)}
          <div className="expl-foot"><span className="expl-human t-caption">{human}</span>{onReport && <button type="button" className="expl-report t-caption" onClick={onReport}>Report a problem</button>}</div>
        </div>
      )}
      {more && (
        <button type="button" className="expl-toggle t-button" aria-expanded={open} onClick={() => setOpen(!open)}>
          <span>{open ? 'Show less' : 'Full explanation'}</span><span aria-hidden="true">{open ? '−' : '+'}</span>
        </button>
      )}
    </div>
  );
}

// contained: sits in its parent instead of fixed to the viewport (the workspace footer, specimens).
export function ActionBar({ primary, secondary, contained }) {
  return (
    <div className="action-bar" data-contained={contained || undefined}>
      <div className="action-bar-inner"><div className="action-bar-secondary">{secondary}</div><div className="action-bar-primary">{primary}</div></div>
    </div>
  );
}

export function Sheet({ title, children, onClose, contained }) {
  React.useEffect(() => {
    if (!onClose || contained) return;
    const k = e => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', k); return () => document.removeEventListener('keydown', k);
  }, [onClose, contained]);
  return (
    <div className="sheet-root" data-contained={contained || undefined}>
      <div className="sheet-scrim" onClick={onClose} />
      <div className="sheet" role="dialog" aria-modal={contained ? undefined : true} aria-label={title}>
        <div className="sheet-head"><h2 className="t-heading">{title}</h2>
          {onClose && <button type="button" className="header-close" aria-label="Close" onClick={onClose}><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5 5l10 10M15 5L5 15" /></svg></button>}
        </div>
        {children}
      </div>
    </div>
  );
}

// ---- the other card inputs, the verdict block and the remaining screen parts

// The typed answer. Enter submits (Check). After Check it is read-only and washed right or wrong.
export function TypedInput({ text = '', checked, onType, onSubmit, verdict, focused, label = 'Your answer', placeholder = 'Type your answer' }) {
  const id = React.useId();
  const state = checked && verdict ? (verdict === 'pass' ? 'right' : 'wrong') : undefined;
  return (
    <form className="field typed-input" data-state={state} data-focused={focused || undefined} onSubmit={e => { e.preventDefault(); onSubmit && onSubmit(); }}>
      <label htmlFor={id} className="t-label field-label">{label}</label>
      <input id={id} type="text" value={text} onChange={e => onType && onType(e.target.value)} readOnly={checked} autoComplete="off" autoCapitalize="off" autoCorrect="off" spellCheck={false} placeholder={placeholder} className="field-input typed-input-field" />
    </form>
  );
}

export function AnswerPair({ typed, accepted }) {
  return (
    <dl className="answer-pair">
      <div className="answer-pair-cell"><dt className="t-label answer-pair-label">You typed</dt><dd className="answer-pair-value" data-kind="typed">{typed}</dd></div>
      <div className="answer-pair-cell"><dt className="t-label answer-pair-label">Accepted</dt><dd className="answer-pair-value" data-kind="accepted">{accepted}</dd></div>
    </dl>
  );
}

// Think first, show the answer, then grade yourself. answer: a short string is set in t-answer; anything else is shown as given.
export function RevealInput({ answer, revealed, onReveal, onSelfGrade }) {
  if (!revealed) {
    return (
      <div className="rv">
        <p className="rv-think t-caption"><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><circle cx="12" cy="12" r="8.5" /><path d="M12 11v5M12 8v.01" /></svg><span>Answer it in your head first, then check yourself honestly.</span></p>
        <Button variant="primary" block label="Show answer" onClick={onReveal} />
      </div>
    );
  }
  const short = typeof answer === 'string' && answer.length <= 24;
  return (
    <div className="rv">
      <div className="rv-answer"><p className="t-label rv-label">The answer</p>{short ? <p className="t-answer rv-short">{answer}</p> : <div className="blocks t-body">{answer}</div>}<p className="t-body">Did you know it?</p></div>
      <div className="rv-grade"><Button variant="secondary" block label="I didn't" onClick={() => onSelfGrade && onSelfGrade('fail')} /><Button variant="primary" block label="I knew it" onClick={() => onSelfGrade && onSelfGrade('pass')} /></div>
    </div>
  );
}

// steps: the step bodies in authored order. order: the pool order (indexes). placed: indexes in the order the learner placed them. correct: indexes in the right order.
export function OrderSlots({ steps = [], order, placed = [], correct = [], checked, onPlace, onUnplace, onUndo }) {
  const pool = order || steps.map((_, i) => i), left = steps.length - placed.length;
  const stateOf = rank => { const index = placed[rank]; if (index === undefined) return 'empty'; if (!checked) return 'filled'; return correct[rank] === index ? 'right' : 'wrong'; };
  return (
    <div className="order-slots">
      <ol className="slots">
        {steps.map((_, rank) => {
          const index = placed[rank], state = stateOf(rank);
          return (
            <li key={rank} className="slot" data-state={state}>
              <span className="slot-n t-label" aria-hidden="true">{rank + 1}</span>
              {index === undefined ? <span className="slot-empty" aria-hidden="true">·</span>
                : checked ? <div className="slot-step t-option">{steps[index]}</div>
                : <button type="button" className="slot-step t-option" onClick={() => onUnplace && onUnplace(index)}>{steps[index]}</button>}
              {state === 'wrong' && <span className="slot-should t-label">Goes {correct.indexOf(index) + 1}</span>}
            </li>
          );
        })}
      </ol>
      {!checked && (
        <>
          <div className="pool-head"><span className="t-caption pool-hint">Tap the steps in the order they happen</span><span className="t-label pool-left">{left} left to place</span></div>
          <div role="group" className="pool">
            {pool.map((i, pos) => {
              const used = placed.includes(i);
              return <button key={i} type="button" data-used={used || undefined} className="pool-chip t-option" disabled={used} onClick={() => onPlace && onPlace(i)}><kbd className="pool-key t-label" aria-hidden="true">{pos + 1}</kbd><span className="blocks" data-muted={used || undefined}>{steps[i]}</span></button>;
            })}
          </div>
          <div className="pool-undo"><Button variant="quiet" label="Undo" disabled={placed.length === 0} onClick={onUndo} /></div>
        </>
      )}
    </div>
  );
}

// The verdict block after Check (the source's Reveal): Verdict, then the answer pair for a typed miss, then the Explanation.
export function VerdictPanel({ kind = 'pass', children, ...verdict }) {
  return <div className="verdict-panel" data-kind={kind} tabIndex={-1}><Verdict kind={kind} {...verdict} />{children}</div>;
}

export function OpenWide({ code, label, columns, onClose, contained }) {
  const ref = React.useRef(null);
  React.useEffect(() => {
    const d = ref.current; if (!d) return;
    if (!contained && typeof d.showModal === 'function') d.showModal(); else d.setAttribute('open', '');
    return () => { if (typeof d.close === 'function' && d.open) d.close(); };
  }, [contained]);
  return (
    <dialog ref={ref} className="open-wide" data-contained={contained || undefined} aria-label={label || 'Open wide'} onCancel={e => { e.preventDefault(); onClose && onClose(); }}>
      <div className="open-wide-head">
        <button type="button" className="open-wide-close t-button" onClick={onClose}><svg className="code-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>Close</button>
        <span className="t-label open-wide-label">{label}</span>
        {columns && <span className="t-label open-wide-columns">output · {columns} columns</span>}
      </div>
      <pre className="open-wide-body t-code-wide" tabIndex={0}><code>{code}</code></pre>
      <p className="open-wide-hint t-caption">Scroll both ways · pinch to zoom</p>
    </dialog>
  );
}

export function ReportSheet({ onClose, onSend, phase = 'idle', contained }) {
  const [note, setNote] = React.useState('');
  return (
    <Sheet title="Report a problem" onClose={onClose} contained={contained}>
      {phase === 'sent' ? <p className="t-body" role="status">Thanks. This card goes to an editor.</p> : (
        <div className="report-form">
          <textarea className="report-note t-body" aria-label="Report a problem" placeholder="What's wrong with this card? (optional)" maxLength={1000} rows={4} value={note} readOnly={phase === 'busy'} onChange={e => setNote(e.target.value)} />
          {phase === 'error' && <p className="report-err t-caption" role="alert">The report didn't send. Try again.</p>}
          <Button variant="primary" block busy={phase === 'busy'} label="Send report" onClick={() => onSend && onSend(note.trim())} />
        </div>
      )}
    </Sheet>
  );
}

// A "coming soon" offer. phase: offer, invite, sent.
export function DoorCard({ title, body, phase = 'offer', email = '', sentTo, error, onMore, onEmail, onInvite, onHide }) {
  return (
    <div className="door-card-wrap">
      <section className="door-card">
        <div className="door-card-head"><h2 className="t-row-title">{title}</h2><span className="door-card-badge t-label ink-2">Coming soon</span></div>
        {phase === 'sent' ? <p className="t-body">Thanks. We'll write to {sentTo} when it's ready.</p> : (
          <>
            <p className="t-caption ink-2">{body}</p>
            {phase === 'offer' ? <div><Button label="Tell me more" variant="secondary" onClick={onMore} /></div> : (
              <form className="door-card-form" noValidate onSubmit={e => { e.preventDefault(); onInvite && onInvite(); }}>
                <p className="t-body">Not ready yet. Want an invite when it is?</p>
                <Field label="Email" type="email" autoComplete="email" inputMode="email" placeholder="you@example.com" value={email} onChange={e => onEmail && onEmail(e.target.value)} error={error} />
                <Button type="submit" label="Send me an invite" variant="primary" block disabled={email.trim() === ''} />
              </form>
            )}
          </>
        )}
      </section>
      {onHide && <div><Button variant="quiet" label="Don't show these again" onClick={onHide} /></div>}
    </div>
  );
}

export function ChoiceCard({ title, checked, disabled, onClick, children }) {
  return (
    <button type="button" role="radio" aria-checked={!!checked} className="choice-card" disabled={disabled} onClick={onClick}>
      <span className="choice-card-head"><span className="t-row-title">{title}</span><span className="choice-card-radio" aria-hidden="true" /></span>
      {children}
    </button>
  );
}

// An active track with its goal choice (Tracks, and step 2 of onboarding).
export function TrackRow({ name, goal, onGoal, onRemove, lastOne, missing }) {
  return (
    <div className="track-row-wrap">
      <section className="track-row" data-missing={missing || undefined}>
        <div className="track-row-head"><h2 className="t-row-title">{name}</h2>{missing && <span className="t-label ink-2">Pick one</span>}{onRemove && <Button variant="quiet" label="Remove" disabled={lastOne} onClick={onRemove} />}</div>
        <GoalChoice label={name} value={goal} onChange={onGoal} />
      </section>
      {onRemove && lastOne && <p className="t-caption ink-2">Your only track. Add another before removing this one.</p>}
    </div>
  );
}
// The onboarding pick row: a check box and the track's name.
export function TrackPick({ name, picked, refused, onToggle }) {
  return (
    <button type="button" role="checkbox" aria-checked={!!picked} data-refused={refused || undefined} className="track-pick" onClick={onToggle}>
      <span className="track-pick-box" aria-hidden="true">{picked && <svg viewBox="0 0 16 16"><path d="M3.5 8.5l2.8 2.8L12.5 5" /></svg>}</span>
      <span className="t-row-title">{name}</span>
    </button>
  );
}
export function CapMessage({ text }) {
  return <p role="status" className="cap-message t-caption"><svg className="cap-message-icon" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6.5" /><path d="M8 7.25v4M8 4.75v.5" /></svg><span>{text}</span></p>;
}

export function Header({ start, center, end }) {
  return <header className="header"><div className="header-start">{start}</div>{center && <div className="header-center">{center}</div>}<div className="header-end">{end}</div></header>;
}
export function BackButton({ onClick }) {
  return <button type="button" className="back-button t-heading" aria-label="Back" onClick={onClick}>‹</button>;
}
export function Divided({ children, className, rule = true, phoneOnly }) {
  return <div className={className ? `divided ${className}` : 'divided'} data-rule={rule || undefined} data-phone-only={phoneOnly || undefined}>{children}</div>;
}
