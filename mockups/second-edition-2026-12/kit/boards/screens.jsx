const React = window.React;
import { S, c, TRACKS, MORE, CARD_CONTRACT, CARD_SCHEMA, CARD_REVIEW, CARD_TYPED, CARD_REVEAL, CARD_ORDER, LAUNCH, STANDING, STANDING_FULL, RUNS, Card, Checked, blank, ready, grade } from './data.jsx';

const NAV = [{ id: 'practice', label: 'Practice', icon: 'code' }, { id: 'standing', label: 'Standing', icon: 'people', value: '#8' }, { id: 'profile', label: 'Profile', icon: 'person' }];
export const DAY1 = [
  { id: 'agentic', name: 'Agentic engineering', mono: 'AE', goal: 'Learn', met: 0, total: 371, due: 4, recall: 0, domains: TRACKS[0].domains.map(d => ({ ...d, met: 0 })) },
  { id: 'kubernetes', name: 'Kubernetes', mono: 'K8', goal: 'Polish', met: 0, total: 388, due: 2, recall: 0, domains: TRACKS[1].domains.map(d => ({ ...d, met: 0 })) },
];
const stack = gap => ({ display: 'flex', flexDirection: 'column', gap });

// Every signed-in screen shares this shell: the track list on the left, with the three destinations under it.
export function Shell({ at, go, left = 12, total = 12, tracks = TRACKS, bar, barEnd, footer, aside, children }) {
  const [rail, setRail] = React.useState(false), [drawer, setDrawer] = React.useState(false);
  React.useEffect(() => { const k = e => { if (e.key === '[' && !e.target.closest('input, textarea')) setRail(r => !r); }; document.addEventListener('keydown', k); return () => document.removeEventListener('keydown', k); }, []);
  const side = p => <S.TrackSidebar tracks={tracks} more={MORE} nav={NAV} value={at} onChange={v => { setDrawer(false); go(v); }} today={{ left, total }} collapsed={rail} onToggle={() => setRail(!rail)} {...p} />;
  return <S.Workspace sidebar={side()} drawer={drawer ? side({ drawer: true, onClose: () => setDrawer(false) }) : null} onMenu={() => setDrawer(true)} bar={bar} barEnd={barEnd} footer={footer} aside={aside}>{children}</S.Workspace>;
}

export function OnboardingPick({ picks, setPicks, next }) {
  const [refused, setRefused] = React.useState(null);
  const toggle = t => { if (picks.includes(t)) { setPicks(picks.filter(x => x !== t)); setRefused(null); } else if (picks.length >= 3) setRefused(t); else { setPicks([...picks, t]); setRefused(null); } };
  return (
    <div>
      <S.Header start={<S.BrandMark />} end={<S.Button variant="quiet" label="Already have an account? Sign in" />} />
      <div className="form-col">
        <div className="page-head"><p className="t-label ink-2">Step 1 of 2</p><h1 className="t-title">What do you want to keep sharp?</h1><p className="t-body ink-2">Pick up to three. Today's cards come from these.</p></div>
        <div className="pick-grid" role="group" aria-label="Tracks">{LAUNCH.map(t => <S.TrackPick key={t} name={t} picked={picks.includes(t)} refused={refused === t} onToggle={() => toggle(t)} />)}</div>
        {refused && <S.CapMessage text={`Up to 3 at a time, so a day stays near five minutes. Unpick one to swap in ${refused}.`} />}
        <div style={stack(12)}>
          <p className="t-caption ink-2">{picks.length ? `${picks.length} of 3 picked` : 'Pick at least one to continue'}</p>
          <S.Button variant="primary" block label="Continue" kbd="↵" disabled={!picks.length} onClick={next} />
          <p className="t-caption ink-2">About five minutes a day</p>
        </div>
      </div>
    </div>
  );
}

