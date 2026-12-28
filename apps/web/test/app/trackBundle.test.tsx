// 016 FR-004: a track's bundle for its page, read beside today's content and never into it.
import { act, cleanup, render } from '@testing-library/react';
import type { Bundle } from 'core';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { makePorts } from '../../../../packages/app/test/fakes';
import { App } from '../../src/app/App';
import { useApp, type AppCtx } from '../../src/app/context';
import { TRACK_MAP } from '../../src/app/features';
import type { Booted } from '../../src/boot/types';

const seen = vi.hoisted(() => ({ ctx: null as unknown }));
vi.mock('../../src/app/router', () => ({
  setGuards: () => {},
  routes: [
    {
      path: '*',
      Component: () => {
        seen.ctx = useApp();
        return null;
      },
    },
  ],
}));
const ctx = () => seen.ctx as AppCtx;

afterEach(cleanup);

const bundle: Bundle = { version: 'v1', tracks: ['go', 'rust'], cards: [] };
const rust: Bundle = { version: 'v1', tracks: ['rust'], cards: [] };

async function mount(...answers: Awaited<ReturnType<Booted['loadTrack']>>[]) {
  const ports = makePorts();
  ports.storage.completeOnboarding([{ track: 'go', goal: 'learn' }]);
  const loadTrack = vi.fn<Booted['loadTrack']>();
  for (const a of answers) loadTrack.mockResolvedValueOnce(a);
  const content = { state: 'ready' as const, pending: [] };
  const loadContent = vi.fn(async () => ({ bundle: { ...bundle, version: 'v2' }, content, sizes: { go: 3 } }));
  render(<App boot={{ ports, bundle, content, sizes: { go: 1, rust: 2 }, version: '1.0.0', keepWhich: null, loadContent, loadTrack }} />);
  await act(async () => {});
  return { loadTrack, loadContent };
}
const ask = () => act(() => ctx().trackBundle('rust'));

describe('trackBundle', () => {
  it('the suite runs with the 016 flag on', () => {
    expect(TRACK_MAP).toBe(true);
  });

  it('returns the track and leaves the bundle the same object', async () => {
    const { loadTrack, loadContent } = await mount(rust);
    expect(ctx().sizes).toEqual({ go: 1, rust: 2 });
    expect(await ask()).toBe(rust);
    expect(loadTrack).toHaveBeenCalledExactlyOnceWith('rust');
    expect(loadContent).not.toHaveBeenCalled();
    expect(ctx().bundle).toBe(bundle);
  });

  it.each(['gone', 'offline'] as const)('%s passes through with no reload', async (answer) => {
    const { loadContent } = await mount(answer);
    expect(await ask()).toBe(answer);
    expect(loadContent).not.toHaveBeenCalled();
  });

  it('stale (410): reloads the content, then tries once more', async () => {
    const { loadTrack, loadContent } = await mount('stale', rust);
    expect(await ask()).toBe(rust);
    expect(loadContent).toHaveBeenCalledTimes(1);
    expect(loadContent.mock.invocationCallOrder[0]).toBeLessThan(loadTrack.mock.invocationCallOrder[1]!);
    expect(ctx().sizes).toEqual({ go: 3 });
  });

  it('stale twice is offline', async () => {
    const { loadTrack, loadContent } = await mount('stale', 'stale');
    expect(await ask()).toBe('offline');
    expect(loadTrack).toHaveBeenCalledTimes(2);
    expect(loadContent).toHaveBeenCalledTimes(1);
  });
});
