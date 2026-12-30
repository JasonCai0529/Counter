import * as SplashScreen from 'expo-splash-screen';
import { memo, useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  interpolate,
  runOnJS,
  type SharedValue,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Line } from 'react-native-svg';

import { themeById } from '../../shared/theme';
import { markIntroRevealed, useAppReady } from './introGate';
import {
  buildEndMs,
  DIAL_SIZE,
  ICON_MARKS,
  INTRO,
  type IconMark,
  markDelay,
} from './introTimeline';

/** CSS cubic-bezier(.34, 1.7, .5, 1): a quick spring that overshoots once. */
const SPRING = Easing.bezier(0.34, 1.7, 0.5, 1);
const UNIT = DIAL_SIZE / 100;

/**
 * One mark: drawn pointing up, turned into its slot by the outer view; the
 * inner view grows it from its inner end, travelling out from the centre.
 */
const Mark = memo(function Mark({ mark, p }: { mark: IconMark; p: SharedValue<number> }) {
  const style = useAnimatedStyle(() => ({
    opacity: interpolate(p.value, [0, 0.35], [0, 1], 'clamp'),
    transform: [
      { translateY: (1 - p.value) * INTRO.travel * UNIT },
      { scale: INTRO.fromScale + (1 - INTRO.fromScale) * p.value },
    ],
  }));
  return (
    <View style={[StyleSheet.absoluteFill, { transform: [{ rotate: `${mark.angle}deg` }] }]}>
      <Animated.View
        style={[StyleSheet.absoluteFill, { transformOrigin: `50% ${mark.y2}%` }, style]}
      >
        <Svg width={DIAL_SIZE} height={DIAL_SIZE} viewBox="0 0 100 100">
          <Line
            x1={50}
            y1={17}
            x2={50}
            y2={mark.y2}
            stroke={mark.color}
            strokeWidth={mark.width}
            strokeLinecap="round"
          />
        </Svg>
      </Animated.View>
    </View>
  );
});

/**
 * The opening animation (D-049), over everything on a cold start. The launch
 * screen is the plain background, so the dial builds from nothing: each mark
 * springs into place, clockwise from the top, until it is the app icon. It
 * fades once the last mark has landed and the app underneath is ready, so it
 * never holds up a fast start, and a slow one shows the icon, not a blank.
 * Reduce Motion: the finished icon, briefly, then the fade. Touches are held
 * until it fades; VoiceOver skips it.
 */
export function IntroOverlay() {
  const reduceMotion = useReducedMotion();
  const appReady = useAppReady();
  const [built, setBuilt] = useState(false);
  const [gone, setGone] = useState(false);
  const [started, setStarted] = useState(false);
  // One shared value per mark, made once (hooks can't sit in a loop).
  const m0 = useSharedValue(reduceMotion ? 1 : 0);
  const m1 = useSharedValue(reduceMotion ? 1 : 0);
  const m2 = useSharedValue(reduceMotion ? 1 : 0);
  const m3 = useSharedValue(reduceMotion ? 1 : 0);
  const m4 = useSharedValue(reduceMotion ? 1 : 0);
  const m5 = useSharedValue(reduceMotion ? 1 : 0);
  const m6 = useSharedValue(reduceMotion ? 1 : 0);
  const m7 = useSharedValue(reduceMotion ? 1 : 0);
  const m8 = useSharedValue(reduceMotion ? 1 : 0);
  const marks = [m0, m1, m2, m3, m4, m5, m6, m7, m8];
  const veil = useSharedValue(1);

  // Starts on the first layout, when this view already covers the launch screen.
  useEffect(() => {
    if (!started) return;
    if (reduceMotion) {
      const t = setTimeout(() => setBuilt(true), INTRO.stillMs);
      return () => clearTimeout(t);
    }
    marks.forEach((p, i) => {
      p.value = withDelay(
        markDelay(i),
        withTiming(1, { duration: INTRO.springMs, easing: SPRING }),
      );
    });
    const t = setTimeout(() => setBuilt(true), buildEndMs() + INTRO.holdMs);
    return () => clearTimeout(t);
    // The marks are stable shared values; this runs once, on start.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [started, reduceMotion]);

  useEffect(() => {
    if (!built || !appReady) return;
    markIntroRevealed();
    veil.value = withTiming(
      0,
      { duration: INTRO.fadeMs, easing: Easing.in(Easing.quad) },
      (done) => {
        if (done) runOnJS(setGone)(true);
      },
    );
  }, [built, appReady, veil]);

  const veilStyle = useAnimatedStyle(() => ({ opacity: veil.value }));

  if (gone) return null;
  return (
    <Animated.View
      style={[StyleSheet.absoluteFill, styles.veil, veilStyle]}
      pointerEvents={built && appReady ? 'none' : 'auto'}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      testID="intro"
      onLayout={() => {
        if (started) return;
        setStarted(true);
        SplashScreen.hideAsync().catch(() => undefined);
      }}
    >
      <View style={styles.dial}>
        {ICON_MARKS.map((mark, i) => (
          <Mark key={mark.angle} mark={mark} p={marks[i]!} />
        ))}
      </View>
    </Animated.View>
  );
}

/** Matches the native launch screen, which keeps the original colours in every theme. */
const LAUNCH_BACKGROUND = themeById('evergreen').color.background;

const styles = StyleSheet.create({
  veil: {
    backgroundColor: LAUNCH_BACKGROUND,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1000,
  },
  dial: { width: DIAL_SIZE, height: DIAL_SIZE },
});
