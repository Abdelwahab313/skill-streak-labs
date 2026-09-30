import { createRequire } from 'node:module';
import { dirname, resolve } from 'node:path';
import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv, type Plugin } from 'vite';

// expo-sqlite's web bridge needs `SharedArrayBuffer`, which exists only under cross-origin
// isolation (spec FR-012). In production `public/_headers` sets the same two headers.
const isolation = {
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Embedder-Policy': 'require-corp',
};

// FR-022: the build fails when these are unset; the other two are optional.
const REQUIRED = ['VITE_API_URL', 'VITE_SUPABASE_URL', 'VITE_SUPABASE_PUBLISHABLE_KEY'];

const here = import.meta.dirname;
const shims = resolve(here, 'src/storage/shims');
const expoSqliteWeb = resolve(dirname(createRequire(import.meta.url).resolve('expo-sqlite/package.json')), 'web');

// Storage on the web (plan.md "Storage on the web", Path 1): expo-sqlite's web module is written for
// Metro. Three rewrites make it bundle: the wasm import becomes an asset URL, the two build files
// that `require()` at run time are replaced by shims, and the wa-sqlite glue (a CommonJS-tailed
// script) gets an ESM default export.
const expoSqlite: Plugin = {
  name: 'expo-sqlite-web',
  enforce: 'pre',
  async resolveId(source, importer) {
    if (!importer) return null;
    if (source.endsWith('.wasm') && importer.startsWith(expoSqliteWeb)) {
      return this.resolve(`${source}?url`, importer, { skipSelf: true });
    }
    if (importer.includes('/expo-sqlite/build/')) {
      if (source === './ExpoSQLite') return resolve(shims, 'ExpoSQLite.ts');
      if (source === './SQLiteDevToolsClient') return resolve(shims, 'SQLiteDevToolsClient.ts');
    }
    return null;
  },
  transform(code, id) {
    // The package declares `sideEffects: false`; the worker module is all side effect (its message
    // handler), so a production build would otherwise tree-shake the worker to an empty file.
    if (id.split('?')[0] === resolve(expoSqliteWeb, 'worker.ts')) return { code, map: null, moduleSideEffects: true };
    // expo-sqlite 57.0.3 writes a sync result's length with `Uint8Array.set(new Uint32Array([n]))`,
    // which stores only n % 256, so any result over 255 bytes arrives truncated. Write all 4 bytes.
    if (id.split('?')[0] === resolve(expoSqliteWeb, 'WorkerChannel.ts')) {
      const buggy = 'resultArray.set(new Uint32Array([length]), 0);';
      if (!code.includes(buggy)) throw new Error('expo-sqlite WorkerChannel.ts changed: re-check the sync length patch');
      return { code: code.replace(buggy, 'new Uint32Array(resultBuffer, 0, 1)[0] = length;'), map: null };
    }
    if (id.split('?')[0] === resolve(expoSqliteWeb, 'wa-sqlite/wa-sqlite.js')) {
      return { code: `const module = {}; const exports = {};\n${code}\nexport default Module;`, map: null };
    }
    return null;
  },
};

const originOf = (url: string | undefined) => (url ? new URL(url).origin : '');

// FR-023: Cloudflare Pages reads `dist/_headers`. It is written at build time so the CSP's
// connect-src names this build's API and Supabase origins, never a placeholder.
function pagesHeaders(env: Record<string, string>): Plugin {
  const connect = ["'self'", originOf(env.VITE_API_URL), originOf(env.VITE_SUPABASE_URL), 'https://eu.i.posthog.com'].filter(Boolean).join(' ');
  const csp = [
    "default-src 'self'",
    "script-src 'self' 'wasm-unsafe-eval'",
    `connect-src ${connect}`,
    "img-src 'self' data:",
    "font-src 'self'",
    "style-src 'self'",
    "worker-src 'self'",
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "object-src 'none'",
  ].join('; ');
  const headers = {
    ...isolation,
    'Content-Security-Policy': csp,
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
  };
  return {
    name: 'pages-headers',
    apply: 'build',
    generateBundle() {
      const lines = ['/*', ...Object.entries(headers).map(([k, v]) => `  ${k}: ${v}`)];
      this.emitFile({ type: 'asset', fileName: '_headers', source: `${lines.join('\n')}\n` });
    },
  };
}

export default defineConfig(({ command, mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_');
  if (command === 'build') {
    const missing = REQUIRED.filter((k) => !env[k]);
    if (missing.length) throw new Error(`build needs ${missing.join(', ')} (see .env.example)`);
  }
  return {
    plugins: [react(), expoSqlite, pagesHeaders(env)],
    define: { __DEV__: 'false' },
    resolve: {
      extensions: ['.web.tsx', '.web.ts', '.web.js', '.tsx', '.ts', '.js', '.json'],
      alias: [
        { find: 'react-native', replacement: resolve(shims, 'react-native.ts') },
        { find: 'expo-asset', replacement: resolve(shims, 'expo-asset.ts') },
        { find: 'expo-sqlite-web', replacement: expoSqliteWeb },
        { find: /^expo$/, replacement: resolve(shims, 'expo.ts') },
      ],
    },
    worker: { format: 'es', plugins: () => [expoSqlite] },
    optimizeDeps: { exclude: ['expo-sqlite', 'expo-sqlite-web'] },
    server: { headers: isolation },
    preview: { headers: isolation },
  };
});