export function OnboardingGoals({ picks, goals, setGoals, back, next }) {
  const missing = picks.filter(t => !goals[t]);
  return (
    <div>
      <S.Header start={<S.BackButton onClick={back} />} center={<S.BrandMark glyphOnly />} />
      <div className="form-col">
        <div className="page-head"><p className="t-label ink-2">Step 2 of 2</p><h1 className="t-title">Where are you with each?</h1><p className="t-body ink-2">This sets where each track starts: Learn at the basics, Refresh past them, Polish at the hard cards. You can change it later.</p></div>
        <div style={stack(12)}>{picks.map(t => <S.TrackRow key={t} name={t} goal={goals[t] || null} missing={!goals[t]} onGoal={g => setGoals({ ...goals, [t]: g })} />)}</div>
        <div style={stack(12)}>
          {missing.length > 0 && <p className="t-caption ink-2">Set a goal for {missing.join(' and ')} to start</p>}
          <S.Button variant="primary" block label="Start my first cards" kbd="↵" disabled={missing.length > 0} onClick={next} />
        </div>
      </div>
    </div>
  );
}

export const SESSION = [CARD_CONTRACT, CARD_TYPED, CARD_REVEAL, CARD_ORDER, CARD_REVIEW, CARD_SCHEMA];
export function Session({ go, finish, cards = SESSION, start = 0, total = 12, first = 7, at = 'today', preset, tracks, todayLeft }) {
  const [i, setI] = React.useState(start), [st, setSt] = React.useState(preset || blank());
  const card = cards[i], checked = !!st.checked, last = i === cards.length - 1;
  const can = ready(card, st);
  const check = () => { if (can && !checked) setSt({ ...st, checked: true }); };
  const next = () => { if (last) finish && finish(); else { setI(i + 1); setSt(blank()); } };
  const act = () => (checked ? next() : check());
  const panel = React.useRef(null);
  React.useEffect(() => { if (checked && panel.current) { const el = panel.current.querySelector('.verdict-panel'); el && el.focus({ preventScroll: false }); } }, [checked]);
  React.useEffect(() => { const k = e => {
      if (e.metaKey || e.ctrlKey || e.altKey || e.target.closest('input, textarea')) return;
      if (e.key === 'Enter') { const b = e.target.closest('button'); if (b && !b.classList.contains('opt')) return; e.preventDefault(); return act(); }
      if (checked || e.target.closest('.opt-list')) return;
      const n = /^[1-9]$/.test(e.key) ? +e.key - 1 : -1;
      if (card.input === 'order') { if (n >= 0 && n < card.steps.length && !st.placed.includes(n)) setSt({ ...st, placed: [...st.placed, n] }); return; }
      if (!card.options) return;
      const o = card.options.find(x => x.letter.toLowerCase() === e.key.toLowerCase()) || card.options[n];
      if (!o) return;
      const v = st.value || [];
      setSt({ ...st, value: card.multi ? (v.includes(o.letter) ? v.filter(x => x !== o.letter) : [...v, o.letter]) : o.letter });
    }; document.addEventListener('keydown', k); return () => document.removeEventListener('keydown', k); });
  const missTyped = checked && card.input === 'typed' && grade(card, st) === 'fail' && !st.overruled;
  const secondary = !checked ? (card.input === 'reveal' ? null : <S.Button label="Skip for now" onClick={next} />)
    : missTyped ? <S.Button label="Count mine as right" onClick={() => setSt({ ...st, overruled: true })} /> : null;
  const primary = card.input === 'reveal' && !checked ? null : <S.Button variant="primary" label={checked ? (last ? 'Finish' : 'Next card') : 'Check'} kbd="↵" disabled={!checked && !can} onClick={act} />;
  return (
    <Shell at={at} go={go} tracks={tracks} left={todayLeft ?? total - (first + i) + (checked ? 0 : 1)} total={todayLeft != null ? 12 : total}
      bar={<S.ProgressSegments current={first + i} total={total} />} barEnd={<S.IconButton icon="close" label="Leave the session" onClick={() => go('home')} />}
      footer={primary || secondary ? <S.ActionBar contained secondary={secondary} primary={primary} /> : null}>
      <div key={i} className="session" data-enter ref={panel} style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
        <Card card={card} st={st} set={setSt} checked={checked} onSubmit={check} />
        {checked && <Checked card={card} st={st} />}
      </div>
    </Shell>
  );
}

