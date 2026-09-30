// SC-001 second check and SC-006 static check: the package never names a renderer or a
// platform module, and no flow knows about the skin. ESLint and the DOM-less tsconfig
// are the first line; this test holds even where lint is not run.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const SRC = new URL('../src', import.meta.url).pathname;

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
}

const FORBIDDEN = /^(react-native|react-dom|expo|@react-native|@supabase|posthog-react-native)/;
const IMPORT = /(?:from\s+|import\s+|require\()\s*['"]([^'"]+)['"]/g;

describe('boundary', () => {
  const files = walk(SRC).filter((f) => /\.tsx?$/.test(f));

  it('has source files', () => {
    expect(files.length).toBeGreaterThan(0);
  });

  it('imports no renderer or platform module (FR-002)', () => {
    const bad: string[] = [];
    for (const f of files) {
      const text = readFileSync(f, 'utf8');
      for (const m of text.matchAll(IMPORT)) {
        if (FORBIDDEN.test(m[1]!)) bad.push(`${f.slice(SRC.length + 1)}: ${m[1]}`);
      }
    }
    expect(bad).toEqual([]);
  });

  it('keeps the skin out of every flow (FR-014, SC-006)', () => {
    const flows = files.filter((f) => f.includes('/flows/'));
    const bad = flows.filter((f) => /\bSkin\b/.test(readFileSync(f, 'utf8'))).map((f) => f.slice(SRC.length + 1));
    expect(bad).toEqual([]);
  });

  it('006 flows call storage only to read kv, write kv and record the three signals (006 SC-003, FR-013)', () => {
    const ALLOWED = new Set(['getKv', 'setKv', 'localSummary', 'recordFakeDoorTap', 'recordInvite', 'recordWorkDomain']);
    for (const name of ['doors', 'workEmail']) {
      const text = readFileSync(join(SRC, 'flows', `${name}.ts`), 'utf8');
      const calls = [...text.matchAll(/\bstorage\.(\w+)\(/g)].map((m) => m[1]!);
      expect(calls.length, name).toBeGreaterThan(0);
      expect(calls.filter((c) => !ALLOWED.has(c)), name).toEqual([]);
      expect(text, name).not.toMatch(/\b(analytics|network|Skin)\b/);
    }
  });
});
