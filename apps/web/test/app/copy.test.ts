// @vitest-environment node
// 014 FR-011, FR-012: every learner-facing word on the web comes from docs/design/copy/en.json
// through t(). Parsed with the TypeScript compiler, not regexes, so JSX text and attributes are
// exact. Unfilled `{name}` placeholders in rendered text are caught by test/app/unfilled.ts.
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';
import { trackName } from '../../src/app/copy';

const WEB = fileURLToPath(new URL('../..', import.meta.url));
const en = JSON.parse(readFileSync(join(WEB, '../../docs/design/copy/en.json'), 'utf8')) as Record<string, string>;

/** Keys kept for 015 (Practice) and for mobile-only surfaces (FR-011). */
// `trackName.<slug>` keys are read by trackName() from a slug, never named in source.
const RESERVED_PREFIXES = ['practice.', 'drill.', 'review.', 'widget.', 'reminder.', 'card.fromReview', 'trackName.'];
/** Keys in the file but not rendered on the web (FR-012). */
const RESERVED = [
  'signin.apple',
  'signin.google',
  'signin.orEmail',
  'signin.errSocial',
  'signin.callback',
  'signin.callbackSub',
  'streak.restarts',
  'card.overruleNote',
  'signin.sub',
  'keep.sub',
  'keep.phone',
  'keep.oneEmpty',
  'keep.confirmPhone',
  'account.signOutNote',
  'account.unsynced',
  'account.deleteWarn',
  'notice.update',
  'notice.updateAction',
  'today.title',
  'today.count',
  'today.mix',
  'today.trackCards',
  'action.startSession',
  'action.resume',
  'card.scenario',
  'card.correctOrder',
  'done.extended',
];
const reserved = (key: string) => RESERVED.includes(key) || RESERVED_PREFIXES.some((p) => key.startsWith(p));

function files(dir: string, ext: RegExp): string[] {
  return readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((e) => e.isFile() && ext.test(e.name))
    .map((e) => join(e.parentPath, e.name));
}

const parse = (path: string) =>
  ts.createSourceFile(path, readFileSync(path, 'utf8'), ts.ScriptTarget.Latest, true, path.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS);

function walk(node: ts.Node, visit: (n: ts.Node) => void) {
  visit(node);
  node.forEachChild((c) => walk(c, visit));
}

const where = (sf: ts.SourceFile, node: ts.Node) => `${relative(WEB, sf.fileName)}:${sf.getLineAndCharacterOfPosition(node.getStart()).line + 1}`;

const SRC = files(join(WEB, 'src'), /\.tsx?$/).map(parse);
const FLOWS = files(join(WEB, '../../packages/app/src/flows'), /\.ts$/).map(parse);

/** Literal keys, and the static heads of template keys such as `streak.cell.${cell}`. */
function usage(sources: ts.SourceFile[]) {
  const literals = new Set<string>();
  const heads = new Set<string>();
  for (const sf of sources)
    walk(sf, (n) => {
      if ((ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n)) && n.text in en) literals.add(n.text);
      if (ts.isTemplateExpression(n) && /^[a-z]+(\.[A-Za-z]+)*\.$/.test(n.head.text)) heads.add(n.head.text);
    });
  return { literals, heads };
}

describe('copy on the web (014 FR-011)', () => {
  it('every key literal passed to t() or asEnKey() exists in en.json', () => {
    const missing: string[] = [];
    for (const sf of SRC)
      walk(sf, (n) => {
        if (!ts.isCallExpression(n) || !ts.isIdentifier(n.expression) || !['t', 'asEnKey'].includes(n.expression.text)) return;
        const arg = n.arguments[0];
        if (arg && (ts.isStringLiteral(arg) || ts.isNoSubstitutionTemplateLiteral(arg)) && !(arg.text in en)) missing.push(`${where(sf, arg)} ${arg.text}`);
      });
    expect(missing).toEqual([]);
  });

  it('every en.json key outside the reserved ones is used by the web or a flow it renders', () => {
    const { literals, heads } = usage([...SRC, ...FLOWS]);
    const used = (k: string) => literals.has(k) || [...heads].some((h) => k.startsWith(h));
    const unused = Object.keys(en).filter((k) => !reserved(k) && !used(k));
    expect(unused).toEqual([]);
    // A reserved key is in the file and named nowhere in the web's own source.
    const web = usage(SRC).literals;
    expect(RESERVED.filter((k) => !(k in en) || web.has(k))).toEqual([]);
  });

  it('no JSX text or aria-label, title, placeholder or alt attribute is a literal with a letter', () => {
    const found: string[] = [];
    for (const sf of SRC) {
      const file = relative(WEB, sf.fileName);
      if (!/^src\/(screens|components|app)\//.test(file) || !file.endsWith('.tsx')) continue;
      walk(sf, (n) => {
        if (ts.isJsxText(n) && /[A-Za-z]/.test(n.text)) found.push(`${where(sf, n)} text "${n.text.trim()}"`);
        if (
          ts.isJsxAttribute(n) &&
          ['aria-label', 'title', 'placeholder', 'alt'].includes(n.name.getText(sf)) &&
          n.initializer &&
          ts.isStringLiteral(n.initializer) &&
          /[A-Za-z]/.test(n.initializer.text)
        )
          found.push(`${where(sf, n)} ${n.name.getText(sf)}="${n.initializer.text}"`);
      });
    }
    expect(found).toEqual([]);
  });
});

describe('trackName', () => {
  it('reads the trackName key when there is one', () => {
    expect(trackName('aws-cloud')).toBe('AWS');
    expect(trackName('nodejs')).toBe('Node.js');
  });

  it('falls back to the slug with spaces and a capital', () => {
    expect(trackName('first-aid')).toBe('First aid');
  });
});
