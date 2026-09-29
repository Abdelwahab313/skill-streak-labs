// @ts-check
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

// The site origin. `.invalid` is reserved and never resolves, so a forgotten
// placeholder shows up in the sitemap and canonical checks instead of pointing
// at a real host. Replaced by the owner when the domain exists (tasks.md T001).
const SITE_URL = 'https://skillstreak.invalid';

export default defineConfig({
  site: SITE_URL,
  output: 'static',
  integrations: [sitemap()],
  // No inline CSS or JS: the CSP in public/_headers allows only 'self'.
  build: { inlineStylesheets: 'never' },
  vite: { build: { assetsInlineLimit: 0 } },
});
