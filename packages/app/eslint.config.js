// The boundary of the headless package (spec FR-002, ADR-0012): no renderer, no
// platform module, no DOM global. Two ESLint core rules; the tsconfig's missing
// DOM lib is the second line of defence.
import js from '@eslint/js';
import tseslint from 'typescript-eslint';

export default [
  { ignores: ['node_modules/**'] },
  js.configs.recommended,
  {
    files: ['src/**/*.ts', 'src/**/*.tsx'],
    languageOptions: { parser: tseslint.parser, ecmaVersion: 2022, sourceType: 'module' },
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: ['react-native', 'react-dom', 'posthog-react-native'],
          patterns: ['react-native/*', 'react-dom/*', 'expo*', '@react-native*', '@supabase/*'],
        },
      ],
      'no-restricted-globals': ['error', 'window', 'document', 'navigator', 'localStorage', 'sessionStorage', 'fetch'],
      // TypeScript owns these; the core rule does not understand type-only symbols.
      'no-unused-vars': 'off',
      'no-undef': 'off',
    },
  },
];
