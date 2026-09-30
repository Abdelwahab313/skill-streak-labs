// The import fence of the DOM renderer (spec FR-001, ADR-0012): no React Native, no Expo;
// expo-sqlite only under src/storage/, the one place the storage engine lives.
import js from '@eslint/js';
import tseslint from 'typescript-eslint';

const ts = { parser: tseslint.parser, ecmaVersion: 2022, sourceType: 'module' };
const fence = { paths: ['react-native', 'react-native-web', 'expo'], patterns: ['@react-native*', 'react-native/*'] };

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
