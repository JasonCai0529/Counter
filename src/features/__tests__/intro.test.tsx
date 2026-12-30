import { act, render, screen } from '@testing-library/react-native';

import { markAppReady, resetAppReadyForTests } from '../intro/introGate';
import { IntroOverlay } from '../intro/IntroOverlay';
import { buildEndMs, ICON_MARKS, INTRO, markDelay } from '../intro/introTimeline';
import { themeById } from '../../shared/theme';

// The shared mock has no useReducedMotion.
jest.mock('react-native-reanimated', () => ({
  ...jest.requireActual('react-native-reanimated/mock'),
  useReducedMotion: () => false,
}));
jest.mock('expo-splash-screen', () => ({ hideAsync: jest.fn(() => Promise.resolve()) }));

describe('intro timeline', () => {
  it('is the app icon: two pale marks at the top, then the ramp clockwise from 5 o’clock', () => {
    expect(ICON_MARKS.map((m) => m.angle)).toEqual([0, 30, 150, 180, 210, 240, 270, 300, 330]);
    const { ramp, track } = themeById('evergreen').progress;
    expect(ICON_MARKS.map((m) => m.color)).toEqual([track, track, ...ramp]);
    // The long, wide marks sit at 12, 6 and 9 o'clock.
    expect(ICON_MARKS.filter((m) => m.width === 6.5).map((m) => m.angle)).toEqual([0, 180, 270]);
    expect(ICON_MARKS.filter((m) => m.y2 === 31).map((m) => m.angle)).toEqual([0, 180, 270]);
  });

  it('springs clockwise from the top and lands in about a second', () => {
    expect(markDelay(0)).toBe(INTRO.leadMs);
    expect(markDelay(1) - markDelay(0)).toBe(INTRO.staggerMs);
    expect(buildEndMs()).toBe(1000);
    // Whole intro, fade included, stays short.
    expect(buildEndMs() + INTRO.holdMs + INTRO.fadeMs).toBeLessThanOrEqual(1400);
  });
});

describe('IntroOverlay', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    resetAppReadyForTests();
  });
  afterEach(() => jest.useRealTimers());

  const layout = () =>
    act(async () => {
      screen
        .getByTestId('intro', { includeHiddenElements: true })
        .props.onLayout({ nativeEvent: { layout: {} } });
    });

  it('stays until both the build has finished and the app is ready', async () => {
    await render(<IntroOverlay />);
    await layout();
    await act(async () => {
      jest.advanceTimersByTime(buildEndMs() + INTRO.holdMs + INTRO.fadeMs + 50);
    });
    // Built, but the app underneath isn't ready: the icon stays up.
    expect(screen.queryByTestId('intro', { includeHiddenElements: true })).not.toBeNull();
    await act(async () => {
      markAppReady();
      jest.advanceTimersByTime(INTRO.fadeMs + 50);
    });
    expect(screen.queryByTestId('intro', { includeHiddenElements: true })).toBeNull();
  });

  it('does not cut the build short when the app is ready first', async () => {
    markAppReady();
    await render(<IntroOverlay />);
    await layout();
    await act(async () => {
      jest.advanceTimersByTime(500);
    });
    expect(screen.queryByTestId('intro', { includeHiddenElements: true })).not.toBeNull();
    await act(async () => {
      jest.advanceTimersByTime(buildEndMs() + INTRO.holdMs + INTRO.fadeMs);
    });
    expect(screen.queryByTestId('intro', { includeHiddenElements: true })).toBeNull();
  });

  it('is hidden from VoiceOver', async () => {
    await render(<IntroOverlay />);
    expect(screen.queryByTestId('intro')).toBeNull();
    expect(screen.getByTestId('intro', { includeHiddenElements: true })).toBeTruthy();
  });
});
