// Second edition: components the web client does not have yet. Same paper, ink, highlighter and pen; no new colours.
const React = window.React;
import { cx, Button, ProgressSegments, SegmentedControl, Avatar, BrandMark } from './carried.jsx';

const ICONS = {
  panel: 'M6 4.5h12a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-11a2 2 0 0 1 2-2zM9.5 4.5v15',
  menu: 'M4 7h16M4 12h16M4 17h16',
  close: 'M6 6l12 12M18 6 6 18',
  tick: 'M5 12.5l4.5 4.5L19 7.5',
  'chevron-right': 'M9 5l7 7-7 7',
  'chevron-down': 'M5 9l7 7 7-7',
  'arrow-right': 'M5 12h14M13 6l6 6-6 6',
  'arrow-up': 'M12 19V5M6 11l6-6 6 6',
  'arrow-down': 'M12 5v14M6 13l6 6 6-6',
  search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM20 20l-4-4',
  flag: 'M6 21V4M6 4h10l-2 4 2 4H6',
  info: 'M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17zM12 11v5M12 8v.01',
  clock: 'M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17zM12 7.5V12l3 2',
  lock: 'M7 11V8a5 5 0 0 1 10 0v3M6 11h12v9H6z',
  people: 'M9 5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7zM2.5 20a6.5 6.5 0 0 1 13 0M16 5.2a3.5 3.5 0 0 1 0 6.6M18 14.2a6.5 6.5 0 0 1 3.5 5.8',
  person: 'M12 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM4.5 20a7.5 7.5 0 0 1 15 0',
  code: 'M9 7l-5 5 5 5M15 7l5 5-5 5',
  'pull-request': 'M6 4.5a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM6 15.5a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM18 15.5a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM6 8.5v7M18 15.5V10a3 3 0 0 0-3-3h-3M14 4.5 11.5 7 14 9.5',
  again: 'M18.5 12a6.5 6.5 0 1 1-2-4.7M17 3.5v4h-4',
  today: 'M5 6h14v14H5zM5 10h14M9 3.5v4M15 3.5v4',
  keyboard: 'M3.5 7h17v10h-17zM7 10.5h.01M10.5 10.5h.01M14 10.5h.01M17 10.5h.01M8 14h8',
  list: 'M8 7h12M8 12h12M8 17h12M4 7h.01M4 12h.01M4 17h.01',
  plus: 'M12 5v14M5 12h14',
};
export const ICON_NAMES = Object.keys(ICONS);
export const ICON_PATHS = ICONS;

export function Icon({ name, size = 20, title }) {
  const d = ICONS[name]; if (!d) return null;
  return <svg className="icon" width={size} height={size} viewBox="0 0 24 24" role={title ? 'img' : undefined} aria-label={title} aria-hidden={title ? undefined : true}><path d={d} /></svg>;
}

export function IconButton({ icon, label, pressed, onClick, ...rest }) {
  return <button type="button" className="icon-btn" aria-label={label} title={label} aria-pressed={pressed} onClick={onClick} {...rest}><Icon name={icon} /></button>;
}

export function Kbd({ children }) { return <kbd className="kbd t-label">{children}</kbd>; }

// tone: plain (hairline ring), quiet, mark (highlighter: something earned), pen (something to fix).
export function Tag({ tone = 'plain', children }) { return <span className="tag t-label" data-tone={tone}>{children}</span>; }

// The highlighter swipe behind a word or number the learner earned.
export function Mark({ children, seal }) { return <span className={cx('mark', seal && 'anim-seal')}>{children}</span>; }

// lines: [{ kind: 'ctx' | 'add' | 'del' | 'hunk', text, old, new }]
export function DiffWell({ file, lines = [], action }) {
  const adds = lines.filter(l => l.kind === 'add').length, dels = lines.filter(l => l.kind === 'del').length;
  return (
    <div className="code-well diff-well">
      <div className="code-well-head">
        <span className="code-well-label t-label">{file}</span>
        <span className="diff-stat t-label"><span>+{adds}</span><span data-kind="del">−{dels}</span>{action}</span>
      </div>
      <div className="code-well-body">
        <div className="code-well-scroll" tabIndex={0} role="region" aria-label={`Changes to ${file}`}>
          <div className="code-well-track diff-lines t-code">
            {lines.map((l, i) => l.kind === 'hunk'
              ? <div key={i} className="diff-line" data-kind="hunk"><span className="diff-no" /><span className="diff-no" /><span className="diff-sign" /><span>{l.text}</span></div>
              : (
                <div key={i} className="diff-line" data-kind={l.kind}>
                  <span className="diff-no" aria-hidden="true">{l.old ?? ''}</span><span className="diff-no" aria-hidden="true">{l.new ?? ''}</span>
                  <span className="diff-sign">{l.kind === 'add' ? '+' : l.kind === 'del' ? '−' : ''}<span className="visually-hidden">{l.kind === 'add' ? 'added' : l.kind === 'del' ? 'removed' : ''}</span></span>
                  <span>{l.text || ' '}</span>
                </div>
              ))}
          </div>
        </div>
      </div>
    </div>
  );
}