export function Done({ go, first, signIn }) {
  return (
    <Shell at="today" go={go} left={0} tracks={(first ? DAY1.map((t, i) => ({ ...t, met: i ? 2 : 4 })) : TRACKS).map(t => ({ ...t, due: 0 }))}
      aside={<><S.GhostRace runs={first ? [{ when: 'Today', right: 4, total: 6, time: '5m 40s', today: true }] : RUNS} note="Your own runs only. Nobody else is ranked here." /><div style={{ display: 'flex', gap: 16, flexWrap: 'wrap' }}>{first ? <S.Seal figure="7" label="Seven days in a row" sub="1 of 7" /> : <><S.Seal earned figure="14" label="Two weeks in a row" sub="Today" /><S.Seal figure="30" label="Thirty days in a row" sub="14 of 30" /></>}</div></>}>
      <header className="page-head"><p className="t-label ink-2">Done</p><p className="t-summary">{first ? '5m 40s · 4 of 6 right' : '4m 12s · 10 of 12 right'}</p></header>
      <div style={stack(20)}>
        {first ? <><p className="t-title">Day one.</p><p className="t-body ink-2">Come back tomorrow to make it two.</p></> : <S.StreakNumber days={14} seal />}
        <S.WeekRow week={first ? ['none', 'none', 'none', 'none', 'done', 'future', 'future'] : ['done', 'done', 'freeze', 'done', 'done', 'future', 'future']} sealAt={4} />
      </div>
      <S.Figures items={[{ label: 'XP today', value: first ? '+16' : '+31', mark: true }, { label: 'Agentic engineering', value: first ? '+11' : '+19', note: first ? '11 in all' : '412 in all' }, { label: 'Kubernetes', value: first ? '+5' : '+12', note: first ? '5 in all' : '1,907 in all' }]} />
      <section className="page-section">
        <h2 className="t-heading">Two to fix</h2>
        <S.RowGroup><S.Row title="Where the question goes in a long-document prompt" sub="Agentic engineering" value="Tomorrow" /><S.Row title="What a Service does with no ready pods" sub="Kubernetes" value="Tomorrow" /></S.RowGroup>
        <p className="t-caption ink-2">The scheduler brings both back tomorrow. You don't need to do anything.</p>
      </section>
      <section className="page-section">
        <h2 className="t-heading">Got 10 minutes?</h2>
        <S.RowGroup><S.Row title="Review: the retry helper" sub="Practice · Node.js" chevron onClick={() => go('practice')} /></S.RowGroup>
        <p className="t-caption ink-2">Practice is optional and doesn't change your streak.</p>
      </section>
      <S.Notice text="Back up your progress" sub="An account keeps your streak and cards safe and carries them to another browser or device." action={{ label: 'Sign in', onClick: signIn || (() => go('signin')) }} />
      <p className="t-caption ink-2">Tomorrow's cards open at 04:00</p>
    </Shell>
  );
}

