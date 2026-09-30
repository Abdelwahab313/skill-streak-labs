// 006 FR-009–FR-012: the WorkEmail screen over a kv map and the mocked record functions.
import { act, fireEvent, render, screen } from '@testing-library/react-native';

const mockKv = new Map<string, string>();
jest.mock('../src/db', () => ({
  getKv: jest.fn((key: string) => mockKv.get(key) ?? null),
  setKv: jest.fn((key: string, value: string) => void mockKv.set(key, value)),
  recordFakeDoorTap: jest.fn(),
  recordInvite: jest.fn(),
  recordWorkDomain: jest.fn(),
}));
jest.mock('../src/auth', () => ({ currentEmail: jest.fn(async () => null) }));

import { currentEmail } from '../src/auth';
import { recordFakeDoorTap, recordInvite, recordWorkDomain, setKv } from '../src/db';
import { WorkEmail } from '../src/screens/WorkEmail';

const CONSOLE = ['log', 'info', 'warn', 'error', 'debug'] as const;

async function setup(email: string | null = null, fromAccount = false) {
  (currentEmail as jest.Mock).mockResolvedValue(email);
  const onDone = jest.fn();
  const view = await render(<WorkEmail fromAccount={fromAccount} onDone={onDone} />);
  await act(async () => {});
  return { onDone, view };
}

/** FR-011: every setKv value and console argument seen so far that holds an `@`. */
const leaks = () =>
  [...(setKv as jest.Mock).mock.calls.flat(), ...CONSOLE.flatMap((m) => (console[m] as jest.Mock).mock.calls.flat())].filter(
    (v) => typeof v === 'string' && v.includes('@'),
  );

let spies: jest.SpyInstance[] = [];

beforeEach(() => {
  jest.clearAllMocks();
  mockKv.clear();
  spies = CONSOLE.map((m) => jest.spyOn(console, m).mockImplementation(() => {}));
});

afterEach(() => spies.forEach((s) => s.mockRestore()));

describe('WorkEmail (006 US2)', () => {
  it('prefills a work address from the account and leaves a free-mail one empty (FR-010)', async () => {
    const { view } = await setup('me@acme.example');
    expect(screen.getByTestId('work-email').props.value).toBe('me@acme.example');
    await view.unmount();
    await setup('me@gmail.com');
    expect(screen.getByTestId('work-email').props.value).toBe('');
    expect(screen.getByTestId('work-email').props.placeholder).toBe('you@company.com');
    expect(screen.getByText('work email?')).toBeTruthy();
    expect(screen.getByText('optional. we keep only the domain, to see which teams use skillstreak.')).toBeTruthy();
  });

  it('save records the domain only, stores it, marks asked, closes, and leaks no email (FR-011)', async () => {
    const { onDone } = await setup();
    await fireEvent.changeText(screen.getByTestId('work-email'), 'Me@Acme.Example ');
    await fireEvent.press(screen.getByTestId('work-save'));
    expect(recordWorkDomain).toHaveBeenCalledTimes(1);
    expect(recordWorkDomain).toHaveBeenCalledWith('acme.example');
    expect(setKv).toHaveBeenCalledWith('work_domain', 'acme.example');
    expect(mockKv.get('work_email_asked')).toBe('1');
    expect(onDone).toHaveBeenCalledTimes(1);
    expect(leaks()).toEqual([]);
    expect(recordFakeDoorTap).not.toHaveBeenCalled();
    expect(recordInvite).not.toHaveBeenCalled();
  });

  it('refuses a free-mail address with one sentence, records nothing, and skip still works (FR-010)', async () => {
    const { onDone } = await setup();
    await fireEvent.changeText(screen.getByTestId('work-email'), 'me@gmail.com');
    await fireEvent.press(screen.getByTestId('work-save'));
    expect(screen.getByTestId('work-error')).toHaveTextContent('that looks like a personal address — a work one, if you have it');
    expect(recordWorkDomain).not.toHaveBeenCalled();
    expect(onDone).not.toHaveBeenCalled();
    await fireEvent.changeText(screen.getByTestId('work-email'), 'nope');
    await fireEvent.press(screen.getByTestId('work-save'));
    expect(screen.getByTestId('work-error')).toHaveTextContent("that's not an email");
    expect(recordWorkDomain).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByTestId('work-skip'));
    expect(mockKv.get('work_email_asked')).toBe('1');
    expect(mockKv.get('work_domain')).toBeUndefined();
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it('skip marks the install asked, records nothing and closes (FR-009)', async () => {
    const { onDone } = await setup();
    expect(screen.getByTestId('work-skip')).toHaveTextContent('skip');
    await fireEvent.press(screen.getByTestId('work-skip'));
    expect(mockKv.get('work_email_asked')).toBe('1');
    expect(recordWorkDomain).not.toHaveBeenCalled();
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it('opened from Account, the second button reads back and closes (FR-012)', async () => {
    mockKv.set('work_domain', 'acme.example');
    const { onDone } = await setup('me@acme.example', true);
    expect(screen.getByTestId('work-skip')).toHaveTextContent('back');
    await fireEvent.press(screen.getByTestId('work-skip'));
    expect(onDone).toHaveBeenCalledTimes(1);
    expect(recordWorkDomain).not.toHaveBeenCalled();
  });
});
