import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useSessionFlow } from 'app';
import { trackName, useT } from '../app/copy';
import { answerXp, type Bundle } from 'core';
import { useApp } from '../app/context';
import { TRACK_MAP } from '../app/features';
import { ActionBar } from '../components/ActionBar';
import { Blocks } from '../components/Blocks';
import { Button } from '../components/Button';
import { CardMeta } from '../components/CardMeta';
import { OptionsInput } from '../components/OptionsInput';
import { OrderSlots } from '../components/OrderSlots';
import { Reveal } from '../components/Reveal';
import { RevealInput } from '../components/RevealInput';
import { playOut } from '../components/leaving';
import { TypedInput, blankFill } from '../components/TypedInput';
import { postReport } from '../ports/report';
import './session.css';

export interface SessionProps {
  bundle: Bundle;
  /** Today's `session` row: the day and its card ids in presentation order. */
  session: { localDay: string; cardIds: string[] };
  /** Called after "next" on the last card. */
  onDone: () => void;
}

const isField = (el: EventTarget | null) => el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement || (el instanceof HTMLElement && el.isContentEditable);
const isButton = (el: EventTarget | null) => el instanceof HTMLButtonElement || el instanceof HTMLAnchorElement;
/** advance-out (FR-037): a still copy of the answered card leaves over the next one, at its old place. */
function leave(main: HTMLElement | null) {
  if (!main?.parentElement) return;
  const r = main.getBoundingClientRect();
  playOut(main, main.parentElement, (copy) => {
    copy.querySelectorAll('.action-bar').forEach((n) => n.remove());
    copy.style.setProperty('--leave-top', `${r.top}px`);
    copy.style.setProperty('--leave-left', `${r.left}px`);
    copy.style.setProperty('--leave-width', `${r.width}px`);
  });
}

// A renderer of `useSessionFlow` (011 FR-018): the flow owns selection, Check, the verdict, resume
// and overrule; this file owns the DOM, the keyboard binding (FR-004), focus and the report post.
export function Session({ bundle, session, onDone }: SessionProps) {
  const { ports, setDots } = useApp();
  const flow = useSessionFlow({ bundle, session, ports, onDone });
  const t = useT();
  const verdictRef = useRef<HTMLElement>(null);
  const mainRef = useRef<HTMLElement>(null);
  // The first card on screen arrives with the page; every later one plays advance-in.
  const [advanced, setAdvanced] = useState(false);
  // Cards with no schedule when the session opened are new; read once, before any answer adds one.
  const known = useMemo(() => new Set(ports.storage.getCardStates().keys()), [ports]);

  const checked = flow?.state.phase === 'checked';
  const onKey = flow?.onKey;

  // Keys typed into the answer field are the field's; its form submit is Check. Enter or Space on a
  // focused button is that button's click, so the window binding leaves those to the browser.
  useEffect(() => {
    if (!onKey) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey || e.metaKey || isField(e.target)) return;
      if (isButton(e.target) && (e.key === 'Enter' || e.key === ' ')) return;
      if (checked && e.key === 'Enter') {
        leave(mainRef.current);
        setAdvanced(true);
      }
      onKey(e.key);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onKey, checked]);

  useEffect(() => {
    if (checked) verdictRef.current?.focus();
  }, [checked, flow?.state.index]);

  const verdicts = flow?.state.verdicts;
  const index = flow?.state.index;
  // Layout phase: the header gets its segments in the same frame as the card, not one after.
  useLayoutEffect(() => {
    setDots(verdicts && index !== undefined ? { verdicts, current: index } : null);
  }, [verdicts, index, setDots]);
  useLayoutEffect(() => () => setDots(null), [setDots]);

  const cardId = flow?.card.id;
  const sendReport = useCallback(
    (note: string) =>
      postReport({ card_id: cardId ?? '', bundle_version: bundle.version, note, install_id: ports.storage.getKv('install_id') ?? '' }, { accessToken: () => ports.auth.accessToken() }),
    [cardId, bundle.version, ports],
  );

  if (!flow) return null;
  const { state, card } = flow;
  const next = () => {
    leave(mainRef.current);
    setAdvanced(true);
    flow.next();
  };
  const r = state.response;
  const overruled = state.answered?.overruled === true;

  // The XP of the verdict as shown, so an overrule and its Undo change it before Next stores either.
  const earned = TRACK_MAP && state.answered && state.answered.reviewId !== null ? answerXp(state.answered.verdict, card.difficulty) : null;

  let input;
  if (r.input === 'options') input = <OptionsInput card={card} chosen={r.chosen} checked={checked} onSelect={flow.select} />;
  else if (r.input === 'order') input = <OrderSlots card={card} order={flow.order} placed={r.placed} checked={checked} onPlace={flow.place} onUnplace={flow.unplace} onUndo={flow.undo} />;
  else if (r.input === 'typed') input = <TypedInput text={r.text} checked={checked} verdict={state.answered?.verdict} onType={flow.type} onSubmit={flow.check} />;
  else input = <RevealInput card={card} revealed={r.revealed} checked={checked} onReveal={flow.reveal} onSelfGrade={flow.selfGrade} />;
  const blank = r.input === 'typed' ? blankFill(r.text, checked, state.answered?.verdict) : undefined;

  // One slot for Check, Submit and Next (a reveal card's self-grade is its Check); the overrule and
  // its Undo sit above it while the typed verdict is on screen.
  let primary = null;
  if (checked) primary = <Button testid="next" label={t(state.verdicts.includes(null) ? 'action.next' : 'action.finish')} variant="primary" block onClick={next} />;
  else if (r.input !== 'reveal') {
    primary = <Button testid={r.input === 'typed' ? 'submit' : 'check'} label={t('action.check')} variant="primary" block disabled={!flow.canCheck} onClick={flow.check} />;
  }
  let secondary = null;
  if (overruled) secondary = <Button testid="undo-overrule" label={t('action.undo')} variant="secondary" block onClick={flow.undoOverrule} />;
  else if (flow.canOverrule) secondary = <Button testid="overrule" label={t('action.overrule')} variant="secondary" block onClick={flow.overrule} />;

  return (
    <main key={card.id} ref={mainRef} className="session" data-enter={advanced || undefined}>
      <article data-testid="card" className="card" data-anchor="prompt">
        <CardMeta card={card} isNew={!known.has(card.id)} />
        <h1 className={card.title ? 'card-title t-heading' : 'visually-hidden'}>{card.title ?? trackName(card.track)}</h1>
        <Blocks blocks={card.stem} code="well" blank={blank} text="prompt" />
        {card.code && <Blocks blocks={card.code} code="well" blank={blank} />}
      </article>
      {input}
      {checked && state.answered && (
        <section ref={verdictRef} data-testid="verdict-region" aria-live="polite" tabIndex={-1} className="verdict-region">
          <Reveal card={card} verdict={state.answered.verdict} response={state.answered.response} overruled={overruled} earned={earned && !earned.held ? earned.xp : undefined} onSendReport={sendReport} />
        </section>
      )}
      <ActionBar secondary={secondary} primary={primary} />
    </main>
  );
}
