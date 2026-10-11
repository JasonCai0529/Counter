// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');
const prettierConfig = require('eslint-config-prettier');

module.exports = defineConfig([
  expoConfig,
  prettierConfig,
  {
    ignores: [
      'Counter/**',
      'reference/**',
      'dist/**',
      'ios/**',
      'android/**',
      '.expo/**',
      'coverage/**',
    ],
  },
  {
    rules: {
      'no-console': 'error',
      eqeqeq: ['error', 'smart'],
      'import/no-cycle': 'off',
    },
  },
  {
    // React Compiler rules. The compiler is not enabled in this project, and
    // these files intentionally use Reanimated's shared-value API
    // (`sv.value = …` on the UI thread), mutable native player objects and the
    // latest-ref pattern that the protected interaction core depends on.
    files: [
      'src/features/counter/interaction/**',
      'src/features/counter/CounterScreen.tsx',
      'src/features/onboarding/**',
      'src/platform/audio/**',
    ],
    rules: { 'react-hooks/immutability': 'off', 'react-hooks/refs': 'off' },
  },
  {
    // The logger is the one place allowed to reach the console.
    files: ['src/platform/logging/**'],
    rules: { 'no-console': 'off' },
  },
  {
    files: [
      '**/__tests__/**',
      '**/*.test.ts',
      '**/*.test.tsx',
      'test/**',
      'jest.*.js',
      'plugins/**',
    ],
    // jest.mock factories must use require().
    rules: { 'no-console': 'off', '@typescript-eslint/no-require-imports': 'off' },
  },
]);