export function Today({ go, start }) {
  return (
    <Shell at="today" go={go} aside={<><S.Standing title="This week" rows={STANDING} note="23 learners who started the same week as you." action={<S.Button variant="quiet" label="See all" onClick={() => go('standing')} />} /><S.GhostRace runs={RUNS.slice(1)} /></>}>
      <header style={stack(20)}><S.StreakNumber days={13} highlight={false} /><S.WeekRow week={['done', 'done', 'freeze', 'done', 'today', 'future', 'future']} /></header>
      <S.TodayCard due={9} fresh={3} onStart={start} />
      <S.Figures items={[{ label: 'XP in all', value: '2,846' }, { label: 'Cards met', value: '313', note: 'of 1,120' }, { label: 'Best streak', value: '23', note: 'days' }]} />
      <section className="page-section">
        <h2 className="t-heading">Your tracks</h2>
        {TRACKS.map(t => <button key={t.id} type="button" onClick={() => go(t.id)} style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr) auto', gap: 16, alignItems: 'end', textAlign: 'left' }}><S.ProgressLine label={`${t.name} · ${t.goal}`} met={t.met} total={t.total} /><S.Tally level={t.recall} /></button>)}
      </section>
    </Shell>
  );
}

const MAP_AE = [
  { level: 'L1', name: 'Foundations', met: 41, total: 120, groups: [{ domain: 'Prompt structure', lessons: [['Prompt structure basics', 10, 10], ['Examples and formats', 6, 12]] }, { domain: 'Context window', lessons: [['Context window budget', 9, 11], ['Long documents', 4, 12]] }, { domain: 'Tool calling', lessons: [['Tool calling basics', 8, 10], ['Parallel and chained calls', 4, 13]] }] },
  { level: 'L2', name: 'Building agents', met: 23, total: 141, groups: [{ domain: 'Tool calling', lessons: [['Tool schema design', 7, 12], ['Errors and retries', 0, 11]] }, { domain: 'Evals', lessons: [['Writing a first eval', 6, 14]] }] },
  { level: 'L3', name: 'In production', met: 0, total: 110, groups: [] },
];
const MAP = [
  { level: 'L1', name: 'Foundations', met: 96, total: 96, groups: [{ domain: 'Workloads', lessons: [['Pods and containers', 12, 12], ['Deployments and ReplicaSets', 14, 14]] }, { domain: 'Networking', lessons: [['Services and endpoints', 11, 11], ['DNS inside the cluster', 9, 9]] }] },
  { level: 'L2', name: 'Operating a cluster', met: 71, total: 118, groups: [{ domain: 'Networking', lessons: [['Ingress and gateways', 9, 13], ['Network policies', 4, 12]] }, { domain: 'Scheduling', lessons: [['Requests, limits and QoS', 12, 12], ['Affinity, taints and tolerations', 7, 15]] }, { domain: 'Storage', lessons: [['Volumes and claims', 6, 14]] }] },
  { level: 'L3', name: 'When it breaks', met: 45, total: 104, groups: [] },
  { level: 'L4', name: 'At scale', met: 0, total: 70, groups: [] },
];
export function TrackMap({ go, id = 'agentic', extra }) {
  const t = TRACKS.find(x => x.id === String(id).split('/')[0]) || TRACKS[0];
  const map = t.id === 'kubernetes' ? MAP : t.id === 'agentic' ? MAP_AE : [{ level: 'L1', name: 'Foundations', met: t.met, total: Math.round(t.total / 3), groups: [] }, { level: 'L2', name: 'Going further', met: 0, total: t.total - Math.round(t.total / 3), groups: [] }];
  return (
    <Shell at={t.id} go={go}>
      <header className="page-head"><p className="t-label ink-2">Track</p><div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}><h1 className="t-title">{t.name}</h1><S.Tag>{t.goal}</S.Tag></div></header>
      <S.Figures items={[{ label: 'XP', value: t.id === 'kubernetes' ? '1,907' : t.id === 'agentic' ? '412' : '527' }, { label: 'Met', value: String(t.met), note: `of ${t.total}` }, { label: 'Recall', value: <S.Tally level={t.recall} size={28} showLabel /> }, { label: 'Due today', value: String(t.due) }]} />
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 16 }}><S.Button label={`Extra cards from ${t.name}`} onClick={extra} /><p className="t-caption ink-2">Extra cards never touch your streak or schedule.</p></div>
      {map.map(l => (
        <section key={l.level} className="tmap-level">
          <div className="tmap-level-head"><S.Tag tone={l.met === l.total ? 'mark' : 'plain'}>{l.level}</S.Tag><h2 className="t-heading">{l.name}</h2><span className="t-code ink-2">{l.met} of {l.total} met</span></div>
          {l.groups.length > 0 ? (
            <div className="row-group">
              {l.groups.map(g => (
                <div key={g.domain}>
                  <p className="tmap-domain t-label">{g.domain}</p>
                  {g.lessons.map(([name, met, total]) => <div key={name} className="tmap-lesson t-option"><span>{name}</span><S.ProgressLine compact met={met} total={total} /><span className="t-code">{met}/{total}</span></div>)}
                </div>
              ))}
            </div>
          ) : <S.ProgressLine compact met={l.met} total={l.total} />}
        </section>
      ))}
    </Shell>
  );
}

