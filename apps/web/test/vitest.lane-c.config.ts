// Runs the screen and component tests on the hoisted vitest while `@vitejs/plugin-react` (T005's
// install) is missing, so `vitest.config.ts` cannot load. Same environment and setup file as the
// real config; `app` and `core` resolve to their sources because `apps/web` has no workspace links yet.
// Usage: pnpm --filter web exec vitest run --config test/vitest.lane-c.config.ts
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

const pkg = (name: string) => fileURLToPath(new URL(`../../../packages/${name}/src/index.ts`, import.meta.url));

export default defineConfig({
  resolve: { alias: { app: pkg('app'), core: pkg('core') } },
  test: { environment: 'jsdom', setupFiles: ['test/setup.ts'], passWithNoTests: true },
});
