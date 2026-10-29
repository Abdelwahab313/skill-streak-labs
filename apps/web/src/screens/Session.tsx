import { useEffect, useRef } from 'react';
import { useSessionFlow } from 'app';
import { useT } from '../app/copy';
import type { Bundle } from 'core';
import { useApp } from '../app/context';
import { Blocks } from '../components/Blocks';
import { Button } from '../components/Button';
import { OptionsInput } from '../components/OptionsInput';
import { OrderSlots } from '../components/OrderSlots';
import { Reveal } from '../components/Reveal';
import { RevealInput } from '../components/RevealInput';
import { TypedInput, blankFill } from '../components/TypedInput';

export interface SessionProps {
  bundle: Bundle;
  /** Today's `session` row: the day and its card ids in presentation order. */
  session: { localDay: string; cardIds: string[] };
  /** Called after "next" on the last card. */
  onDone: () => void;
}

const isField = (el: EventTarget | null) => el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement || (el instanceof HTMLElement && el.isContentEditable);
const isButton = (el: EventTarget | null) => el instanceof HTMLButtonElement || el instanceof HTMLAnchorElement;

// A renderer of `useSessionFlow` (011 FR-018): the flow owns selection, Check, the verdict, resume
// and overrule; this file owns the DOM, the keyboard binding (FR-004) and focus.
export function Session({ bundle, session, onDone }: SessionProps) {
  const { ports, setDots } = useApp();
  const flow = useSessionFlow({ bundle, session, ports, onDone });
  const t = useT();
  const verdictRef = useRef<HTMLElement>(null);

  const checked = flow?.state.phase === 'checked';
  const onKey = flow?.onKey;

  // Keys typed into the answer field are the field's; its form submit is Check. Enter or Space on a
  // focused button is that button's click, so the window binding leaves those to the browser.
  useEffect(() => {
    if (!onKey) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey || e.metaKey || isField(e.target)) return;
      if (isButton(e.target) && (e.key === 'Enter' || e.key === ' ')) return;
      onKey(e.key);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onKey]);

  useEffect(() => {
    if (checked) verdictRef.current?.focus();
  }, [checked, flow?.state.index]);

  const verdicts = flow?.state.verdicts;
  const index = flow?.state.index;
  useEffect(() => {
    setDots(verdicts && index !== undefined ? { verdicts, current: index } : null);
  }, [verdicts, index, setDots]);
  useEffect(() => () => setDots(null), [setDots]);

  if (!flow) return null;
  const { state, card } = flow;
  const r = state.response;

  let input;
  if (r.input === 'options') input = <OptionsInput card={card} chosen={r.chosen} checked={checked} onSelect={flow.select} />;
  else if (r.input === 'order') input = <OrderSlots card={card} order={flow.order} placed={r.placed} checked={checked} onPlace={flow.place} onUnplace={flow.unplace} onUndo={flow.undo} />;
  else if (r.input === 'typed') input = <TypedInput text={r.text} checked={checked} verdict={state.answered?.verdict} onType={flow.type} onSubmit={flow.check} />;
  else input = <RevealInput card={card} revealed={r.revealed} checked={checked} onReveal={flow.reveal} onSelfGrade={flow.selfGrade} />;
  const blank = r.input === 'typed' ? blankFill(r.text, checked, state.answered?.verdict) : undefined;

  // One primary action: Check while selecting (a reveal card's self-grade is its Check), next once checked.
  let primary = null;
  if (checked) primary = <Button testid="next" label={t('action.next')} variant="primary" block onClick={flow.next} />;
  else if (r.input !== 'reveal') {
    primary = <Button testid={r.input === 'typed' ? 'submit' : 'check'} label={t('action.check')} variant="primary" block disabled={!flow.canCheck} onClick={flow.check} />;
  }

  return (
    <main key={card.id} className="session">
      <article data-testid="card" className="card">
        <h1 className={card.title ? 'card-title t-label' : 'visually-hidden'}>{card.title ?? card.track}</h1>
        <Blocks blocks={card.stem} code="well" blank={blank} />
        {card.code && <Blocks blocks={card.code} code="well" blank={blank} />}
      </article>
      {input}
      {primary}
      {checked && state.answered && (
        <section ref={verdictRef} data-testid="verdict-region" aria-live="polite" tabIndex={-1} className="verdict-region">
          <Reveal card={card} verdict={state.answered.verdict} response={state.answered.response} canOverrule={flow.canOverrule} onOverrule={flow.overrule} />
        </section>
      )}
    </main>
  );
}