const ITEMS = [
  { title: 'Review: the retry helper', sub: 'PR review · Node.js', value: 'New', kind: 'reviews' },
  { title: 'Drill: make the rate limiter fair', sub: 'Drill · Go', value: '3 of 7 tests', kind: 'drills' },
  { title: 'Review: a migration that locks the table', sub: 'PR review · Postgres', value: '2 of 3 found', kind: 'reviews' },
  { title: 'Drill: stop the consumer from losing messages', sub: 'Drill · Kafka', value: 'New', kind: 'drills' },
];
export function Practice({ go, open }) {
  const [f, setF] = React.useState('all');
  return (
    <Shell at="practice" go={go}>
      <header className="page-head"><h1 className="t-title">Practice</h1><p className="t-body ink-2">Longer exercises for your tracks. Optional, and they never touch your streak.</p></header>
      <S.SegmentedControl label="Kind" value={f} onChange={setF} options={[{ value: 'all', label: 'All' }, { value: 'drills', label: 'Drills' }, { value: 'reviews', label: 'Reviews' }]} />
      <S.RowGroup>{ITEMS.filter(x => f === 'all' || x.kind === f).map(x => <S.Row key={x.title} title={x.title} sub={x.sub} value={x.value} chevron onClick={open} />)}</S.RowGroup>
      <p className="t-caption ink-2">Problems in each pull request are seeded and checked by editors.</p>
    </Shell>
  );
}

export function StandingPage({ go }) {
  const [v, setV] = React.useState('week');
  return (
    <Shell at="standing" go={go}>
      <header className="page-head"><h1 className="t-title">Standing</h1><p className="t-body ink-2">XP from daily sessions since Monday, among the 23 learners who started the same week as you.</p></header>
      <S.SegmentedControl label="View" value={v} onChange={setV} options={[{ value: 'week', label: 'This week' }, { value: 'own', label: 'Your own runs' }]} />
      {v === 'week' ? <S.Standing title="Week of 7 December" rows={STANDING_FULL} note="Resets Monday at 04:00. Practice doesn't count here." /> : <S.GhostRace runs={RUNS} note="Your own runs only. Nobody else is ranked here." />}
      <section className="page-section"><h2 className="t-heading">Seals</h2><div style={{ display: 'flex', gap: 24, flexWrap: 'wrap' }}><S.Seal earned figure="7" label="Seven days in a row" sub="2 Dec" /><S.Seal earned figure="100" label="A hundred cards met" sub="28 Nov" /><S.Seal earned figure="14" label="Two weeks in a row" sub="Today" /><S.Seal figure="30" label="Thirty days in a row" sub="14 of 30" /></div></section>
      <p className="t-caption ink-2">You can leave the standing in Profile and keep your own runs.</p>
    </Shell>
  );
}

