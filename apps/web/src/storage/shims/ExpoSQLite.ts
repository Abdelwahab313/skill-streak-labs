// Replaces expo-sqlite/build/ExpoSQLite.web.js, which picks the web module with `require()` (not
// bundleable as ESM) and imports `requireNativeModule` from 'expo'.
export { default } from './SQLiteModule';
