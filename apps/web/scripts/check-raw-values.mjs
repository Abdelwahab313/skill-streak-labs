#!/usr/bin/env node
// Raw design values outside tokens.css (014 FR-025, SC-001). Scans src/**/*.{css,ts,tsx} except
// src/styles/tokens.css and prints `file:line: rule (match)`; exits 1 on any finding. A screen's CSS
// (src/screens/*.css) also may not set colour, type, radius or shadow: those belong to components (FR-022).
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const WEB = resolve(HERE, '..');
const ROOT = resolve(WEB, '../..');

// CSS named colours (CSS Color 4) minus the two keywords the design allows.
const NAMED = new Set(
  `aliceblue antiquewhite aqua aquamarine azure beige bisque black blanchedalmond blue blueviolet brown burlywood
  cadetblue chartreuse chocolate coral cornflowerblue cornsilk crimson cyan darkblue darkcyan darkgoldenrod darkgray
  darkgreen darkgrey darkkhaki darkmagenta darkolivegreen darkorange darkorchid darkred darksalmon darkseagreen
  darkslateblue darkslategray darkslategrey darkturquoise darkviolet deeppink deepskyblue dimgray dimgrey dodgerblue
  firebrick floralwhite forestgreen fuchsia gainsboro ghostwhite gold goldenrod gray green greenyellow grey honeydew
  hotpink indianred indigo ivory khaki lavender lavenderblush lawngreen lemonchiffon lightblue lightcoral lightcyan
  lightgoldenrodyellow lightgray lightgreen lightgrey lightpink lightsalmon lightseagreen lightskyblue lightslategray
  lightslategrey lightsteelblue lightyellow lime limegreen linen magenta maroon mediumaquamarine mediumblue
  mediumorchid mediumpurple mediumseagreen mediumslateblue mediumspringgreen mediumturquoise mediumvioletred
  midnightblue mintcream mistyrose moccasin navajowhite navy oldlace olive olivedrab orange orangered orchid
  palegoldenrod palegreen paleturquoise palevioletred papayawhip peachpuff peru pink plum powderblue purple
  rebeccapurple red rosybrown royalblue saddlebrown salmon sandybrown seagreen seashell sienna silver skyblue
  slateblue slategray slategrey snow springgreen steelblue tan teal thistle tomato turquoise violet wheat white
  whitesmoke yellow yellowgreen`.split(/\s+/),
);
const EASINGS = new Set(['ease', 'ease-in', 'ease-out', 'ease-in-out', 'linear']);