export function Profile({ go, sheet }) {
  const [ap, setAp] = React.useState('system'), [open, setOpen] = React.useState(!!sheet), [sent, setSent] = React.useState(false);
  return (
    <Shell at="profile" go={go}>
      <header className="page-head"><h1 className="t-title">Profile</h1><p className="t-body ink-2">14 days in a row. Your best is 23.</p></header>
      <S.WeekRow week={['done', 'done', 'freeze', 'done', 'done', 'future', 'future']} />
      <S.RowGroup>
        <S.Row title="All tracks" sub="Browse every track" value="2,846 XP" chevron onClick={() => go('kubernetes')} />
        <S.Row title="Tracks" sub="Skills and goals" value="3 of 3 active" chevron onClick={() => {}} />
        <S.Row title="Account" sub="Sign in to back up your progress" chevron onClick={() => setOpen(true)} />
        <S.Row title="Standing" sub="Shown to learners in your week" value="On" onClick={() => {}} />
      </S.RowGroup>
      <section className="page-section"><h2 className="t-heading">Appearance</h2><S.SegmentedControl label="Appearance" value={ap} onChange={setAp} options={[{ value: 'system', label: 'System' }, { value: 'dark', label: 'Dark' }, { value: 'light', label: 'Light' }]} /></section>
      <S.RowGroup><S.Row title="Privacy" sub="What we keep and why" chevron onClick={() => {}} /></S.RowGroup>
      {open && (
        <S.Sheet title={sent ? 'Check your email' : 'Back up your progress'} onClose={() => { setOpen(false); setSent(false); }}>
          {sent ? <><p className="t-body ink-2">We sent a 6-digit code to mona@example.com</p><S.Field label="Code" inputMode="numeric" placeholder="6-digit code" /><S.Button variant="primary" block label="Sign in" /><S.Button variant="quiet" label="Send a new code" /></>
            : <><p className="t-body ink-2">An account keeps your streak and cards safe and carries them to another browser or device.</p><S.Field label="Email" type="email" placeholder="you@example.com" defaultValue="mona@example.com" /><S.Button variant="primary" block label="Email me a code" onClick={() => setSent(true)} /><S.Button variant="quiet" label="Not now" onClick={() => setOpen(false)} /></>}
        </S.Sheet>
      )}
    </Shell>
  );
}

// The whole journey in one prototype. The strip on top is prototype chrome, not product.
const STEPS = [['pick', 'Pick tracks'], ['goals', 'Set goals'], ['session', 'Cards'], ['done1', 'Done, day one'], ['home', 'Today, day 14'], ['done14', 'Done, day 14'], ['map', 'Track map'], ['extra', 'Extra cards'], ['practice', 'Practice'], ['standing', 'Standing'], ['profile', 'Profile'], ['signin', 'Sign in']];
// On a board outside the design-system page, the strip also switches Appearance the way the web client does (data-appearance on <html>).
export function AppearanceSwitch() {
  const [v, setV] = React.useState(document.documentElement.dataset.appearance || 'system');
  const pick = x => { document.documentElement.dataset.appearance = x; setV(x); };
  return <span className="wt-appearance" role="radiogroup" aria-label="Appearance">{['system', 'dark', 'light'].map(x => <button key={x} type="button" role="radio" aria-checked={v === x} className="wt-step t-label" onClick={() => pick(x)}>{x}</button>)}</span>;
}
export function Walkthrough({ appearance }) {
  const [step, setStep] = React.useState('pick'), [picks, setPicks] = React.useState(['Agentic engineering', 'Kubernetes']), [goals, setGoals] = React.useState({ Kubernetes: 'polish' }), [track, setTrack] = React.useState('agentic');
  const go = v => {
    if (v === 'today' || v === 'home') return setStep('home');
    if (['practice', 'standing', 'profile', 'signin'].includes(v)) return setStep(v);
    setTrack(String(v)); setStep(String(v).includes('/') ? 'extra' : 'map');
  };
  const n = STEPS.findIndex(s => s[0] === (step === 'review' ? 'practice' : step === 'session14' ? 'home' : step));
  const screen = step === 'pick' ? <OnboardingPick picks={picks} setPicks={setPicks} next={() => setStep('goals')} />
    : step === 'goals' ? <OnboardingGoals picks={picks} goals={goals} setGoals={setGoals} back={() => setStep('pick')} next={() => setStep('session')} />
    : step === 'session' ? <Session key="s" go={go} finish={() => setStep('done1')} first={1} total={6} tracks={DAY1} />
    : step === 'done1' ? <Done go={go} first />
    : step === 'home' ? <Today go={go} start={() => setStep('session14')} />
    : step === 'session14' ? <Session key="s14" go={go} finish={() => setStep('done14')} first={7} total={12} />
    : step === 'done14' ? <Done go={go} />
    : step === 'map' ? <TrackMap go={go} id={track} extra={() => setStep('extra')} />
    : step === 'extra' ? <Session key="x" go={go} at={track.includes('/') ? track : 'agentic/tools'} cards={[CARD_SCHEMA, CARD_TYPED]} first={1} total={2} todayLeft={12} finish={() => setStep('map')} />
    : step === 'review' ? <Session key="r" go={go} at="practice" cards={[CARD_REVIEW]} first={1} total={1} todayLeft={12} finish={() => setStep('practice')} />
    : step === 'practice' ? <Practice go={go} open={() => setStep('review')} />
    : step === 'standing' ? <StandingPage go={go} />
    : <Profile key={step} go={go} sheet={step === 'signin'} />;
  return (
    <div className="wt">
      <div className="wt-strip" role="tablist" aria-label="Walkthrough steps">
        <span className="t-label wt-title">Walkthrough</span>
        {STEPS.map(([id, label], i) => <button key={id} type="button" role="tab" aria-selected={i === n} className="wt-step t-label" onClick={() => setStep(id)}><span>{i + 1}</span>{label}</button>)}
        <span className="wt-end">{appearance && <AppearanceSwitch />}<button type="button" className="wt-step t-label wt-next" disabled={n === STEPS.length - 1} onClick={() => setStep(STEPS[n + 1][0])}>Next ›</button></span>
      </div>
      <div className="wt-stage">{screen}</div>
    </div>
  );
}

