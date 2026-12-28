import { defineConfig, mergeConfig } from 'vitest/config';
import viteConfig from './vite.config';

export default defineConfig((env) =>
  mergeConfig(viteConfig(env), {
    test: {
      environment: 'jsdom',
      setupFiles: ['test/setup.ts', 'test/app/unfilled.ts'],
      // The suite runs with 016 on.
      env: { VITE_TRACK_MAP: '1' },
      passWithNoTests: true,
      // e2e/ is Playwright's (playwright.config.ts).
      exclude: ['e2e/**', 'node_modules/**', 'dist/**'],
    },
  }),
);
