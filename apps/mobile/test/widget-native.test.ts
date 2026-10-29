// 008 SC-006, SC-007: the native widget files hold the tokens' colours and the Terminal
// placeholder, and nothing that talks to a network or asks for a permission.
import { readdirSync, readFileSync, statSync } from 'fs';
import { join } from 'path';

const root = join(__dirname, '..', '..', '..');
const moduleDir = join(root, 'apps/mobile/modules/skillstreak-widget');
const kotlin = join(moduleDir, 'android/src/main/java/com/skillstreak/widget');
const tokens = JSON.parse(readFileSync(join(root, 'docs/design/legacy/tokens.json'), 'utf8'));
const terminal = JSON.parse(readFileSync(join(root, 'docs/design/legacy/copy/terminal.json'), 'utf8'));

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (name === 'build' || name === '.cxx') return [];
    return statSync(path).isDirectory() ? files(path) : [path];
  });
}

describe('widget native files (008 SC-006)', () => {
  const colors = readFileSync(join(kotlin, 'Colors.kt'), 'utf8');

  it.each(['canvas', 'text', 'textMuted', 'accent'])('Colors.kt %s equals tokens.color.%s', (name) => {
    const m = colors.match(new RegExp(`\\b${name}\\s*=\\s*0xFF([0-9A-Fa-f]{6})\\b`));
    expect(m).not.toBeNull();
    expect(`#${m![1]}`.toUpperCase()).toBe(String(tokens.color[name]).toUpperCase());
  });

  it('WidgetRecord.kt placeholder equals terminal.json widget.title and widget.none', () => {
    const record = readFileSync(join(kotlin, 'WidgetRecord.kt'), 'utf8');
    expect(record).toContain(`PLACEHOLDER_TITLE = "${terminal['widget.title']}"`);
    expect(record).toContain(`PLACEHOLDER_LINE = "${terminal['widget.none']}"`);
  });
});

describe('widget native files (008 SC-007)', () => {
  const banned = ['URLSession', 'URLRequest', 'NSURLConnection', 'OkHttp', 'HttpURLConnection', 'Socket', 'fetch(', 'XMLHttpRequest', 'uses-permission', 'UsageDescription'];
  const all = files(moduleDir);

  it('scans a non-empty module', () => {
    expect(all.some((f) => f.endsWith('.kt'))).toBe(true);
  });

  it.each(banned)('no file contains %s', (symbol) => {
    expect(all.filter((f) => readFileSync(f, 'utf8').includes(symbol))).toEqual([]);
  });
});
