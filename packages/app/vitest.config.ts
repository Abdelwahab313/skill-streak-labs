import { defineConfig } from 'vitest/config';

// Reducers and decisions run under node. Hook test files opt into jsdom with a
// `// @vitest-environment jsdom` first line; nothing in src/ may touch the DOM.
export default defineConfig({
  test: {
    environment: 'node',
    passWithNoTests: true,
  },
});
