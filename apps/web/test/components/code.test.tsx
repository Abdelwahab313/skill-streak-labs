// Code wells, the Open wide reader and the in-place blank (014 FR-033, FR-036; T023).
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import type { Block } from 'core';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { t } from '../../src/app/copy';
import { AnswerPair } from '../../src/components/AnswerPair';
import { Blocks } from '../../src/components/Blocks';
import { CodeWell, columnsOf } from '../../src/components/CodeWell';
import { TypedInput, blankFill } from '../../src/components/TypedInput';

afterEach(cleanup);

type Callback = (entries: { target: Element; isIntersecting: boolean }[]) => void;
let observers: { callback: Callback; targets: Element[] }[] = [];

beforeEach(() => {
  observers = [];
  globalThis.IntersectionObserver = class {
    private entry: { callback: Callback; targets: Element[] };
    constructor(callback: Callback) {
      this.entry = { callback, targets: [] };
      observers.push(this.entry);
    }
    observe(target: Element) {
      this.entry.targets.push(target);
    }
    disconnect() {}
  } as unknown as typeof IntersectionObserver;
});

/** Reports the well's start sentinel visible and its end sentinel out of view: wider than the well. */
function overflowRight() {
  const { callback, targets } = observers.at(-1)!;
  act(() => callback(targets.map((target) => ({ target, isIntersecting: (target as HTMLElement).dataset.edge === 'start' }))));
}

const IOSTAT = `Device            r/s     rkB/s   rrqm/s  %rrqm r_await rareq-sz     w/s     wkB/s   wrqm/s  %wrqm w_await wareq-sz     d/s     dkB/s   drqm/s  %drqm d_await dareq-sz     f/s f_await  aqu-sz  %util\nvdb              3.24     73.27     0.01   0.27    0.04    22.61   78.22   3086.23   107.61  57.91    1.23    39.46    0.00      0.00     0.00   0.00    0.00     0.00    0.00    0.00    0.10   1.05`;

describe('CodeWell', () => {
  it('counts columns from the longest line, tabs as four', () => {
    expect(columnsOf('ab\n\tc')).toBe(5);
    expect(columnsOf(IOSTAT)).toBe(IOSTAT.split('\n')[0]!.length);
  });

  it('never wraps: the code sits in a pre inside a sideways scroller, labelled by its language', () => {
    render(<CodeWell code={'func main() {}'} lang="go" />);
    expect(screen.getByTestId('code-well-label').textContent).toBe('go');
    const pre = screen.getByTestId('code-well').querySelector('pre')!;
    expect(pre.textContent).toBe('func main() {}');
    expect(pre.closest('.code-well-scroll')).not.toBeNull();
    expect(screen.getByTestId('code-well').hasAttribute('data-overflow')).toBe(false);
  });

  it('names its column count and fades the far edge when wider than the well', () => {
    render(<CodeWell code={IOSTAT} lang="" />);
    overflowRight();
    expect(screen.getByTestId('code-well-label').textContent).toBe(t('card.codeColumns', { n: columnsOf(IOSTAT) }));
    const body = screen.getByTestId('code-well').querySelector('.code-well-body') as HTMLElement;
    expect(body.hasAttribute('data-fade-end')).toBe(true);
    expect(body.hasAttribute('data-fade-start')).toBe(false);
  });

  it('keeps a language label when code with a language overflows', () => {
    render(<CodeWell code={IOSTAT} lang="bash" />);
    overflowRight();
    expect(screen.getByTestId('code-well-label').textContent).toBe('bash');
  });

  it('opens wide in a dialog at the code-wide role; Escape and Close dismiss it', () => {
    render(<CodeWell code={IOSTAT} lang="" />);
    fireEvent.click(screen.getByRole('button', { name: t('action.openWide') }));
    const dialog = screen.getByTestId('open-wide');
    expect(dialog.tagName).toBe('DIALOG');
    expect(dialog.querySelector('pre')!.className).toContain('t-code-wide');
    expect(dialog.textContent).toContain(t('card.codeColumns', { n: columnsOf(IOSTAT) }));
    fireEvent.keyDown(dialog, { key: 'Escape' });
    expect(screen.queryByTestId('open-wide')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: t('action.openWide') }));
    fireEvent(screen.getByTestId('open-wide'), new Event('cancel', { cancelable: true }));
    expect(screen.queryByTestId('open-wide')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: t('action.openWide') }));
    fireEvent.click(screen.getByRole('button', { name: t('action.close') }));
    expect(screen.queryByTestId('open-wide')).toBeNull();
  });
});

