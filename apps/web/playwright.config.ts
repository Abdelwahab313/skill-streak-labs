import { defineConfig, devices } from '@playwright/test';

// Chromium only (FR-022), against `vite preview` with the isolation headers. The API is the local one
// from 003 quickstart step 1 with WEB_ORIGIN=http://localhost:4173 (see e2e/helpers/api.ts).
export default defineConfig({
  testDir: 'e2e',
  fullyParallel: false,
  workers: 1,
  timeout: 60_000,
  use: { baseURL: 'http://localhost:4173', trace: 'retain-on-failure' },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: 'vite build && vite preview --port 4173 --strictPort',
    url: 'http://localhost:4173',
    reuseExistingServer: true,
    env: { VITE_E2E: '1', VITE_KIT: '1' },
    timeout: 120_000,
  },
});