const HEX = /#[0-9a-fA-F]{3,8}\b/g;
const COLOUR_FN = /\b(?:rgba?|hsla?)\(/g;
const LENGTH = /(?<![\w.#-])-?(\d*\.?\d+)(px|rem|em)\b/g;
const DURATION = /(?<![\w.#-])(\d*\.?\d+)(ms|s)\b/g;
const BEZIER = /cubic-bezier\(/g;
const EASING_WORD = /(?<![\w-])(ease-in-out|ease-in|ease-out|ease|linear)(?![\w-])/g;
const VISUAL_PROP = /^(color|background(-color|-image)?|border(-[a-z]+)*-(color|radius)|box-shadow|font(-[a-z]+)?|fill|stroke(-[a-z]+)?|text-decoration(-[a-z]+)?|outline(-color)?|letter-spacing|line-height)$/;
const VISUAL_TOKEN = /var\(--(color|radius|type|font)-/;
const RESET = /^(none|inherit|0)$/;

/** Replaces comments with spaces (newlines kept) and returns the string literals of TS code. */
function lex(text, kind) {
  let out = '';
  const strings = [];
  let i = 0;
  while (i < text.length) {
    const c = text[i];
    const n = text[i + 1];
    if (c === '/' && n === '*') {
      const end = text.indexOf('*/', i + 2);
      const stop = end === -1 ? text.length : end + 2;
      out += text.slice(i, stop).replace(/[^\n]/g, ' ');
      i = stop;
    } else if (kind === 'ts' && c === '/' && n === '/') {
      const end = text.indexOf('\n', i);
      const stop = end === -1 ? text.length : end;
      out += ' '.repeat(stop - i);
      i = stop;
    } else if (kind === 'ts' && (c === "'" || c === '"' || c === '`')) {
      let j = i + 1;
      while (j < text.length && text[j] !== c) {
        if (text[j] === '\\') j++;
        else if (c !== '`' && text[j] === '\n') break;
        j++;
      }
      strings.push({ start: i + 1, value: text.slice(i + 1, j) });
      out += text.slice(i, j + 1);
      i = j + 1;
    } else {
      out += c;
      i++;
    }
  }
  return { code: out, strings };
}

const lineAt = (text, index) => text.slice(0, index).split('\n').length;

function lengths(value, offset, push, allowed = []) {
  for (const m of value.matchAll(LENGTH)) {
    const n = Number(m[1]);
    if (n === 0 || (m[0] === '1px') || (m[2] === 'px' && allowed.includes(n))) continue;
    push(offset + m.index, 'length', m[0]);
  }
}

function colours(value, offset, push, named) {
  for (const m of value.matchAll(HEX)) push(offset + m.index, 'colour', m[0]);
  for (const m of value.matchAll(COLOUR_FN)) push(offset + m.index, 'colour', m[0]);
  if (named) {
    for (const m of value.matchAll(/[A-Za-z-]+/g)) if (NAMED.has(m[0].toLowerCase())) push(offset + m.index, 'colour', m[0]);
  }
}

function durations(value, offset, push) {
  for (const m of value.matchAll(DURATION)) push(offset + m.index, 'duration', m[0]);
}

function easings(value, offset, push, words) {
  for (const m of value.matchAll(BEZIER)) push(offset + m.index, 'easing', m[0]);
  if (words) for (const m of value.matchAll(EASING_WORD)) push(offset + m.index, 'easing', m[0]);
}

function checkCss(text, push, breakpoints, screen) {
  const { code } = lex(text, 'css');
  let offset = 0;
  for (const line of code.split('\n')) {
    const media = /^\s*@media\b/.test(line);
    if (media) lengths(line, offset, push, breakpoints);
    else {
      for (const m of line.matchAll(/([\w-]+)\s*:\s*([^;{}]+)/g)) {
        if (line[m.index + m[0].length] === '{') continue;
        const [, prop, value] = m;
        const at = offset + m.index + m[0].indexOf(value);
        colours(value, at, push, true);
        lengths(value, at, push);
        durations(value, at, push);
        easings(value, at, push, /^(transition|animation)/.test(prop));
        if (screen && !RESET.test(value.trim()) && (VISUAL_PROP.test(prop) || VISUAL_TOKEN.test(value))) push(at, 'screen-visual', `${prop}: ${value.trim()}`);
      }
    }
    offset += line.length + 1;
  }
}

/** The text between the bracket at `open` and its match, or null. */
function balanced(code, open, pair = '()') {
  let depth = 0;
  for (let i = open; i < code.length; i++) {
    if (code[i] === pair[0]) depth++;
    else if (code[i] === pair[1] && --depth === 0) return code.slice(open + 1, i);
  }
  return null;
}

function topLevel(body) {
  const parts = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < body.length; i++) {
    if ('([{'.includes(body[i])) depth++;
    else if (')]}'.includes(body[i])) depth--;
    else if (body[i] === ',' && depth === 0) {
      parts.push({ text: body.slice(start, i), at: start });
      start = i + 1;
    }
  }
  parts.push({ text: body.slice(start), at: start });
  return parts.filter((p) => p.text.trim() !== '');
}

function checkTs(text, push) {
  const { code, strings } = lex(text, 'ts');
  for (const s of strings) {
    colours(s.value, s.start, push, false);
    lengths(s.value, s.start, push);
    durations(s.value, s.start, push);
    const trimmed = s.value.trim();
    if (EASINGS.has(trimmed)) push(s.start + s.value.indexOf(trimmed), 'easing', trimmed);
    else easings(s.value, s.start, push, /\b(transition|animation)\b/.test(s.value));
  }
  for (const m of code.matchAll(/style=\{\{/g)) {
    const body = balanced(code, m.index + 'style={'.length, '{}');
    if (body === null) continue;
    const plain = topLevel(body).find((p) => {
      const t = p.text.trim();
      return !t.startsWith('...') && !/^(['"`])--/.test(t);
    });
    if (plain) push(m.index, 'style', `style={{ ${plain.text.trim()} }}`);
  }
  for (const m of code.matchAll(/\bsetTimeout\s*\(/g)) {
    const open = m.index + m[0].length - 1;
    const body = balanced(code, open);
    if (body === null) continue;
    const args = topLevel(body);
    const last = args[args.length - 1];
    if (args.length > 1 && /^\d[\d_.]*$/.test(last.text.trim()) && Number(last.text.trim().replace(/_/g, '')) !== 0) {
      push(open + 1 + last.at + last.text.indexOf(last.text.trim()), 'duration', `setTimeout(…, ${last.text.trim()})`);
    }
  }
}

/** Findings for one file's text; `file` decides CSS or TS rules. */
export function checkSource(text, file, { breakpoints = [] } = {}) {
  const found = [];
  const push = (index, rule, match) => found.push({ line: lineAt(text, index), rule, match });
  if (file.endsWith('.css')) checkCss(text, push, breakpoints, /(^|\/)src\/screens\//.test(file));
  else checkTs(text, push);
  return found.sort((a, b) => a.line - b.line);
}

function files(dir) {
  return readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((e) => e.isFile() && /\.(css|tsx?)$/.test(e.name))
    .map((e) => join(e.parentPath, e.name));
}

function main() {
  const tokens = JSON.parse(readFileSync(join(ROOT, 'docs/design/tokens.json'), 'utf8'));
  const breakpoints = [tokens.layout.breakpoint];
  let count = 0;
  for (const path of files(join(WEB, 'src'))) {
    const file = relative(WEB, path);
    if (file === 'src/styles/tokens.css') continue;
    for (const f of checkSource(readFileSync(path, 'utf8'), file, { breakpoints })) {
      console.log(`${file}:${f.line}: ${f.rule} (${f.match})`);
      count++;
    }
  }
  if (count > 0) {
    console.error(`${count} raw design value(s); use a token from docs/design/tokens.json (014 FR-025).`);
    process.exit(1);
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) main();
