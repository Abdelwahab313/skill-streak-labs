// @vitest-environment jsdom
// The session hook against the in-memory ports: nothing is stored before Check (SC-004),
// one review per Check, overrule through storage, onDone after the last next.
import { act, renderHook } from '@testing-library/react';
import type { Bundle, Card } from 'core';
import { describe, expect, it } from 'vitest';
import { useSessionFlow } from '../src/flows/session';
import { makePorts } from './fakes';

const p = (t: string) => [{ p: [{ t }] }];
const base = { track: 'go', level: 'L2', lesson: 1, q: 1, stem: p('stem'), why: p('because') } satisfies Partial<Card>;
const options: Card = { ...base, id: 'go-L2-01-q01', format: 'mcq', input: 'options', options: [p('a'), p('b'), p('c'), p('d')], answer: { key: 'C' }, difficulty: 3 };
const typed: Card = { ...base, id: 'go-L2-01-q04', format: 'fill-blank', input: 'typed', answer: { accepted: ['type'] }, difficulty: 4 };
const reveal: Card = { ...base, id: 'go-L2-01-q02', format: 'command-recall', input: 'reveal', answer: { reveal: p('go test') } };
const bundle: Bundle = { version: 'test.1', tracks: ['go'], cards: [options, typed, reveal] };
const DAY = '2026-09-27';

function setup(cardIds = bundle.cards.map((c) => c.id)) {
  const ports = makePorts();
  let done = 0;
  const onDone = () => done++;
  const hook = renderHook(() => useSessionFlow({ bundle, session: { localDay: DAY, cardIds }, ports, onDone }));
  return { ports, hook, doneCount: () => done };
}

