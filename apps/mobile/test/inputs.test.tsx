import { fireEvent, render, screen, within } from '@testing-library/react-native';
import type { Card } from 'core';
import { shuffledOrder } from 'app';
import { OptionsInput } from '../src/components/OptionsInput';
import { OrderInput } from '../src/components/OrderInput';
import { Reveal } from '../src/components/Reveal';
import { RevealInput } from '../src/components/RevealInput';
import { TypedInput } from '../src/components/TypedInput';
import { VerdictDots } from '../src/components/VerdictDots';
import { colors } from '../src/theme';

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
const state = (testID: string) => screen.getByTestId(testID).props.accessibilityState;

describe('VerdictDots', () => {
  it('renders one dot-<i> per card', async () => {
    await render(<VerdictDots verdicts={['pass', 'fail', null]} current={2} />);
    expect(screen.getAllByTestId(/^dot-/).map((n) => n.props.testID)).toEqual(['dot-0', 'dot-1', 'dot-2']);
  });
});

describe('OptionsInput (controlled, 011 FR-007, FR-011)', () => {
  it('reports every tap and never submits; the chosen row reads selected', async () => {
    const onSelect = jest.fn();
    await render(<OptionsInput card={optionsCard} chosen="C" checked={false} onSelect={onSelect} />);
    await fireEvent.press(screen.getByTestId('option-C'));
    await fireEvent.press(screen.getByTestId('option-A'));
    expect(onSelect.mock.calls.map(([l]) => l)).toEqual(['C', 'A']);
    expect(state('option-C')).toEqual({ selected: true, disabled: false });
    expect(state('option-A')).toEqual({ selected: false, disabled: false });
    expect(screen.getByTestId('option-C')).toHaveStyle({ borderColor: colors.accent });
  });

  it('after Check disables the rows and colours the correct and the wrong one', async () => {
    const onSelect = jest.fn();
    await render(<OptionsInput card={optionsCard} chosen="C" checked onSelect={onSelect} />);
    await fireEvent.press(screen.getByTestId('option-A'));
    expect(onSelect).not.toHaveBeenCalled();
    expect(state('option-A').disabled).toBe(true);
    expect(screen.getByTestId('option-B')).toHaveStyle({ borderColor: colors.accent });
    expect(screen.getByTestId('option-C')).toHaveStyle({ borderColor: colors.error });
    expect(screen.getByTestId('option-A')).toHaveStyle({ borderColor: colors.hairline });
  });
});

describe('OrderInput (controlled)', () => {
  const order = shuffledOrder(orderCard.id, 5);

  it('shows the steps in the flow order, with ranks for placed ones', async () => {
    await render(<OrderInput card={orderCard} order={order} placed={[1, 3]} checked={false} onPlace={jest.fn()} onUndo={jest.fn()} />);
    expect(stepLetters()).toEqual(order.map((i) => `step-${String.fromCharCode(65 + i)}`));
    expect(within(screen.getByTestId('step-B')).getByText('1')).toBeTruthy();
    expect(within(screen.getByTestId('step-D')).getByText('2')).toBeTruthy();
    expect(within(screen.getByTestId('step-A')).getByText('·')).toBeTruthy();
    expect(state('step-B').disabled).toBe(true);
    expect(state('step-A').disabled).toBe(false);
  });

  it('reports place and undo, disables undo with nothing placed', async () => {
    const onPlace = jest.fn();
    const onUndo = jest.fn();
    const first = await render(<OrderInput card={orderCard} order={order} placed={[]} checked={false} onPlace={onPlace} onUndo={onUndo} />);
    await fireEvent.press(screen.getByTestId('step-D'));
    expect(onPlace).toHaveBeenCalledWith(3);
    expect(state('undo').disabled).toBe(true);
    await first.unmount();
    await render(<OrderInput card={orderCard} order={order} placed={[3]} checked={false} onPlace={onPlace} onUndo={onUndo} />);
    await fireEvent.press(screen.getByTestId('undo'));
    expect(onUndo).toHaveBeenCalledTimes(1);
    expect(screen.queryByTestId('submit')).toBeNull();
  });
});

describe('TypedInput (controlled)', () => {
  it('reports text and the done key, read-only once checked', async () => {
    const onType = jest.fn();
    const onSubmitEditing = jest.fn();
    const first = await render(<TypedInput text="" checked={false} onType={onType} onSubmitEditing={onSubmitEditing} />);
    await fireEvent.changeText(screen.getByTestId('typed'), '  restartPolicy:   Always ');
    expect(onType).toHaveBeenCalledWith('  restartPolicy:   Always ');
    await fireEvent(screen.getByTestId('typed'), 'submitEditing');
    expect(onSubmitEditing).toHaveBeenCalledTimes(1);
    await first.unmount();
    await render(<TypedInput text="x" checked onType={onType} onSubmitEditing={onSubmitEditing} />);
    expect(screen.getByTestId('typed').props.editable).toBe(false);
  });
});

describe('RevealInput (controlled)', () => {
  it('asks to reveal, then offers the self-grade until checked', async () => {
    const onReveal = jest.fn();
    const onSelfGrade = jest.fn();
    const first = await render(<RevealInput card={revealCard} revealed={false} checked={false} onReveal={onReveal} onSelfGrade={onSelfGrade} />);
    expect(screen.queryByText('go test ./...')).toBeNull();
    await fireEvent.press(screen.getByTestId('reveal'));
    expect(onReveal).toHaveBeenCalledTimes(1);
    await first.unmount();
    await render(<RevealInput card={revealCard} revealed checked={false} onReveal={onReveal} onSelfGrade={onSelfGrade} />);
    expect(screen.getByText('go test ./...')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('fail'));
    expect(onSelfGrade).toHaveBeenCalledWith('fail');
  });
});

describe('Reveal', () => {
  it('shows the diff on a fail and the sections in order, with Probe for BR, and no next button', async () => {
    await render(<Reveal card={optionsCard} verdict="fail" response="C" />);
    expect(screen.getByTestId('verdict')).toHaveTextContent('fail');
    expect(screen.getByTestId('diff-chosen')).toHaveTextContent('- C');
    expect(screen.getByTestId('diff-correct')).toHaveTextContent('+ B');
    expect(screen.getByText('Why')).toBeTruthy();
    expect(screen.getByText('Why not')).toBeTruthy();
    expect(screen.queryByText('Handle')).toBeNull();
    expect(screen.getByText('Probe')).toBeTruthy();
    expect(screen.queryByTestId('next')).toBeNull();
    expect(screen.queryByTestId('overrule')).toBeNull();
  });

  it('hides the diff on a pass, shows accepted[0] on a typed fail, and the overrule button when allowed', async () => {
    const first = await render(<Reveal card={typedCard} verdict="pass" response="x" />);
    expect(screen.queryByTestId('diff-chosen')).toBeNull();
    expect(screen.queryByText('Why not')).toBeNull();
    await first.unmount();
    const onOverrule = jest.fn();
    await render(<Reveal card={typedCard} verdict="fail" response="restartPolicy: Never" canOverrule onOverrule={onOverrule} />);
    expect(screen.getByTestId('diff-correct')).toHaveTextContent('+ restartPolicy: Always');
    await fireEvent.press(screen.getByTestId('overrule'));
    expect(onOverrule).toHaveBeenCalledTimes(1);
  });
});
