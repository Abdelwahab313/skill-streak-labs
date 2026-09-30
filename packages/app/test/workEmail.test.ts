import domains from 'free-email-domains';
import { describe, expect, it } from 'vitest';
import { domainOf, isFreeMail, reduceWorkEmail, workEmailDue, type WorkEmailState } from '../src/flows/workEmail';
import { FakeStorage } from './fakes';

describe('domainOf and isFreeMail (006 FR-010, SC-004)', () => {
  it('takes the trimmed, lower-cased part after @ of a valid email', () => {
    expect(domainOf('Me@Acme.Example ')).toBe('acme.example');
    expect(domainOf('me@sub.acme.example')).toBe('sub.acme.example');
    expect(domainOf('nope')).toBeNull();
  });

  it('refuses every domain of the installed list and accepts a work one', () => {
    expect(domains.length).toBe(14_324);
    const missed: string[] = [];
    for (const d of domains) {
      if (!isFreeMail(d) || domainOf(`e@${d}`) !== d) missed.push(d);
    }
    expect(missed).toEqual([]);
    expect(isFreeMail('acme.example')).toBe(false);
  });
});

describe('workEmailDue (006 FR-009)', () => {
  it('is true until work_email_asked is 1', () => {
    const storage = new FakeStorage();
    expect(workEmailDue(storage)).toBe(true);
    storage.setKv('work_email_asked', '1');
    expect(workEmailDue(storage)).toBe(false);
  });
});

describe('reduceWorkEmail', () => {
  const idle: WorkEmailState = { email: '', error: null, stored: null };

  it('sets the email, an error key, and the saved domain', () => {
    const typed = reduceWorkEmail(idle, { type: 'setEmail', text: 'me@acme.example' });
    expect(typed).toEqual({ ...idle, email: 'me@acme.example' });
    const invalid = reduceWorkEmail(typed, { type: 'invalid', key: 'work.errFree' });
    expect(invalid.error).toBe('work.errFree');
    expect(reduceWorkEmail(invalid, { type: 'invalid', key: 'field.errEmail' }).error).toBe('field.errEmail');
    const saved = reduceWorkEmail(invalid, { type: 'saved', domain: 'acme.example' });
    expect(saved).toEqual({ ...typed, stored: 'acme.example', error: null });
  });
});
