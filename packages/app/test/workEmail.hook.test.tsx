// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useWorkEmail, workEmailDue } from '../src/flows/workEmail';
import { makePorts, type FakePorts } from './fakes';

const CONSOLE = ['log', 'info', 'warn', 'error', 'debug'] as const;

/** FR-011: every value handed to setKv and every console argument, so a test can prove no email leaked. */
function leakSpy(ports: FakePorts) {
  const seen: unknown[] = [];
  vi.spyOn(ports.storage, 'setKv').mockImplementation((key, value) => {
    seen.push(value);
    ports.storage.kv.set(key, value);
  });
  for (const m of CONSOLE) vi.spyOn(console, m).mockImplementation((...args: unknown[]) => void seen.push(...args));
  return () => seen.filter((v) => typeof v === 'string' && v.includes('@'));
}

function setup(email: string | null = null) {
  const ports = makePorts();
  ports.auth.email = email;
  const done = vi.fn();
  return { ports, done, hook: mount(ports, done) };
}

const mount = (ports: FakePorts, done: () => void) => renderHook(() => useWorkEmail({ ports, onDone: done }));
const flush = () => act(async () => {});

afterEach(() => vi.restoreAllMocks());

describe('useWorkEmail (006 FR-009–FR-012, SC-004)', () => {
  it('prefills a work address from the account, not a free-mail one', async () => {
    const work = setup('me@acme.example');
    await flush();
    expect(work.hook.result.current.email).toBe('me@acme.example');
    const free = setup('me@gmail.com');
    await flush();
    expect(free.hook.result.current.email).toBe('');
  });

  it('save records the domain only, marks asked, closes, and leaks no email (FR-011)', async () => {
    const { ports, done, hook } = setup();
    const leaks = leakSpy(ports);
    await flush();
    act(() => hook.result.current.setEmail('Me@Acme.Example '));
    act(() => hook.result.current.save());
    expect(ports.storage.calls.recordWorkDomain).toEqual(['acme.example']);
    expect(ports.storage.getKv('work_domain')).toBe('acme.example');
    expect(ports.storage.getKv('work_email_asked')).toBe('1');
    expect(done).toHaveBeenCalledTimes(1);
    expect(leaks()).toEqual([]);
    hook.unmount();
    const again = mount(ports, done);
    expect(again.result.current.stored).toBe('acme.example');
    expect(workEmailDue(ports.storage)).toBe(false);
  });

  it('refuses a free-mail address with work.errFree and records nothing', async () => {
    const { ports, done, hook } = setup();
    await flush();
    act(() => hook.result.current.setEmail('me@gmail.com'));
    act(() => hook.result.current.save());
    expect(hook.result.current.error).toBe('work.errFree');
    expect(ports.storage.calls.recordWorkDomain).toEqual([]);
    expect(done).not.toHaveBeenCalled();
    act(() => hook.result.current.setEmail('nope'));
    act(() => hook.result.current.save());
    expect(hook.result.current.error).toBe('field.errEmail');
    expect(ports.storage.calls.recordWorkDomain).toEqual([]);
  });

  it('skip marks asked, closes and records nothing (FR-009)', async () => {
    const { ports, done, hook } = setup();
    await flush();
    act(() => hook.result.current.skip());
    expect(ports.storage.getKv('work_email_asked')).toBe('1');
    expect(ports.storage.getKv('work_domain')).toBeNull();
    expect(ports.storage.calls.recordWorkDomain).toEqual([]);
    expect(done).toHaveBeenCalledTimes(1);
  });
});
