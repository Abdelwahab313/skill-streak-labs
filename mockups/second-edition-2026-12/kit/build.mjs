// Builds the three boards in ../boards as self-contained HTML files.
// The boards use the web client's own tokens.css, base.css and component styles, read from apps/web/src at build time,
// then second-edition.css on top. Run from anywhere:
//   node mockups/second-edition-2026-12/kit/build.mjs --deps <dir>
// where <dir> has node_modules with esbuild, react@18, react-dom@18, @fontsource/schibsted-grotesk and @fontsource/ibm-plex-mono.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const repo = path.resolve(here, '../../..');
const depsAt = process.argv.indexOf('--deps');
if (depsAt < 0) throw new Error('pass --deps <dir with node_modules>');
const deps = path.resolve(process.argv[depsAt + 1]);
const require = createRequire(path.join(deps, 'x.js'));
const { build } = require('esbuild');
const read = f => fs.readFileSync(f, 'utf8');
const web = f => read(path.join(repo, 'apps/web/src', f));

const SOURCE = ['styles/tokens.css', 'styles/base.css', ...['button', 'spinner', 'option', 'verdict', 'weekCell', 'progressSegments', 'codeWell', 'blocks', 'streakNumber', 'trackRow', 'header', 'segmentedControl', 'field', 'row', 'explanation', 'choiceCard', 'cardMeta', 'statusIcon', 'notice', 'actionBar', 'avatar', 'goalChoice', 'divided', 'sheet', 'brandMark', 'typedInput', 'blank', 'revealInput', 'reveal', 'orderSlots', 'answerPair', 'openWide', 'reportSheet', 'doorCard', 'backButton'].map(n => `components/${n}.css`), 'screens/session.css'];
const face = (family, pkg, file, weight) => `@font-face{font-family:"${family}";font-weight:${weight};font-display:swap;src:url(data:font/woff2;base64,${fs.readFileSync(path.join(deps, 'node_modules/@fontsource', pkg, 'files', `${file}-latin-${weight}-normal.woff2`)).toString('base64')}) format("woff2")}`;
const fonts = [...[400, 500, 600, 700, 800].map(w => face('Schibsted Grotesk', 'schibsted-grotesk', 'schibsted-grotesk', w)), ...[400, 500, 600].map(w => face('IBM Plex Mono', 'ibm-plex-mono', 'ibm-plex-mono', w))].join('\n');
const css = [fonts, ...SOURCE.map(f => `/* ---- apps/web/src/${f} ---- */\n${web(f)}`), read(path.join(here, 'second-edition.css')), read(path.join(here, 'board.css'))].join('\n');

const bundle = async (entry, contents) => {
  const opts = { bundle: true, format: 'iife', minify: true, target: 'es2019', jsxFactory: 'React.createElement', jsxFragment: 'React.Fragment', write: false };
  const r = await build(contents ? { ...opts, stdin: { contents, resolveDir: path.join(here, 'boards'), loader: 'jsx' } } : { ...opts, entryPoints: [entry] });
  return r.outputFiles[0].text;
};
const safe = js => js.replace(/<\/script/gi, '<\\/script');
const react = ['react/umd/react.production.min.js', 'react-dom/umd/react-dom.production.min.js'].map(f => read(path.join(deps, 'node_modules', f)));
const kit = await bundle(path.join(here, 'src/index.jsx'));
const IMPORTS = `const React = window.React;\nimport { S, mount, c, TRACKS, MORE, CARD_CONTRACT, CARD_SCHEMA, CARD_REVIEW, CARD_TYPED, CARD_ORDER, DIFF, STANDING, RUNS } from './data.jsx';\nimport * as X from './screens.jsx';\n`;
const NOTICE = `<!--
SkillStreak second edition: a grooming mockup, not product code. Built by ../kit/build.mjs; edit the sources there, not this file.
Packed into this page:
- Schibsted Grotesk, Copyright 2023 The Schibsted-Grotesk Project Authors (https://github.com/schibsted/schibsted-grotesk), and
  IBM Plex Mono, Copyright 2017 IBM Corp. with Reserved Font Name "Plex". Both under the SIL Open Font License 1.1
  (https://scripts.sil.org/OFL), Latin subsets from the @fontsource packages. If you pass this file on, keep this comment in it.
- React and ReactDOM 18, Copyright (c) Facebook, Inc. and its affiliates, MIT License.
-->`;
const page = (title, script) => `<!DOCTYPE html>
<html lang="en" data-appearance="system">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>
${NOTICE}
<style>
${css}
</style>
</head>
<body>
<div id="root"></div>
<script>${safe(react[0])}</script>
<script>${safe(react[1])}</script>
<script>${safe(kit)}</script>
<script>${safe(script)}</script>
</body>
</html>
`;
const out = path.join(here, '../boards');
fs.mkdirSync(out, { recursive: true });
fs.writeFileSync(path.join(out, '1-walkthrough.html'), page('SkillStreak second edition · 1 · Walkthrough', await bundle(null, `${IMPORTS}mount(<X.Walkthrough appearance />);`)));
fs.writeFileSync(path.join(out, '2-card-states.html'), page('SkillStreak second edition · 2 · Card states', await bundle(null, `${IMPORTS}mount(<X.States />);`)));

