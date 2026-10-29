// The import fence of the DOM renderer (spec FR-001, ADR-0012): no React Native, no Expo;
// expo-sqlite only under src/storage/, the one place the storage engine lives.
import js from '@eslint/js';
import tseslint from 'typescript-eslint';

const ts = { parser: tseslint.parser, ecmaVersion: 2022, sourceType: 'module' };
// 014 FR-010, FR-011: the web reads words through src/app/copy.ts and design values through tokens.css.
const appFence = {
  name: 'app',
  importNames: ['useCopy', 'SkinContext', 'useSkin', 'tokens', 'payoffTimeline'],
  message: 'The web reads copy through src/app/copy.ts and design values through tokens.css (014 FR-010, FR-003).',
};
const fence = { paths: ['react-native', 'react-native-web', 'expo', appFence], patterns: ['@react-native*', 'react-native/*'] };

export default [
  { ignores: ['node_modules/**', 'dist/**', 'test-results/**', 'playwright-report/**'] },
  js.configs.recommended,
  {
    files: ['**/*.ts', '**/*.tsx'],
    languageOptions: { ...ts, globals: { console: 'readonly' } },
    // TypeScript owns these; the core rules do not understand type-only symbols.
    rules: { 'no-unused-vars': 'off', 'no-undef': 'off' },
  },
  {
    files: ['scripts/**/*.mjs', 'review/**/*.mjs'],
    languageOptions: { globals: { console: 'readonly', process: 'readonly' } },
  },
  {
    // Classic scripts served as-is before the app loads (014 FR-004).
    files: ['public/**/*.js'],
    languageOptions: { sourceType: 'script', globals: { document: 'readonly', localStorage: 'readonly' } },
  },
  {
    files: ['src/**/*.ts', 'src/**/*.tsx'],
    rules: { 'no-restricted-imports': ['error', fence] },
  },
  {
    files: ['src/**/*.ts', 'src/**/*.tsx'],
    ignores: ['src/storage/**'],
    rules: {
      'no-restricted-imports': [
        'error',
        { paths: [...fence.paths, 'expo-sqlite'], patterns: [...fence.patterns, 'expo-sqlite/*'] },
      ],
    },
  },
];
