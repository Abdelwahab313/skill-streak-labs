// The SQLite worker: expo-sqlite's own (wa-sqlite over an OPFS access-handle pool), bundled by
// Vite from the module-relative URL in shims/SQLiteModule.ts. The wasm import inside it becomes an
// asset URL through the plugin in vite.config.ts.
import 'expo-sqlite-web/worker';