const RECALL = ['Not met', 'Shaky', 'Forming', 'Holding', 'Strong', 'Solid'];
const STROKES = ['M7 6v12', 'M10.5 6v12', 'M14 6v12', 'M17.5 6v12', 'M5 15.5 19.5 8.5'];
// Recall strength as tally marks, 0 to 5. Five is the brand glyph: four strokes and the slash on a highlighter square.
export function Tally({ level = 0, size = 24, label, showLabel }) {
  const n = Math.max(0, Math.min(5, level)), text = label ?? RECALL[n];
  const glyph = (
    <svg className="tally" data-full={n === 5 || undefined} width={size} height={size} viewBox="4 5 16.5 14" role="img" aria-label={`Recall ${n} of 5: ${text}`}>
      {STROKES.map((d, i) => <path key={i} d={d} data-on={i < n || undefined} />)}
    </svg>
  );
  if (!showLabel) return glyph;
  return <span className="tally-meter">{glyph}<span className="t-caption ink-2">{text}</span></span>;
}

// Progress as the glossary defines it: met cards out of the cards the goal covers. It only goes up.
export function ProgressLine({ met = 0, total = 0, label, compact }) {
  const pct = total ? Math.round((met / total) * 100) : 0;
  return (
    <div className="pline" data-compact={compact || undefined}>
      {!compact && <div className="pline-meta t-caption"><span>{label}</span><span className="ink-2">{met} of {total} met</span></div>}
      <div className="pline-track" role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={met} aria-valuetext={`${met} of ${total} cards met`}>
        {met > 0 && <span className="pline-fill" style={{ width: `max(${pct}%, 8px)` }} />}
      </div>
    </div>
  );
}

// items: [{ label, value, note, mark }]. Numbers stay un-carded: hairlines between them, no tiles.
export function Figures({ items = [] }) {
  return (
    <dl className="figures">
      {items.map(it => (
        <div key={it.label} className="figure">
          <dt className="t-label ink-2">{it.label}</dt>
          <dd className="figure-value t-summary">{it.mark ? <Mark>{it.value}</Mark> : it.value}</dd>
          {it.note && <dd className="t-caption ink-2">{it.note}</dd>}
        </div>
      ))}
    </dl>
  );
}

// rows: [{ rank, name, sub, xp, right, move, me, gapBefore }]. Real learners only; hide the board below the floor.
export function Standing({ title = 'This week', note, rows = [], action }) {
  return (
    <section className="standing">
      <header className="standing-head"><h2 className="t-heading">{title}</h2>{action}</header>
      <div className="standing-cols t-label ink-2" aria-hidden="true"><span>#</span><span>Learner</span><span>Right</span><span>XP</span></div>
      <ol className="standing-rows">
        {rows.map(r => (
          <React.Fragment key={r.rank}>
            {r.gapBefore && <li className="standing-gap t-label" aria-hidden="true">···</li>}
            <li className="standing-row" data-me={r.me || undefined} aria-current={r.me ? 'true' : undefined}>
              <span className="standing-rank t-code">{r.rank}</span>
              <Avatar name={r.name} size="sm" />
              <span className="standing-who">
                <span className="t-option standing-name">{r.name}{r.me && <Tag tone="mark">You</Tag>}</span>
                {r.sub && <span className="t-caption ink-2">{r.sub}</span>}
              </span>
              <span className="standing-acc t-code">{r.right}</span>
              <span className="standing-xp t-code">{r.xp.toLocaleString('en')}{r.move ? <span className="standing-move t-label">{r.move > 0 ? '↑' : '↓'}{Math.abs(r.move)}<span className="visually-hidden">{r.move > 0 ? ' places up' : ' places down'}</span></span> : null}</span>
            </li>
          </React.Fragment>
        ))}
      </ol>
      {note && <p className="standing-foot t-caption">{note}</p>}
    </section>
  );
}

