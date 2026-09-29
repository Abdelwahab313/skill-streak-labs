// @vitest-environment jsdom
// The skin is per install, defaults to terminal, and reaches no flow (FR-013, FR-014, SC-006).
import { act, renderHook } from '@testing-library/react';
import type { Card } from 'core';
import { describe, expect, it } from 'vitest';
import { copyFor } from '../src/copy';
import { initOnboarding, reduceOnboarding, type OnboardingEvent } from '../src/flows/onboarding';
import { initSession, reduceSession, type SessionEvent } from '../src/flows/session';
import { useTracks } from '../src/flows/tracks';
import { readSkin, useSkin } from '../src/skin';
import { makePorts } from './fakes';

describe('readSkin and useSkin', () => {
  it('defaults to terminal for a missing or unknown value', () => {
    const ports = makePorts();
    expect(readSkin(ports.storage)).toBe('terminal');
    ports.storage.setKv('skin', 'dark');
    expect(readSkin(ports.storage)).toBe('terminal');
    ports.storage.setKv('skin', 'plain');
    expect(readSkin(ports.storage)).toBe('plain');
  });

  it('persists a change under kv.skin and re-renders with it', () => {
    const ports = makePorts();
    const hook = renderHook(() => useSkin(ports.storage));
    expect(hook.result.current.skin).toBe('terminal');
    act(() => hook.result.current.setSkin('plain'));
    expect(ports.storage.getKv('skin')).toBe('plain');
    expect(hook.result.current.skin).toBe('plain');
    expect(copyFor(hook.result.current.skin)['verdict.fail']).toBe('incorrect');
    const again = renderHook(() => useSkin(ports.storage));
    expect(again.result.current.skin).toBe('plain');
  });
});

describe('the skin changes no behaviour (SC-006)', () => {
  const p = (t: string) => [{ p: [{ t }] }];
  const card: Card = { id: 'c1', track: 'go', level: 'L2', lesson: 1, q: 1, format: 'mcq', input: 'options', stem: p('s'), why: p('w'), options: [p('a'), p('b'), p('c'), p('d')], answer: { key: 'B' } };
  const cards = new Map([[card.id, card]]);
  const sessionScript: SessionEvent[] = [
    { type: 'select', letter: 'A' }, { type: 'select', letter: 'B' }, { type: 'checked', verdict: 'pass', response: 'B', reviewId: 1 }, { type: 'next', now: 5 },
  ];
  const onboardingScript: OnboardingEvent[] = [
    { type: 'toggle', track: 'go' }, { type: 'toggle', track: 'rust' }, { type: 'continue' }, { type: 'setGoal', track: 'go', goal: 'learn' },
  ];

  function runAll(skin: 'terminal' | 'plain') {
    const ports = makePorts();
    ports.storage.setKv('skin', skin);
    ports.storage.completeOnboarding([{ track: 'go', goal: 'refresh' }]);
    const session = sessionScript.reduce((s, e) => reduceSession(s, e, cards), initSession([card.id], [], cards, 0));
    const onboarding = onboardingScript.reduce(reduceOnboarding, initOnboarding());
    const tracks = renderHook(() => useTracks({ bundleTracks: ['go', 'rust'], ports }));
    act(() => tracks.result.current.add('rust', 'polish'));
    return { session, onboarding, tracks: tracks.result.current.active, events: ports.storage.events.filter((e) => !e.startsWith('setKv skin')) };
  }

  it('gives identical states under both skins', () => {
    expect(runAll('plain')).toEqual(runAll('terminal'));
  });
});
