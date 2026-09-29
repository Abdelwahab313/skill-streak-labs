import { spawnSync } from 'node:child_process';
import { describe, expect, it } from 'vitest';

describe('question export', () => {
  it('matches the committed exports/ (rerun scripts/export_questions.py after content edits)', () => {
    const run = spawnSync('python3', ['scripts/export_questions.py', '--check'], {
      cwd: new URL('../../../', import.meta.url),
      encoding: 'utf8',
    });
    expect(run.stdout + run.stderr).toContain('exports up to date');
    expect(run.status).toBe(0);
  });
});
