/* Jest setup for component/unit tests (jest-expo preset). */
jest.mock('react-native-worklets', () => require('react-native-worklets/src/mock'));
jest.mock('react-native-reanimated', () => require('react-native-reanimated/mock'));
// Gesture handler's own mocks, for components that use gestures (BottomSheet, RewardNudge).
require('react-native-gesture-handler/jestSetup');
