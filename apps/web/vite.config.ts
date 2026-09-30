import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';

// expo-sqlite's web bridge needs `SharedArrayBuffer`, which exists only under cross-origin
// isolation (spec FR-012). In production `public/_headers` sets the same two headers.
const isolation = {
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Embedder-Policy': 'require-corp',
};

// FR-022: the build fails when these are unset; the other two are optional.
const REQUIRED = ['VITE_API_URL', 'VITE_SUPABASE_URL', 'VITE_SUPABASE_PUBLISHABLE_KEY'];

export default defineConfig(({ command, mode }) => {
  if (command === 'build') {
    const env = loadEnv(mode, process.cwd(), 'VITE_');
    const missing = REQUIRED.filter((k) => !env[k]);
    if (missing.length) throw new Error(`build needs ${missing.join(', ')} (see .env.example)`);
  }
  return {
    plugins: [react()],
    resolve: { extensions: ['.web.tsx', '.web.ts', '.web.js', '.tsx', '.ts', '.js', '.json'] },
    server: { headers: isolation },
    preview: { headers: isolation },
  };
});
