import { fireEvent, render, screen } from '@testing-library/react-native';
import type { Card } from 'core';
import { OptionsInput } from '../src/components/OptionsInput';
import { OrderInput } from '../src/components/OrderInput';
import { Reveal } from '../src/components/Reveal';
import { RevealInput } from '../src/components/RevealInput';
import { TypedInput } from '../src/components/TypedInput';
import { VerdictDots } from '../src/components/VerdictDots';

const p = (t: string) => [{ p: [{ t }] }];

const base = {
  track: 'go',
  level: 'L2',
  lesson: 1,
  q: 1,
  stem: p('stem'),
  why: p('because'),
} satisfies Partial<Card>;

const optionsCard: Card = {
  ...base,
  id: 'go-L2-01-q01',
  format: 'mcq',
  input: 'options',
  options: [p('one'), p('two'), p('three'), p('four')],
  answer: { key: 'B' },
  whyNot: p('not that'),
  deeper: p('probe text'),
  deeperKind: 'probe',
};

const orderCard: Card = {
  ...base,
  id: 'go-L2-02-q03',
  format: 'order-steps',
  input: 'order',
  steps: [p('s1'), p('s2'), p('s3'), p('s4'), p('s5')],
  answer: { key: 'B, D, A, E, C' },
};

const typedCard: Card = {
  ...base,
  id: 'k8s-L2-03-q02',
  format: 'cloze-config',
  input: 'typed',
  answer: { accepted: ['restartPolicy: Always'], reveal: p('answer') },
};

const revealCard: Card = {
  ...base,
  id: 'go-L3-01-q05',
  format: 'command-recall',
  input: 'reveal',
  answer: { reveal: p('go test ./...') },
};

const stepLetters = () => screen.getAllByTestId(/^step-/).map((n) => n.props.testID);

describe('VerdictDots', () => {
  it('renders one dot-<i> per card', async () => {
    await render(<VerdictDots verdicts={['pass', 'fail', null]} current={2} />);
    expect(screen.getAllByTestId(/^dot-/).map((n) => n.props.testID)).toEqual(['dot-0', 'dot-1', 'dot-2']);
  });
});

describe('OptionsInput', () => {
  it('submits the tapped letter once and disables afterwards', async () => {
    const onSubmit = jest.fn();
    await render(<OptionsInput card={optionsCard} onSubmit={onSubmit} />);
    await fireEvent.press(screen.getByTestId('option-C'));
    await fireEvent.press(screen.getByTestId('option-A'));
    await fireEvent.press(screen.getByTestId('option-C'));
    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(onSubmit).toHaveBeenCalledWith('C');
  });
});

describe('OrderInput', () => {
  it('shuffles identically for the same card id', async () => {
    const first = await render(<OrderInput card={orderCard} onSubmit={jest.fn()} />);
    const a = stepLetters();
    await first.unmount();
    await render(<OrderInput card={orderCard} onSubmit={jest.fn()} />);
    expect(stepLetters()).toEqual(a);
    expect(a.sort()).toEqual(['step-A', 'step-B', 'step-C', 'step-D', 'step-E']);
  });

  it('submits the placed letters in key form, with undo, only when complete', async () => {
    const onSubmit = jest.fn();
    await render(<OrderInput card={orderCard} onSubmit={onSubmit} />);
    await fireEvent.press(screen.getByTestId('step-B'));
    await fireEvent.press(screen.getByTestId('step-C'));
    await fireEvent.press(screen.getByTestId('undo'));
    await fireEvent.press(screen.getByTestId('step-D'));
    await fireEvent.press(screen.getByTestId('submit'));
    expect(onSubmit).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByTestId('step-A'));
    await fireEvent.press(screen.getByTestId('step-E'));
    await fireEvent.press(screen.getByTestId('step-C'));
    await fireEvent.press(screen.getByTestId('submit'));
    await fireEvent.press(screen.getByTestId('submit'));
    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(onSubmit).toHaveBeenCalledWith('B, D, A, E, C');
  });
});

describe('TypedInput', () => {
  it('submits whitespace-normalized text once', async () => {
    const onSubmit = jest.fn();
    await render(<TypedInput card={typedCard} onSubmit={onSubmit} />);
    await fireEvent.changeText(screen.getByTestId('typed'), '  restartPolicy:   Always ');
    await fireEvent.press(screen.getByTestId('submit'));
    await fireEvent.press(screen.getByTestId('submit'));
    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(onSubmit).toHaveBeenCalledWith('restartPolicy: Always');
  });
});

describe('RevealInput', () => {
  it('reveals the answer, then submits the self-grade', async () => {
    const onSubmit = jest.fn();
    await render(<RevealInput card={revealCard} onSubmit={onSubmit} />);
    expect(screen.queryByText('go test ./...')).toBeNull();
    await fireEvent.press(screen.getByTestId('reveal'));
    expect(screen.getByText('go test ./...')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('fail'));
    await fireEvent.press(screen.getByTestId('pass'));
    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(onSubmit).toHaveBeenCalledWith('fail', { selfGraded: true });
  });
});

describe('Reveal', () => {
  it('shows the diff on a fail and the sections in order, with Probe for BR', async () => {
    const onNext = jest.fn();
    await render(<Reveal card={optionsCard} verdict="fail" response="C" onNext={onNext} />);
    expect(screen.getByTestId('verdict')).toHaveTextContent('fail');
    expect(screen.getByTestId('diff-chosen')).toHaveTextContent('- C');
    expect(screen.getByTestId('diff-correct')).toHaveTextContent('+ B');
    expect(screen.getByText('Why')).toBeTruthy();
    expect(screen.getByText('Why not')).toBeTruthy();
    expect(screen.queryByText('Handle')).toBeNull();
    expect(screen.getByText('Probe')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('next'));
    expect(onNext).toHaveBeenCalledTimes(1);
  });

  it('hides the diff on a pass and shows accepted[0] on a typed fail', async () => {
    const first = await render(<Reveal card={typedCard} verdict="pass" response="x" onNext={jest.fn()} />);
    expect(screen.queryByTestId('diff-chosen')).toBeNull();
    expect(screen.queryByText('Why not')).toBeNull();
    await first.unmount();
    await render(<Reveal card={typedCard} verdict="fail" response="restartPolicy: Never" onNext={jest.fn()} />);
    expect(screen.getByTestId('diff-correct')).toHaveTextContent('+ restartPolicy: Always');
  });
});