describe('useSessionFlow', () => {
  it('stores nothing before Check, one review on Check, and none on a second Check (US1 AS3, SC-004)', () => {
    const { ports, hook } = setup();
    act(() => hook.result.current!.select('A'));
    act(() => hook.result.current!.select('C'));
    expect(ports.storage.reviews).toHaveLength(0);
    hook.unmount();
    expect(ports.storage.reviews).toHaveLength(0);

    const again = setup();
    act(() => again.hook.result.current!.select('A'));
    act(() => again.hook.result.current!.check());
    expect(again.ports.storage.reviews).toHaveLength(1);
    expect(again.ports.storage.reviews[0]).toMatchObject({ cardId: options.id, localDay: DAY, verdict: 'fail', selfGraded: false });
    expect(again.hook.result.current!.state.phase).toBe('checked');
    expect(again.hook.result.current!.state.answered).toMatchObject({ verdict: 'fail', response: 'A', reviewId: 1 });
    expect(again.ports.logged.map(([n]) => n)).toEqual(['verdict_ms']);
    act(() => again.hook.result.current!.check());
    expect(again.ports.storage.reviews).toHaveLength(1);
    expect(again.ports.logged).toHaveLength(1);
  });

  it('passes msTaken from the clock and the zone from the clock port', () => {
    const { ports, hook } = setup();
    ports.clock.advance(4_500);
    act(() => hook.result.current!.select('C'));
    act(() => hook.result.current!.check());
    expect(ports.storage.reviews[0]).toMatchObject({ verdict: 'pass', msTaken: 4_500 });
    expect(ports.storage.events[0]).toBe(`answer ${options.id} pass`);
  });

  it('checks a typed card with normalised text and lets a fail be overruled once', () => {
    const { ports, hook } = setup([typed.id]);
    act(() => hook.result.current!.type('  struct '));
    act(() => hook.result.current!.check());
    expect(hook.result.current!.state.answered?.verdict).toBe('fail');
    expect(hook.result.current!.canOverrule).toBe(true);
    act(() => hook.result.current!.overrule());
    expect(hook.result.current!.state.verdicts).toEqual(['pass']);
    expect(hook.result.current!.state.answered?.overruled).toBe(true);
    expect(hook.result.current!.canOverrule).toBe(false);
    // Pending until Next (014 FR-032), so nothing reaches storage or sync before then.
    expect(ports.storage.reviews[0]).toMatchObject({ verdict: 'fail', overruled: false });
    act(() => hook.result.current!.next());
    expect(ports.storage.reviews[0]).toMatchObject({ verdict: 'pass', overruled: true });
  });

  it('undo takes the overrule back before Next and nothing is stored (014 FR-032)', () => {
    const { ports, hook } = setup([typed.id]);
    act(() => hook.result.current!.type('struct'));
    act(() => hook.result.current!.check());
    act(() => hook.result.current!.overrule());
    act(() => hook.result.current!.undoOverrule());
    expect(hook.result.current!.state.answered).toMatchObject({ verdict: 'fail', overruled: false });
    expect(hook.result.current!.state.verdicts).toEqual(['fail']);
    expect(hook.result.current!.canOverrule).toBe(true);
    act(() => hook.result.current!.next());
    expect(ports.storage.reviews[0]).toMatchObject({ verdict: 'fail', overruled: false });
  });

  it('a pending overrule is stored when the session closes before Next', () => {
    const { ports, hook } = setup([typed.id]);
    act(() => hook.result.current!.type('struct'));
    act(() => hook.result.current!.check());
    act(() => hook.result.current!.overrule());
    hook.unmount();
    expect(ports.storage.reviews[0]).toMatchObject({ verdict: 'pass', overruled: true });
  });

  it('keeps the stored fail when storage refuses the overrule at Next', () => {
    const { ports, hook } = setup([typed.id]);
    ports.storage.overrule = () => false;
    act(() => hook.result.current!.type('struct'));
    act(() => hook.result.current!.check());
    act(() => hook.result.current!.overrule());
    act(() => hook.result.current!.next());
    expect(ports.storage.reviews[0]).toMatchObject({ verdict: 'fail', overruled: false });
  });

  it('a right answer earns the difficulty of its card, or waits for it (016 AC-01, AC-45)', () => {
    const { ports, hook } = setup([options.id, reveal.id]);
    act(() => hook.result.current!.select('C'));
    act(() => hook.result.current!.check());
    expect(ports.storage.xpShown()).toEqual({ byTrack: { go: 3 }, total: 3 });
    act(() => hook.result.current!.next());
    act(() => hook.result.current!.reveal());
    act(() => hook.result.current!.selfGrade('pass'));
    expect(ports.storage.xpShown().total).toBe(3);
    expect(ports.storage.heldXp()).toEqual([{ id: 2, cardId: reveal.id, track: 'go' }]);
  });

  it('an overrule earns the difficulty on Next, or when the session closes (016 AC-03)', () => {
    for (const leave of ['next', 'close'] as const) {
      const { ports, hook } = setup([typed.id]);
      act(() => hook.result.current!.type('struct'));
      act(() => hook.result.current!.check());
      act(() => hook.result.current!.overrule());
      expect(ports.storage.reviews[0]!.xp).toBe(1);
      if (leave === 'next') act(() => hook.result.current!.next());
      else hook.unmount();
      expect(ports.storage.reviews[0]!.xp).toBe(4);
      expect(ports.storage.heldXp()).toEqual([]);
    }
  });

  it('an overrule undone before Next leaves the answer at 1 XP (016 AC-03)', () => {
    const { ports, hook } = setup([typed.id]);
    act(() => hook.result.current!.type('struct'));
    act(() => hook.result.current!.check());
    act(() => hook.result.current!.overrule());
    act(() => hook.result.current!.undoOverrule());
    act(() => hook.result.current!.next());
    expect(ports.storage.reviews[0]!.xp).toBe(1);
    expect(ports.storage.xpShown()).toEqual({ byTrack: { go: 1 }, total: 1 });
  });

  it('self-grades a reveal card after reveal, marked selfGraded', () => {
    const { ports, hook } = setup([reveal.id]);
    act(() => hook.result.current!.selfGrade('pass'));
    expect(ports.storage.reviews).toHaveLength(0);
    act(() => hook.result.current!.reveal());
    act(() => hook.result.current!.selfGrade('fail'));
    expect(ports.storage.reviews[0]).toMatchObject({ verdict: 'fail', selfGraded: true });
  });

  it('calls onDone once after the last next and returns null', () => {
    const { hook, doneCount } = setup([options.id, reveal.id]);
    act(() => hook.result.current!.select('C'));
    act(() => hook.result.current!.check());
    act(() => hook.result.current!.next());
    expect(hook.result.current!.card.id).toBe(reveal.id);
    expect(doneCount()).toBe(0);
    act(() => hook.result.current!.reveal());
    act(() => hook.result.current!.selfGrade('pass'));
    act(() => hook.result.current!.next());
    expect(hook.result.current).toBeNull();
    expect(doneCount()).toBe(1);
    hook.rerender();
    expect(doneCount()).toBe(1);
  });

  it('hands off at once when every card already has a review', () => {
    const ports = makePorts();
    for (const c of bundle.cards) ports.storage.answer({ cardId: c.id, track: 'go', localDay: DAY, verdict: 'pass', selfGraded: false, msTaken: 0, now: new Date(), timeZone: 'UTC', bundleVersion: 'x' });
    let done = 0;
    const hook = renderHook(() => useSessionFlow({ bundle, session: { localDay: DAY, cardIds: bundle.cards.map((c) => c.id) }, ports, onDone: () => done++ }));
    expect(hook.result.current).toBeNull();
    expect(done).toBe(1);
  });

  it('applies keys through onKey (FR-008)', () => {
    const { ports, hook } = setup();
    act(() => hook.result.current!.onKey('3'));
    expect(hook.result.current!.state.response).toEqual({ input: 'options', chosen: 'C' });
    act(() => hook.result.current!.onKey('Enter'));
    expect(ports.storage.reviews[0]).toMatchObject({ verdict: 'pass' });
    act(() => hook.result.current!.onKey('Enter'));
    expect(hook.result.current!.card.id).toBe(typed.id);
  });
});