const cloze: Block[] = [{ code: 'message = client.messages.create(\n    ____="You are helpful.",\n)', lang: 'python' }];

function TypedCard({ checked = false, verdict }: { checked?: boolean; verdict?: 'pass' | 'fail' }) {
  const [text, setText] = useState('');
  return (
    <>
      <Blocks blocks={cloze} code="well" blank={blankFill(text, checked, verdict)} />
      <TypedInput text={text} checked={checked} verdict={verdict} onType={setText} onSubmit={() => {}} />
    </>
  );
}

describe('the in-place blank', () => {
  it('shows the marker until the learner types, then mirrors the field while it keeps focus and its name', async () => {
    const user = userEvent.setup();
    render(<TypedCard />);
    const blank = screen.getByTestId('blank');
    expect(blank.getAttribute('aria-hidden')).toBe('true');
    expect(blank.dataset.state).toBe('empty');
    expect(blank.textContent).toBe('____');
    const field = screen.getByRole('textbox', { name: t('field.answerLabel') });
    await user.click(field);
    await user.keyboard('system');
    expect(document.activeElement).toBe(field);
    expect(blank.textContent).toBe('system');
    expect(blank.dataset.state).toBe('filled');
    expect(screen.getByTestId('code-well').querySelector('pre')!.textContent).toBe(
      'message = client.messages.create(\n    system="You are helpful.",\n)',
    );
  });

  it('takes the verdict after Check', () => {
    expect(blankFill('system', true, 'pass').state).toBe('right');
    expect(blankFill('system_prompt', true, 'fail').state).toBe('wrong');
    expect(blankFill('sys', false).state).toBe('filled');
  });

  it('fills a blank inside a sentence well', () => {
    render(<Blocks blocks={[{ p: [{ t: 'Espero que mañana ____ sol.' }] }]} blank={{ text: 'salga el', state: 'wrong' }} />);
    expect(screen.getByText(t('card.sentence'))).toBeTruthy();
    expect(screen.getByTestId('blank').textContent).toBe('salga el');
    expect(screen.getByTestId('blank').dataset.state).toBe('wrong');
  });
});

describe('TypedInput', () => {
  it('is a labelled text input inside a form whose submit is Check; read-only once checked', () => {
    let submitted = 0;
    let typed = '';
    const { rerender } = render(<TypedInput text="str" checked={false} onType={(v) => (typed = v)} onSubmit={() => submitted++} />);
    const field = screen.getByTestId('typed') as HTMLInputElement;
    expect(field).toBe(screen.getByRole('textbox', { name: t('field.answerLabel') }));
    expect(field.getAttribute('autocomplete')).toBe('off');
    expect(field.getAttribute('spellcheck')).toBe('false');
    fireEvent.change(field, { target: { value: 'struct' } });
    expect(typed).toBe('struct');
    fireEvent.submit(field.closest('form')!);
    expect(submitted).toBe(1);
    rerender(<TypedInput text="struct" checked verdict="fail" onType={() => {}} onSubmit={() => {}} />);
    expect(field.readOnly).toBe(true);
    expect(field.closest('form')!.dataset.state).toBe('wrong');
  });
});

describe('AnswerPair', () => {
  it('puts the typed and the accepted answer side by side under their labels', () => {
    render(<AnswerPair typed="system_prompt" accepted="system" />);
    const pair = screen.getByTestId('answer-pair');
    expect([...pair.querySelectorAll('dt')].map((d) => d.textContent)).toEqual([t('card.youTyped'), t('card.accepted')]);
    expect([...pair.querySelectorAll('dd')].map((d) => d.textContent)).toEqual(['system_prompt', 'system']);
  });
});
