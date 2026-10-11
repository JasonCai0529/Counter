// Deterministic zone with DST for date/period tests.
process.env.TZ = 'America/New_York';

/**
 * Real-SQLite integration tests (docs/07): repositories, queries, migrations,
 * write queue, rapid-write stress and crossing race against better-sqlite3.
 */
module.exports = {
  testEnvironment: 'node',
  testMatch: ['<rootDir>/src/**/__tests__/**/*.int.test.ts'],
  moduleNameMapper: { '^@/(.*)$': '<rootDir>/src/$1' },
  transform: { '^.+\\.[jt]sx?$': ['babel-jest', { presets: ['babel-preset-expo'] }] },
};