// runs: [{ when, right, total, time, today }], newest first, at most five. The learner against their own last runs.
export function GhostRace({ title = 'Against your last five', runs = [], note }) {
  return (
    <section className="standing">
      <header className="standing-head"><h2 className="t-heading">{title}</h2></header>
      <ol className="standing-rows">
        {runs.map(r => (
          <li key={r.when} className="ghost-row" data-today={r.today || undefined}>
            <span className="t-caption">{r.when}</span>
            <span className="ghost-bar" aria-hidden="true"><i style={{ width: `${Math.round((r.right / r.total) * 100)}%` }} /></span>
            <span className="t-code ghost-result">{r.right} of {r.total}<span className="ink-2"> · {r.time}</span></span>
          </li>
        ))}
      </ol>
      {note && <p className="standing-foot t-caption">{note}</p>}
    </section>
  );
}

// A milestone, stamped. Earned: an ink ring and a highlighter swipe behind the figure. Not yet: a dashed ring and how far along.
export function Seal({ figure, label, sub, earned }) {
  return (
    <div className="seal" data-earned={earned || undefined}>
      <span className="seal-ring"><span className="t-verdict">{earned ? <Mark>{figure}</Mark> : figure}</span></span>
      <span className="t-caption seal-label">{label}</span>
      {sub && <span className="t-label ink-2">{sub}</span>}
    </div>
  );
}

// The way into the daily session. done > 0 means the learner is resuming.
export function TodayCard({ due = 0, fresh = 0, done = 0, minutes = 5, onStart, state = 'due', nextAt = '04:00' }) {
  const total = due + fresh;
  if (state === 'done') return <div className="today"><p className="t-label ink-2">Today</p><p className="t-prompt"><Mark>Done.</Mark> That's today.</p><p className="t-caption ink-2">Tomorrow's cards open at {nextAt}</p></div>;
  return (
    <div className="today">
      <p className="t-label ink-2">Today</p>
      <p className="t-prompt">{done > 0 ? `${done} of ${total} done` : `${total} cards · about ${minutes} minutes`}</p>
      <p className="t-caption ink-2">{due} reviews, {fresh} new</p>
      {done > 0 && <ProgressSegments current={done + 1} total={total} />}
      <Button variant="primary" label={done > 0 ? 'Pick up where you left off' : "Start today's cards"} kbd="↵" onClick={onStart} />
    </div>
  );
}