// Every card input in every state, one at a time.
const P = (o = {}) => ({ value: null, text: '', placed: [], ...o });
const STATES = [
  ['Options · answering', { start: 0, preset: P({ value: 'B' }) }],
  ['Options · checked right', { start: 0, preset: P({ value: 'B', checked: true }) }],
  ['Options · checked wrong', { start: 0, preset: P({ value: 'C', checked: true }) }],
  ['Pick several · answering', { start: 4, preset: P({ value: ['A', 'C'] }) }],
  ['Pick several · partly right', { start: 4, preset: P({ value: ['A', 'C'], checked: true }) }],
  ['Pick several · right', { start: 4, preset: P({ value: ['A', 'B', 'D'], checked: true }) }],
  ['Marked lines · answering', { start: 5, preset: P() }],
  ['Typed · answering', { start: 1, preset: P({ text: 'tool_u' }) }],
  ['Typed · checked right', { start: 1, preset: P({ text: 'tool_use', checked: true }) }],
  ['Typed · checked wrong', { start: 1, preset: P({ text: 'tool_call', checked: true }) }],
  ['Typed · overruled', { start: 1, preset: P({ text: 'tool_call', checked: true, overruled: true }) }],
  ['Reveal · before', { start: 2, preset: P() }],
  ['Reveal · after', { start: 2, preset: P({ revealed: true }) }],
  ['Reveal · I knew it', { start: 2, preset: P({ revealed: true, verdict: 'pass', checked: true }) }],
  ['Reveal · I didn\'t', { start: 2, preset: P({ revealed: true, verdict: 'selfFail', checked: true }) }],
  ['Order · nothing placed', { start: 3, preset: P() }],
  ['Order · partly placed', { start: 3, preset: P({ placed: [1, 3] }) }],
  ['Order · checked right', { start: 3, preset: P({ placed: [1, 3, 0, 2], checked: true }) }],
  ['Order · checked wrong', { start: 3, preset: P({ placed: [1, 0, 3, 2], checked: true }) }],
];
export function States() {
  const [i, setI] = React.useState(0);
  return (
    <div className="wt">
      <div className="wt-strip" role="tablist" aria-label="Card states">
        <span className="t-label wt-title">Card states</span>
        {STATES.map(([label], n) => <button key={label} type="button" role="tab" aria-selected={n === i} className="wt-step t-label" onClick={() => setI(n)}>{label}</button>)}
        <span className="wt-end"><AppearanceSwitch /></span>
      </div>
      <div className="wt-stage"><Session key={i} go={() => {}} {...STATES[i][1]} /></div>
    </div>
  );
}