// Board 3: every component, each specimen mounted into its own block.
const parts = read(path.join(here, 'boards/components.txt')).split(/^=== /m).filter(Boolean).map(p => { const nl = p.indexOf('\n'); const [name, attrs, style = ''] = p.slice(0, nl).split(' | ').map(s => s.trim()); return { name, group: (/group="([^"]+)"/.exec(attrs) || [])[1] || '', style, body: p.slice(nl + 1) }; });
const scoped = (id, style) => style.replace(/#root/g, `#pv-${id}`).replace(/\.pv\b/g, `#pv-${id} .pv`);
const sheet = `${IMPORTS}
const PROPOSED = new Set(['Icon', 'IconButton', 'Kbd', 'Tag', 'Mark', 'DiffWell', 'Tally', 'ProgressLine', 'Figures', 'Standing', 'GhostRace', 'Seal', 'TodayCard', 'TrackSidebar', 'Workspace']);
const PARTS = ${JSON.stringify(parts.map(({ name, group }) => ({ name, group })))};
function Sheet() {
  let last = '';
  return <div className="sheet-board"><header className="page-head"><p className="t-label ink-2">SkillStreak second edition</p><h1 className="t-title">Components</h1><p className="t-body ink-2">Every component of the kit in its states. Most are the web client's own; the fifteen tagged Proposed are new.</p><X.AppearanceSwitch /></header>
    {PARTS.map(p => { const head = p.group !== last ? <h2 className="t-heading sheet-group">{p.group}</h2> : null; last = p.group; return <React.Fragment key={p.name}>{head}<section className="sheet-item"><header><h3 className="t-row-title">{p.name}</h3>{PROPOSED.has(p.name) && <S.Tag tone="mark">Proposed</S.Tag>}</header><div id={'pv-' + p.name} /></section></React.Fragment>; })}
  </div>;
}
window.ReactDOM.flushSync(() => mount(<Sheet />));
${parts.map(p => `(() => { const mount = el => window.ReactDOM.createRoot(document.getElementById('pv-${p.name}')).render(el);\n${p.body}\n})();`).join('\n')}`;
const sheetCss = `<style>.pv{display:flex;flex-wrap:wrap;align-items:center;gap:16px}.pv.col{flex-direction:column;align-items:stretch;flex-wrap:nowrap}.pv-row{display:flex;flex-wrap:wrap;align-items:center;gap:12px}html,body,#root{height:auto}.wt-appearance .wt-step{display:inline-flex;align-items:center;min-height:var(--space-7);padding:0 var(--space-2);border:1px solid transparent;border-radius:var(--radius-badge);color:var(--color-ink-2)}${parts.map(p => scoped(p.name, p.style)).join('')}</style>`;
fs.writeFileSync(path.join(out, '3-components.html'), page('SkillStreak second edition · 3 · Components', await bundle(null, sheet)).replace('</head>', sheetCss + '\n</head>'));
for (const f of fs.readdirSync(out)) console.log(f, Math.round(fs.statSync(path.join(out, f)).size / 1024) + ' KB');