const mono = t => t.mono || t.name.replace(/[^A-Za-z0-9]/g, '').slice(0, 2).toUpperCase();
// tracks: [{ id, name, mono, goal, met, total, due, recall, domains: [{ id, name, met, total }] }]
// value: 'today', a track id, or 'trackId/domainId'. Collapses to a rail of monograms; on a phone it is a drawer.
// nav: [{ id, label, icon, value }] destinations under the tracks (Practice, Standing, Profile).
export function TrackSidebar({ tracks = [], value = 'today', onChange, today, collapsed, onToggle, drawer, onClose, more = [], nav = [], footer }) {
  const [open, setOpen] = React.useState(() => { const id = String(value).split('/')[0]; return id && id !== 'today' ? { [id]: true } : {}; });
  const go = v => onChange && onChange(v);
  const rail = collapsed && !drawer;
  const body = (
    <nav className="tsb" data-rail={rail || undefined} data-drawer={drawer || undefined} aria-label="Tracks">
      <div className="tsb-head">
        {!rail && <BrandMark />}
        {drawer
          ? <IconButton icon="close" label="Close tracks" onClick={onClose} />
          : <IconButton icon="panel" label={rail ? 'Open the track list ( [ )' : 'Collapse the track list ( [ )'} aria-expanded={!rail} onClick={onToggle} />}
      </div>
      <div className="tsb-scroll">
        {today && (
          <button type="button" className="tsb-today" aria-current={value === 'today' ? 'page' : undefined} onClick={() => go('today')} title={rail ? `Today: ${today.left} cards left` : undefined}>
            <span className="tsb-mono t-label" data-active={value === 'today' || undefined}><Icon name="today" size={18} />{rail && today.left > 0 && <i className="tsb-dot" />}</span>
            {!rail && <span className="tsb-text"><span className="t-option tsb-name">Today</span><span className="t-caption ink-2">{today.left > 0 ? `${today.left} of ${today.total} cards left` : 'Done. Opens again at 04:00'}</span></span>}
            {!rail && today.left > 0 && <span className="tsb-due t-label">{today.left}</span>}
          </button>
        )}
        {!rail && <p className="tsb-group t-label">Your tracks</p>}
        {tracks.map(t => {
          const isOpen = !!open[t.id] && !rail, active = String(value).split('/')[0] === t.id;
          return (
            <div key={t.id} className="tsb-item">
              <button type="button" className="tsb-track" aria-expanded={rail ? undefined : isOpen} aria-current={value === t.id ? 'page' : undefined}
                title={rail ? `${t.name}: ${t.met} of ${t.total} met` : undefined}
                onClick={() => { if (rail) { go(t.id); onToggle && onToggle(); setOpen(o => ({ ...o, [t.id]: true })); } else setOpen(o => ({ ...o, [t.id]: !o[t.id] })); }}>
                <span className="tsb-mono t-label" data-active={active || undefined}>{mono(t)}{rail && t.due > 0 && <i className="tsb-dot" />}</span>
                {!rail && <span className="tsb-text"><span className="t-option tsb-name">{t.name}</span><span className="t-caption ink-2">{t.goal} · {t.met} of {t.total} met</span></span>}
                {!rail && (t.due > 0 ? <span className="tsb-due t-label" title={`${t.due} due today`}>{t.due}</span> : <span className="tsb-none" title="Nothing due today"><Icon name="tick" size={16} /></span>)}
                {!rail && <span className="tsb-chev" aria-hidden="true"><Icon name="chevron-right" size={16} /></span>}
              </button>
              {isOpen && (
                <div className="tsb-domains">
                  <ProgressLine met={t.met} total={t.total} compact />
                  <button type="button" className="tsb-domain t-option" aria-current={value === t.id ? 'page' : undefined} onClick={() => go(t.id)}><span>All domains</span><span className="t-code tsb-count">{t.met}/{t.total}</span></button>
                  {(t.domains || []).map(d => (
                    <button key={d.id} type="button" className="tsb-domain t-option" aria-current={value === `${t.id}/${d.id}` ? 'page' : undefined} onClick={() => go(`${t.id}/${d.id}`)}>
                      <span>{d.name}</span><span className="t-code tsb-count">{d.met}/{d.total}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          );
        })}
        {!rail && more.length > 0 && (
          <>
            <p className="tsb-group t-label">Not active</p>
            {more.map(t => (
              <div key={t.id} className="tsb-track" data-inactive>
                <span className="tsb-mono t-label">{mono(t)}</span>
                <span className="tsb-text"><span className="t-option tsb-name">{t.name}</span><span className="t-caption ink-2">{t.total} cards</span></span>
              </div>
            ))}
          </>
        )}
      </div>
      {nav.length > 0 && (
        <div className="tsb-nav">
          {nav.map(n => (
            <button key={n.id} type="button" className="tsb-link t-option" aria-current={value === n.id ? 'page' : undefined} title={rail ? n.label : undefined} aria-label={rail ? n.label : undefined} onClick={() => go(n.id)}>
              <Icon name={n.icon} size={18} />{!rail && <span>{n.label}</span>}{!rail && n.value != null && <span className="t-code">{n.value}</span>}
            </button>
          ))}
        </div>
      )}
      {footer && !rail && <div className="tsb-foot">{footer}</div>}
    </nav>
  );
  if (!drawer) return body;
  return <div className="tsb-drawer"><div className="sheet-scrim" onClick={onClose} />{body}</div>;
}

// The desktop shell: sidebar, a sticky bar, the card column, an optional aside, a sticky footer for the action bar.
export function Workspace({ sidebar, bar, barStart, barEnd, onMenu, aside, footer, children, drawer }) {
  return (
    <div className="workspace" data-aside={aside ? true : undefined}>
      {sidebar}
      {drawer}
      <div className="workspace-main">
        {(bar || barStart || barEnd || onMenu) && (
          <div className="workspace-bar" data-menu-only={!bar && !barStart && !barEnd ? true : undefined}>
            <div className="workspace-bar-start">{onMenu && <span className="workspace-menu"><IconButton icon="menu" label="Tracks" onClick={onMenu} /></span>}{barStart}</div>
            <div className="workspace-bar-mid">{bar}</div>
            <div className="workspace-bar-end">{barEnd}</div>
          </div>
        )}
        <div className="workspace-body"><main className="workspace-col">{children}</main>{aside && <aside className="workspace-aside">{aside}</aside>}</div>
        {footer && <div className="workspace-foot">{footer}</div>}
      </div>
    </div>
  );
}
