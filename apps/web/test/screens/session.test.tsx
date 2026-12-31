import { act, cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useEffect, useState } from 'react';
import { RouterProvider, createMemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { shuffledOrder } from 'app';
import type { Bundle, Card } from 'core';
import { makePorts, type FakePorts } from '../../../../packages/app/test/fakes';
import { AppContext, type AppCtx, type Dots } from '../../src/app/context';
import { t } from '../../src/app/copy';
import { Layout } from '../../src/app/Layout';
import { Session } from '../../src/screens/Session';

const flag = vi.hoisted(() => ({ on: true }));
vi.mock('../../src/app/features', () => ({
  get TRACK_MAP() {
    return flag.on;
  },
}));

beforeEach(() => {
  flag.on = true;
});
afterEach(cleanup);

const p = (t: string) => [{ p: [{ t }] }];
const base = { track: 'go', level: 'L2', lesson: 1, q: 1, stem: p('stem'), why: p('because') } satisfies Partial<Card>;
const options: Card = {
  ...base,
  id: 'go-q01',
  format: 'mcq',
  input: 'options',
  options: [p('a'), p('b'), p('c'), p('d')],
  answer: { key: 'C' },
  whyNot: [{ ul: [[{ t: 'A) not a' }], [{ t: 'B) not b' }], [{ t: 'D) not d' }]] }],
};
const order: Card = { ...base, id: 'go-q02', format: 'order-steps', input: 'order', steps: [p('s0'), p('s1'), p('s2'), p('s3')], answer: { key: 'ABCD' } };
const typed: Card = { ...base, id: 'go-q03', format: 'fill-blank', input: 'typed', answer: { accepted: ['type'] } };
const reveal: Card = { ...base, id: 'go-q04', format: 'command-recall', input: 'reveal', answer: { reveal: p('go test') } };
const bundle: Bundle = { version: 't.1', tracks: ['go'], cards: [options, order, typed, reveal] };
const DAY = '2026-09-27';

function mount(cardIds: string[], onDone = vi.fn(), content = bundle) {
  const ports = makePorts();
  let dots: Dots | null = null;
  const ctx = { ports, setDots: (d: Dots | null) => (dots = d) } as unknown as AppCtx;
  const view = render(
    <>
      <AppContext.Provider value={ctx}>
        <Session bundle={content} session={{ localDay: DAY, cardIds }} onDone={onDone} />
      </AppContext.Provider>
    </>,
  );
  return { ports, view, onDone, dots: () => dots, user: userEvent.setup() };
}

const answers = (ports: FakePorts) => ports.storage.reviews.length;

describe('Session (FR-003, FR-004; 011 FR-011)', () => {
  it('options are radios in a radiogroup; the last click is the one checked', async () => {
    const { user } = mount([options.id]);
    expect(screen.getByRole('radiogroup')).toBeTruthy();
    expect(screen.getAllByRole('radio')).toHaveLength(4);
    await user.click(screen.getByTestId('option-B'));
    await user.click(screen.getByTestId('option-C'));
    expect(screen.getByTestId('option-C').getAttribute('aria-checked')).toBe('true');
    expect(screen.getByTestId('option-B').getAttribute('aria-checked')).toBe('false');
  });

  it('check is disabled until a choice; Check stores one review and moves focus to the verdict', async () => {
    const { user, ports, dots } = mount([options.id]);
    expect((screen.getByTestId('check') as HTMLButtonElement).disabled).toBe(true);
    await user.click(screen.getByTestId('option-A'));
    await user.click(screen.getByTestId('check'));
    expect(answers(ports)).toBe(1);
    const live = screen.getByTestId('verdict-region');
    expect(live.getAttribute('aria-live')).toBe('polite');
    expect(document.activeElement).toBe(live);
    expect(screen.getByTestId('option-A').getAttribute('data-state')).toBe('wrong');
    expect(screen.getByTestId('option-C').getAttribute('data-state')).toBe('correct');
    expect(dots()).toEqual({ verdicts: ['fail'], current: 0 });
    await user.click(screen.getByTestId('next'));
    expect(answers(ports)).toBe(1);
  });

  it('the primary action reads Next after a checked card and Finish after the last one', async () => {
    const { user } = mount([options.id, typed.id]);
    await user.click(screen.getByTestId('option-C'));
    await user.click(screen.getByTestId('check'));
    expect(screen.getByTestId('next').textContent).toBe(t('action.next'));
    await user.click(screen.getByTestId('next'));
    await user.type(screen.getByTestId('typed'), 'type');
    await user.click(screen.getByTestId('submit'));
    expect(screen.getByTestId('next').textContent).toBe(t('action.finish'));
  });

  it('2 then Enter selects B and checks; Enter again moves on', async () => {
    const { user, ports, onDone } = mount([options.id, typed.id]);
    await user.keyboard('2{Enter}');
    expect(answers(ports)).toBe(1);
    expect(ports.storage.reviews[0]).toMatchObject({ cardId: options.id, verdict: 'fail' });
    await user.keyboard('{Enter}');
    expect(screen.getByTestId('typed')).toBeTruthy();
    expect(onDone).not.toHaveBeenCalled();
  });

  it('order: 3 1 Backspace 1 2 4 places those positions and enables check at four', async () => {
    const { user } = mount([order.id]);
    const shown = shuffledOrder(order.id, 4);
    await user.keyboard('31{Backspace}12');
    expect((screen.getByTestId('check') as HTMLButtonElement).disabled).toBe(true);
    await user.keyboard('4');
    const placed = screen.getByTestId('placed').querySelectorAll('li');
    expect([...placed].map((li) => li.getAttribute('data-testid'))).toEqual([2, 0, 1, 3].map((pos) => `placed-${String.fromCharCode(65 + shown[pos]!)}`));
    expect((screen.getByTestId('check') as HTMLButtonElement).disabled).toBe(false);
  });

  it('digits typed in the field do not select; Enter in the field checks once', async () => {
    const { user, ports } = mount([typed.id]);
    await user.click(screen.getByTestId('typed'));
    await user.keyboard('1type{Enter}');
    expect(answers(ports)).toBe(1);
    expect(ports.storage.reviews[0]).toMatchObject({ verdict: 'fail' });
    expect((screen.getByTestId('typed') as HTMLInputElement).value).toBe('1type');
  });

  it('a typed fail shows both answers; overrule and Undo work until Next, which stores it (FR-032)', async () => {
    const { user, ports } = mount([typed.id, options.id]);
    await user.click(screen.getByTestId('typed'));
    await user.keyboard('typo{Enter}');
    expect([...screen.getByTestId('answer-pair').querySelectorAll('dd')].map((d) => d.textContent)).toEqual(['typo', 'type']);
    expect(screen.queryByText(/editor will check/i)).toBeNull();
    await user.click(screen.getByTestId('overrule'));
    expect(screen.getByTestId('verdict').textContent).toBe(t('verdict.overruled'));
    expect(ports.storage.reviews[0]!.overruled).toBe(false);
    await user.click(screen.getByTestId('undo-overrule'));
    expect(screen.getByTestId('verdict').textContent).toBe(t('verdict.fail'));
    expect(screen.getByTestId('overrule')).toBeTruthy();
    await user.click(screen.getByTestId('overrule'));
    await user.click(screen.getByTestId('next'));
    expect(ports.storage.reviews[0]!.overruled).toBe(true);
  });

  it('a wrong pick puts "Why not" for that pick first and the explanation starts collapsed (FR-030, FR-031)', async () => {
    const { user } = mount([options.id]);
    await user.click(screen.getByTestId('option-A'));
    await user.click(screen.getByTestId('check'));
    const titles = [...screen.getByTestId('verdict-region').querySelectorAll('h2')].map((h) => h.textContent);
    expect(titles[0]).toBe(t('section.whyNotMine', { option: 'A' }));
    expect(titles[1]).toBe(t('section.why'));
    expect(screen.getByTestId('explain-why').getAttribute('data-clamped')).toBe('true');
    expect(screen.getByTestId('explain-toggle').getAttribute('aria-expanded')).toBe('false');
  });

  it('the report sheet posts the card, bundle version, note and install (FR-057)', async () => {
    const fetch = vi.fn(async (_url: string, _init: RequestInit) => ({ ok: true, status: 202 }) as Response);
    vi.stubGlobal('fetch', fetch);
    const { user, ports } = mount([options.id]);
    ports.storage.setKv('install_id', 'inst-1');
    await user.click(screen.getByTestId('option-C'));
    await user.click(screen.getByTestId('check'));
    await user.click(screen.getByTestId('explain-toggle'));
    await user.click(screen.getByTestId('report'));
    await user.type(screen.getByTestId('report-note'), 'C is outdated');
    await user.click(screen.getByTestId('report-send'));
    expect(fetch).toHaveBeenCalledTimes(1);
    const [url, init] = fetch.mock.calls[0]!;
    expect(url).toMatch(/\/v1\/report$/);
    expect(JSON.parse(init.body as string)).toEqual({ card_id: options.id, bundle_version: 't.1', note: 'C is outdated', install_id: 'inst-1' });
    expect(screen.getByRole('status').textContent).toBe(t('report.sent'));
    vi.unstubAllGlobals();
  });

  it('Check, Submit and Next share one action slot under the primary-action anchor; the prompt is an anchor', async () => {
    const { user } = mount([options.id, typed.id]);
    const bar = () => document.querySelector('[data-anchor="primary-action"]')!;
    expect(document.querySelector('[data-anchor="prompt"]')).not.toBeNull();
    expect(bar().contains(screen.getByTestId('check'))).toBe(true);
    await user.click(screen.getByTestId('option-C'));
    await user.click(screen.getByTestId('check'));
    expect(bar().contains(screen.getByTestId('next'))).toBe(true);
    await user.click(screen.getByTestId('next'));
    expect(bar().contains(screen.getByTestId('submit'))).toBe(true);
  });

  it('the card meta names the track, the format and new or review', () => {
    mount([typed.id]);
    const items = [...screen.getByTestId('card-meta').querySelectorAll('.card-meta-track, .card-meta-kind > span')].map((e) => e.textContent);
    expect(items).toEqual(['Go', t('format.fillBlank'), t('card.new')]);
  });

  it('reveal, then the self-grade is the Check', async () => {
    const { user, ports } = mount([reveal.id]);
    await user.click(screen.getByTestId('reveal'));
    await user.click(screen.getByTestId('pass'));
    expect(ports.storage.reviews[0]).toMatchObject({ verdict: 'pass', selfGraded: true });
  });

  it('onDone fires after the last next', async () => {
    const { user, onDone } = mount([options.id]);
    await user.keyboard('3{Enter}{Enter}');
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it('select then unmount stores nothing (011 SC-004)', async () => {
    const { user, ports, view } = mount([options.id]);
    await user.keyboard('1');
    view.unmount();
    expect(answers(ports)).toBe(0);
  });

  it('logs verdict_ms through ports.log', async () => {
    const { user, ports } = mount([options.id]);
    await user.keyboard('3{Enter}');
    await act(async () => {});
    expect(ports.logged.map(([n]) => n)).toEqual(['verdict_ms']);
  });
});

describe('XP on the verdict (016 US1)', () => {
  /** The same cards, each worth its difficulty. */
  const rated: Bundle = { ...bundle, cards: bundle.cards.map((c) => ({ ...c, difficulty: 4 })) };
  const rate = (id: string, content = rated) => mount([id], undefined, content);
  const xp = () => screen.queryByTestId('verdict-xp')?.textContent ?? null;

  it.each([
    ['right', 'C', '+4 XP'],
    ['wrong', 'A', '+1 XP'],
  ])('AC-47 a %s answer shows the XP it earns, the same as its review stores', async (_name, key, want) => {
    const { user, ports } = rate(options.id);
    await user.click(screen.getByTestId(`option-${key}`));
    expect(xp()).toBeNull();
    await user.click(screen.getByTestId('check'));
    expect(xp()).toBe(want);
    expect(`+${ports.storage.reviews[0]!.xp} XP`).toBe(want);
    expect(screen.getByTestId('verdict-region').contains(screen.getByTestId('verdict-xp'))).toBe(true);
  });

  it("AC-47 I didn't on a reveal card shows +1", async () => {
    const { user } = rate(reveal.id);
    await user.click(screen.getByTestId('reveal'));
    await user.click(screen.getByTestId('fail'));
    expect(screen.getByTestId('verdict').textContent).toBe(t('verdict.selfFail'));
    expect(xp()).toBe('+1 XP');
  });

  it('AC-48 an overrule shows the difficulty, and Undo shows +1 again', async () => {
    const { user } = rate(typed.id);
    await user.type(screen.getByTestId('typed'), 'typo{Enter}');
    expect(xp()).toBe('+1 XP');
    await user.click(screen.getByTestId('overrule'));
    expect(xp()).toBe('+4 XP');
    await user.click(screen.getByTestId('undo-overrule'));
    expect(xp()).toBe('+1 XP');
  });

  it('AC-49 without a difficulty a right or overruled answer shows no XP, a wrong one +1', async () => {
    const { user } = rate(typed.id, bundle);
    await user.type(screen.getByTestId('typed'), 'typo{Enter}');
    expect(xp()).toBe('+1 XP');
    await user.click(screen.getByTestId('overrule'));
    expect(xp()).toBeNull();
    cleanup();
    const right = rate(options.id, bundle);
    await right.user.keyboard('3{Enter}');
    expect(screen.getByTestId('verdict').textContent).toBe(t('verdict.pass'));
    expect(xp()).toBeNull();
  });

  it('an answer storage refused as a duplicate shows no XP', async () => {
    const { user, ports } = rate(options.id);
    ports.storage.answer = () => null;
    await user.keyboard('3{Enter}');
    expect(screen.getByTestId('verdict')).toBeTruthy();
    expect(xp()).toBeNull();
  });

  it('shows no XP with TRACK_MAP off', async () => {
    flag.on = false;
    const { user } = rate(options.id);
    await user.keyboard('3{Enter}');
    expect(screen.getByTestId('verdict')).toBeTruthy();
    expect(xp()).toBeNull();
  });
});

describe('Close (FR-041, change 9)', () => {
  function Shell({ ports, router }: { ports: FakePorts; router: ReturnType<typeof createMemoryRouter> }) {
    const [dots, setDots] = useState<Dots | null>(null);
    const ctx = { ports, email: null, view: { updateRequired: false }, dots, setDots } as unknown as AppCtx;
    return (
      <AppContext.Provider value={ctx}>
        <RouterProvider router={router} />
      </AppContext.Provider>
    );
  }

  it('closing mid-session keeps every answer, and coming back resumes at the first unanswered card', async () => {
    const ports = makePorts();
    const cardIds = [options.id, typed.id, reveal.id];
    const router = createMemoryRouter(
      [
        {
          element: <Layout />,
          children: [
            { path: '/', element: <Session bundle={bundle} session={{ localDay: DAY, cardIds }} onDone={() => {}} /> },
            { path: '/profile', element: <p data-testid="profile" /> },
          ],
        },
      ],
      { initialEntries: ['/'] },
    );
    render(<Shell ports={ports} router={router} />);
    const user = userEvent.setup();
    await user.keyboard('3{Enter}');
    expect(answers(ports)).toBe(1);

    const close = screen.getByTestId('session-close');
    expect(close.getAttribute('aria-label')).toBe(t('action.close'));
    await user.click(close);
    expect(screen.getByTestId('profile')).toBeTruthy();
    expect(screen.queryByTestId('session-close')).toBeNull();
    expect(answers(ports)).toBe(1);

    await act(() => router.navigate('/'));
    expect(screen.getByTestId('typed')).toBeTruthy();
    expect(screen.getByTestId('progress').querySelector('[aria-valuenow]')!.getAttribute('aria-valuenow')).toBe('2');
    expect(answers(ports)).toBe(1);
  });

  it('shows only while a session is on screen', () => {
    const ports = makePorts();
    const router = createMemoryRouter([{ element: <Layout />, children: [{ path: '/', element: <p /> }] }], { initialEntries: ['/'] });
    render(<Shell ports={ports} router={router} />);
    expect(screen.queryByTestId('session-close')).toBeNull();
  });
});

describe('progress segments (FR-028, SC-006)', () => {
  it('reach the header in the layout phase, before any passive effect, so the first paint has them', () => {
    const ports = makePorts();
    const log: string[] = [];
    const ctx = { ports, setDots: (d: Dots | null) => d && log.push('dots') } as unknown as AppCtx;
    function Passive() {
      useEffect(() => void log.push('passive'), []);
      return null;
    }
    render(
      <AppContext.Provider value={ctx}>
        <Passive />
        <Session bundle={bundle} session={{ localDay: DAY, cardIds: [options.id] }} onDone={vi.fn()} />
      </AppContext.Provider>,
    );
    expect(log[0]).toBe('dots');
  });
});

/** A stand-in for the Web Animations API jsdom lacks: every element reports one running animation. */
function stubAnimations() {
  let finish!: () => void;
  const finished = new Promise<void>((resolve) => (finish = resolve));
  const proto = Element.prototype as unknown as { getAnimations?: () => unknown[] };
  proto.getAnimations = () => [{ finished }];
  return { finish: async () => act(async () => finish()), restore: () => delete proto.getAnimations };
}

describe('advance motion (FR-037)', () => {
  it('Next is never blocked: two quick advances land on the third card, answerable at once', async () => {
    const { user } = mount([options.id, reveal.id, typed.id]);
    expect(screen.getByTestId('card').closest('main')?.hasAttribute('data-enter')).toBe(false);
    await user.click(screen.getByTestId('option-C'));
    await user.click(screen.getByTestId('check'));
    await user.click(screen.getByTestId('next'));
    await user.click(screen.getByTestId('reveal'));
    await user.click(screen.getByTestId('pass'));
    await user.click(screen.getByTestId('next'));
    const field = screen.getByTestId('typed') as HTMLInputElement;
    expect(field.disabled).toBe(false);
    expect(field.closest('main')?.hasAttribute('data-enter')).toBe(true);
    expect(document.querySelector('[inert]')).toBeNull();
  });

  it('the answered card leaves as an inert copy with no test ids, anchors or roles, gone when its motion ends', async () => {
    const anim = stubAnimations();
    try {
      const { user } = mount([options.id, typed.id]);
      await user.click(screen.getByTestId('option-C'));
      await user.click(screen.getByTestId('check'));
      await user.keyboard('{Enter}');
      const copy = document.querySelector<HTMLElement>('.session[data-leaving]');
      expect(copy).not.toBeNull();
      expect(copy!.getAttribute('aria-hidden')).toBe('true');
      expect(copy!.inert).toBe(true);
      expect(copy!.querySelector('[data-testid], [data-anchor], [role], [id], .action-bar')).toBeNull();
      expect(screen.getAllByTestId('card')).toHaveLength(1);
      expect((screen.getByTestId('typed') as HTMLInputElement).disabled).toBe(false);
      await anim.finish();
      expect(document.querySelector('.session[data-leaving]')).toBeNull();
    } finally {
      anim.restore();
    }
  });
});
