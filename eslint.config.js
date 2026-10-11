// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');
const prettierConfig = require('eslint-config-prettier');

module.exports = defineConfig([
  expoConfig,
  prettierConfig,
  {
    ignores: ['Counter/**', 'reference/**', 'dist/**', 'ios/**', 'android/**', '.expo/**', 'coverage/**'],
  },
  {
    rules: {
      'no-console': ['error', { allow: [] }],
      eqeqeq: ['error', 'smart'],
      'import/no-cycle': 'off',
    },
  },
  {
    // The logger is the one place allowed to reach the console.
    files: ['src/platform/logging/**'],
    rules: { 'no-console': 'off' },
  },
  {
    files: ['**/__tests__/**', '**/*.test.ts', '**/*.test.tsx', 'test/**', 'jest.*.js', 'plugins/**'],
    rules: { 'no-console': 'off' },
  },
]);
