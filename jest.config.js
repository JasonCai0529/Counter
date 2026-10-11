// Deterministic zone with DST for date/period tests.
process.env.TZ = 'America/New_York';

/** Unit, domain and component tests (jest-expo preset). */
module.exports = {
  preset: 'jest-expo/ios',
  testMatch: [
    '<rootDir>/src/**/__tests__/**/*.test.ts?(x)',
    '<rootDir>/app/**/__tests__/**/*.test.ts?(x)',
  ],
  testPathIgnorePatterns: ['/node_modules/', '/Counter/', '\\.int\\.test\\.ts$'],
  moduleNameMapper: { '^@/(.*)$': '<rootDir>/src/$1' },
  setupFiles: ['<rootDir>/test/setup.ts'],
  transformIgnorePatterns: [
    'node_modules/(?!((jest-)?react-native|@react-native(-community)?)|expo(nent)?|@expo(nent)?/.*|@expo-google-fonts/.*|react-navigation|@react-navigation/.*|@sentry/react-native|native-base|react-native-svg|@tanstack/.*)',
  ],
};
