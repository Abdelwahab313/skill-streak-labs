import { defineConfig } from 'vitest/config';

// The store runs on any five-method SqlDb; its tests bind node:sqlite, so no DOM is needed.
export default defineConfig({
  test: {
    environment: 'node',
    passWithNoTests: true,
  },
});
